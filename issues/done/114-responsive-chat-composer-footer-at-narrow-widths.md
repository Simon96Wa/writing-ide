## Parent

- [issues/done/111-chat-model-picker-next-to-send-button.md](done/111-chat-model-picker-next-to-send-button.md)

## What to build

Make the chat composer footer responsive so the context chips, model picker, and send action stay readable and intentionally arranged as the chat panel becomes narrow.

The current footer layout starts to break when the chat window width is reduced. `Sources`, `Selected text`, the model picker, and the send button no longer remain clearly aligned or proportioned.

This issue should introduce explicit narrow-width behavior instead of relying on the default flex wrapping.

## Priority

Medium

## Type

AFK

## Acceptance criteria

- [ ] The chat composer footer remains visually ordered and usable across the full supported chat panel width range, including very narrow widths.
- [ ] `Selected text` is always shown with a compact preview label based on the first three characters plus `...`, followed by the count format `N Chars`.
- [ ] The `Selected text` chip stays next to the `Sources` chip on the context side of the footer instead of moving to its own row.
- [ ] The model picker and send button stay aligned on the same row as the context chips while the context area remains readable at narrow widths.
- [ ] At all widths, the visible text treatment for `Sources`, `Selected text`, the selected model label, and the send button is smaller and more compact than the current default so the footer scales down more gracefully.
- [ ] The responsive behavior is implemented intentionally in the chat composer layout and styles rather than being left to incidental wrapping.
- [ ] When the available chat panel width is below `350px`, the model picker remains available but collapses to an icon-only dropdown trigger without the model text label.
- [ ] When the available chat panel width is below `350px`, the send action switches from text button to icon-only button.
- [ ] The icon-only send action remains accessible, including an unchanged semantic button role and a clear accessible name such as `Send`.
- [ ] Hover and tooltip behavior for `Sources`, `Selected text`, and the model picker still works correctly in layouts where those elements remain visible.
- [ ] Tests cover the selection label format and the narrow-width responsive states, including model-icon-only and send-icon-only behavior below `350px`.

## Blocked by

None.

## Context

The current composer footer groups context chips on the left and actions on the right:

- `Sources`
- `Selected text`
- Gemini model picker
- `Send`

That works at comfortable widths, but it does not degrade well as the chat panel gets narrower. The current layout allows chips and actions to crowd each other, which makes the footer feel unstable and harder to scan.

The desired responsive hierarchy is:

- one context line on the left containing `Sources` and `Selected text`
- model picker and send action on the right

There is also a stronger compact-mode rule for narrow widths below `350px`:

- reduce the model picker to an icon-only dropdown trigger
- reduce `Send` to an icon-only control

This should stay a footer-layout issue. It does not require changing chat request behavior or model-selection persistence.

## Notes

- Prefer explicit responsive breakpoints in `app/src/styles/chat.css` over one-off inline logic unless the component truly needs width-aware rendering decisions.
- If the send button becomes icon-only below `300px`, use an existing product-consistent icon if one is already available nearby in the codebase.
- Be careful that entering the compact icon-only state below `350px` does not leave an orphaned open dropdown state.
- Keep tooltip-trigger hit areas usable even if the visual text size becomes smaller.
- If the implementation needs a DOM hook for CSS targeting, keep it local to the chat composer footer instead of introducing a broader layout dependency.
