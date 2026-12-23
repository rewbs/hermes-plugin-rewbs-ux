// src/index.tsx
import * as sdk from "@hermes/plugin-sdk";

// src/sidebar.tsx
import { useEffect as useEffect2, useLayoutEffect, useState as useState2 } from "react";
const {
  AgentOrb,
  Button,
  Codicon,
  DropdownMenuCheckboxItem,
  DropdownMenuGroup,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  FadeScroll,
  SidebarSectionHeader,
  Tip,
  atom,
  computed,
  icons,
  useI18n,
  useKeybindHint,
  useValue: useValue2
} = sdk;

// src/model.mjs
var localSources = /* @__PURE__ */ new Set(["acp", "cli", "desktop", "gui", "local", "tui"]);
var lifetime = 3 * 24 * 60 * 60 * 1e3;
function group(row, now, waits = false) {
  if (!localSources.has(row.source)) return void 0;
  if (row.running && (row.state !== "background" || waits)) return "working";
  return row.state !== "needs-input" && row.lastActiveMs + lifetime <= now ? "earlier" : "active";
}
function nextExpiry(items) {
  let next = Infinity;
  for (const item of items) {
    if (item.state !== "needs-input") next = Math.min(next, item.lastActiveMs + lifetime);
  }
  return next;
}
var sidebarDeviceKey = (id) => `device:${id?.trim() || "local"}`;
function agentKey({ connectionId, profile }) {
  const id = connectionId?.trim();
  return JSON.stringify([!id || id === "local" ? null : id, profile.trim() || "default"]);
}
function includesOwner(selected, agent) {
  return !selected.length || selected.includes(sidebarDeviceKey(agent.connectionId)) || selected.includes(agentKey(agent));
}
function toggleOwner(selected, device, members, key) {
  const next = new Set(selected);
  if (key === device) {
    for (const member of members.keys()) {
      next.delete(member);
    }
  } else if (next.delete(device)) {
    for (const member of members.keys()) {
      next.add(member);
    }
  }
  if (!next.delete(key)) {
    next.add(key);
  }
  return [...next];
}

// src/jobs.ts
const { host } = sdk;
var pollMs = 1e4;
var retryMs = 6e4;
var chatKey = (row) => JSON.stringify([row.connectionId, row.profile, row.sessionId]);
function waitingChats(onChange) {
  let waiting = /* @__PURE__ */ new Set();
  const retryAt = /* @__PURE__ */ new Map();
  async function ask(rows) {
    const { connectionId, profile } = rows[0];
    const owner = JSON.stringify([connectionId, profile]);
    if ((retryAt.get(owner) ?? 0) > Date.now()) return [];
    try {
      const route = { connectionId: connectionId || "local", mode: connectionId ? "remote" : "local", profile, targetProfile: profile };
      const { chats } = await host.requestProfile(route, "plugin.hermes-workflow.jobs");
      return rows.filter((row) => chats.includes(row.sessionId)).map(chatKey);
    } catch {
      retryAt.set(owner, Date.now() + retryMs);
      return [];
    }
  }
  return {
    has: (row) => waiting.has(chatKey(row)),
    /** Keep the answer fresh for the chats that only have a script running. Returns a stop function. */
    watch(rows) {
      let stopped = false;
      const owners = /* @__PURE__ */ new Map();
      for (const row of rows) {
        const owner = JSON.stringify([row.connectionId, row.profile]);
        owners.set(owner, [...owners.get(owner) ?? [], row]);
      }
      const poll = async () => {
        const next = new Set((await Promise.all([...owners.values()].map(ask))).flat());
        if (stopped || next.size === waiting.size && [...next].every((key) => waiting.has(key))) return;
        waiting = next;
        onChange();
      };
      void poll();
      const timer = setInterval(poll, pollMs);
      return () => {
        stopped = true;
        clearInterval(timer);
      };
    }
  };
}

