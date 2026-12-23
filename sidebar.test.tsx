// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { StableNavigateProvider } from "@/app/stable-navigate";
import { SidebarProvider } from "@/components/ui/sidebar";
import { RootTooltipProvider } from "@/components/ui/tooltip";
import { createClientSessionState } from "@/lib/chat-runtime";
import { DAY, SECOND } from "@/lib/time";
import {
  agentSidebarKey,
  dropAgentSidebarPreferences,
  migrateAgentSidebarPreferences,
} from "@/store/agent-sidebar-preferences";
import { $fleetRoster } from "@/store/fleet-roster";
import { $portalAgentProjects } from "@/store/portal-projects";
import { $profiles } from "@/store/profile";
import { $sessions, $sessionsLoading, setSelectedStoredSessionId } from "@/store/session";
import { $sessionStates, clearAllSessionStates } from "@/store/session-states";
import { $backgroundStatusBySession } from "@/store/composer-status";
import {
  COMPOSER_AREAS,
  type ComposerFollowUpContribution,
  type ComposerNewChatContribution,
} from "@/app/chat/composer/contrib";
import { registry } from "@/contrib/registry";
import { createPluginContext } from "@/contrib/plugin";
import { archiveShortcut } from "@/app/chat/sidebar/sidebar-actions";
import { host } from "@/sdk";
import plugin from "./plugin.js";
const disposers: Array<() => void> = [];
const ctx = createPluginContext(plugin.id, (fn) => disposers.push(fn));
const data = ctx.storage;
function loadWorkflow() {
  plugin.register(ctx);
}
const fallback = () => {};

import { stubMenuDomApis } from "@/test/jsdom";
import { makeSessionInfo } from "@/test/session-info";

vi.mock("@/plugins/hermes-bots/roster-actions", () => ({ openRosterBot: vi.fn(async () => true) }));
vi.mock("@/plugins/hermes-bots/create-dialog", () => ({ CreateGroupChatDialog: () => null }));
vi.mock("@/plugins/hermes-bots/i18n", async (original) =>
  (await import("@/test/bots-screen-mocks")).botsI18nMock(original),
);

import { PortalSidebar } from "@/app/chat/sidebar/portal/portal-sidebar";

const noop = () => undefined;
const onArchiveSession = vi.fn();
const onResumeSession = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  stubMenuDomApis();
  $profiles.set([{ is_default: true, name: "default" }] as typeof $profiles.value);
  $sessions.set([
    // What the shared gateway stores for desktop chats.
    makeSessionInfo({
      id: "idle",
      last_active: Date.now() / 1000,
      source: "local",
      title: "Idle plan",
    }),
    makeSessionInfo({ id: "asking", source: "gui", title: "Asking plan" }),
    makeSessionInfo({ id: "busy", source: "cli", title: "Busy plan" }),
    makeSessionInfo({ id: "pinned-busy", pinned: true, source: "desktop", title: "Pinned plan" }),
    makeSessionInfo({ id: "board", source: "kanban", title: "Board task" }),
  ]);
  $sessionStates.set({
    a: { ...createClientSessionState("asking"), busy: true, needsInput: true },
    b: { ...createClientSessionState("busy"), busy: true },
    p: { ...createClientSessionState("pinned-busy"), busy: true },
  });
});

afterEach(() => {
  cleanup();
  clearAllSessionStates();
  $backgroundStatusBySession.set({});
  setSelectedStoredSessionId(null);
  $portalAgentProjects.set({});
  $fleetRoster.set(null);
  $sessions.set([]);
  $sessionsLoading.set(true);
  disposers
    .splice(0)
    .reverse()
    .forEach((fn) => fn());
  window.localStorage.clear();
});

