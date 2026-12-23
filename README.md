# Chat workflow for Hermes Desktop

> [!IMPORTANT]
> **Requires [Hermes Agent PR #169489](https://github.com/NousResearch/hermes-agent/pull/169489).** Use a Desktop build that includes the SDK changes from that PR. Copying the plugin into a stock build without those extension points will not add the controls. The plugin skips registration there.

I use this plugin to see which chats need a reply and decide whether a follow-up should interrupt a running turn. The plugin arranges native rows and labels the actions. Desktop still owns the draft, session routing, pins, archive and delivery state. My [Hermes Daily](https://github.com/rewbs/hermes-daily) build carries the SDK patch; the plugin can change independently.

## Install

Review the code before installing. Desktop plugins run in the app. From a local clone, copy only the checked-in `plugin.js` to the active Hermes home's Desktop plugin directory. The directory name matches the plugin ID, **`hermes-workflow`**, not the repository name.

```sh
git clone https://github.com/rewbs/hermes-plugin-rewbs-ux.git
cd hermes-plugin-rewbs-ux
target="${HERMES_HOME:-$HOME/.hermes}/desktop-plugins/hermes-workflow"
mkdir -p "$target"
install -m 644 plugin.js "$target/plugin.js"
cmp plugin.js "$target/plugin.js"
```

Restart Desktop after changing the host build. For plugin-only changes, use **Reload desktop plugins** in the command palette. In the redesigned Chats sidebar, open Filters and enable **Your turn and Working sections**. To remove the plugin, move its directory outside `desktop-plugins` and reload. A Daily rollback changes the app, not the plugin or gateway.

## Use

- Chats → filters → **Your turn and Working sections** toggles grouping (off by default). Pinned chats keep their project and agent line either way. **Devices and agents** filters owners. Selections follow renames and deletions on the same device; offline agents retain their selections. The plugin seeds layout preferences from the former patch on first use, then keeps its own settings. Quiet chats move to **Earlier** after three days unless they need input.
- Chats enter **Working** immediately and stay there through brief pauses. After three continuous seconds of inactivity they move back. Requests for input or approval go straight to **Your turn**. The grace period affects placement only, not the live status indicator. A chat whose turn is over but whose script is still running goes to **Your turn**, unless the agent half (below) says the agent is waiting for that script to finish.
- **Appearance → Window & layout → Spacing** applies live to pinned and grouped rows, project and agent details, section minimums and native filter menus. Compact keeps the divider and action targets, composer and transcript at their normal sizes.
- With grouping on, drag the divider below **Pinned** or between **Your turn** and **Working**, or focus either divider and use Up/Down, Home or End. Each split remembers its position. Double-click or press Delete to reset just that split to 50/50. With grouping off, Desktop uses its own Pinned divider and saved height. The eye beside Pinned hides or shows project and agent details in either layout on hosts with the native toggle.
- Before the first message, pick the **agent** and **project** beside the composer’s `+`. The text and attachments you have already added move with the chat. The agent picker appears with two or more agents, the project picker when the agent has projects. This needs a host with the `composer.newChat` slot.
- New chat offers project destinations and keeps Desktop’s drag-to-split gesture. On hosts with native archive Undo, Mark done uses Desktop’s toast and Undo shortcut. Undo also restores the chat’s pin position. The archive shortcut ⌘⇧E on macOS is suggested only when free. Explicit keybinding changes win.
- During a turn, choose **Steer**, **Queue**, **Ask aside** (`/btw`) or **Redirect**. Desktop owns availability, keyboard hints, draft handling and dispatch. With attachments, follow the highlighted action: Ask aside needs accompanying text, and Redirect uses Desktop’s upload flow when available. Transcript badges use reported metadata only. Durable Queue labels and confirmed In context receipts need gateway support that isn’t in Hermes Agent yet, so on a stock gateway those badges stay unconfirmed. [The closed PR #168977](https://github.com/NousResearch/hermes-agent/pull/168977) has a working version.

## Agent half (optional)

`backend/` is a small Hermes plugin that judges, once per process, whether a background script that reports its exit is a job the agent is waiting for. Jobs keep the chat in **Working** for up to five hours. Dev servers, watchers, sign-ins and anything unclear leave it in **Your turn**, as does a missing or failing agent half. It sends the command and your latest request, with recognised credentials masked, to the model configured under `auxiliary.background_jobs`. Without that setting it uses your main model.

```sh
mkdir -p ~/.hermes/plugins/hermes-workflow
cp backend/{__init__.py,background_job.py,plugin.yaml} ~/.hermes/plugins/hermes-workflow/
hermes config set auxiliary.background_jobs.provider <provider>
hermes config set auxiliary.background_jobs.model <small fast model>
hermes plugins enable hermes-workflow
```

Verdicts are kept in memory, so after a gateway restart or plugin reload, chats with a script already running show in **Your turn**. Each agent profile needs its own copy.

## Build and test

`python3 -m unittest discover -s backend -t .` tests the agent half.

Use Node and a checkout of Hermes Agent with the PR applied and its Desktop dependencies installed. Run these commands from this repository, adjusting the path to that checkout:

```sh
desktop=../hermes-agent/apps/desktop
node --test model.test.mjs
node build.cjs "$desktop"
node --check plugin.js
node test-sidebar.cjs "$desktop"
git diff --exit-code -- plugin.js
```

`build.cjs` uses the host checkout’s esbuild. The sidebar suite loads the generated plugin against the real Desktop registry and components in an isolated test directory. Only the tests import Desktop internals.

Parts of the sidebar tests and UI derive from [Hermes Agent](https://github.com/NousResearch/hermes-agent). See [the upstream MIT notice](NOTICE.md).