// src/copy.mjs
var copy = {
  en: {
    active: "Your turn",
    done: "Mark done (archive)",
    earlier: "Earlier",
    empty: "You\u2019re all caught up",
    owners: "Devices and agents",
    toggle: "Your turn and Working sections",
    undo: "Undo"
  },
  fr: {
    active: "\xC0 vous",
    done: "Marquer comme termin\xE9 (archiver)",
    earlier: "Plus t\xF4t",
    empty: "Vous \xEAtes \xE0 jour",
    owners: "Appareils et agents",
    toggle: "Sections \xC0 vous et En cours",
    undo: "Annuler"
  },
  de: {
    active: "Du bist dran",
    done: "Als erledigt markieren (archivieren)",
    earlier: "Fr\xFCher",
    empty: "Alles erledigt",
    owners: "Ger\xE4te und Agenten",
    toggle: "Bereiche \u201EDu bist dran\u201C und \u201EIn Arbeit\u201C",
    undo: "R\xFCckg\xE4ngig"
  },
  es: {
    active: "Tu turno",
    done: "Marcar como terminado (archivar)",
    earlier: "Anteriores",
    empty: "Est\xE1s al d\xEDa",
    owners: "Dispositivos y agentes",
    toggle: "Secciones Tu turno y Trabajando",
    undo: "Deshacer"
  },
  zh: {
    active: "\u8F6E\u5230\u4F60\u4E86",
    done: "\u6807\u4E3A\u5B8C\u6210\uFF08\u5F52\u6863\uFF09",
    earlier: "\u66F4\u65E9",
    empty: "\u5DF2\u5168\u90E8\u5904\u7406",
    owners: "\u8BBE\u5907\u548C\u667A\u80FD\u4F53",
    toggle: "\u8F6E\u5230\u4F60\u4E86\u4E0E\u8FD0\u884C\u4E2D\u5206\u533A",
    undo: "\u64A4\u9500"
  },
  "zh-hant": {
    active: "\u8F2A\u5230\u4F60\u4E86",
    done: "\u6A19\u8A18\u70BA\u5B8C\u6210\uFF08\u5C01\u5B58\uFF09",
    earlier: "\u66F4\u65E9",
    empty: "\u5DF2\u5168\u90E8\u8655\u7406",
    owners: "\u88DD\u7F6E\u8207\u4EE3\u7406\u7A0B\u5F0F",
    toggle: "\u8F2A\u5230\u4F60\u4E86\u8207\u904B\u4F5C\u4E2D\u5206\u5340",
    undo: "\u5FA9\u539F"
  },
  ja: {
    active: "\u3042\u306A\u305F\u306E\u756A",
    done: "\u5B8C\u4E86\u306B\u3059\u308B\uFF08\u30A2\u30FC\u30AB\u30A4\u30D6\uFF09",
    earlier: "\u4EE5\u524D",
    empty: "\u3059\u3079\u3066\u5BFE\u5FDC\u6E08\u307F\u3067\u3059",
    owners: "\u30C7\u30D0\u30A4\u30B9\u3068\u30A8\u30FC\u30B8\u30A7\u30F3\u30C8",
    toggle: "\u300C\u3042\u306A\u305F\u306E\u756A\u300D\u3068\u300C\u5B9F\u884C\u4E2D\u300D\u306E\u30BB\u30AF\u30B7\u30E7\u30F3",
    undo: "\u5143\u306B\u623B\u3059"
  },
  ru: {
    active: "\u0412\u0430\u0448 \u0445\u043E\u0434",
    done: "\u041E\u0442\u043C\u0435\u0442\u0438\u0442\u044C \u043A\u0430\u043A \u0437\u0430\u0432\u0435\u0440\u0448\u0451\u043D\u043D\u044B\u0439 (\u0430\u0440\u0445\u0438\u0432\u0438\u0440\u043E\u0432\u0430\u0442\u044C)",
    earlier: "\u0420\u0430\u043D\u0435\u0435",
    empty: "\u0412\u0441\u0451 \u0433\u043E\u0442\u043E\u0432\u043E",
    owners: "\u0423\u0441\u0442\u0440\u043E\u0439\u0441\u0442\u0432\u0430 \u0438 \u0430\u0433\u0435\u043D\u0442\u044B",
    toggle: "\u0420\u0430\u0437\u0434\u0435\u043B\u044B \xAB\u0412\u0430\u0448 \u0445\u043E\u0434\xBB \u0438 \xAB\u0412 \u0440\u0430\u0431\u043E\u0442\u0435\xBB",
    undo: "\u041E\u0442\u043C\u0435\u043D\u0438\u0442\u044C"
  },
  ar: {
    active: "\u062F\u0648\u0631\u0643",
    done: "\u062A\u062D\u062F\u064A\u062F \u0643\u0645\u0643\u062A\u0645\u0644\u0629 (\u0623\u0631\u0634\u0641\u0629)",
    earlier: "\u0633\u0627\u0628\u0642\u064B\u0627",
    empty: "\u0623\u0646\u062A \u0639\u0644\u0649 \u0627\u0637\u0651\u0644\u0627\u0639 \u0628\u0643\u0644 \u062C\u062F\u064A\u062F",
    owners: "\u0627\u0644\u0623\u062C\u0647\u0632\u0629 \u0648\u0627\u0644\u0648\u0643\u0644\u0627\u0621",
    toggle: "\u0642\u0633\u0645\u0627 \u062F\u0648\u0631\u0643 \u0648\u0642\u064A\u062F \u0627\u0644\u0639\u0645\u0644",
    undo: "\u062A\u0631\u0627\u062C\u0639"
  }
};
var noProject = {
  en: "(no project)",
  fr: "(aucun projet)",
  de: "(kein Projekt)",
  es: "(sin proyecto)",
  ja: "\uFF08\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8\u306A\u3057\uFF09",
  zh: "\uFF08\u65E0\u9879\u76EE\uFF09",
  "zh-hant": "\uFF08\u7121\u5C08\u6848\uFF09",
  ru: "(\u0431\u0435\u0437 \u043F\u0440\u043E\u0435\u043A\u0442\u0430)",
  ar: "(\u0628\u0644\u0627 \u0645\u0634\u0631\u0648\u0639)"
};
var follow = {
  en: {
    pending: "Pending",
    applied: "In context",
    group: "Follow-up actions",
    steer: "Steer",
    queue: "Queue",
    aside: "Ask aside",
    interrupt: "Redirect",
    queueHint: "Send after this run finishes",
    interruptHint: "Interrupt the current run and apply your correction now"
  },
  ar: {
    group: "\u0625\u062C\u0631\u0627\u0621\u0627\u062A \u0627\u0644\u0645\u062A\u0627\u0628\u0639\u0629",
    steer: "\u062A\u0648\u062C\u064A\u0647",
    queue: "\u0625\u0636\u0627\u0641\u0629 \u0644\u0644\u0637\u0627\u0628\u0648\u0631",
    aside: "\u0633\u0624\u0627\u0644 \u062C\u0627\u0646\u0628\u064A",
    interrupt: "\u062A\u063A\u064A\u064A\u0631 \u0627\u0644\u0645\u0633\u0627\u0631",
    pending: "\u0642\u064A\u062F \u0627\u0644\u0627\u0646\u062A\u0638\u0627\u0631",
    applied: "\u0641\u064A \u0627\u0644\u0633\u064A\u0627\u0642",
    queueHint: "\u0625\u0631\u0633\u0627\u0644 \u0628\u0639\u062F \u0627\u0646\u062A\u0647\u0627\u0621 \u0627\u0644\u062A\u0634\u063A\u064A\u0644 \u0627\u0644\u062D\u0627\u0644\u064A",
    interruptHint: "\u0645\u0642\u0627\u0637\u0639\u0629 \u0627\u0644\u062A\u0634\u063A\u064A\u0644 \u0627\u0644\u062D\u0627\u0644\u064A \u0648\u062A\u0637\u0628\u064A\u0642 \u0627\u0644\u062A\u0635\u062D\u064A\u062D \u0627\u0644\u0622\u0646"
  },
  de: {
    group: "Folgeaktionen",
    steer: "Steuern",
    queue: "Einreihen",
    aside: "Nebenfrage",
    interrupt: "Umlenken",
    pending: "Ausstehend",
    applied: "Im Kontext",
    queueHint: "Nach dem aktuellen Lauf senden",
    interruptHint: "Den aktuellen Lauf unterbrechen und die Korrektur sofort anwenden"
  },
  es: {
    group: "Acciones de seguimiento",
    steer: "Guiar",
    queue: "Encolar",
    aside: "Pregunta aparte",
    interrupt: "Redirigir",
    pending: "Pendiente",
    applied: "En contexto",
    queueHint: "Enviar cuando termine esta ejecuci\xF3n",
    interruptHint: "Interrumpir la ejecuci\xF3n actual y aplicar la correcci\xF3n ahora"
  },
  fr: {
    group: "Actions de suivi",
    steer: "Guider",
    queue: "Mettre en file",
    aside: "En apart\xE9",
    interrupt: "Rediriger",
    pending: "En attente",
    applied: "Dans le contexte",
    queueHint: "Envoyer \xE0 la fin de cette ex\xE9cution",
    interruptHint: "Interrompre l\u2019ex\xE9cution et appliquer la correction maintenant"
  },
  ja: {
    group: "\u8FFD\u52A0\u306E\u64CD\u4F5C",
    steer: "\u6307\u793A\u3092\u8FFD\u52A0",
    queue: "\u4E88\u7D04",
    aside: "\u5225\u306E\u8CEA\u554F",
    interrupt: "\u65B9\u5411\u8EE2\u63DB",
    pending: "\u4FDD\u7559\u4E2D",
    applied: "\u30B3\u30F3\u30C6\u30AD\u30B9\u30C8\u306B\u8FFD\u52A0\u6E08\u307F",
    queueHint: "\u73FE\u5728\u306E\u5B9F\u884C\u304C\u7D42\u308F\u3063\u305F\u3089\u9001\u4FE1",
    interruptHint: "\u73FE\u5728\u306E\u5B9F\u884C\u3092\u4E2D\u65AD\u3057\u3066\u3001\u3059\u3050\u306B\u4FEE\u6B63\u3092\u53CD\u6620"
  },
  ru: {
    group: "\u0414\u0435\u0439\u0441\u0442\u0432\u0438\u044F \u0432\u043E \u0432\u0440\u0435\u043C\u044F \u0440\u0430\u0431\u043E\u0442\u044B",
    steer: "\u041D\u0430\u043F\u0440\u0430\u0432\u0438\u0442\u044C",
    queue: "\u0412 \u043E\u0447\u0435\u0440\u0435\u0434\u044C",
    aside: "\u0421\u043F\u0440\u043E\u0441\u0438\u0442\u044C \u043E\u0442\u0434\u0435\u043B\u044C\u043D\u043E",
    interrupt: "\u041F\u0435\u0440\u0435\u043D\u0430\u043F\u0440\u0430\u0432\u0438\u0442\u044C",
    pending: "\u041E\u0436\u0438\u0434\u0430\u0435\u0442",
    applied: "\u0412 \u043A\u043E\u043D\u0442\u0435\u043A\u0441\u0442\u0435",
    queueHint: "\u041E\u0442\u043F\u0440\u0430\u0432\u0438\u0442\u044C \u043F\u043E\u0441\u043B\u0435 \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u0438\u044F \u0442\u0435\u043A\u0443\u0449\u0435\u0439 \u0437\u0430\u0434\u0430\u0447\u0438",
    interruptHint: "\u041F\u0440\u0435\u0440\u0432\u0430\u0442\u044C \u0442\u0435\u043A\u0443\u0449\u0443\u044E \u0437\u0430\u0434\u0430\u0447\u0443 \u0438 \u0441\u0440\u0430\u0437\u0443 \u043F\u0440\u0438\u043C\u0435\u043D\u0438\u0442\u044C \u0438\u0441\u043F\u0440\u0430\u0432\u043B\u0435\u043D\u0438\u0435"
  },
  zh: {
    group: "\u540E\u7EED\u64CD\u4F5C",
    steer: "\u5F15\u5BFC",
    queue: "\u6392\u961F",
    aside: "\u987A\u4FBF\u95EE",
    interrupt: "\u91CD\u5B9A\u5411",
    pending: "\u5F85\u5904\u7406",
    applied: "\u5DF2\u52A0\u5165\u4E0A\u4E0B\u6587",
    queueHint: "\u5F53\u524D\u8FD0\u884C\u7ED3\u675F\u540E\u53D1\u9001",
    interruptHint: "\u4E2D\u65AD\u5F53\u524D\u8FD0\u884C\u5E76\u7ACB\u5373\u5E94\u7528\u4F60\u7684\u66F4\u6B63"
  },
  "zh-hant": {
    group: "\u5F8C\u7E8C\u64CD\u4F5C",
    steer: "\u5F15\u5C0E",
    queue: "\u6392\u968A",
    aside: "\u9806\u4FBF\u554F",
    interrupt: "\u91CD\u65B0\u5C0E\u5411",
    pending: "\u7B49\u5F85\u4E2D",
    applied: "\u5DF2\u52A0\u5165\u4E0A\u4E0B\u6587",
    queueHint: "\u76EE\u524D\u57F7\u884C\u7D50\u675F\u5F8C\u50B3\u9001",
    interruptHint: "\u4E2D\u65B7\u76EE\u524D\u57F7\u884C\u4E26\u7ACB\u5373\u5957\u7528\u4F60\u7684\u4FEE\u6B63"
  }
};
var newChat = {
  en: { agent: "Agent", project: "Project" },
  fr: { agent: "Agent", project: "Projet" },
  de: { agent: "Agent", project: "Projekt" },
  es: { agent: "Agente", project: "Proyecto" },
  ja: { agent: "\u30A8\u30FC\u30B8\u30A7\u30F3\u30C8", project: "\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8" },
  zh: { agent: "\u667A\u80FD\u4F53", project: "\u9879\u76EE" },
  "zh-hant": { agent: "\u4EE3\u7406\u7A0B\u5F0F", project: "\u5C08\u6848" },
  ru: { agent: "\u0410\u0433\u0435\u043D\u0442", project: "\u041F\u0440\u043E\u0435\u043A\u0442" },
  ar: { agent: "\u0627\u0644\u0648\u0643\u064A\u0644", project: "\u0627\u0644\u0645\u0634\u0631\u0648\u0639" }
};
function words(locale) {
  const key = locale === "zhhant" ? "zh-hant" : locale;
  return {
    ...copy[key] || copy.en,
    noProject: noProject[key] || noProject.en,
    follow: follow[key] || follow.en,
    newChat: newChat[key] || newChat.en
  };
}

