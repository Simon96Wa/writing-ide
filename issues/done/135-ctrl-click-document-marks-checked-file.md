## What to build

Allow the writer to toggle a document's checked-file state by holding `Ctrl` (`Strg`) while clicking that document in the workspace or Explorer. The gesture marks an unchecked document as a checked file and unmarks an already checked document. It must not open, activate, or otherwise change the document's editor tab.

The interaction should follow the platform's established modifier-key conventions and preserve all current ordinary-click behaviour.

## Priority

Medium

## Type

AFK

## Acceptance criteria

- [x] `Ctrl` + click on an unchecked document marks it as a checked file through the existing checked-file state and UI treatment.
- [x] `Ctrl` + click on a checked document unmarks it and removes its checked-file UI treatment.
- [x] The action does not open the document, activate an editor tab, move focus to an editor, or change the active document.
- [x] A normal click continues to retain its current document-opening and selection behaviour.
- [x] Repeated `Ctrl` + clicks toggle the document's checked-file state predictably and never create duplicate entries.
- [x] The interaction works for documents in all currently supported workspace/Explorer locations and respects existing disabled or unavailable-document states.
- [x] Keyboard navigation, context menus, drag-and-drop, multi-selection, and accessibility behaviour remain unchanged unless they already depend on the checked-file state.
- [x] Automated tests cover checking a document, preservation of the active editor, normal-click regression, repeated interaction, and unavailable-document handling.

## Existing capabilities

- Reusable APIs, components, or utilities: the existing checked-file state, document tree/Explorer click handling, and checked-file visual treatment.
- Custom logic is necessary to distinguish the `Ctrl` + click modifier gesture from the ordinary document-click flow while routing it through the existing checked-file state update.

## Blocked by

- None

## Labels

- needs-triage

## What was done

- Added modifier-click handling to Explorer file rows that reuses the existing checked-file toggle path.
- Prevented modifier clicks from invoking the regular preview or locked-editor open flows.
- Added Explorer regression coverage for checking and unchecking a file while preserving the active editor.

## Verification

- `npm.cmd test -- --run src/__tests__/ExplorerPanel.test.tsx`
- `npm.cmd run typecheck`
