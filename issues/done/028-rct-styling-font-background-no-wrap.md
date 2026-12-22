## What to build

Style the react-complex-tree (RCT) components to match the existing app design — fonts, colors, and text overflow behavior.

## Background

The RCT mock in `__mocks__/react-complex-tree.tsx` renders raw DOM without matching our design system. The real RCT library renders its items similarly. We need to override RCT's default styling via CSS to match:

- Font family: `var(--font-body)` / `var(--font-display)` where appropriate
- Background: transparent or `var(--bg)` depending on context
- Text overflow: names must NOT wrap, they stay on a single line and are truncated by the panel divider

## Acceptance criteria

- [ ] RCT items use `var(--font-body)` (13px) for names, matching `.tree-name` in [explorer.css](app/src/styles/explorer.css)
- [ ] RCT items use the app's background color scheme, not RCT defaults
- [ ] Folder/file names display on a single line without wrapping
- [ ] Long names are truncated with ellipsis when they exceed the panel width
- [ ] No checkbox styling changes in this issue — that is handled by [016-checkbox-selection-cascade.md](016-checkbox-selection-cascade.md)

## Technical approach

RCT renders items with classes like `rct-tree-item-button`. Add CSS overrides targeting RCT's internal class names to:

1. Set `font-family`, `font-size`, `color` on `.rct-tree-item-button`
2. Set `white-space: nowrap`, `overflow: hidden`, `text-overflow: ellipsis` on name elements
3. Set `background` on RCT containers to match the app theme

Check the RCT documentation for the actual class names it injects, then add overrides to `explorer.css` or a new `rct-overrides.css` file.

## Status

**Done.**

## Changes

- Added RCT override block to [app/src/styles/explorer.css](app/src/styles/explorer.css) targeting RCT's internal class names:
  - `.rct-tree-root` → `background: var(--panel-bg) !important` (fixes the grey default `#f6f8fa`)
  - `.rct-tree-item-button` → `font-family: var(--font-body)`, `font-size: 13px`, `color: var(--ink)`, `white-space: nowrap`, `overflow: hidden`, `text-overflow: ellipsis`
  - `.rct-tree-item-row`, `.rct-tree-item-label` → `overflow: hidden`
  - `.rct-tree-item-text` → `overflow: hidden`, `text-overflow: ellipsis`, `white-space: nowrap`
- No checkbox styling — that's handled by [016-checkbox-selection-cascade.md](016-checkbox-selection-cascade.md)