// src/split.tsx
import { useEffect, useRef, useState } from "react";
const { useValue } = sdk;
import { jsx, jsxs } from "react/jsx-runtime";
var clamp = (percent) => Math.max(10, Math.min(90, Math.round(percent)));
function ChatSplit({ children, label, top, split, ratio }) {
  const saved = useValue(ratio);
  const [preview, setPreview] = useState(null);
  const drag = useRef(null);
  const percent = preview ?? saved;
  const cancel = () => {
    drag.current = null;
    setPreview(null);
  };
  useEffect(() => {
    if (!split) {
      cancel();
    }
  }, [split]);
  return /* @__PURE__ */ jsxs(
    "div",
    {
      className: "workflow-chat-split",
      "data-split": split,
      style: { "--workflow-top": `${percent}fr`, "--workflow-bottom": `${100 - percent}fr` },
      children: [
        top,
        split && /* @__PURE__ */ jsx(
          "div",
          {
            "aria-label": label,
            "aria-orientation": "horizontal",
            "aria-valuemax": 90,
            "aria-valuemin": 10,
            "aria-valuenow": percent,
            "aria-valuetext": `${percent}%`,
            className: "workflow-chat-divider",
            onDoubleClick: () => ratio.set(50),
            onKeyDown: (event) => {
              const steps = { ArrowDown: saved + 5, ArrowUp: saved - 5, End: 90, Home: 10, Delete: 50 };
              if (Object.hasOwn(steps, event.key)) {
                event.preventDefault();
                event.stopPropagation();
                ratio.set(clamp(steps[event.key]));
              }
            },
            onLostPointerCapture: cancel,
            onPointerCancel: cancel,
            onPointerDown: (event) => {
              if (event.button !== 0 || drag.current) {
                return;
              }
              const handle = event.currentTarget;
              const { top: top2, height } = handle.parentElement.getBoundingClientRect();
              const bar = handle.getBoundingClientRect();
              handle.setPointerCapture(event.pointerId);
              drag.current = { id: event.pointerId, top: top2 + event.clientY - bar.top, height: height - bar.height };
            },
            onPointerMove: (event) => {
              const start = drag.current;
              if (start && start.id === event.pointerId && start.height > 0) {
                setPreview(clamp((event.clientY - start.top) / start.height * 100));
              }
            },
            onPointerUp: (event) => {
              if (drag.current?.id === event.pointerId) {
                ratio.set(percent);
                cancel();
              }
            },
            role: "separator",
            tabIndex: 0
          }
        ),
        children
      ]
    }
  );
}

