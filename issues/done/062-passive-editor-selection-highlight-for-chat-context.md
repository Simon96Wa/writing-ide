## What to build

Keep editor text selections visibly highlighted even after focus moves from the editor to the chat panel, as long as that selection is still being used as chat context.

The current behavior keeps the selection logically in chat context, but the visual selection disappears once the user clicks into the chat UI. That makes it harder to understand which exact passage is currently attached to the prompt.

## Priority

Medium

## Type

UX polish

## Acceptance criteria

- [x] When a user selects text in the active editor and that selection is included in chat context, the selected range remains visibly marked after focus moves to the chat panel.
- [x] The unfocused selection uses a passive visual state that is clearly different from the active focused selection state.
- [x] The passive selection style should feel subdued, for example gray instead of the normal active blue browser/editor selection color.
- [x] Returning focus to the editor restores the normal active selection appearance.
- [x] Clearing the selection or changing context so the selection is no longer used by chat also removes the passive highlight.
- [x] The passive selection rendering does not incorrectly suggest that the editor still has keyboard focus.

## Why this matters

- Users lose the visual connection between the chat context chip and the actual selected passage.
- The current behavior makes selection-based prompting feel fragile or ambiguous.
- A passive retained highlight would better communicate that the selection is still relevant, just not currently focused.

## Implementation Notes

- Treat this as a visual persistence layer for an existing selection, not as a second independent selection model.
- The styling should distinguish between focused and unfocused selection states clearly.
- Reuse existing editor selection state where possible instead of duplicating chat-context ownership logic.
- Check whether the editor framework already supports custom styling for blurred selections before introducing custom decorations.
- The implemented quick fix disables the custom passive highlight when the browser window itself loses focus, avoiding overlap with the system-level inactive selection highlight.

## Related

- [issues/done/037-chat-context-hierarchy-selected-text.md](037-chat-context-hierarchy-selected-text.md)
- [issues/done/055-chat-composer-footer-context-chips.md](055-chat-composer-footer-context-chips.md)

