# Portable GFM-Tabellen bearbeiten

## Parent

- [Markdown Editor Formatting](PRD.md)

## Type

AFK

## What to build

Add visual editing for portable GFM pipe tables. Writers can open, insert, edit, and remove basic tables, add or remove rows and columns, and toggle a single header row through a table toolbar menu. Saved documents and reloads preserve the table as GFM Markdown, including inside the sample workspace and accepted AI suggestions.

## Acceptance criteria

- [x] Existing basic GFM pipe tables render as editable tables and serialize back to equivalent pipe-syntax Markdown after save and reload.
- [x] The table toolbar menu inserts a predictable basic table with a header row and editable cells.
- [x] When the cursor is in a table, its menu supports adding/removing rows and columns, toggling the header row, and deleting the table.
- [x] Table-context actions are disabled or unavailable outside a table; unrelated toolbar controls remain intact.
- [x] Tables in accepted Markdown suggestions render through the same editor schema and remain editable.
- [x] The sample workspace retains its source tables instead of converting them to lists.
- [x] Table controls are accessible and keyboard-operable, and the editor remains usable in narrow panels through the existing horizontal toolbar scrolling.

## Offline behavior

- [x] Locally usable parts work without network connectivity or a server.
- [x] Server-dependent actions use the central `connectivity/capabilities` boundary.
- [x] Offline mode triggers no silent requests and does not cache workspace or user data without explicit control.
- [x] Offline, reconnection, and server-unavailable states are tested where existing AI-suggestion behavior is exercised; table editing itself requires none.

## Existing capabilities

- Inspected libraries and project abstractions: `@tiptap/markdown` supports GFM configuration; the repository does not yet install Tiptap's table extension. Tiptap provides a table schema and commands for insertion, row/column mutation, header toggling, and deletion.
- Reusable APIs, components, or utilities: EditorPanel's Markdown boundary, toolbar popover pattern, horizontal scrolling toolbar, Markdown suggestion parsing, sample-workspace source adapter, and editor integration tests.
- Custom logic is necessary only for application-specific toolbar presentation and Markdown round-trip coverage. Document-table semantics should use the supported Tiptap table extensions, not a custom table model.

## Blocked by

- [GFM-Aufgabenlisten im Editor und der Toolbar](172-gfm-task-lists.md), which establishes the shared GFM Markdown configuration.

## Labels

- needs-triage

## Implementation status (2026-08-26)

Completed.

- Key decisions: added Tiptap's version-matched table extension and use its table, row, header, and cell schema plus native mutation commands; the toolbar exposes an accessible menu with insertion always available and table-context actions disabled outside a table. The table is deliberately non-resizable to preserve portable GFM semantics.
- Files changed: `app/package.json`, `app/package-lock.json`, `app/src/components/EditorPanel.tsx`, `app/src/styles/editor.css`, `app/src/__tests__/EditorPanel.test.tsx`, `app/src/onboarding/sample-workspace.ts`, and `app/src/onboarding/sample-workspace.test.ts`.
- Coverage: GFM parse/render, keyboard-operated insertion, disabled out-of-context menu actions, row/column/header/delete mutations, pipe-syntax save/reload, accepted table suggestions, and retained sample-workspace tables.
- Verification: `npm run test` (587 passed, 1 skipped, 9 todo) and `npm run typecheck` both passed.
- Blockers or next-iteration notes: none.

## Regression update (2026-08-29)

- Fixed: `Tab` inside a table cell now delegates to Tiptap's table navigation rather than the editor's paragraph-to-bullet-list shortcut. It moves to the next cell without creating a list.
- Coverage: added an EditorPanel regression test that tabs from one table cell to the next, enters text there, and asserts that no list is created.
- Verification: focused regression test and `npm run typecheck` passed. The complete EditorPanel test file exceeded the local 30-second execution window before reporting a final summary.