// src/style.css
var style_default = ".workflow-chat-split {\n  display: contents;\n}\n\n/* The chat lists take all remaining height. Keep the lower sections independently\n   scrollable, with an outer scroll only when even the headers won't fit. */\n.portal-sidebar-sections[data-custom-layout='true'] {\n  /* Leave room for the disclosure and one complete two-line row, even at the split limits. */\n  --workflow-caption: calc(var(--portal-sidebar-label-top) + var(--portal-sidebar-label-line) + var(--portal-sidebar-label-bottom));\n  --workflow-section-min: calc(var(--workflow-caption) + 3.375rem - 2 * var(--portal-row-trim, 0px));\n  --workflow-divider: 1rem;\n  --workflow-split-min: calc(2 * var(--workflow-section-min) + var(--workflow-divider));\n  overflow-y: auto;\n  padding-inline: var(--portal-sidebar-machine-pad);\n  margin-inline: calc(-1 * var(--portal-sidebar-machine-pad));\n}\n\n.portal-sidebar-sections[data-custom-layout='true'] .workflow-chat-split {\n  display: flex;\n  flex: 1 0 auto;\n  min-width: 0;\n  flex-direction: column;\n  gap: var(--portal-sidebar-section-gap);\n}\n\n.portal-sidebar-sections[data-custom-layout='true'] .workflow-chat-split > .portal-section[data-open='true'] {\n  flex: 1 0 0;\n  min-height: var(--workflow-section-min);\n  max-height: none;\n}\n\n.portal-sidebar-sections[data-custom-layout='true'] .workflow-chat-split[data-split='true'] {\n  display: grid;\n  grid-template-columns: minmax(0, 1fr);\n  grid-template-rows: minmax(var(--workflow-section-min), var(--workflow-top))\n    var(--workflow-divider) minmax(var(--workflow-bottom-min), var(--workflow-bottom));\n  --workflow-bottom-min: var(--workflow-section-min);\n  flex-basis: calc(var(--workflow-section-min) + var(--workflow-divider) + var(--workflow-bottom-min));\n  min-height: 0;\n  gap: 0;\n}\n\n.portal-sidebar-sections[data-custom-layout='true'] .workflow-chat-split[data-split='true']:has(> [data-split='true']) {\n  --workflow-bottom-min: var(--workflow-split-min);\n}\n\n.portal-sidebar-sections[data-custom-layout='true'] .workflow-chat-split[data-split='true']:has([data-slot='working-section'][data-open='false']) {\n  --workflow-bottom-min: calc(var(--workflow-section-min) + var(--portal-sidebar-section-gap) + var(--workflow-caption));\n}\n\n.portal-sidebar-sections[data-custom-layout='true'] .portal-section[data-open='false'] {\n  flex: none;\n}\n\n.portal-sidebar-sections[data-custom-layout='true'] > .portal-section[data-open='true'] {\n  flex: 0 1 auto;\n  min-height: var(--workflow-section-min);\n  max-height: 18%;\n}\n\n/* The sticky machine heading must leave one agent reachable below it. Card geometry\n   follows Sidebar view, which is independent of the list spacing preference. */\n.portal-sidebar-sections[data-custom-layout='true'] > .portal-section[data-slot='agent-section'][data-open='true'] {\n  min-height: calc(var(--workflow-caption) + var(--portal-sidebar-machine-head) +\n    2 * var(--portal-sidebar-machine-pad) + var(--portal-sidebar-agent-avatar) +\n    2 * var(--portal-sidebar-agent-pad-block) + 0.5rem);\n  flex-basis: 25%;\n  max-height: 25%;\n}\n\n.workflow-chat-divider {\n  display: grid;\n  flex: none;\n  height: var(--workflow-divider);\n  place-items: center;\n  cursor: row-resize;\n  touch-action: none;\n  user-select: none;\n}\n\n.workflow-chat-divider::after {\n  width: 2.5rem;\n  height: 0.1875rem;\n  border-radius: var(--portal-radius-control);\n  background: var(--portal-sidebar-label);\n  opacity: 0.45;\n  content: '';\n}\n\n.workflow-chat-divider:is(:hover, :focus-visible, :active)::after {\n  background: var(--portal-text-brand);\n  opacity: 1;\n}\n";

