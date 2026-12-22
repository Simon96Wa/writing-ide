# Add Annotation Mode Buttons to the PDF Reading Guide

## Type

AFK

## What to build

When the Reading Guide is visible, place Highlight and Draw icon buttons vertically just above its line. Align the stack with the existing chapter and Highlight List buttons: 19 px from the left edge while the pointer is in the left half of the reader, or 19 px from the right edge while it is in the right half. Show only one stack at a time.

Reuse the toolbar icons, tooltips, active state, annotation permissions, and mode actions. Color and thickness menus remain in the toolbar. The guide controls only toggle the current PDF.js Highlight or Ink mode and do not create a separate annotation path.

## Acceptance criteria

- [x] The two buttons appear only with the Reading Guide, stacked above the line at the left or right edge according to the pointer's half of the reader.
- [x] Both buttons use the toolbar icons, tooltip text, `aria-pressed`, active state, and annotation permission behavior; no menu arrows appear beside the guide.
- [x] Toggling either guide button updates the same PDF.js annotation mode and toolbar state. Existing toolbar color and thickness settings apply.
- [x] The line remains non-interactive, and the buttons are a sibling overlay outside PDF.js page DOM and scrolling layout.
- [x] One focused regression test covers placement, mode synchronization, and disabled permissions.
- [ ] Visually confirm the stacks at both sides while scrolling a PDF and at a narrow editor width.

## Implementation notes

- Extend `PdfViewerTab` and its reader overlay CSS only. Keep PDF.js 6.3.289 responsible for editor mode, annotations, rendering, and serialization.
- The pointer half is transient reader UI state; the selected annotation mode remains the existing PDF.js viewer state.
- The two buttons reuse `requestAnnotationToolMode` through the existing Highlight and Draw actions. Their active state still comes from PDF.js `annotationeditormodechanged`, and toolbar palette settings are shared.
- The controls are siblings of `.pdf-viewer-pages`, above the decorative reading line. Only the buttons receive pointer events; the line and the rest of the overlay remain click-through.

## Verification

- `npm.cmd test -- --run src/components/PdfViewerTab.test.tsx`: 81 passed.
- `npm.cmd run typecheck`: passed.
- `npm.cmd run lint`: 0 errors, 73 existing warnings.
- `git diff --check`: passed.
- Browser visual inspection is pending because no browser was available in the development environment.

## Existing capabilities

- Inspected `pdfjs-dist` 6.3.289's installed `PDFViewer.annotationEditorMode` declaration and viewer implementation. The feature continues through that existing viewer mode boundary; it does not alter a page, annotation layer, document, or save path.
- PDF.js describes the Viewer as the UI layer built on its display layer: https://mozilla.github.io/pdf.js/getting_started/?lang=en

## Blocked by

None.

## Labels

- pdf
- reader
- annotations
- interaction
