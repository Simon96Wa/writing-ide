## Parent

- [Split-View Workspace PRD](PRD.md), especially stories 37–44.

## Type

AFK

## What to build

Make selection-to-Chat, Document-scoped Chat actions and Chat source navigation use the intended Chat tab and Document when multiple groups are visible. Keep the Chat and source together where possible using the existing source-navigation and attachment boundaries.

## Acceptance criteria

- [ ] Sending a selection to Chat targets the single Chat tab and makes the destination recognizable. When none exists, create a Chat tab at the overview and retain the selection as an attachment until a Thread is selected or started.
- [ ] Document-scoped Chat actions use the most recently focused Document even after Chat receives focus, and make its name visible. Actions do not confuse another visible Document or change the established editable/PDF capability rules.
- [ ] Opening an unopened Chat source or attachment opens its Document in the other group, creating a split if needed. If already open, focus the existing Document tab and preserve existing source/flash navigation behavior.
- [ ] Existing selection snapshot, pending-attachment, immediate-send, connectivity and Suggestion safeguards remain effective and scoped to the intended Chat and Document. Remove superseded global active-tab assumptions and obsolete tests only where replaced.
- [ ] Add focused app-level traces for multiple visible Documents and the single Chat, no-existing-Chat handoff, and opening an existing versus unopened source.

## Offline behavior

- [ ] Local navigation and attachment preparation use existing locally available data without silently requesting the network or caching workspace contents.
- [ ] All sends and other server-dependent actions remain gated by central connectivity/capabilities; preserve existing offline, reconnection and server-unavailable behavior and verify the relevant routed path.

## Existing capabilities

- Inspected libraries and project abstractions: existing assistant-ui Chat view and Thread orchestration, Tiptap editor selection, PDF.js selection, and the current application-owned attachment/source navigation flows.
- Reusable APIs, components, or utilities: immutable attachment snapshots, source navigation, existing focus and tab-group transitions, Document identity and connectivity/capabilities.
- Custom logic is necessary because the SDKs do not know Writingi's single Chat destination, last-focused Document or destination-group policy; extend the existing routing boundaries rather than duplicating attachment or document models.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: high

## Blocked by

- [#309 Open Chat as a workspace tab](../../review/309-open-chat-as-a-workspace-tab.md)

## Labels

- needs-triage
- chat
- layout
