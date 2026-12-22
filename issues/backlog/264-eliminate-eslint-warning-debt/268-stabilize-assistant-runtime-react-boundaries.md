# Stabilize Assistant Runtime React Boundaries

## Parent

- #264 - Eliminate ESLint Warning Debt.

## Type

AFK

## What to build

Remove the nine ESLint warnings from the assistant runtime and IndexedDB Thread Adapter without reopening the transitional architecture fixed by ADR 0014. Keep Thread clients, history, transport, controlled selection, background runs, and cancellation behavior intact while making callback ownership, subscriptions, Ref access, and component export boundaries React-safe.

## Acceptance criteria

- [ ] The assistant runtime and IndexedDB Thread Adapter emit zero ESLint warnings, including Fast Refresh, Ref, and Effect state-transition diagnostics.
- [ ] The transitional compatibility bridge remains functionally unchanged and no new application code depends on additional assistant-ui private APIs.
- [ ] Thread creation, selection, message history, branches, background continuation, cancellation, and error recovery preserve their existing behavior.
- [ ] IndexedDB remains the persistence authority for Thread metadata and messages, including offline reads.
- [ ] Non-component exports move only to cohesive runtime Modules; obsolete bridge helpers, fixtures, or tests uncovered by the cleanup are removed.
- [ ] No lint suppression or artificial lifecycle deferral is introduced.
- [ ] Focused runtime, repository, provider-backed integration, typecheck, and scoped lint checks pass.

## Offline behavior

- [ ] Persisted Thread history remains readable while the server is unavailable.
- [ ] Sends, title generation, resume, and cancellation continue to use central capability checks where server access is required.
- [ ] Offline mode triggers no silent server request and introduces no workspace cache.
- [ ] Offline, reconnection, and server-unavailable Thread contracts remain green.

## Existing capabilities

- Inspected libraries and project abstractions: assistant-ui runtime hooks, AI SDK transport, IndexedDB Thread repository, React external subscriptions, and ADR 0014's frozen compatibility boundary.
- Reusable APIs, components, or utilities: current runtime Host, repository history Adapter, Thread-scoped transports, provider-backed background-run tests, and cancellation contracts.
- Custom logic is necessary because the installed assistant-ui release still lacks the public custom-adapter `AISDKThreads` boundary required to retire the compatibility bridge.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: high

## Blocked by

None - can start immediately.

## Labels

- needs-triage
- assistant-ui
- chat
- react
- lint