it("picks an unsent chat's agent and project, keeping a project the next agent shares", () => {
  loadWorkflow();
  const Destination = (registry.getArea(COMPOSER_AREAS.newChat)[0].data as ComposerNewChatContribution).render;
  const agent = { available: true, connectionId: "local", gateway: "Mac" };
  const shared = { id: "shared", name: "Shared" };
  const move = vi.fn();
  render(
    <Destination
      agentId="a"
      agents={[
        { ...agent, id: "a", label: "Ada", profile: "ada", projects: [shared, { id: "notes", name: "Notes" }] },
        { ...agent, id: "b", label: "Bob", profile: "bob", projects: [shared] },
        { ...agent, available: false, id: "c", label: "Cy", profile: "cy", projects: [] },
      ]}
      move={move}
      pending={false}
      projectId="shared"
    />,
  );
  const pick = (button: string, item: string) => {
    fireEvent.keyDown(screen.getByRole("button", { name: button }), { key: "Enter" });
    fireEvent.click(screen.getByRole("menuitemcheckbox", { name: item }));
  };

  pick("Agent: Ada", "Bob");
  pick("Project: Shared", "Notes");
  pick("Project: Shared", "No project");
  // Already there, and unreachable: neither moves the chat.
  pick("Agent: Ada", "Ada");
  pick("Agent: Ada", "Cy");
  expect(move.mock.calls).toEqual([
    ["b", "shared"],
    ["a", "notes"],
    ["a", null],
  ]);
});

it("uses the host keycap only for the shortcuts advertised by the busy composer", () => {
  loadWorkflow();
  const contribution = registry.getArea(COMPOSER_AREAS.followUp).find((c) => c.id.endsWith("actions"));
  const Actions = (contribution!.data as ComposerFollowUpContribution).render;
  const send = vi.fn();
  const { container } = render(
    <RootTooltipProvider>
      <Actions
        available={{ steer: false, queue: true, aside: false, interrupt: true }}
        enter="queue"
        shortcuts={{ steer: null, queue: "↵", aside: null, interrupt: null }}
        send={send}
      />
    </RootTooltipProvider>,
  );
  const keys = container.querySelectorAll('[data-slot="kbd"]');
  expect(keys).toHaveLength(1);
  expect(keys[0].textContent).toBe("↵");
  expect(keys[0].getAttribute("data-variant")).toBe("ghost");
  const button = keys[0].closest("button")!;
  expect(button.getAttribute("aria-current")).toBe("true");
  fireEvent.click(button);
  expect(send).toHaveBeenCalledWith("queue");
});

