# Listen über die Toolbar ein- und ausrücken

## Parent

- [Markdown Editor Formatting](PRD.md)

## Type

AFK

## What to build

Make the Editor's existing list-specific Tab and Shift+Tab hierarchy behavior available through fixed-toolbar indent and outdent controls. The controls operate only on valid bullet or ordered list positions and preserve the existing Markdown nesting round-trip.

## Acceptance criteria

- [ ] The toolbar provides accessible Einrücken and Ausrücken actions in the list group.
- [ ] Einrücken nests the current eligible bullet or ordered list item exactly as the existing Tab behavior does.
- [ ] Ausrücken lifts the current nested list item exactly as the existing Shift+Tab behavior does.
- [ ] Both actions are disabled outside list contexts and when the structural action is unavailable.
- [ ] Toolbar actions preserve valid nested Markdown after save and reload.
- [ ] Existing Tab/Shift+Tab behavior, focus protection, and bullet/ordered-list toolbar actions continue to work.

## Completion

- Added accessible **Indent list item** and **Outdent list item** controls to the fixed list toolbar.
- Reused Tiptap's existing `sinkListItem` and `liftListItem` commands so toolbar behavior remains identical to Tab and Shift+Tab, including structural availability checks.
- Added EditorPanel integration coverage for bullet and ordered-list indentation, nested-item outdenting, unavailable states, tooltips, and Markdown save/reload round-tripping.
- Files changed: `app/src/components/EditorPanel.tsx`, `app/src/__tests__/EditorPanel.test.tsx`, and this issue file.
- Verification: `npm run test` (583 passed, 1 skipped, 9 todo) and `npm run typecheck` passed.
- Blockers: none.

## Offline behavior

- [x] Locally usable parts work without network connectivity or a server.
- [x] Server-dependent actions use the central `connectivity/capabilities` boundary.
- [x] Offline mode triggers no silent requests and does not cache workspace or user data without explicit control.
- [x] Offline, reconnection, and server-unavailable states are not applicable because list hierarchy editing is entirely local.

## Existing capabilities

- Inspected libraries and project abstractions: Tiptap's list-item commands and the existing EditorPanel keyboard handler already provide list-specific nesting behavior.
- Reusable APIs, components, or utilities: existing list controls, toolbar button semantics, EditorPanel list-indentation tests, and Markdown reload serialization.
- Custom logic is unnecessary for hierarchy semantics; the slice exposes the established list commands without enabling arbitrary paragraph indentation.

## Blocked by

None - can start immediately.

## Labels

- needs-triage
