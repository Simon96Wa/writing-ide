## Parent

[ADR 0003: Safe anchored rewrite suggestions](../../docs/adr/0003-safe-anchored-rewrite-suggestions.md)

## What to build

Visually emphasize the inline suggestion whose detail card is currently open so the edited range is easier to track inside the editor.

When a suggestion card is shown, the corresponding inline suggestion highlight should become more pronounced than the default state. In practice, the green and red suggestion colors should become slightly stronger for that active suggestion only.

This slice is about active-state visual emphasis only. It should not change hover-card positioning, dismissal rules, or accept/reject behavior.

## Priority

Medium

## Type

UX polish

## Acceptance criteria

- [x] When a suggestion detail card is open, the matching inline suggestion range in the editor switches to an active highlighted state.
- [x] The active state is visually stronger than the default suggestion styling for both addition-style and removal-style suggestions.
- [x] Only the suggestion that currently owns the open detail card gets the stronger highlight.
- [x] When the card closes, the suggestion returns to the normal non-active styling.
- [x] Switching the open card from one suggestion to another also moves the stronger inline highlight immediately.
- [x] The stronger colors still preserve text readability and do not make the editor selection or suggestion text hard to understand.
- [x] Editor UI tests cover activation, deactivation, and switching between two suggestions.

## Blocked by

None - can start immediately

## Context

The editor already tracks which suggestion detail card is currently open in `app/src/components/EditorPanel.tsx`. That makes it possible to reuse the existing open-suggestion state to style the matching inline suggestion range as the active one.

Right now the card provides focus for the metadata and actions, but the affected range in the document does not stand out enough once several suggestions are visible at the same time. Strengthening the inline green/red styling for the suggestion behind the open card would make the relationship between card and document much clearer.

## Notes

- Reuse the existing open-card suggestion identity instead of introducing a second hover or selection state model.
- Keep the default suggestion colors for non-active suggestions unchanged unless a small tuning is needed for contrast with the active state.
- Prefer a dedicated modifier class or data attribute for the active suggestion so the styling stays easy to test.
- Scope this issue to visual emphasis only; placement, click-away behavior, and card content remain unchanged.

## Outcome

Implemented a dedicated active-highlight state for the suggestion that currently owns the open detail card.

- The red inline delete range now receives an explicit active decoration state when its card is open.
- The paired green replacement field is visually reinforced through adjacent active styling so the whole suggestion reads as one focused unit.
- Active styling follows card open, close, and suggestion-to-suggestion switching without changing accept/reject behavior or card positioning.
- The final color pass was tuned a bit stronger after implementation so the active state is easier to spot while still feeling matte rather than neon.

## Files changed

- `app/src/components/EditorPanel.tsx`
- `app/src/suggestions/apply.ts`
- `app/src/styles/editor.css`
- `app/src/__tests__/EditorPanel.test.tsx`

## Tests

- `npm.cmd run test -- src/__tests__/EditorPanel.test.tsx`
- `npm.cmd run test`
- `npm.cmd run typecheck`

## Related

- [issues/done/004-hover-ui-metadata-actions.md](004-hover-ui-metadata-actions.md)
- [issues/done/008-editor-suggestion-card-click-away-dismiss.md](008-editor-suggestion-card-click-away-dismiss.md)
- [issues/done/009-editor-suggestion-card-scroll-and-viewport-positioning.md](009-editor-suggestion-card-scroll-and-viewport-positioning.md)