// src/detail.css
var detail_default = ".workflow-session-project {\n  display: inline-flex;\n  min-width: 0;\n  min-height: calc(1.125rem - var(--portal-row-trim, 0px) / 2);\n  align-items: center;\n  gap: 0.25rem;\n  padding-inline: 0.3125rem 0.375rem;\n  border-radius: var(--portal-radius-control);\n  background: color-mix(in srgb, var(--portal-project-color, transparent) 14%, transparent);\n  color: var(--portal-sidebar-meta);\n  font-size: var(--portal-type-micro-size);\n  font-weight: var(--portal-weight-medium);\n  line-height: 1;\n}\n\n.workflow-session-project .portal-project-icon {\n  color: var(--portal-project-color, var(--portal-text-secondary));\n}\n\n/* No project: a dashed square where the project's icon would be. */\n.workflow-session-project-none {\n  flex-shrink: 0;\n  width: 0.6875rem;\n  height: 0.6875rem;\n  border: 1px dashed currentColor;\n  border-radius: var(--portal-radius-chip);\n}\n\n.workflow-session-project-name {\n  min-width: 0;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n\n.workflow-session-agent {\n  display: inline-flex;\n  flex-shrink: 0;\n  align-items: center;\n  gap: 0.25rem;\n  margin-inline-start: auto;\n  color: var(--portal-sidebar-meta);\n  font-size: var(--portal-type-micro-size);\n}\n";

