## Parent

[ADR 0003: Safe anchored rewrite suggestions](../../docs/adr/0003-safe-anchored-rewrite-suggestions.md)

## What to build

Make the inline suggestion detail card stay correctly anchored inside the scrollable editor and keep it within the visible editor viewport when space below or to the right is limited.

This slice is about positioning and collision handling, not interaction rules.

## Priority

Medium

## Type

UX polish

## Acceptance criteria

- [x] The suggestion detail card stays visually aligned with its suggestion when the editor surface scrolls vertically.
- [x] Horizontal positioning is also corrected so the card does not drift when the editor viewport or anchor position changes.
- [x] If there is not enough visible space below the anchor, the card is rendered above the suggestion instead.
- [x] If there is not enough visible space on the right, the card is shifted or right-aligned so it remains fully visible.
- [x] The card is clamped to the visible editor viewport and does not render cut off outside the editor panel.
- [x] Repositioning reacts to relevant layout changes such as editor scroll and container resize.
- [x] Tests cover the positioning policy with bottom-edge and right-edge cases.

## Blocked by

None - can start immediately

## Context

The current card position is calculated in `app/src/components/EditorPanel.tsx` from `getBoundingClientRect()` and stored as absolute `top` and `left` coordinates relative to `.editor-surface`. The card itself is rendered as `.suggestion-hover-card` with `position: absolute` inside a scrollable `.editor-surface` in `app/src/styles/editor.css`.

Because the position is captured once from the anchor node and not managed as a viewport-aware placement, the card can drift after scrolling and can overflow the visible editor area near the bottom or right edge.

## Notes

- Keep this separate from click-away dismissal behavior.
- A small placement helper that takes anchor rect, surface rect, card size, and scroll offsets would make the behavior easier to test.
- It is fine to preserve the current visual styling as long as placement becomes stable and fully visible.

## Done

Kept the suggestion detail card anchored to live suggestion DOM geometry instead of storing a one-time absolute position, which fixes scroll drift and lets the card react to viewport constraints.

Key decisions made:
- Added a pure placement helper that converts live anchor and surface rects into `.editor-surface` content coordinates, flips above when space below is insufficient, right-aligns when needed, and clamps inside the visible viewport.
- Refactored `EditorPanel` so the open card tracks `suggestionId` and recomputes placement from live measurements on open, editor scroll, window resize, and observed element resize.
- Covered the policy in a pure helper test suite and added `EditorPanel` regressions for scroll anchoring plus bottom/right viewport handling.

Files changed:
- `app/src/components/EditorPanel.tsx`
- `app/src/components/suggestionCardPlacement.ts`
- `app/src/__tests__/EditorPanel.test.tsx`
- `app/src/__tests__/suggestionCardPlacement.test.ts`

Verification:
- `npm.cmd run test`
- `npm.cmd run typecheck`

Blockers or notes for next iteration:
- The current positioning behavior preserves the existing card styling; a follow-up polish slice could add placement-specific affordances such as arrows or subtle motion if needed.

