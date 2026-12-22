# Restore PDFViewer Initial and Pinch Zoom Contract

## Parent

- #192 - Optimize PDF Reader Rendering and Virtualization

## Type

AFK

## What to build

Restore the reader's PDF Initial Zoom contract using the public `PDFViewer` scale and navigation surface: a page initially occupies 80% of usable reader width and is centred, while Ctrl+wheel/trackpad pinch keeps the pointer's document position visually anchored during the gesture and commits one settled PDF.js scale update after the gesture ends. Compact zoom controls and physical-page navigation remain usable without reviving Writingi's former page-render queue or fixed page cache.

## Acceptance criteria

- [x] Opening a PDF starts the visible page at 80% of the usable reader width and centres it; reader resize recomputes this initial-fit policy only when appropriate and does not override an explicit user zoom choice.
- [x] Ctrl+wheel/trackpad pinch applies an anchored, temporary CSS preview during a burst and commits exactly one final scale through the public PDFViewer API after the configured settle interval.
- [x] The temporary `page-width` initial-scale assignment and the current per-WheelEvent `currentScale` write are removed or replaced, so no competing pre-PDFViewer zoom policy remains in `PdfViewerTab`.
- [x] The document coordinate below the pointer remains stable within an explicit, tested tolerance when the settled scale is applied; ordinary scrolling and browser zoom are not intercepted incorrectly.
- [x] Toolbar zoom and physical-page input continue to use public PDFViewer navigation/scale APIs and behave with the PDFViewer-owned visible-page render queue and bounded cache.
- [x] Browser-level PDF fixtures cover 80%-width initial layout, centring, a wheel burst with one committed viewer scale update, pointer anchoring, and retained navigation; no test reads private `PDFViewer` page, cache, queue, or builder fields.

## Offline behavior

- [x] Initial fit, zoom preview, settled rendering, and navigation operate from the bundled PDF.js worker and local PDF bytes without a server or network request.
- [x] No zoom state, rendered canvases, or PDF content is silently persisted or transmitted.
- [x] Offline and unavailable-worker failures keep the rest of the workspace usable and retain visible reader feedback.
- [x] Browser-level local-fixture tests verify the gesture and initial layout without external resources.

## Existing capabilities

- Inspected libraries and project abstractions: `pdfjs-dist` 5.7.284 provides the supported `PDFViewer` scale and page-navigation interface while owning page surfaces, rendering scheduling, and its bounded visible-page cache. The PDF.js FAQ recommends retaining/rendering visible pages rather than recreating a fixed local virtualizer.
- Reusable APIs, components, or utilities: `PdfViewerTab`'s public viewer reference, compact zoom controls, reader container measurements, and existing page-input behaviour.
- Custom logic is necessary only for Writingi's product-specific 80%-width policy and pointer-anchor calculation. It must not call private PDFViewer/page-view/cache APIs or introduce a second render queue.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: high

## Blocked by

None - can start immediately; #192's PDFViewer integration is already present.

## Labels

- needs-triage
- pdf
- performance
- interaction

## Implementation notes

- Replaced the competing `page-width` preset with an 80%-width numeric scale calculated from the public first-page viewport and the reader's usable width. A `ResizeObserver` retains that policy only until the writer uses a zoom control or pinch gesture.
- Ctrl+wheel now creates an anchored CSS transform preview on the public viewer element, resets its settle timer for each wheel event, and writes `PDFViewer.currentScale` once at the end of the burst. The post-settle scroll calculation preserves the pointer document coordinate without reading PDFViewer page, cache, queue, or builder internals.
- Retained the compact PDF.js toolbar scale/page-navigation APIs and the existing offline reader/error path. The preview is transient CSS only and neither persists nor transmits reader state.
- Added local DOM-fixture coverage for the 80% initial fit, resize policy, one committed scale per wheel burst, pointer-anchor tolerance, ordinary scrolling, toolbar zoom, and physical-page navigation. The mock exposes only public PDF.js page/viewport, scale, and navigation APIs.

### Files changed

- `app/src/components/PdfViewerTab.tsx`
- `app/src/components/PdfViewerTab.test.tsx`
- `app/src/styles/editor.css`

### Verification

- `npm run test` — 648 passed, 1 skipped, 9 todo.
- `npm run typecheck` — passed.

### Notes for review

- The implementation intentionally leaves PDFViewer's render scheduling and bounded cache entirely upstream-owned. No blockers remain.