function renderSidebar(attention = true) {
  if (attention) data.set("attentionSections", true);
  loadWorkflow();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <StableNavigateProvider>
          <RootTooltipProvider>
            <SidebarProvider>
              <PortalSidebar
                currentView="chat"
                onArchiveSession={onArchiveSession}
                onBranchSession={noop}
                onDeleteSession={noop}
                onLoadMoreSessions={noop}
                onManageCronJob={noop}
                onNavigate={noop}
                onNewSessionInWorkspace={noop}
                onNewSessionSplit={noop}
                onResumeSession={onResumeSession}
                onRetrySessions={noop}
                onTriggerCronJob={async () => undefined}
              />
            </SidebarProvider>
          </RootTooltipProvider>
        </StableNavigateProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const titlesIn = (name: string) =>
  [...screen.getByRole("region", { name }).querySelectorAll('[data-slot="session-title"]')].map(
    (el) => el.textContent,
  );

it("stays off by default", () => {
  renderSidebar(false);

  expect(screen.queryByRole("region", { name: "Your turn" })).toBeNull();
  expect(screen.queryByRole("region", { name: "Working" })).toBeNull();
});

it.each([true, false])("leaves one Pinned divider and honors the native eye (grouped: %s)", grouped => {
  renderSidebar(grouped);
  const pins = screen.getByRole("region", { name: "Pinned" });
  const detail = () => pins.querySelector('[data-slot="session-subline"]');
  expect(Boolean(within(pins).queryByTestId("portal-pinned-resize"))).toBe(!grouped);
  expect(Boolean(screen.queryByRole("separator", { name: "Pinned / Your turn" }))).toBe(grouped);
  const eye = within(pins).getByTestId("portal-pinned-details-toggle");
  expect(detail()).toBeTruthy();
  fireEvent.click(eye);
  expect(detail()).toBeNull();
  expect(titlesIn("Pinned")).toEqual(["Pinned plan"]);
  if (grouped) expect(screen.getByRole("region", { name: "Working" }).querySelector('[data-slot="session-subline"]')).toBeTruthy();
  fireEvent.click(eye);
  expect(detail()).toBeTruthy();
});

// A chat waiting on an answer needs you, so it is Your turn, never Working; a pinned one keeps its
// place while it runs; a chat you did not start yourself stays under its agent.
it("moves your chats to Your turn, or to Working while a turn runs, and out of their agent", () => {
  renderSidebar();

  expect(titlesIn("Your turn").sort()).toEqual(["Asking plan", "Idle plan"]);
  expect(titlesIn("Working")).toEqual(["Busy plan"]);
  expect(titlesIn("Pinned")).toEqual(["Pinned plan"]);

  for (const title of ["Idle plan", "Busy plan", "Board task"]) {
    expect(screen.getAllByText(title)).toHaveLength(1);
  }

  expect(
    screen
      .getByText("Board task")
      .closest('[data-slot="active-section"], [data-slot="working-section"]'),
  ).toBeNull();

  const busy = screen.getByText("Busy plan").closest<HTMLElement>(".portal-session-row")!;
  fireEvent.mouseEnter(busy);
  expect(archiveShortcut(fallback, false)).not.toBe(fallback);
  act(() => {
    $sessionStates.set({
      ...$sessionStates.get(),
      b: { ...createClientSessionState("busy"), busy: true, needsInput: true },
    });
  });
  expect(archiveShortcut(fallback, false)).toBe(fallback);
  expect(titlesIn("Your turn")).toContain("Busy plan");
  expect(screen.queryByRole("region", { name: "Working" })).toBeNull();
  expect(screen.getAllByText("Busy plan")).toHaveLength(1);
});

it("keeps a focused chat in Working until three uninterrupted seconds of idle", () => {
  vi.useFakeTimers();
  try {
    const recent = { is_active: true, last_active: Date.now() / SECOND, message_count: 2 };
    $sessions.set($sessions.get().map((row) => (row.id === "busy" ? { ...row, ...recent } : row)));
    setSelectedStoredSessionId("busy");
    renderSidebar();
    const setBusy = (busy: boolean) => act(() => {
      $sessionStates.set({ ...$sessionStates.get(), b: { ...createClientSessionState("busy"), busy } });
    });
    expect(titlesIn("Working")).toEqual(["Busy plan"]);
    setBusy(false);
    expect(titlesIn("Working")).toEqual(["Busy plan"]);
    act(() => vi.advanceTimersByTime(2 * SECOND));
    setBusy(true);
    act(() => vi.advanceTimersByTime(SECOND));
    setBusy(false);
    act(() => vi.advanceTimersByTime(3 * SECOND - 1));
    expect(titlesIn("Working")).toEqual(["Busy plan"]);
    expect(screen.getAllByText("Busy plan")).toHaveLength(1);
    act(() => vi.advanceTimersByTime(1));
    expect(titlesIn("Your turn")).toContain("Busy plan");
    expect(screen.queryByRole("region", { name: "Working" })).toBeNull();
  } finally {
    vi.useRealTimers();
  }
});

it("tracks exits independently and immediately surfaces a request during the grace period", () => {
  vi.useFakeTimers();
  try {
    renderSidebar();
    const update = (busy: boolean, needsInput = false) => act(() => {
      $sessionStates.set({
        ...$sessionStates.get(),
        i: { ...createClientSessionState("idle"), busy, needsInput },
        b: createClientSessionState("busy"),
      });
    });
    update(true);
    expect(titlesIn("Working").sort()).toEqual(["Busy plan", "Idle plan"]);
    act(() => vi.advanceTimersByTime(2 * SECOND));
    update(false);
    act(() => vi.advanceTimersByTime(SECOND));
    expect(titlesIn("Working")).toEqual(["Idle plan"]);
    update(true, true);
    expect(titlesIn("Your turn")).toContain("Idle plan");
    expect(screen.queryByRole("region", { name: "Working" })).toBeNull();
  } finally {
    vi.useRealTimers();
  }
});

// The agent half answers which chats are waiting; every other script is just something left running.
function scriptChat(answer: () => Promise<{ chats: string[] }>) {
  const recent = { last_active: Date.now() / SECOND, message_count: 2 };
  $sessions.set($sessions.get().map((row) => (row.id === "busy" ? { ...row, ...recent } : row)));
  $backgroundStatusBySession.set({
    b: [{ id: "p1", state: "running", title: "script", type: "background" }],
  });
  const ask = vi.spyOn(host, "requestProfile").mockImplementation(answer as never);
  disposers.push(() => ask.mockRestore());
  renderSidebar();
  const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
  const setBusy = (busy: boolean) => act(() => {
    $sessionStates.set({ ...$sessionStates.get(), b: { ...createClientSessionState("busy"), busy } });
  });
  return { ask, setBusy, wait };
}

it("returns a chat to Your turn when it only left a script running", async () => {
  vi.useFakeTimers();
  try {
    const { ask, setBusy, wait } = scriptChat(async () => ({ chats: ["another chat"] }));
    expect(titlesIn("Working")).toEqual(["Busy plan"]);
    expect(ask).not.toHaveBeenCalled();
    setBusy(false);
    await wait(3 * SECOND);
    expect(titlesIn("Your turn")).toContain("Busy plan");
    expect(screen.queryByRole("region", { name: "Working" })).toBeNull();
    expect(screen.getAllByText("Busy plan")).toHaveLength(1);
    setBusy(true);
    expect(titlesIn("Working")).toEqual(["Busy plan"]);
  } finally {
    vi.useRealTimers();
  }
});

it("keeps a chat in Working while its agent waits for a job, and not after", async () => {
  vi.useFakeTimers();
  try {
    let chats = ["busy"];
    const { ask, setBusy, wait } = scriptChat(async () => ({ chats }));
    setBusy(false);
    await wait(60 * SECOND);
    expect(titlesIn("Working")).toEqual(["Busy plan"]);
    expect(ask.mock.calls[0]).toEqual([
      { connectionId: "local", mode: "local", profile: "default", targetProfile: "default" },
      "plugin.hermes-workflow.jobs",
    ]);
    chats = [];
    await wait(14 * SECOND);
    expect(titlesIn("Your turn")).toContain("Busy plan");
    const asked = ask.mock.calls.length;
    act(() => $backgroundStatusBySession.set({}));
    await wait(60 * SECOND);
    expect(ask.mock.calls.length).toBe(asked);
  } finally {
    vi.useRealTimers();
  }
});

it("uses Your turn, and stops asking for a while, when the agent half cannot answer", async () => {
  vi.useFakeTimers();
  try {
    const { ask, setBusy, wait } = scriptChat(async () => {
      throw new Error("method not found");
    });
    setBusy(false);
    await wait(50 * SECOND);
    expect(titlesIn("Your turn")).toContain("Busy plan");
    expect(ask).toHaveBeenCalledTimes(1);
  } finally {
    vi.useRealTimers();
  }
});

it("folds older chats inside Your turn without burying requests for input", () => {
  const old = (Date.now() - 100 * DAY) / SECOND;
  $sessions.set([
    ...$sessions.get().map((row) => ({ ...row, started_at: old })),
    makeSessionInfo({ id: "past", source: "cli", last_active: old, title: "Old task" }),
  ]);
  renderSidebar();
  expect(titlesIn("Your turn").sort()).toEqual(["Asking plan", "Idle plan"]);
  expect(titlesIn("Working")).toEqual(["Busy plan"]);
  expect(screen.queryByText("Old task")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Earlier", expanded: false }));
  expect(titlesIn("Your turn")).toContain("Old task");
  expect(screen.getAllByText("Old task")).toHaveLength(1);
});

it("filters by device, narrows to one agent and combines agents across devices", async () => {
  $fleetRoster.set({
    agents: [],
    sources: [
      { connectionId: "local", kind: "local", label: "This device", reachable: true },
      { connectionId: "beta", kind: "remote", label: "Beta", reachable: true },
    ],
  });
  const remote = { connection_id: "beta", last_active: Date.now() / SECOND, source: "cli" };
  $sessions.set([
    ...$sessions.get(),
    makeSessionInfo({ ...remote, id: "other", title: "Remote plan" }),
    makeSessionInfo({ ...remote, id: "code", profile: "coder", title: "Coding plan" }),
  ]);
  renderSidebar();
  fireEvent.pointerDown(screen.getByRole("button", { name: "Filters" }), {
    button: 0,
    ctrlKey: false,
  });
  fireEvent.keyDown(await screen.findByRole("menuitem", { name: "Devices and agents" }), {
    key: "ArrowRight",
  });
  fireEvent.click(await screen.findByRole("menuitemcheckbox", { name: "Beta" }));
  for (const title of ["Pinned plan", "Busy plan", "Idle plan", "Board task"]) {
    expect(screen.queryByText(title)).toBeNull();
  }
  expect(screen.getByText("Remote plan")).toBeTruthy();
  expect(screen.getByText("Coding plan")).toBeTruthy();
  fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "coder · Beta" }));
  expect(screen.queryByText("Coding plan")).toBeNull();
  expect(screen.getByText("Remote plan")).toBeTruthy();
  fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "Hermes · This device" }));
  expect(screen.getByText("Pinned plan")).toBeTruthy();
  expect(screen.getByText("Remote plan")).toBeTruthy();
  expect(screen.queryByText("Coding plan")).toBeNull();
  fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "All agents" }));
  expect(screen.getByText("Coding plan")).toBeTruthy();
});

