# Navigate Embedded PDF Outlines

## Type

AFK

## What to build

Add PDF Chapter Navigation to PdfViewerTab by mapping a PDF's embedded PDF.js Outline to the existing text editor chapter-navigation interaction model. Preserve every Outline depth and navigate a clicked entry to its in-document destination. Do not infer chapters when the source has no embedded Outline.

## Acceptance criteria

- [x] A PDF with an embedded Outline exposes a collapsed-by-default chapter-navigation control with the same expanded, narrow-layout, and dismissal behaviour as the text editor's chapter navigation.
- [x] The navigation renders every supplied Outline depth with hierarchy-preserving indentation and does not truncate deep entries.
- [x] Clicking an in-document Outline item delegates its original PDF destination directly to PDF.js' `PDFLinkService.goToDestination()`. PDF.js resolves the physical page and in-page coordinate and performs the immediate jump through `PDFViewer.scrollPageIntoView()` without eager rendering or a second application-owned scroll offset. The active-location indication updates as the reader moves.
- [x] A PDF without an Outline renders no chapter-navigation control and does not reconstruct headings from page text.
- [x] Invalid or unresolvable destinations fail safely without breaking page reading or navigation controls.

## Offline behavior

- [x] Outline loading and destination navigation operate entirely against the local loaded PDF.
- [x] No server request, network lookup, or derived document-structure cache is introduced.
- [x] Offline mode triggers no silent requests and does not cache workspace or user data without explicit control.
- [x] PDFs with an Outline, no Outline, deep nesting, and invalid destinations are covered by local tests.

## Existing capabilities

- Inspected libraries and project abstractions: PDF.js 6.3.289 exposes the display-layer `PDFDocumentProxy.getOutline()` API and the viewer-layer `PDFLinkService.goToDestination()` route. The latter already resolves named destinations with `getDestination()`, resolves page references with `getPageIndex()`, and delegates the original destination array to `PDFViewer.scrollPageIntoView({ pageNumber, destArray })` ([display API](https://github.com/mozilla/pdf.js/blob/v6.3.289/src/display/api.js), [viewer API](https://github.com/mozilla/pdf.js/blob/v6.3.289/web/pdf_viewer.js)). The text Editor already has a tested collapsed chapter-navigation component with active-location and narrow-layout behaviour.
- Reusable APIs, components, or utilities: the `PDFLinkService` already created for PdfViewerTab, existing Chapter Navigation interaction and styling patterns, and PDF.js' `updateviewarea` EventBus event for reader location.
- Custom logic is necessary only to adapt the nested Outline data into generic navigation items, retain product-specific collapsed/narrow/dismissal state, and map PDF.js' document-data location to an active item. It must not reproduce PDF.js destination resolution, page-reference lookup, coordinate conversion, scroll positioning, layout invalidation, or rendering behaviour.

## Architecture constraints from the reader foundation

- Outline navigation must call the already configured `PDFLinkService.goToDestination(item.dest)` for an in-document `dest`, whether it is a named destination or an explicit destination array. It must not preload `getDestinations()` for the whole document, duplicate `PDFLinkService`'s `getDestination()`/`getPageIndex()` path, or query a canvas, text-layer node, PageView, or render queue. PDF.js applies the destination coordinate after the current viewer layout is available.
- Outline nodes with no in-document `dest` (including URL-only nodes) remain non-navigable; this feature must not execute `unsafeUrl`, JavaScript actions, or external navigation. Every supplied depth remains visible in the hierarchy.
- Destination and active-location state are document data keyed by physical page/coordinate, never by a rendered DOM element. Subscribe to PDF.js' `updateviewarea` EventBus event for the current reader location. PDFViewer may create, release, or redraw a page surface according to its visible-page policy.
- Navigation is an immediate jump, consistent with the page input; it must not introduce smooth scrolling or force an eager render of the entire document.
- Zoom, resize, or PDFViewer replacement may invalidate in-page geometry. PDF.js owns this invalidation and destination application; Writingi must cancel only its own stale outline-loading/active-item work and must never set a final scroll offset itself.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: medium

## Blocked by

None - the PDF tab and PDFViewer-owned navigation foundation from #187 and #192 are complete.

## Labels

- needs-triage
- pdf
- navigation

## Implementation record

- `PdfViewerTab` loads only `PDFDocumentProxy.getOutline()` and flattens its supplied tree for presentation. It preserves all depths; URL-only and no-destination nodes remain visible but disabled.
- In-document navigation delegates the unchanged named or explicit destination to the configured `PDFLinkService.goToDestination()`; Writingi neither preloads destinations nor calculates pages, coordinates, offsets, or scroll positions.
- The PDF.js `updateviewarea` EventBus event drives the active marker for already explicit numeric destinations. Named/reference destinations retain PDF.js ownership and are marked when selected, rather than duplicating its resolution path.
- Added focused component coverage for named and explicit destinations, deep outlines, no outline, URL-only nodes, `updateviewarea`, narrow Escape dismissal, invalid destinations, and the absence of `getDestinations()`.
- Changed files: `app/src/components/PdfViewerTab.tsx`, `app/src/components/PdfViewerTab.test.tsx`, and `app/src/styles/editor.css`.
- Verification: `npx vitest run src/components/PdfViewerTab.test.tsx --pool=threads`, `npm run typecheck`, and `npm run lint` passed. Full `npm run test` remains part of the final feedback loop.
