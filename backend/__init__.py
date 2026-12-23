"""Agent half of Chat workflow: which chats are waiting on a background job.

Every process that reports its exit is judged once, when it starts. The sidebar asks for the result with
``plugin.hermes-workflow.jobs`` and keeps those chats in Working. Verdicts live in memory only: after a
reload the affected chats show in Your turn, the harmless side to err on.
"""
import contextvars
import json
import logging
import threading
import time
from collections import OrderedDict

from . import background_job

logger = logging.getLogger(__name__)
TASK = "background_jobs"
MAX_AGE_SECONDS = 5 * 60 * 60  # a "job" older than this is more likely a wrong verdict than work
MAX_REQUESTS = 200


def _text(content):
    if isinstance(content, list):
        return " ".join(str(part.get("text") or "") for part in content if isinstance(part, dict))
    return str(content or "")


def _latest_request(message, history):
    """The last thing the person asked. Hermes' own notices are user messages too, and start with "["."""
    typed = (_text(m.get("content")) for m in reversed(history or []) if m.get("role") == "user")
    for text in (_text(message), *typed):
        if text.strip() and not text.lstrip().startswith("["):
            return text
    return ""


def _is_running(process_id):
    from terminal_backends.process_registry import process_registry

    process = process_registry.get(process_id)
    return process is not None and not process.exited


class Jobs:
    def __init__(self, ctx, is_running=_is_running, now=time.time):
        self._ctx, self._is_running, self._now = ctx, is_running, now
        self._lock = threading.Lock()
        self._slots = threading.BoundedSemaphore(2)
        self._requests = OrderedDict()  # session id -> last typed request
        self._jobs = {}  # process id -> {"chats", "started", "verdict"}; verdict is None while judging

    def on_turn(self, session_id="", user_message="", conversation_history=None, **_):
        request = _latest_request(user_message, conversation_history)[:4000]
        with self._lock:
            self._requests[session_id] = request
            self._requests.move_to_end(session_id)
            while len(self._requests) > MAX_REQUESTS:
                self._requests.popitem(last=False)

    def on_tool(self, tool_name="", args=None, result=None, session_id="", conversation_id="", **_):
        if tool_name != "terminal":
            return
        try:
            started = json.loads(result) if isinstance(result, str) else result
        except ValueError:
            return
        # Only a process that reports back can end the wait. The result says so, whatever was asked for.
        if not isinstance(started, dict) or started.get("notify_on_complete") is not True:
            return
        process_id = started.get("session_id")
        if not isinstance(process_id, str) or not process_id:
            return
        with self._lock:
            request = self._requests.get(session_id, "")
            self._jobs[process_id] = {"chats": {c for c in (conversation_id, session_id) if c},
                                      "started": self._now(), "verdict": None}
        command = str((args or {}).get("command") or "")
        # copy_context: the thread keeps this agent's scope, which ctx.llm reads.
        threading.Thread(target=contextvars.copy_context().run, args=(self._judge, process_id, command, request),
                         name="workflow-background-job", daemon=True).start()

    def _judge(self, process_id, command, request):
        verdict = "unclear"
        try:
            with self._slots:
                reply = self._ctx.llm.complete(
                    messages=[{"role": "system", "content": background_job.INSTRUCTIONS},
                              {"role": "user", "content": background_job.describe(
                                  command, request, lambda text: self._ctx.redact_text(text, force=True))}],
                    max_tokens=200, timeout=30, task=TASK, purpose="background-job")
            verdict = background_job.parse(reply.text)
        except Exception as exc:  # any failure means Your turn
            logger.warning("background job not judged: %s", type(exc).__name__)
        with self._lock:
            if process_id in self._jobs:
                self._jobs[process_id]["verdict"] = verdict
        logger.info("background process %s: %s", process_id, verdict)

    def waiting(self, params=None, **_):
        """Ids of the chats that carry on by themselves once a running process ends."""
        with self._lock:
            jobs = list(self._jobs.items())
        ended = {process_id for process_id, _job in jobs if not self._is_running(process_id)}
        oldest = self._now() - MAX_AGE_SECONDS
        with self._lock:
            for process_id in ended:
                self._jobs.pop(process_id, None)
        return {"chats": sorted({chat for process_id, job in jobs for chat in job["chats"]
                                 if process_id not in ended and job["started"] > oldest
                                 and job["verdict"] in (None, "job")})}


def register(ctx):
    jobs = Jobs(ctx)
    ctx.register_auxiliary_task(TASK, display_name="Background jobs",
                                description="Decide whether a chat is waiting on a script it started.")
    ctx.register_hook("pre_llm_call", jobs.on_turn)
    ctx.register_hook("post_tool_call", jobs.on_tool)
    ctx.register_rpc("jobs", jobs.waiting)