// src/sidebar.tsx
import { Fragment, jsx as jsx2, jsxs as jsxs2 } from "react/jsx-runtime";
var keepOpen = (event) => event.preventDefault();
var toggle = (store) => store.set(!store.get());
var workingExitMs = 3e3;
function OwnerFilter({ agents, owners }) {
  const { t } = useI18n();
  const copy2 = words(useI18n().locale);
  const selected = new Set(useValue2(owners));
  const devices = /* @__PURE__ */ new Map();
  if (agents.length < 2 && !selected.size) {
    return null;
  }
  for (const agent of agents) {
    const device = sidebarDeviceKey(agent.connectionId);
    const group2 = devices.get(device) ?? { label: agent.gateway, members: /* @__PURE__ */ new Map() };
    group2.members.set(agentKey(agent), agent.label);
    devices.set(device, group2);
  }
  return /* @__PURE__ */ jsxs2(Fragment, { children: [
    /* @__PURE__ */ jsxs2(DropdownMenuSub, { children: [
      /* @__PURE__ */ jsxs2(DropdownMenuSubTrigger, { children: [
        /* @__PURE__ */ jsx2(Codicon, { "aria-hidden": true, name: "device-desktop", size: "0.8125rem" }),
        copy2.owners
      ] }),
      /* @__PURE__ */ jsxs2(DropdownMenuSubContent, { className: "min-w-52 max-w-80", children: [
        /* @__PURE__ */ jsx2(
          DropdownMenuCheckboxItem,
          {
            checked: !selected.size,
            onCheckedChange: () => owners.set([]),
            onSelect: keepOpen,
            children: t.commandCenter.allAgents
          }
        ),
        [...devices].map(([device, { label, members }]) => /* @__PURE__ */ jsxs2(DropdownMenuGroup, { children: [
          /* @__PURE__ */ jsx2(DropdownMenuSeparator, {}),
          /* @__PURE__ */ jsx2(
            DropdownMenuCheckboxItem,
            {
              checked: selected.has(device),
              className: "font-medium",
              onCheckedChange: () => owners.set(toggleOwner(owners.get(), device, members, device)),
              onSelect: keepOpen,
              children: /* @__PURE__ */ jsx2("span", { className: "truncate", children: label })
            }
          ),
          [...members].map(([key, name]) => /* @__PURE__ */ jsx2(
            DropdownMenuCheckboxItem,
            {
              "aria-label": `${name} \xB7 ${label}`,
              checked: selected.has(device) || selected.has(key),
              onCheckedChange: () => owners.set(toggleOwner(owners.get(), device, members, key)),
              onSelect: keepOpen,
              children: /* @__PURE__ */ jsx2("span", { className: "ms-4 truncate", children: name })
            },
            key
          ))
        ] }, device))
      ] })
    ] }),
    /* @__PURE__ */ jsx2(DropdownMenuSeparator, {})
  ] });
}
function Detail({ agent, project }) {
  const { t } = useI18n();
  const projectsCopy = words(useI18n().locale);
  const name = [agent.label, agent.gateway].filter(Boolean).join(" \xB7 ");
  const projectName = project?.name ?? projectsCopy.noProject;
  const tag = Array.from(agent.label.replace(/[^\p{L}\p{N}]/gu, "")).slice(0, 3).join("").toLocaleUpperCase();
  return /* @__PURE__ */ jsxs2(Fragment, { children: [
    /* @__PURE__ */ jsxs2(
      "span",
      {
        className: "workflow-session-project",
        style: { "--portal-project-color": project?.color ?? void 0 },
        children: [
          project ? /* @__PURE__ */ jsx2(Codicon, { "aria-hidden": true, className: "portal-project-icon", name: project.icon || "folder", size: "0.75rem" }) : /* @__PURE__ */ jsx2("span", { "aria-hidden": true, className: "workflow-session-project-none" }),
          /* @__PURE__ */ jsx2(Tip, { label: projectName, placement: "row", children: /* @__PURE__ */ jsx2("span", { className: "workflow-session-project-name", children: projectName }) })
        ]
      }
    ),
    /* @__PURE__ */ jsx2(Tip, { label: name, placement: "row", children: /* @__PURE__ */ jsxs2("span", { "aria-label": `${t.simplifiedAgents.agents}: ${name}`, className: "workflow-session-agent", children: [
      /* @__PURE__ */ jsx2(AgentOrb, { connectionId: agent.connectionId, profile: agent.profile, size: 14 }),
      /* @__PURE__ */ jsx2("span", { "aria-hidden": true, children: tag || "\xB7" })
    ] }) })
  ] });
}
function Done({ archive, className, section, title }) {
  const { done } = words(useI18n().locale);
  const shortcut = useKeybindHint("session.archive");
  if (section !== "active" && section !== "earlier") return null;
  return /* @__PURE__ */ jsx2(Tip, { label: [done, shortcut].filter(Boolean).join("  "), placement: "row", children: /* @__PURE__ */ jsx2(Button, { className, "aria-label": `${done}: ${title}`, onClick: archive, size: "icon-xs", variant: "ghost", children: /* @__PURE__ */ jsx2(icons.Check, { "aria-hidden": true }) }) });
}
function Section({ label, name, store, bucket, backlog, empty }) {
  const open = useValue2(store);
  const [expanded, setExpanded] = useState2(false);
  const copy2 = words(useI18n().locale);
  const count = (bucket?.items.length || 0) + (backlog?.items.length || 0);
  if (!count) return empty ? /* @__PURE__ */ jsx2("p", { className: "portal-sidebar-empty", role: "status", children: copy2.empty }) : null;
  return /* @__PURE__ */ jsxs2("section", { className: "portal-section", "data-slot": `${name}-section`, "data-open": open, "aria-label": label, children: [
    /* @__PURE__ */ jsx2(SidebarSectionHeader, { count: open ? void 0 : count, label, onToggle: () => toggle(store), open }),
    open && /* @__PURE__ */ jsxs2(FadeScroll, { className: "portal-section-scroll", maxHeight: "none", children: [
      bucket?.rows,
      backlog && /* @__PURE__ */ jsxs2(Fragment, { children: [
        /* @__PURE__ */ jsx2(SidebarSectionHeader, { count: backlog.items.length, label: copy2.earlier, onToggle: () => setExpanded(!expanded), open: expanded }),
        expanded && backlog.rows
      ] })
    ] })
  ] });
}
function preference(ctx, key, fallback) {
  let seed = ctx.storage.get(key, null);
  if (seed === null) {
    try {
      seed = JSON.parse(localStorage.getItem(`hermes.desktop.portalSidebar.${key}.global.v1`) || "null");
    } catch {
      seed = null;
    }
  }
  const valid = Array.isArray(fallback) ? Array.isArray(seed) && seed.every((x) => typeof x === "string") : typeof fallback === "number" ? Number.isFinite(seed) && seed >= 10 && seed <= 90 : typeof seed === "boolean";
  const store = atom(valid ? seed : fallback);
  ctx.storage.set(key, store.get());
  ctx.onDispose(store.listen((value) => ctx.storage.set(key, value)));
  return store;
}
function ownerSummary(selected, { agents, locale }) {
  const labels = /* @__PURE__ */ new Map();
  for (const agent of agents) {
    labels.set(sidebarDeviceKey(agent.connectionId), agent.gateway);
    labels.set(agentKey(agent), [agent.label, agent.gateway].filter(Boolean).join(" \xB7 "));
  }
  const fallback = words(locale).owners;
  return selected.map((key) => labels.get(key) || fallback).join(", ");
}
function sidebar(ctx, onOwnerChange) {
  const style = document.createElement("style");
  style.textContent = detail_default;
  document.head.append(style);
  ctx.onDispose(() => style.remove());
  const enabled = preference(ctx, "attentionSections", false);
  const owners = preference(ctx, "ownerFilter", []);
  const agents = preference(ctx, "agentsOpen", true);
  const active = preference(ctx, "activeOpen", true);
  const working = preference(ctx, "workingOpen", true);
  const pinnedRatio = preference(ctx, "pinnedPercent", 50);
  const activeRatio = preference(ctx, "activePercent", 50);
  const clock = atom(0);
  let workingUntil = /* @__PURE__ */ new Map();
  const waiting = waitingChats(() => clock.set(Date.now()));
  if (onOwnerChange) {
    ctx.onDispose(onOwnerChange((from, to) => {
      const selected = owners.get();
      const oldKey = agentKey(from);
      if (!selected.includes(oldKey)) return;
      if (!to) {
        owners.set(selected.filter((key) => key !== oldKey));
        return;
      }
      const newKey = agentKey(to);
      owners.set([...new Set(selected.map((key) => key === oldKey ? newKey : key))]);
    }));
  }
  function Filters({ agents: agents2 }) {
    const on = useValue2(enabled);
    const copy2 = words(useI18n().locale);
    return /* @__PURE__ */ jsxs2(Fragment, { children: [
      /* @__PURE__ */ jsx2(DropdownMenuSeparator, {}),
      /* @__PURE__ */ jsx2(OwnerFilter, { agents: agents2, owners }),
      /* @__PURE__ */ jsxs2(DropdownMenuCheckboxItem, { checked: on, onSelect: keepOpen, onCheckedChange: () => toggle(enabled), children: [
        /* @__PURE__ */ jsx2(Codicon, { name: "inbox", "aria-hidden": true, size: "0.8125rem" }),
        copy2.toggle
      ] })
    ] });
  }
  function Layout({ pinned, pinnedOpen, pinnedCount, sections, settled }) {
    const { t, locale } = useI18n();
    const copy2 = words(locale);
    const current = sections.get("active");
    const earlier = sections.get("earlier");
    const running = sections.get("working");
    const showActive = useValue2(active) && Boolean(current || earlier);
    const showWorking = useValue2(working) && Boolean(running);
    const expiry = nextExpiry(current?.items || []);
    useLayoutEffect(() => () => workingUntil.clear(), []);
    useLayoutEffect(() => {
      const now = Date.now();
      const next = /* @__PURE__ */ new Map();
      let wake = expiry;
      for (const row of running?.items ?? []) {
        const key = chatKey(row);
        if (group(row, now, waiting.has(row)) === "working") {
          next.set(key, Infinity);
          continue;
        }
        const until = Math.min(workingUntil.get(key) ?? now, now + workingExitMs);
        next.set(key, until);
        wake = Math.min(wake, until);
      }
      workingUntil = next;
      if (!Number.isFinite(wake)) return;
      const timeout = setTimeout(() => clock.set(Date.now()), Math.min(2147483647, Math.max(1, wake - now)));
      return () => clearTimeout(timeout);
    }, [expiry, running?.items]);
    const scripts = [...sections.values()].flatMap((section) => section.items).filter((row) => row.state === "background");
    const scriptKey = scripts.map(chatKey).sort().join();
    useEffect2(() => scriptKey ? waiting.watch(scripts) : void 0, [scriptKey]);
    return /* @__PURE__ */ jsxs2(Fragment, { children: [
      /* @__PURE__ */ jsx2("style", { children: style_default }),
      /* @__PURE__ */ jsx2(
        ChatSplit,
        {
          label: `${t.sidebar.pinned} / ${copy2.active}`,
          top: pinned,
          ratio: pinnedRatio,
          split: Boolean(pinnedCount && pinnedOpen && showActive),
          children: /* @__PURE__ */ jsx2(
            ChatSplit,
            {
              label: `${copy2.active} / ${t.sidebar.filter.working}`,
              ratio: activeRatio,
              split: showActive && showWorking,
              top: /* @__PURE__ */ jsx2(Section, { name: "active", label: copy2.active, store: active, bucket: current, backlog: earlier, empty: settled }),
              children: /* @__PURE__ */ jsx2(Section, { name: "working", label: t.sidebar.filter.working, store: working, bucket: running })
            }
          )
        }
      )
    ] });
  }
  return computed([enabled, owners, agents, clock], (on, selected, agentsOpen) => ({
    agentsOpen,
    toggleAgents: () => toggle(agents),
    renderFilter: Filters,
    includeOwner: selected.length ? (agent) => includesOwner(selected, agent) : void 0,
    // The first SDK build only accepts plain text, not a roster callback.
    filterLabel: !selected.length ? void 0 : onOwnerChange ? (props) => ownerSummary(selected, props) : words(document.documentElement.lang).owners,
    resetFilter: () => owners.set([]),
    group: on ? (row) => {
      const now = Date.now();
      const section = group(row, now, waiting.has(row));
      if (!workingUntil.size || !section || section === "working" || row.state === "needs-input") return section;
      return (workingUntil.get(chatKey(row)) ?? 0) > now ? "working" : section;
    } : void 0,
    render: Layout,
    renderAction: Done,
    renderDetail: Detail
  }));
}

