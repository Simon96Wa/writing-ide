## Parent

[ADR 0003: Safe anchored rewrite suggestions](../../docs/adr/0003-safe-anchored-rewrite-suggestions.md)

## What to build

Improve the inline suggestion detail card in the editor so it closes reliably on click-away inside the editor and retargets cleanly when the user clicks a different suggestion.

This slice is about interaction behavior only. It should not change suggestion matching or accept/reject document updates.

## Priority

Medium

## Type

UX polish

## Acceptance criteria

- [x] When a suggestion detail card is open and the user clicks normal editor content, the card closes.
- [x] When the user clicks another suggestion, the open card switches to that suggestion instead of staying on the previous one.
- [x] Clicking inside the detail card itself does not immediately dismiss it before the button action runs.
- [x] Accept and Reject still behave exactly as today and close the card after the action completes.
- [x] Existing hover and focus access paths do not regress unless they directly conflict with the click-away behavior.
- [x] Editor UI tests cover click-away dismissal and switching between two suggestions.

## Blocked by

None - can start immediately

## Context

The current editor suggestion UI is rendered from `app/src/components/EditorPanel.tsx` and stores the open card state in local `hoverState`. The card is shown through `showHoverForNode(...)` when the event target is inside `[data-suggestion-id]`, but non-suggestion clicks currently do not actively clear that state.

That leaves stale suggestion cards visible even after the user has clicked elsewhere in the editor. From a user perspective, the card feels "stuck" instead of being attached to the current interaction target.

## Notes

- Keep the issue scoped to open/close and retarget behavior.
- Do not mix scroll or viewport collision logic into this slice.
- If helpful, extract a small helper for deciding whether an event target should keep, switch, or dismiss the open suggestion card.

## Outcome

Implemented click-away dismissal and clean retargeting for the inline suggestion detail card:

- Clicks on normal editor content now close the open suggestion card.
- Clicking a different suggestion switches the open card to the new target.
- Clicks inside the card itself are ignored by the click-away logic so Accept/Reject still run before the card closes.
- Existing hover and focus entry paths remain in place.

## Files changed

- `app/src/components/EditorPanel.tsx`
- `app/src/__tests__/EditorPanel.test.tsx`

## Tests

- `npm.cmd run test -- src/__tests__/EditorPanel.test.tsx`
- `npm.cmd run test`
- `npm.cmd run typecheck`

## Notes for next iteration

- Viewport collision and scroll repositioning remain intentionally out of scope for this issue and are left for issue `009`.

