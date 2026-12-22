## What to build

Make the editor always stretch to the full available height of the editor panel, regardless of how much text the current document contains.

At the moment, the editor's vertical size is influenced by content length, so short or empty documents can leave unused space below the editable area. This should be adjusted so the editor always reaches its maximum downward extent inside the panel.

## Acceptance criteria

- [x] The editable surface fills the available vertical space of the editor panel even when the document is empty.
- [x] The editable surface also fills the available vertical space for short documents with only a few lines of text.
- [x] The editor height no longer visually depends on content length.
- [x] Extra space appears as usable editor area below the document content rather than collapsing the editor container.
- [x] Existing behavior for long documents remains intact, including scrolling.
- [x] The change works consistently when switching between empty, short, and long documents.

## Why this matters

- It makes the editor feel stable and intentional instead of resizing based on content length.
- It avoids awkward empty space below the editor when working in short notes.
- It aligns the editing experience more closely with writing tools that present a full page/work area independent of current content length.

## Implementation Notes

- Scope this issue to editor layout and sizing only; do not include autofocus or caret-placement behavior.
- Investigate the layout relationship between the editor panel container, the editor content wrapper, and the actual editable surface in `app/src/components/EditorPanel.tsx` and related editor styles.
- Ensure the solution uses the panel's available height rather than relying on document content to define the editor's minimum size.
- Preserve the current scroll behavior and avoid introducing duplicate scroll containers unless required.
- Verify that toolbar, tab bar, and panel chrome sizing continue to behave correctly after the layout change.

## Dependencies

None - can start immediately.

## Related

- [issues/058-empty-document-editor-autofocus.md](../archive/058-empty-document-editor-autofocus.md)
- [issues/done/057-header-chrome-obsidian-redesign.md](057-header-chrome-obsidian-redesign.md)

## What was done

- Added a dedicated `editor-content-shell` wrapper in the existing editor panel so the editable area has a stable full-height flex container independent of document length.
- Updated the editor layout CSS so the panel body, editor surface, content wrapper, and `.ProseMirror` node form a continuous height chain down to the editable surface.
- Kept long-document behavior intact by preserving the existing scroll container on the editor surface instead of introducing a second scrolling layer.
- Added a regression test that verifies the new full-height shell structure is rendered around the active editor content.

## Key decisions

- Kept the fix scoped to layout only and did not mix it with the empty-document autofocus work from `058`.
- Solved the collapse by strengthening the existing container hierarchy with `flex`, `min-height: 0`, and `height: 100%` where needed rather than changing editor behavior or replacing the editor implementation.
- Preserved the current centered editor width and toolbar/tab chrome structure so only the vertical sizing behavior changes.

## Files changed

- `app/src/components/EditorPanel.tsx`
- `app/src/styles/editor.css`
- `app/src/__tests__/EditorPanel.test.tsx`
- `issues/done/059-editor-full-height-independent-of-content.md`

## Verification

- `npm.cmd run test -- EditorPanel`
- `npm.cmd run typecheck`

## Notes

- No known blockers.

