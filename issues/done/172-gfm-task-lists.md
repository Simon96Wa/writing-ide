# GFM-Aufgabenlisten im Editor und der Toolbar

## Parent

- [Markdown Editor Formatting](PRD.md)

## Type

AFK

## What to build

Enable GitHub-Flavored Markdown task lists in the Editor. A writer can open `- [ ]` and `- [x]` items as interactive checklists, create or toggle an Aufgabenliste from the fixed toolbar, change a task's checked state, save it as GFM Markdown, and see the same state after reload. Accepted AI suggestions containing task-list Markdown use the same editor structure.

## Acceptance criteria

- [x] Opening Markdown with unchecked and checked GFM task items renders editable checklists with the matching states.
- [x] The toolbar can turn the current compatible list or selection into an Aufgabenliste and indicates its active state.
- [x] Toggling a task updates the emitted Markdown to the matching `- [ ]` or `- [x]` syntax and survives save and reload.
- [x] Bullet, ordered, and task lists remain visually and structurally distinct.
- [x] Markdown task lists in accepted suggestions render and save through the same path.
- [x] New controls have accessible names, tooltips, correct active/disabled feedback, and do not regress existing toolbar controls.

## Offline behavior

- [x] Locally usable parts work without network connectivity or a server.
- [x] Server-dependent actions use the central `connectivity/capabilities` boundary.
- [x] Offline mode triggers no silent requests and does not cache workspace or user data without explicit control.
- [x] Offline, reconnection, and server-unavailable states are tested where existing AI-suggestion behavior is exercised; task-list editing itself requires none.

## Existing capabilities

- Inspected libraries and project abstractions: `@tiptap/markdown` and `@tiptap/starter-kit` are installed; task-list support is not currently installed. Tiptap's list extension provides `TaskList` and `TaskItem` and the Markdown manager supports GFM configuration.
- Reusable APIs, components, or utilities: the EditorPanel Markdown load/save boundary, fixed toolbar button pattern, active/disabled states, existing suggestion Markdown parsing, and EditorPanel reload tests.
- Custom logic is necessary because task lists are absent from the present editor schema; use Tiptap's supported task-list extension rather than a bespoke checkbox document model.

## Blocked by

None - can start immediately.

## Implementation status (2026-08-26)

Completed.

- Key decisions: reused the installed Tiptap `TaskList` and `TaskItem` schema; added a small conversion path for existing bullet and ordered lists because Tiptap's stock toggle cannot exchange their `listItem` nodes for `taskItem` nodes.
- Files changed: `app/src/components/EditorPanel.tsx`, `app/src/styles/editor.css`, and `app/src/__tests__/EditorPanel.test.tsx`.
- Coverage: editable parsing, toolbar creation and conversion, active and disabled feedback, GFM check-state round-trip, distinct list structures, and accepted Markdown suggestions.
- Verification: `npm run test` (561 passed, 1 skipped, 9 todo) and `npm run typecheck` both passed.
- Blockers or next-iteration notes: none.

## Completion update (2026-08-29)

- Fixed the browser layout regression discovered during E2E review: Tiptap's interactive `TaskItem` node view marks its item with `data-checked`, but does not add `data-type="taskItem"` to the `<li>`. Task-list CSS is therefore anchored at the stable parent `ul[data-type="taskList"]`, which keeps each checkbox and its editable text on one row.
- Browser E2E verification confirmed that task text renders next to its checkbox.
- Verification: `npm.cmd run typecheck` passed; the production build contains the task-list selector.

## Labels

- needs-triage
