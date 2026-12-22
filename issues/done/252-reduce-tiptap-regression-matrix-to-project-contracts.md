# Reduce the Tiptap Regression Matrix to Project Contracts

## Type

AFK

## What to build

Reduce Editor tests that re-prove documented Tiptap commands and extension behavior. Retain concise, observable contracts for the project's configured Markdown behavior, task-list conversion, table compatibility, read-only state, save/dirty integration, Suggestions, Bubble Rewrite Request locks, and deeplinks.

## Acceptance criteria

- [ ] One representative tracer remains for each configured editor command family and extension integration.
- [ ] Repeated DOM tests of upstream block, list, table, indentation, and keyboard behavior are removed or consolidated only when each surviving row represents a distinct project contract.
- [ ] Markdown round-trips remain covered for every configured feature that affects portable document content.
- [ ] Bullet-to-Task conversion, read-only behavior, dirty/save wiring, Suggestions, locked ranges, and Bubble Rewrite Requests retain focused regression coverage.
- [ ] Existing native Tiptap decisions from issues 229 through 233 remain intact and are not reimplemented with custom commands.
- [ ] Editor suite runtime and test count are measured before and after; no user-visible editor behavior regresses.

## Offline behavior

- [ ] Local document editing, Markdown conversion, existing Suggestions, and locked-range review remain testable without a server.
- [ ] New assistant requests remain capability-gated and no test starts a live request.

## Existing capabilities

- Inspected libraries and project abstractions: Tiptap command chains, `useEditorState`, configured extensions, native task-list behavior, and Markdown support own the upstream editor behavior.
- Reusable APIs, components, or utilities: existing suggestion matcher, placement, locked-range, Bubble Rewrite Request, Markdown round-trip, and editor integration tests provide the project-owned contracts.
- Custom logic remains necessary only for application-specific conversion, suggestion, lock, and persistence behavior.

## Recommended LLM reasoning

- Model: gpt-5.6-terra
- Reasoning effort: high

## Blocked by

None - can start immediately.

## Labels

- needs-triage
- editor
- testing
- tiptap
- refactoring

## Implementation notes

- Kept the integration contracts that are owned by Writingi: portable Markdown import/export, task-list conversion and state round-tripping, table editing and GFM round-tripping, read-only controls, save/dirty wiring, suggestions, Bubble Rewrite Requests and locked ranges, and deeplinks.
- Removed nine repeated tests of documented Tiptap keyboard and toolbar mechanics (table-cell Tab navigation, table insertion, direct task-list creation, list indentation variants, and paragraph Tab behavior). The remaining representative tests continue to exercise the configured project integrations without re-proving upstream commands.
- Changed files: `app/src/__tests__/EditorPanel.test.tsx` and this issue record.
- Measured test surface: EditorPanel integration cases reduced from 123 to 114. The focused suite passed 114 tests in 28.28 seconds; the full suite passed 559 tests with 7 active skips in 108.32 seconds. `npm --prefix app run typecheck` also passed.
- Notes for next iteration: the full suite still emits existing React `act` warnings in EditorPanel suggestion tests and version-pinned PDF.js environment warnings; no new warnings were introduced by this deletion-only refactor.
