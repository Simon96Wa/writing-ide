## What to build

Add vertical indent guide lines to the Explorer tree (like VS Code's tree lines) to visually show hierarchy depth.

## Background

In the current tree view, it's difficult to see which nested items belong to which parent, especially with deep folder structures. VS Code uses fine vertical lines that connect parent items to their children, making the hierarchy immediately clear.

## Acceptance criteria

- [ ] Vertical lines appear to the left of child items indicating their depth level
- [ ] Lines connect visually to parent items (similar to VS Code's tree indent guides)
- [ ] Lines use CSS `border-left` on child container elements
- [ ] Lines are subtle (e.g., `1px solid var(--border-color)` or similar)
- [ ] Lines do not interfere with expand/collapse functionality

## Technical approach

In the RCT tree CSS, each nested `ol.tree-children` or item container can get a `border-left` style. The depth can be calculated from the item's index path or by using RCT's built-in `depth` data if available.

CSS approach:
```css
.tree-children {
  border-left: 1px solid var(--tree-line-color);
  padding-left: 1em;
  margin-left: 0.5em;
}
```

Or per-item based on data attributes:
```css
[data-depth="1"] { padding-left: 1em; }
[data-depth="2"] { padding-left: 2em; }
/* etc. */
```

## Dependencies

- [issues/028-conditional-file-icons.md](../done/028-conditional-file-icons.md) â€” RCT styling foundation

## Status

Ready for implementation.
