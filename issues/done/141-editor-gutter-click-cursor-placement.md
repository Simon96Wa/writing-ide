# Issue 141: Place the cursor at the clicked editor-gutter height

## Problem

The editor currently treats every click in the empty area around the prose surface as a request to focus the document end. In a non-empty, scrolled document this moves both the cursor and the editor view to the bottom, even when the writer clicked beside an earlier visible line.

## What to build

Extend the blank-editor-area click behaviour for non-empty documents. A primary click in the left or right gutter must focus the editor and place the cursor at the document position nearest the click's vertical coordinate. Empty documents retain their start-position behaviour. Clicking below the final line may still place the cursor at the document end.

## Acceptance criteria

- [x] A primary click in the blank editor gutter of a non-empty document derives a cursor position from the click coordinates instead of always selecting the document end.
- [x] The coordinate lookup uses a horizontal coordinate inside the ProseMirror surface, so clicks in either gutter resolve reliably.
- [x] Focusing a gutter click does not request an additional scroll-to-selection; the current visible editor view remains stable.
- [x] A click below the document's final rendered line resolves to the end when that is the nearest valid position.
- [x] Empty documents continue to focus at the start.
- [x] Clicks on editable prose, suggestion controls, and hover cards retain their existing handling.
- [x] Focused tests cover coordinate clamping, a resolved gutter position, fallback behaviour, and the empty-document path.

## Out of scope

- Changing normal in-prose mouse selection behaviour
- Adding a visible line-number gutter
- Restoring a previously stored cursor position per tab

## Implementation notes

- Use ProseMirror's `EditorView.posAtCoords` to map the pointer height to a document position.
- Clamp only the horizontal pointer coordinate to the editable surface; preserve the pointer height so the position follows the clicked line.
- Use TipTap `focus(position, { scrollIntoView: false })` for this interaction.

## Labels

- bug
- editor
- ux

## Implementation summary

- Added a coordinate resolver that clamps a gutter click horizontally into the ProseMirror surface while retaining its vertical position.
- Blank-area clicks now use the resolved position and focus without requesting scroll-to-selection; unresolved positions deliberately fall back to the document end.
- Retained the empty-document start-focus path and existing target exclusions.
- Added focused coverage for left and right gutter clamping plus unavailable geometry/fallback handling.

## Verification

- `npm.cmd run test -- --run src/__tests__/EditorPanel.test.tsx`
- `npm.cmd run typecheck`
