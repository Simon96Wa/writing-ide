## Parent

- [Split-View Workspace PRD](../backlog/split-view-workspace/PRD.md), especially stories 4, 16–21, 29, 31–33, 36, 47 and 50–51.

## Type

AFK

## What to build

Replace the dedicated Chat panel with a single Chat workspace tab that initially displays the Thread overview. Provide actions in the app menu and tab bar to open or activate the single Chat tab. Keep an existing Chat response running when its tab closes and reopen its Thread through the existing overview. Multiple Chat tabs are out of scope.

## Acceptance criteria

- [x] A Chat tab uses the shared tab presentation and opens on the right, creating a split when a Document is open; without an open Document it initially occupies the sole content area. Opening a Document then places it left and Chat right.
- [x] Opening Chat while it is already open activates the existing tab in its current group without moving it, resetting its conversation or creating a duplicate. Opening it from closed displays the Thread overview.
- [x] App-menu and tab-bar actions open or activate Chat; the old fixed Chat-panel expansion control and obsolete fixed-panel wiring are removed. Reset and first-use behavior retain Explorer and accessible Chat entry.
- [x] Closing the Chat tab does not delete the Thread or cancel an ongoing response while the app remains open. Reopening its Thread shows the ongoing or completed response, and close alone does not discard Suggestions.
- [x] Closing a tab with unsent text or attachments asks before discarding them; their existing session-only persistence and existing Thread-change Suggestion protections remain intact.
- [x] Dragging and accessible tab-menu actions move the Chat using the existing group transitions; opening an existing Chat preserves its moved position. Existing Chat, document, PDF and workspace behavior remain usable after the replacement. Restore valid Chat-tab and group state using the existing persistence boundaries.
- [x] Add focused application and provider-backed coverage for closing, continuing and reopening a stream, the single-tab and movement behavior, plus the unsent-content guard. Remove obsolete Chat-panel controls, paths and tests.

## Offline behavior

- [x] The tab, overview and locally available history remain usable offline, with existing session-only drafts and attachments; no network request is silently triggered by opening or moving a tab.
- [x] Sends and other server-dependent actions use existing connectivity/capabilities gating; preserve offline, reconnection and server-unavailable behavior through existing integration seams.

## Existing capabilities

- Inspected libraries and project abstractions: assistant-ui React 0.15.17 and AI SDK integration 0.0.4 use `backgroundThreads` in the current bridge; the existing integration test verifies continuation after switching Threads, not closing a tab. ADR 0014 governs the bridge and prohibits new dependencies on its private seams.
- Reusable APIs, components, or utilities: ChatPanel, Thread overview and IndexedDB adapter, the existing runtime host, panel/tab group and restore flows, and existing background-thread integration tests.
- Custom logic is necessary to connect a Chat view to Writingi's tab and close lifecycle; assistant-ui remains responsible for Thread orchestration and history, without a second runtime or history store.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: xhigh

## Blocked by

- [#307 Open Documents in two tab groups](307-open-documents-in-two-tab-groups.md)

## Implementation notes

- The EditorPanel tab groups own Chat placement, menu and drag transitions, focus and split persistence. Chat uses a pinned virtual tab in the view list. Its ID stays outside the persisted file list, file operations and dirty-document model. The split record stores whether Chat is open and its group. On migration, the old panel visibility supplies the initial preference.
- App retains the existing runtime host and Thread selection above the tab view. Closing unmounts only the view. Reopening shows the overview. The SDK composer and pending attachment snapshots drive the discard prompt. The previous Document remains available to document actions while Chat has focus.
- Changed App, EditorPanel, ChatPanel, editor/layout types and app/editor/chat styles. Updated their composition, layout, persistence and provider integration tests and the existing runtime fixture. Removed the fixed panel toggle, collapse header and their obsolete tests. Updated the dependency links in #312 and #313.
- The provider-backed test pauses a response, closes Chat, reopens the Thread through the overview, then completes the stream and checks persistence and request count. Application coverage moves the single tab, activates it from both entry points, restores the moved position and checks default placement after reopening.
- Follow-up work on source routing and narrow-window group switching remains in #312 and #313 respectively.

## Labels

- needs-triage
- chat
- layout
