# Issue 142: Consistent mouse cursor outside the editor writing surface

## Problem

When the editor is at the top of its scroll viewport, the empty gutter beside the centered writing surface inherits a text cursor from the editor shell. After scrolling, the same gutter shows the default mouse cursor. This inconsistent feedback makes a non-editable area look editable.

## Acceptance criteria

- [x] The pointer over the area outside the visible writing surface always uses the default mouse cursor, independent of the editor scroll position.
- [x] The actual TipTap writing surface continues to use the text cursor.
- [x] The layout, editor focusing behavior, and scroll behavior remain unchanged.

## What was done

- Scoped `cursor: text` to `.editor-content .ProseMirror`, the actual editable TipTap surface.
- Set the surrounding `.editor-content-shell` to `cursor: default`, so the side gutters consistently show the normal mouse pointer.

## Verification

- `npm.cmd run test -- src/__tests__/EditorPanel.test.tsx`
- `npm.cmd run typecheck`
