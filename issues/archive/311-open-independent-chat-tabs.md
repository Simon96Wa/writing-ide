> Archived: superseded by the single-Chat-tab scope. This issue is not an active implementation or review task.

## Parent

- [Split-View Workspace PRD](../backlog/split-view-workspace/PRD.md), especially stories 22–27, 29–36 and 45–47.

## Type

AFK

## What to build

Let a writer open multiple Chat tabs, each beginning at the Thread overview, and view two different Threads side by side. Implement the approved runtime integration from issue 310 while keeping Chat history, streaming and the existing Suggestion safeguards coherent across tabs.

## Acceptance criteria

- [ ] Multiple independently navigable Chat tabs can be opened; two different Threads can be visible and operated simultaneously. Each new tab starts in the overview and retains its own navigation and session-only unsent text and attachments.
- [ ] A Thread is open in at most one tab. Selecting a Thread already open focuses its existing tab and closes the redundant overview tab, after confirmation if unsent content would be discarded.
- [ ] Each Thread's stream can continue when another tab is selected or its own tab is closed; reopening the Thread shows its current or completed state. Explicit cancellation affects only the originating Thread, and closing a tab does not delete history.
- [ ] Preserve the existing Suggestion confirmation and discard rules when the active Thread changes; closing a Chat view alone does not discard Suggestions. Never associate Suggestions, drafts, attachments or messages with the wrong Thread or Document.
- [ ] Save and restore valid Chat-tab assignments and active tabs without persisting unsent drafts or attachments across app restarts. Missing Threads do not block restoration of remaining tabs.
- [ ] Exercise simultaneous views, duplicate selection, unsent-content confirmation and independent background streams at existing application/provider-backed seams. Remove obsolete single-selected-Chat paths and tests where superseded.

## Offline behavior

- [ ] Overview, available Thread history and session drafts remain accessible offline; creating, switching, moving and closing tabs issue no silent requests or workspace-content caching.
- [ ] Server-dependent sends and title generation retain central connectivity/capabilities gating. Cover offline operation and preserve existing reconnection/server-unavailable behavior.

## Existing capabilities

- Inspected libraries and project abstractions: assistant-ui React 0.15.17, AI SDK integration 0.0.4, existing `backgroundThreads`, and the reviewed public-capability route from issue 310. Follow ADR 0014's restriction on the transitional private bridge.
- Reusable APIs, components, or utilities: existing runtime host and provider, IndexedDB Thread adapter, Chat tab and Thread overview, Suggestion guard, connectivity and existing integration tests.
- Custom logic is necessary for application-owned tab identity and targeting that the selected SDK interface does not provide; use SDK-owned Thread orchestration and persistence rather than building parallel equivalents.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: xhigh

## Blocked by

- [#309 Open Chat as a workspace tab](../backlog/split-view-workspace/309-open-chat-as-a-workspace-tab.md)
- [#310 Decide simultaneous Chat runtime integration](310-decide-simultaneous-chat-runtime-integration.md), including its reviewed outcome and any resulting blocker.

## Labels

- needs-triage
- chat
- layout
