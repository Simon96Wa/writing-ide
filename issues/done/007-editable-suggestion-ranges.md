## Parent

[ADR 0003: Safe anchored rewrite suggestions](../../docs/adr/0003-safe-anchored-rewrite-suggestions.md)

## What to build

Make AI suggestions editable inside the editor, both for the original text being replaced (red delete range) and for the proposed replacement text (green insert range).

The key behavior is:

- If the original text to be replaced is edited by the user inside the red range, the red strike-through range expands or shrinks with the edited content.
- If that suggestion is later rejected, the current user-edited red-text variant remains in the document.
- If that suggestion is later accepted, the full red range disappears, including the user's edits inside that red range.

- If the proposed replacement text is edited by the user inside the green range, the green suggestion range expands or shrinks with the edited content.
- If that suggestion is later accepted, the current user-edited green-text variant is applied into the document.
- If that suggestion is later rejected, the full green range disappears, including the user's edits inside that green range.

At the moment the green suggestion text is not editable at all; this issue closes that gap.

## Acceptance criteria

- [x] The delete/original side of a suggestion can be edited in place by the user.
- [x] The insert/proposed side of a suggestion can be edited in place by the user.
- [x] Editing inside the red delete range updates the visible tracked-change range instead of breaking the suggestion immediately.
- [x] Editing inside the green insert range updates the visible tracked-change range instead of breaking the suggestion immediately.
- [x] Rejecting a suggestion restores or keeps the latest user-edited red-side content.
- [x] Accepting a suggestion applies the latest user-edited green-side content.
- [x] Accepting a suggestion removes any user edits that only live inside the red-side range.
- [x] Rejecting a suggestion removes any user edits that only live inside the green-side range.
- [x] Tests cover editing, accepting, and rejecting for both the red and green sides.

## Outcome

Implemented editable suggestion ranges with live behavior on both sides of the tracked change:

- Red delete ranges now stay anchored while the user edits inside them, and the current edited delete text is preserved for later reject/accept behavior.
- Green insert ranges are editable inline in the editor and keep focus while typing, while still applying the latest edited replacement on accept.
- Suggestion lifecycle remains stable across active/inactive tabs so hidden editors do not discard the active batch.
- Hover actions and Accept All / Reject All remain available while suggestions are active.

## Files changed

- `app/src/suggestions/apply.ts`
- `app/src/suggestions/store.ts`
- `app/src/components/EditorPanel.tsx`
- `app/src/styles/editor.css`
- `app/src/setupTests.ts`
- `app/src/__tests__/EditorPanel.test.tsx`

## Tests

- `npm.cmd run test -- src/__tests__/suggestions.test.ts src/__tests__/EditorPanel.test.tsx`
- `npm.cmd run typecheck`

## Design notes

- The suggestion model likely needs separate mutable state for:
  - the current delete-side content
  - the current insert-side content
  - the anchor/match identity that ties both sides to one suggestion
- The current widget-based green rendering may need to be replaced by an inline editable representation, because a ProseMirror widget is not enough if users must type into the suggestion text itself.
- This issue should preserve the tracked-change mental model: red means "would be removed", green means "would be inserted", even after user edits.
- If edits outside the suggestion ranges invalidate the anchor or surrounding context, that should remain a separate stale-suggestion concern and not be silently folded into this issue.

## Blocked by

[issues/done/004-hover-ui-metadata-actions.md](004-hover-ui-metadata-actions.md)