it("keeps search scoped to the exact device and profile until the filter is reset", () => {
  data.set("ownerFilter", [agentSidebarKey({ connectionId: "beta", profile: "default" })]);
  $sessions.set([
    ...$sessions.get(),
    makeSessionInfo({ connection_id: "beta", id: "remote", source: "cli", title: "Remote plan" }),
  ]);
  renderSidebar();
  fireEvent.click(screen.getByRole("button", { name: "Search sessions" }));
  fireEvent.change(screen.getByRole("textbox", { name: "Search sessions" }), {
    target: { value: "plan" },
  });
  expect(screen.getByText("Remote plan")).toBeTruthy();
  expect(screen.queryByText("Idle plan")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Reset to defaults" }));
  expect(screen.getByText("Idle plan")).toBeTruthy();
  expect(screen.getByText("Remote plan")).toBeTruthy();
});

it("folds a quiet chat into Earlier when its three-day window expires without a refresh", () => {
  vi.useFakeTimers();
  try {
    const last_active = (Date.now() - 3 * DAY + SECOND) / SECOND;
    $sessions.set([
      ...$sessions.get(),
      makeSessionInfo({ id: "aging", source: "cli", last_active, title: "Aging" }),
    ]);
    renderSidebar();
    expect(titlesIn("Your turn")).toContain("Aging");
    act(() => {
      vi.advanceTimersByTime(SECOND);
    });
    expect(titlesIn("Your turn")).not.toContain("Aging");
    expect(screen.queryByText("Aging")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Earlier" }));
    expect(titlesIn("Your turn")).toContain("Aging");
  } finally {
    vi.useRealTimers();
  }
});

it("resizes Pinned independently and removes the divider when either section folds", () => {
  renderSidebar();
  const divider = () => screen.queryByRole("separator", { name: "Pinned / Your turn" });
  const start = Number(divider()!.getAttribute("aria-valuenow"));
  fireEvent.keyDown(divider()!, { key: "ArrowDown" });
  fireEvent.click(screen.getByRole("button", { name: "Your turn" }));
  expect(divider()).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Your turn" }));
  expect(Number(divider()!.getAttribute("aria-valuenow"))).toBeGreaterThan(start);
  fireEvent.doubleClick(divider()!);
  expect(Number(divider()!.getAttribute("aria-valuenow"))).toBe(start);
});

it("remembers the Working split independently and hides it when either side folds or empties", () => {
  data.set("pinnedPercent", 35);
  renderSidebar();
  const divider = () => screen.queryByRole("separator", { name: "Your turn / Working" });
  fireEvent.keyDown(divider()!, { key: "ArrowUp" });
  expect(data.get("activePercent", null)).toBe(45);
  expect(screen.getByRole("separator", { name: "Pinned / Your turn" }).getAttribute("aria-valuenow")).toBe("35");
  for (const name of ["Working", "Your turn"]) {
    fireEvent.click(screen.getByRole("button", { name }));
    expect(divider()).toBeNull();
    fireEvent.click(screen.getByRole("button", { name }));
    expect(divider()!.getAttribute("aria-valuenow")).toBe("45");
  }
  fireEvent.doubleClick(divider()!);
  expect(data.get("activePercent", null)).toBe(50);
  fireEvent.keyDown(divider()!, { key: "Home" });
  expect(data.get("activePercent", null)).toBe(10);
  fireEvent.keyDown(divider()!, { key: "Delete" });
  expect(data.get("activePercent", null)).toBe(50);
  expect(data.get("pinnedPercent", null)).toBe(35);
  act(() => $sessions.set($sessions.get().filter(row => row.id !== "busy")));
  expect(divider()).toBeNull();
});

it("offers the Working split with only Earlier and no pins", () => {
  $sessions.set([
    makeSessionInfo({ id: "past", source: "cli", last_active: 1, started_at: 1 }),
    makeSessionInfo({ id: "busy", source: "cli" }),
  ]);
  renderSidebar();
  expect(screen.getByRole("button", { name: "Earlier", expanded: false })).toBeTruthy();
  expect(screen.getByRole("separator", { name: "Your turn / Working" })).toBeTruthy();
  act(() => $sessions.set($sessions.get().filter(row => row.id === "busy")));
  expect(screen.queryByRole("separator", { name: "Your turn / Working" })).toBeNull();
});

it("keeps one reachable copy in Your turn and neither copy under the agents", () => {
  const routes = ["direct", "ssh"];
  $fleetRoster.set({
    agents: [],
    sources: routes.map((connectionId) => ({
      connectionId,
      installId: "shared",
      kind: "remote",
      label: connectionId,
      reachable: connectionId === "ssh",
    })),
  });
  $sessions.set(
    routes.map((connection_id) =>
      makeSessionInfo({
        connection_id,
        id: "same-chat",
        started_at: connection_id === "ssh" ? Date.now() / 1000 : 1,
        source: "local",
        title: `Plan via ${connection_id}`,
      }),
    ),
  );
  renderSidebar();

  expect(titlesIn("Your turn")).toEqual(["Plan via ssh"]);
  expect(screen.getAllByText(/^Plan via /)).toHaveLength(1);
});

it("lets the Archive shortcut reach the hovered row without opening it", () => {
  renderSidebar();
  const row = within(screen.getByRole("region", { name: "Your turn" }))
    .getByText("Idle plan")
    .closest<HTMLElement>(".portal-session-row")!;

  fireEvent.mouseEnter(row);
  archiveShortcut(fallback, false)();

  expect(onArchiveSession).toHaveBeenCalledWith("idle", expect.objectContaining({ id: "idle" }));

  fireEvent.mouseLeave(row);

  expect(archiveShortcut(fallback, false)).toBe(fallback);
});

it("marks a waiting chat done without opening it or offering the checkmark on pinned or working rows", () => {
  renderSidebar();
  const done = screen.getByRole("button", { name: "Mark done (archive): Idle plan" });
  expect(screen.getAllByRole("button", { name: /^Mark done/ })).toHaveLength(2);
  fireEvent.mouseEnter(done);
  expect(archiveShortcut(fallback, false)).not.toBe(fallback);
  fireEvent.click(done);
  expect(onArchiveSession).toHaveBeenCalledExactlyOnceWith(
    "idle",
    expect.objectContaining({ id: "idle" }),
  );
  expect(onResumeSession).not.toHaveBeenCalled();
});

it("only reports caught up when even Earlier is empty", () => {
  $sessions.set([makeSessionInfo({ id: "past", source: "cli", started_at: 1, last_active: 1 })]);
  renderSidebar();
  expect(screen.getByRole("button", { name: "Earlier" })).toBeTruthy();
  expect(screen.queryByText("You’re all caught up")).toBeNull();
  act(() => $sessions.set([]));
  expect(screen.queryByText("You’re all caught up")).toBeNull();
  act(() => $sessionsLoading.set(false));
  expect(screen.getByText("You’re all caught up")).toBeTruthy();
});
it.each([true, false])(
  "resolves pinned projects including branches with grouping %s",
  (enabled) => {
    $portalAgentProjects.set({
      [agentSidebarKey({ connectionId: null, profile: "default" })]: {
        projects: [{ createdAt: 1, id: "launch", name: "Launch prep" }],
        sessionProject: {},
      },
    });
    $sessions.set([
      makeSessionInfo({ id: "parent", project_id: "launch", title: "Parent plan" }),
      makeSessionInfo({
        _branched_from: "parent",
        id: "branch",
        pinned: true,
        title: "Branch plan",
      }),
      makeSessionInfo({ id: "loose", pinned: true, title: "Loose plan" }),
    ]);
    data.set("attentionSections", enabled);
    renderSidebar(false);
    const pinned = screen.getByRole("region", { name: "Pinned" });
    const projectOf = (title: string) =>
      within(pinned)
        .getByText(title)
        .closest(".portal-session-row")
        ?.querySelector(".workflow-session-project");

    expect(projectOf("Branch plan")?.textContent).toBe("Launch prep");
    expect(projectOf("Loose plan")?.textContent).toBe("(no project)");
    expect(projectOf("Loose plan")?.querySelector(".workflow-session-project-none")).toBeTruthy();
  },
);
it("shows the friendly label for a saved device selection", () => {
  $fleetRoster.set({
    agents: [],
    sources: [{ connectionId: "beta", kind: "remote", label: "Beta office", reachable: true }],
  });
  $sessions.set([
    makeSessionInfo({ connection_id: "beta", id: "remote", source: "cli", title: "Remote plan" }),
  ]);
  data.set("ownerFilter", ["device:beta"]);
  renderSidebar(false);
  expect(document.querySelector(".portal-sidebar-filter-summary")?.textContent).toBe("Beta office");
});

it("labels an agent with the display name of its device, updating as the roster changes", () => {
  const owner = { connectionId: "beta", profile: "coder" };
  const roster = (label: string) => ({
    agents: [],
    sources: [{ connectionId: "beta", kind: "remote" as const, label, reachable: true }],
  });
  $fleetRoster.set(roster("Beta office"));
  $sessions.set([
    makeSessionInfo({
      connection_id: "beta",
      profile: "coder",
      id: "code",
      source: "cli",
      title: "Code",
    }),
  ]);
  data.set("ownerFilter", [agentSidebarKey(owner)]);
  renderSidebar(false);
  const summary = () => document.querySelector(".portal-sidebar-filter-summary");
  expect(summary()?.textContent).toBe("coder · Beta office");
  act(() => $fleetRoster.set(roster("Office Mac")));
  expect(summary()?.getAttribute("title")).toBe("coder · Office Mac");
});

it("carries saved filters through a rename and removes only the deleted owner", () => {
  const owner = { connectionId: "beta", profile: "coder" };
  const renamed = { ...owner, profile: "renamed" };
  const local = agentSidebarKey({ connectionId: null, profile: "coder" });
  const other = [local, "device:gamma"];
  data.set("ownerFilter", [agentSidebarKey(owner), ...other]);
  renderSidebar(false);
  expect(document.querySelector(".portal-sidebar-filter-summary")?.textContent).not.toContain(
    "beta",
  );
  act(() => migrateAgentSidebarPreferences(owner, renamed.profile));
  expect(data.get("ownerFilter", [])).toEqual([agentSidebarKey(renamed), ...other]);
  act(() => dropAgentSidebarPreferences(renamed));
  expect(data.get("ownerFilter", [])).toEqual(other);
});

it("collapses a renamed selection onto an existing entry and returns to all after deletion", () => {
  const old = { connectionId: "beta", profile: "coder" };
  const next = { ...old, profile: "new" };
  data.set("ownerFilter", [agentSidebarKey(old), agentSidebarKey(next)]);
  renderSidebar(false);
  act(() => migrateAgentSidebarPreferences(old, next.profile));
  expect(data.get("ownerFilter", [])).toEqual([agentSidebarKey(next)]);
  act(() => dropAgentSidebarPreferences(next));
  expect(data.get("ownerFilter", null)).toEqual([]);
  expect(screen.getByText("Pinned plan")).toBeTruthy();
});

it("seeds the old choice once, then persists an explicit opt-out without changing the original", async () => {
  const legacy = "hermes.desktop.portalSidebar.attentionSections.global.v1";
  window.localStorage.setItem(legacy, "true");
  renderSidebar(false);
  expect(titlesIn("Working")).toEqual(["Busy plan"]);
  fireEvent.pointerDown(screen.getByRole("button", { name: "Filters" }), {
    button: 0,
    ctrlKey: false,
  });
  fireEvent.click(
    await screen.findByRole("menuitemcheckbox", { name: "Your turn and Working sections" }),
  );
  expect(data.get("attentionSections", null)).toBe(false);
  expect(window.localStorage.getItem(legacy)).toBe("true");
  cleanup();
  disposers
    .splice(0)
    .reverse()
    .forEach((fn) => fn());
  renderSidebar(false);
  expect(screen.queryByRole("region", { name: "Working" })).toBeNull();
});