// src/follow-ups.tsx
const { Button: Button2, Kbd, Tip: Tip2, icons: icons2, useI18n: useI18n2 } = sdk;
import { jsx as jsx3, jsxs as jsxs3 } from "react/jsx-runtime";
var { ArrowUpRight, CornerDownRight, Layers3, MessageQuestion } = icons2;
var actions = [
  ["steer", CornerDownRight, "var(--ui-green)"],
  ["queue", Layers3, "var(--ui-blue)"],
  ["aside", MessageQuestion, "var(--ui-purple)"],
  ["interrupt", ArrowUpRight, "var(--ui-orange)"]
];
function FollowUpActions({ available, enter, send, shortcuts }) {
  const { t, locale } = useI18n2();
  const copy2 = words(locale).follow;
  const hints = {
    steer: t.composer.commandDescs["/steer"],
    queue: copy2.queueHint,
    aside: t.composer.commandDescs["/btw"],
    interrupt: copy2.interruptHint
  };
  return /* @__PURE__ */ jsx3("div", { "aria-label": copy2.group, className: "flex flex-wrap items-center gap-1", role: "group", children: actions.map(([id, Icon, tone]) => {
    const enabled = available[id];
    const current = enter === id;
    const shortcut = shortcuts[id];
    return /* @__PURE__ */ jsx3(Tip2, { label: hints[id], placement: "control", children: /* @__PURE__ */ jsxs3(
      Button2,
      {
        "aria-current": current || void 0,
        "aria-description": hints[id],
        "aria-label": copy2[id],
        style: current && !enabled ? { opacity: 0.8 } : void 0,
        disabled: !enabled,
        onClick: () => send(id),
        onMouseDown: (event) => event.preventDefault(),
        size: "xs",
        type: "button",
        variant: current ? "chip" : "ghost",
        children: [
          /* @__PURE__ */ jsx3(Icon, { "aria-hidden": true, style: { color: tone } }),
          copy2[id],
          shortcut && /* @__PURE__ */ jsx3(Kbd, { size: "sm", variant: "ghost", dir: "ltr", children: shortcut }),
          id === "aside" && /* @__PURE__ */ jsx3("span", { className: "opacity-75", dir: "ltr", children: "/btw" })
        ]
      }
    ) }, id);
  }) });
}
var badges = {
  steer: [CornerDownRight, "var(--ui-green)"],
  redirect: [ArrowUpRight, "var(--ui-orange)"],
  mixed: [ArrowUpRight, "var(--ui-orange)"],
  queue: [Layers3, "var(--ui-blue)"],
  btw: [MessageQuestion, "var(--ui-purple)"]
};
function FollowUpBadge({ followUp: mode, applied, pending }) {
  const copy2 = words(useI18n2().locale).follow;
  if (!mode || !Object.hasOwn(badges, mode)) {
    return null;
  }
  const [Icon, tone] = badges[mode];
  const labels = {
    steer: copy2.steer,
    redirect: copy2.interrupt,
    mixed: `${copy2.steer} / ${copy2.interrupt}`,
    queue: copy2.queue,
    btw: copy2.aside
  };
  const status = applied ? copy2.applied : pending ? copy2.pending : null;
  return /* @__PURE__ */ jsxs3("div", { className: "mb-1 flex items-center gap-1 text-xs font-medium text-muted-foreground", "data-slot": "follow-up-badge", children: [
    /* @__PURE__ */ jsx3(Icon, { "aria-hidden": true, style: { color: tone }, size: 14 }),
    labels[mode],
    status && /* @__PURE__ */ jsxs3("span", { role: "status", children: [
      "\xB7 ",
      status
    ] })
  ] });
}

