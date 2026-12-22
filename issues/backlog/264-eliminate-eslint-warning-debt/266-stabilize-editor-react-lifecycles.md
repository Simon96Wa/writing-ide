# Stabilize Editor React Lifecycles

## Parent

- #264 - Eliminate ESLint Warning Debt.

## Type

AFK

## What to build

Remove all 17 ESLint warnings from the Editor component boundary without changing Tiptap delegation or the lifecycle of editor-owned interactions. Reshape menu resets, position tracking, extension callbacks, suggestion selection, Locked Range access, and component exports so render remains pure and the existing Editor behavior remains authoritative at its current contracts.

## Acceptance criteria

- [ ] The Editor component boundary emits zero ESLint warnings, including Fast Refresh, Hook dependency, Effect state-transition, and Ref diagnostics.
- [ ] Tiptap continues to own generic editor commands and extension behavior; no command implementation is duplicated in React state.
- [ ] Markdown round-trips, selection behavior, Bubble Rewrite Request locking and cancellation, Active Suggestion review, chapter navigation, and toolbar interactions remain unchanged.
- [ ] Extension callbacks receive current state without reading or writing mutable Refs during render-sensitive initialization.
- [ ] Obsolete state synchronization, exports, helpers, fixtures, and tests uncovered by the cleanup are removed in the same slice.
- [ ] No lint suppression, artificial scheduling workaround, blanket timeout increase, or weakened assertion is introduced.
- [ ] Focused Editor, Tiptap, and suggestion suites, typecheck, and scoped lint pass.

## Offline behavior

- [ ] Local editing, formatting, selection, and suggestion review remain usable without a server.
- [ ] Bubble Rewrite Requests continue to use the central AI capability before starting a server request.
- [ ] Offline mode triggers no silent request and does not persist ephemeral Bubble Rewrite Requests.
- [ ] Offline and server-unavailable Editor paths remain covered by existing contracts.

## Existing capabilities

- Inspected libraries and project abstractions: Tiptap extension configuration, ADR 0009, Locked Range and Reserved Range helpers, suggestion Store subscriptions, and existing Editor placement utilities.
- Reusable APIs, components, or utilities: Tiptap Editor lifecycle APIs, semantic suggestion Modules, toolbar state selectors, and focused Editor integration tests.
- Custom logic is necessary because Bubble Rewrite Request ownership, Locked Ranges, suggestion placement, and writer-visible menu state are Writingi product behavior outside Tiptap.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: xhigh

## Blocked by

None - can start immediately.

## Labels

- needs-triage
- editor
- react
- lint
- tiptap

