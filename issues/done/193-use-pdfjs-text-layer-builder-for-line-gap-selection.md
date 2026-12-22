# Use PDF.js TextLayerBuilder for Line-gap Selection

## Status

- [x] In review

## Parent

- #190 - Create and Save Native PDF Highlights

## Type

AFK

## What was built

The PdfViewerTab now composes PDF.js' supported `PDFViewer`, which internally uses the standard `TextLayerBuilder` rather than the former raw `TextLayer`. Its `endOfContent` helper handles a drag through the empty space between text lines without expanding the selection backwards. PDFViewer cancels the builder when it releases the corresponding page surface; Writingi does not reproduce that private lifecycle.

## Acceptance criteria

- [x] Dragging a multi-line selection through line gaps delegates to PDF.js' standard selection handling.
- [x] The text layer remains compatible with native PDF Highlight creation.
- [x] Releasing a virtualized page also cancels its TextLayerBuilder.
- [x] The reader remains local and makes no network request.

## Verification

- `npm.cmd run typecheck`
- `npx.cmd vitest run src/components/PdfViewerTab.test.tsx src/utils/pdfjs.test.ts --reporter=verbose` — 13 tests passed.
- `npm.cmd run build`
- Post-refactor verification: `npx.cmd vitest run src/components/PdfViewerTab.test.tsx src/utils/pdfjs.test.ts --reporter=verbose` passes 7 focused tests. Browser-level fixture coverage remains follow-up work.

## Files changed

- `app/src/components/PdfViewerTab.tsx`
- `app/src/components/PdfViewerTab.test.tsx`
- `app/src/styles/editor.css`
- `app/src/utils/pdfjs.ts`

## Blocked by

None - implementation is ready for review.

## Labels

- pdf
- review
