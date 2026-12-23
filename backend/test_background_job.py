"""Run from the repository root: python3 -m unittest discover -s backend -t ."""
import json
import threading
import time
import unittest
from types import SimpleNamespace

from backend import MAX_AGE_SECONDS, Jobs, background_job


def reply(verdict):
    return json.dumps({"verdict": verdict})


class FakeContext:
    def __init__(self, answer):
        self.calls, self.answer = [], answer
        self.llm = SimpleNamespace(complete=self._complete)

    def redact_text(self, text, *, force):
        assert force
        return text.replace("hunter2", "[masked]")

    def _complete(self, **call):
        self.calls.append(call)
        if isinstance(self.answer, Exception):
            raise self.answer
        return SimpleNamespace(text=self.answer)


class JobsTest(unittest.TestCase):
    def start(self, answer, result=None, history=(), message="run the tests"):
        self.context, self.running, self.clock = FakeContext(answer), {"proc_1"}, 1000.0
        jobs = Jobs(self.context, is_running=lambda p: p in self.running, now=lambda: self.clock)
        jobs.on_turn(session_id="tip", user_message=message, conversation_history=list(history))
        result = {"session_id": "proc_1", "notify_on_complete": True} if result is None else result
        jobs.on_tool(tool_name="terminal", args={"command": "make test TOKEN=hunter2"},
                     result=json.dumps(result), session_id="tip", conversation_id="root")
        for thread in threading.enumerate():
            if thread.name == "workflow-background-job":
                thread.join(5)
        return jobs

    def test_a_job_keeps_its_chat_waiting_until_the_process_ends(self):
        jobs = self.start(reply("job"))
        self.assertEqual(jobs.waiting({}, session_id=None), {"chats": ["root", "tip"]})
        self.running.clear()
        self.assertEqual(jobs.waiting(), {"chats": []})
        self.running.add("proc_1")
        self.assertEqual(jobs.waiting(), {"chats": []})

    def test_anything_but_a_job_is_your_turn(self):
        for answer in (reply("open_ended"), reply("needs_user"), reply("unclear"), "sorry", RuntimeError("down")):
            self.assertEqual(self.start(answer).waiting(), {"chats": []}, answer)

    def test_a_job_stops_counting_after_the_limit(self):
        jobs = self.start(reply("job"))
        self.clock += MAX_AGE_SECONDS + 1
        self.assertEqual(jobs.waiting(), {"chats": []})

    def test_a_chat_waits_while_the_verdict_is_pending(self):
        release = threading.Event()
        jobs = Jobs(SimpleNamespace(redact_text=lambda t, force: t, llm=SimpleNamespace(
            complete=lambda **_: release.wait(5) and SimpleNamespace(text=reply("open_ended")))),
            is_running=lambda _p: True)
        jobs.on_tool(tool_name="terminal", result={"session_id": "p", "notify_on_complete": True}, conversation_id="c")
        self.assertEqual(jobs.waiting(), {"chats": ["c"]})
        release.set()
        deadline = time.monotonic() + 5
        while jobs.waiting()["chats"] and time.monotonic() < deadline:
            time.sleep(0.01)
        self.assertEqual(jobs.waiting(), {"chats": []})

    def test_processes_that_never_report_back_are_not_judged(self):
        for result in ({"session_id": "proc_1"}, {"session_id": "proc_1", "notify_on_complete": False},
                       {"exit_code": 0}, [], "text"):
            jobs = self.start(reply("job"), result=result)
            self.assertEqual((jobs.waiting(), self.context.calls), ({"chats": []}, []))

    def test_the_model_sees_what_the_person_asked_and_no_secrets(self):
        notice = "[Background process proc_0 completed (exit code 0)."
        history = [{"role": "user", "content": [{"type": "text", "text": "watch my PRs"}]},
                   {"role": "assistant", "content": "ok"}, {"role": "user", "content": notice}]
        self.start(reply("job"), history=history, message=notice)
        prompt = self.context.calls[0]["messages"][1]["content"]
        self.assertIn("User's request: watch my PRs", prompt)
        self.assertIn("make test", prompt)
        self.assertNotIn("hunter2", prompt)


class PromptTest(unittest.TestCase):
    def test_only_a_known_verdict_is_trusted(self):
        self.assertEqual(background_job.parse('```json\n{"verdict": "job"}\n```'), "job")
        for text in (None, "", "job", "{}", "}{", '{"verdict": "JOB!"}', '{"verdict": ["job"]}'):
            self.assertEqual(background_job.parse(text), "unclear", text)

    def test_secrets_are_masked_before_the_text_is_cut(self):
        secret = "sk-" + "a" * 40
        text = background_job.describe("x" * 990 + secret + "y" * 5000, secret, lambda t: t.replace(secret, "[masked]"))
        self.assertNotIn("sk-", text)
        self.assertLess(len(text), background_job.COMMAND_CHARS + background_job.REQUEST_CHARS + 100)

    def test_a_missing_request_is_stated(self):
        self.assertIn("(unknown)", background_job.describe("make", None, str))


if __name__ == "__main__":
    unittest.main()