// src/new-chat.tsx
import { Fragment as Fragment2 } from "react";
const {
  AgentOrb: AgentOrb2,
  Button: Button3,
  Codicon: Codicon2,
  DropdownMenu,
  DropdownMenuCheckboxItem: DropdownMenuCheckboxItem2,
  DropdownMenuContent,
  DropdownMenuGroup: DropdownMenuGroup2,
  DropdownMenuSeparator: DropdownMenuSeparator2,
  DropdownMenuTrigger,
  icons: icons3,
  useI18n: useI18n3
} = sdk;
import { jsx as jsx4, jsxs as jsxs4 } from "react/jsx-runtime";
function Picker({ children, disabled, icon, label, value }) {
  return /* @__PURE__ */ jsxs4(DropdownMenu, { children: [
    /* @__PURE__ */ jsx4(DropdownMenuTrigger, { asChild: true, children: /* @__PURE__ */ jsxs4(
      Button3,
      {
        "aria-label": `${label}: ${value}`,
        className: "min-w-0 max-w-44 shrink gap-1.5 px-2 font-normal",
        disabled,
        size: "sm",
        type: "button",
        variant: "ghost",
        children: [
          icon,
          /* @__PURE__ */ jsx4("span", { className: "truncate", children: value }),
          /* @__PURE__ */ jsx4(icons3.ChevronDown, { "aria-hidden": true, className: "size-3 shrink-0 opacity-50" })
        ]
      }
    ) }),
    /* @__PURE__ */ jsx4(DropdownMenuContent, { align: "start", className: "max-h-80 min-w-52 max-w-80 overflow-y-auto", side: "top", children })
  ] });
}
var projectIcon = (project) => /* @__PURE__ */ jsx4(
  Codicon2,
  {
    "aria-hidden": true,
    className: "shrink-0",
    name: project?.icon || "folder",
    size: "0.875rem",
    style: { color: project?.color ?? void 0 }
  }
);
function NewChatDestination({ agents, agentId, move, pending, projectId }) {
  const { t, locale } = useI18n3();
  const copy2 = words(locale).newChat;
  const agent = agents.find((item) => item.id === agentId);
  const project = agent?.projects.find((item) => item.id === projectId);
  const machines = Map.groupBy(agents, (item) => item.gateway);
  const moveToAgent = (next) => {
    if (next.id !== agentId) move(next.id, next.projects.find((item) => item.id === projectId)?.id);
  };
  const moveToProject = (id) => {
    if (id !== (project?.id ?? null)) move(agentId, id);
  };
  if (!agent) return null;
  return /* @__PURE__ */ jsxs4("div", { className: "flex min-w-0 items-center", "data-slot": "workflow-new-chat", children: [
    agents.length > 1 && /* @__PURE__ */ jsx4(
      Picker,
      {
        disabled: pending,
        icon: /* @__PURE__ */ jsx4(AgentOrb2, { connectionId: agent.connectionId, profile: agent.profile, size: 16 }),
        label: copy2.agent,
        value: agent.label,
        children: [...machines].map(([gateway, members], index) => /* @__PURE__ */ jsxs4(Fragment2, { children: [
          index > 0 && /* @__PURE__ */ jsx4(DropdownMenuSeparator2, {}),
          /* @__PURE__ */ jsx4(DropdownMenuGroup2, { "aria-label": gateway, children: members.map((item) => /* @__PURE__ */ jsxs4(
            DropdownMenuCheckboxItem2,
            {
              checked: item.id === agentId,
              disabled: !item.available,
              onCheckedChange: () => moveToAgent(item),
              children: [
                /* @__PURE__ */ jsx4(AgentOrb2, { connectionId: item.connectionId, profile: item.profile, size: 16 }),
                /* @__PURE__ */ jsx4("span", { className: "truncate", children: item.label }),
                machines.size > 1 && item.label !== gateway && /* @__PURE__ */ jsx4("span", { className: "ms-auto shrink-0 ps-3 text-(--ui-text-tertiary)", children: gateway })
              ]
            },
            item.id
          )) })
        ] }, gateway))
      }
    ),
    agent.projects.length > 0 && /* @__PURE__ */ jsxs4(
      Picker,
      {
        disabled: pending,
        icon: projectIcon(project),
        label: copy2.project,
        value: project?.name ?? t.rightSidebar.noProjectTitle,
        children: [
          /* @__PURE__ */ jsx4(DropdownMenuCheckboxItem2, { checked: !project, onCheckedChange: () => moveToProject(null), children: t.rightSidebar.noProjectTitle }),
          /* @__PURE__ */ jsx4(DropdownMenuSeparator2, {}),
          agent.projects.map((item) => /* @__PURE__ */ jsxs4(
            DropdownMenuCheckboxItem2,
            {
              checked: item.id === projectId,
              onCheckedChange: () => moveToProject(item.id),
              children: [
                projectIcon(item),
                /* @__PURE__ */ jsx4("span", { className: "truncate", children: item.name })
              ]
            },
            item.id
          ))
        ]
      }
    )
  ] });
}

// src/index.tsx
var index_default = {
  id: "hermes-workflow",
  name: "Chat workflow",
  description: "An attention inbox across agents, project destinations, quick archive, and explicit follow-ups.",
  register(ctx) {
    if (!sdk.SIDEBAR_SESSIONS_AREA || !sdk.COMPOSER_AREAS?.followUp || !sdk.TRANSCRIPT_DELIVERY_AREA) return;
    ctx.registerMany([
      { id: "attention", area: sdk.SIDEBAR_SESSIONS_AREA, data: sidebar(ctx, sdk.onSidebarOwnerChange) },
      { id: "destinations", area: sdk.SIDEBAR_NEW_CHAT_AREA, data: { projects: true } },
      { id: "archive", area: sdk.SIDEBAR_ARCHIVE_AREA, data: { hover: true, undo: true, shortcut: "mod+shift+e" } },
      { id: "actions", area: sdk.COMPOSER_AREAS.followUp, data: { render: FollowUpActions, safeQueue: true } },
      { id: "delivery", area: sdk.TRANSCRIPT_DELIVERY_AREA, data: { render: FollowUpBadge } }
    ]);
    if (sdk.COMPOSER_AREAS.newChat) {
      ctx.register({ id: "new-chat", area: sdk.COMPOSER_AREAS.newChat, data: { render: NewChatDestination } });
    }
  }
};
export {
  index_default as default
};
