## Parent

- [Split-View Workspace PRD](PRD.md), especially stories 4, 16–21, 29, 31–33, 36, 47 and 50–51.

## Type

AFK

## What to build

Replace the dedicated Chat panel with a single Chat workspace tab that initially displays the Thread overview. Provide new-Chat actions in the app menu and tab bar. Keep an existing Chat response running when its tab closes and reopen its Thread through the existing overview. Multiple independent Chat tabs are a later slice.

## Acceptance criteria

- [ ] A Chat tab uses the shared tab presentation and opens on the right, creating a split when a Document is open; without an open Document it initially occupies the sole content area. Opening a Document then places it left and Chat right.
- [ ] App-menu and tab-bar actions expose the Chat overview; the old fixed Chat-panel expansion control and obsolete fixed-panel wiring are removed. Reset and first-use behavior retain Explorer and accessible Chat entry.
- [ ] Closing the Chat tab does not delete the Thread or cancel an ongoing response while the app remains open. Reopening its Thread shows the ongoing or completed response, and close alone does not discard Suggestions.
- [ ] Closing a tab with unsent text or attachments asks before discarding them; their existing session-only persistence and existing Thread-change Suggestion protections remain intact.
- [ ] Existing Chat, document, PDF and workspace behavior remain usable after the replacement. Restore valid Chat-tab and group state using the existing persistence boundaries.
- [ ] Add focused application and provider-backed coverage for closing, continuing and reopening a stream, plus the unsent-content guard. Remove obsolete Chat-panel controls, paths and tests.

## Offline behavior

- [ ] The tab, overview and locally available history remain usable offline, with existing session-only drafts and attachments; no network request is silently triggered by opening or moving a tab.
- [ ] Sends and other server-dependent actions use existing connectivity/capabilities gating; preserve offline, reconnection and server-unavailable behavior through existing integration seams.

## Existing capabilities

- Inspected libraries and project abstractions: assistant-ui React 0.15.17 and AI SDK integration 0.0.4 use `backgroundThreads` in the current bridge; the existing integration test verifies continuation after switching Threads, not closing a tab. ADR 0014 governs the bridge and prohibits new dependencies on its private seams.
- Reusable APIs, components, or utilities: ChatPanel, Thread overview and IndexedDB adapter, the existing runtime host, panel/tab group and restore flows, and existing background-thread integration tests.
- Custom logic is necessary to connect a Chat view to Writingi's tab and close lifecycle; assistant-ui remains responsible for Thread orchestration and history, without a second runtime or history store.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: xhigh

## Blocked by

- [#307 Open Documents in two tab groups](307-open-documents-in-two-tab-groups.md)

## Labels

- needs-triage
- chat
- layout
