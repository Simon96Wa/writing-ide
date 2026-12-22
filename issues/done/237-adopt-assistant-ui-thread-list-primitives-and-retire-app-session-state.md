# Adopt assistant-ui Thread-List Primitives and Retire App-Owned Session State

## Parent

Follow-up to #212 Assistant-UI-First Chat Runtime, #214 Adopt assistant-ui Chat Surface Standards, and #215 Add Standard Session Lifecycle and Titles.

## Type

AFK

## What to build

Render regular and archived chat Threads through assistant-ui's standard thread-list primitives while preserving Writingi's panel chrome and deliberate delete confirmation. A writer can create, select, rename, archive, restore, and delete a Thread through the runtime-scoped controls, without `App` rebuilding generic Thread summaries, active selection, or lifecycle callbacks.

## Acceptance criteria

- [x] `ChatPanel` renders regular and archived Threads with `ThreadListPrimitive` and `ThreadListItemPrimitive`; active state, selection, titles, archive, restore, delete, disabled states, and keyboard navigation come from the runtime-scoped primitives.
- [x] A new Thread uses the standard `ThreadListPrimitive.New` flow and its first Composer send; no overview-to-new-thread switch-and-wait handoff remains.
- [x] Writingi keeps its visual layout, generated-running indicator, explicit deletion confirmation, and domain-specific leave confirmation for open rewrite Suggestions without reimplementing generic Thread lifecycle behavior.
- [x] The standard thread-item overflow composition is used for compact layouts when #235 remains relevant; do not add another ContextMenu-based session lifecycle path.
- [x] `App` no longer mirrors the SDK thread list into `threadState`, derives generic summaries, or supplies select/create/rename/archive/restore/delete/cancel callback props merely for `ChatPanel` rendering.
- [x] Delete `assistantThreadListRevision`, `pendingOverviewPrompt`, the unused `onCreateThread` prop and handler, and the dead Thread-summary message field.
- [x] Replace tests that assert obsolete callback plumbing or overview-send sequencing with provider-backed interaction tests for creating, selecting, archiving, restoring, deleting, and first-send initialization.

## Offline behavior

- [x] Existing IndexedDB-backed Threads, including archived Threads, remain navigable and readable without a network connection.
- [x] Lifecycle actions remain local IndexedDB operations; unavailable assistant capability disables only sends through `connectivity/capabilities` and creates no request.
- [x] Tests cover an offline persisted Thread list and confirm the standard controls do not change legacy localStorage chat records.

## Existing capabilities

- Inspected libraries and project abstractions: `ThreadListPrimitive`, `ThreadListItemPrimitive`, `ThreadListItemMorePrimitive`, `AssistantRuntimeBoundary`, `ChatPanel`, `canLeaveCurrentThread`, and the IndexedDB Thread adapter.
- Reusable APIs, components, or utilities: `ThreadListPrimitive.New`, `ThreadListPrimitive.Items archived`, `ThreadListItemPrimitive.Trigger`, `Title`, `Archive`, `Unarchive`, `Delete`, and `asChild` composition for the existing delete-confirmation presentation.
- SDK references: [assistant-ui ThreadList](https://www.assistant-ui.com/docs/primitives/thread-list) and [ThreadListItemPrimitive API](https://www.assistant-ui.com/docs/api-reference/primitives/thread-list-item).
- Custom logic is necessary only for Writingi chrome, the destructive-action confirmation, and the domain rule that protects open rewrite Suggestions; generic Thread state and lifecycle remain SDK-owned.

## Recommended LLM reasoning

- Model: gpt-5.6-sol
- Reasoning effort: high

## Blocked by

None - can start immediately.

## Labels

- needs-triage
- chat
- assistant-ui
- accessibility

## Implementation notes

### Key decisions

- Regular and archived lists are rendered directly from `ThreadListPrimitive.Items`; each row uses runtime-scoped title, selection, active state, run state, rename, archive/unarchive, and delete primitives.
- Writingi keeps only domain presentation state around those primitives: inline rename editing, the explicit two-step delete confirmation, the generated-running label, and the open-Suggestion leave guard.
- Compact actions use `ThreadListItemMorePrimitive` composition. The previous custom `ContextMenu` thread-lifecycle path was removed.
- Overview and detail New controls use `ThreadListPrimitive.New`, while the always-mounted standard Composer owns first-send initialization. `App` retains only persisted overview/detail navigation and domain-specific guards.
- No dependency upgrade was necessary; the installed assistant-ui package line already provides the documented primitives used here.

### Files changed

- `app/src/App.tsx`
- `app/src/components/ChatPanel.tsx`
- `app/src/__tests__/App.chat-loading.integration.test.tsx`
- `app/src/__tests__/App.chat-persistence.test.tsx`
- `app/src/__tests__/ChatPanel.test.tsx`

### Verification

- `npm run test` — 45 test files passed; 751 tests passed and 1 existing test skipped.
- `npm run typecheck` — passed.

### Blockers or next iteration

- None for #237. The separate assistant-ui runtime upgrade boundary remains governed by ADR 0014 / #236 and was not expanded here.
