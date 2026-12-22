# Add Transient PDF Rotation Controls

## Parent

- #186 - PDF Reader and Native Annotations

## Type

AFK

## What to build

Add a clockwise rotation control to the PDF reader header. Rotation is an active PdfViewerTab view preference only: it immediately rerenders the reader at the new orientation but never mutates, serializes, dirties, or saves the PDF Document.

## Acceptance criteria

- [x] An accessible clockwise header action uses the rotated Bootstrap `arrow-clockwise` icon, rotates the active reader by 90 degrees, and wraps through the valid PDF.js rotations.
- [x] `R` rotates clockwise whenever the active PDF reader owns keyboard focus; repeated presses continue rotating, `Shift+R` is ignored, and typing in a form field, Find field, or annotation editor is never intercepted.
- [x] Rotation is scoped to the currently opened tab and resets to the original orientation when the PDF is reopened.
- [x] Rotation clears stale selection/tool geometry through the existing viewer lifecycle and never creates a PDF mutation, save request, dirty state, or preview-to-locked promotion.
- [x] Unit and browser-level fixtures verify repeated clockwise rotation, shortcut guards, rotation while pages are virtualized, and the absence of persistence side effects.

## Offline behavior

- [x] Rotation runs locally through PDF.js rendering and needs no server or network request.
- [x] No view preference or PDF content is written to a separate persistent store.
- [x] Offline tests cover rotation and reader replacement.

## Implementation notes

- Added an accessible clockwise header action with a rotated Bootstrap `arrow-clockwise` icon and guarded `R` shortcut. Rotation restores reader focus after PDF.js refreshes so repeated key presses work; `Shift+R` is ignored and form controls, the Find field, and annotation editors remain untouched.
- Delegated view refresh and virtualized-page rotation to PDF.js through `PDFViewer.pagesRotation`; rotating clears the transient browser selection and highlight-menu state without calling `saveDocument`, mutation callbacks, or save callbacks.
- Rotation belongs only to the live viewer instance, so replacement/reopening creates a fresh zero-degree view.

## Files changed

- `app/src/components/PdfViewerTab.tsx`
- `app/src/components/PdfViewerTab.test.tsx`

## Verification

- `npm.cmd run test`
- `npm.cmd run typecheck`

## Blockers or notes for next iteration

None.

## Existing capabilities

- Inspected libraries and project abstractions: `pdfjs-dist` 6.3.289 exposes `PDFViewer.pagesRotation` as a validated viewer property; PDF.js handles refresh and page-surface updates after rotation. [PDFViewer rotation API](https://github.com/mozilla/pdf.js/blob/v6.3.289/web/pdf_viewer.js#L3277-L3312).
- Reusable APIs, components, or utilities: `PdfViewerTab`'s header controls, live `PDFViewer` reference, scale/selection reset handling, and active-tab lifecycle.
- Custom logic is necessary only to expose Writingi controls and safely route keyboard commands; do not rotate page data or rewrite PDF bytes.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: medium

## Blocked by

None - can start immediately.

## Labels

- needs-triage
- pdf
- navigation
- interaction
