# Remove Supporting UI Lifecycle Warnings

## Parent

- #264 - Eliminate ESLint Warning Debt.

## Type

AFK

## What to build

Remove the ten remaining warnings across Chat presentation, Settings, Project Feedback, Context Menu, shared Popover, model selection, and their focused test harness. Make open/close/reset behavior event-driven or derived from authoritative state, and separate reusable helpers from component exports, while preserving each surface's accessibility and writer-visible lifecycle.

## Acceptance criteria

- [ ] The owned Chat, Settings, Project Feedback, Context Menu, Popover, model-picker, and focused test modules emit zero ESLint warnings.
- [ ] Dialog and menu state resets at the same observable boundaries as before, without stale drafts, editing state, confirmations, or measurements leaking across reopen.
- [ ] Project Feedback pending/error behavior, Chat Thread presentation, Settings persistence, model selection, keyboard menus, and viewport-aware placement remain unchanged.
- [ ] Fast Refresh-compatible component boundaries are established without widening production Interfaces for tests.
- [ ] Obsolete state, exports, helpers, fixtures, and tests uncovered by the cleanup are removed.
- [ ] No lint suppression, artificial asynchronous reset, or weakened accessibility assertion is introduced.
- [ ] All affected focused component suites, typecheck, and scoped lint pass.

## Offline behavior

- [ ] Settings, persisted Chat history, menus, and popovers remain locally usable without a server.
- [ ] Project Feedback and model discovery continue to use central connectivity capabilities for server-dependent actions.
- [ ] Offline mode triggers no silent request and creates no workspace or user-data cache.
- [ ] Existing offline and server-unavailable Chat, model, and Feedback tests remain green.

## Existing capabilities

- Inspected libraries and project abstractions: focused component contracts, Project Feedback workflow, Settings external Store, central connectivity capabilities, shared Context Menu, and shared viewport-aware Popover positioning.
- Reusable APIs, components, or utilities: event handlers at dialog/menu boundaries, semantic workflow state, external-store subscriptions, and existing accessibility tests.
- Custom logic is necessary because draft resets, owner actions, menu focus return, and viewport placement are writer-visible application behavior rather than generic library behavior.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: high

## Blocked by

None - can start immediately.

## Labels

- needs-triage
- ui
- feedback
- chat
- lint

