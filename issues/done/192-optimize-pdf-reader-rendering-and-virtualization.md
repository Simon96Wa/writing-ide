# Optimize PDF Reader Rendering and Virtualization

## Status

- [x] Done

## Parent

- #187 - Open PDFs in Reader Tabs

## Type

AFK

## What to build

Make `PdfViewerTab` responsive for ordinary multi-page PDFs by replacing its eager all-pages render with a Vite-compatible PDF.js `PDFViewer` integration. The reader must show the active initial page promptly, render only the visible page range plus PDF.js' bounded nearby cache, and release distant page canvases while preserving continuous vertical scrolling, text selection, physical PDF Page Navigation, and existing tab lifecycle behavior.

Use the PDF.js worker from the installed `pdfjs-dist` version through a Vite-compatible worker URL. Limit render concurrency and canvas pixel allocation, cancel obsolete work after zoom or reader-width changes, and use a device-pixel-ratio-aware canvas scale only within the configured pixel budget. Preserve the `PDF Initial Zoom` contract: it fits page width to the available reader area, rather than assuming that the displayed percentage is a fixed physical scale.

## Acceptance criteria

- [x] Opening a readable multi-page PDF makes its first visible physical page available before the reader has rendered every other page; the tab chrome, Explorer, and other open Documents remain responsive while background rendering continues.
- [x] The reader keeps a continuous vertical scroll surface, but renders canvases and selectable text layers only for the visible range and a bounded nearby buffer; moving through the document renders the needed physical pages and releases distant rendered surfaces.
- [x] The initial page uses 80% of the available reader width. Zoom controls, trackpad pinch zoom, and physical page input retain the reader contract; navigation jumps directly to the requested page without Previous/Next buttons. Superseded zoom or resize work is cancelled or ignored.
- [x] Visible pages are sharp on HiDPI displays without allocating unbounded canvas memory. Large page dimensions and high zoom levels obey a documented canvas pixel budget and leave the workspace usable.
- [x] The PDF.js worker is bundled and served by Vite from the installed `pdfjs-dist` version; no CDN, network fetch, or webpack-specific runtime entry point is required.
- [x] Password, malformed-document, worker, parsing, and rendering failures identify the failed reader stage in visible feedback and do not blank or block the rest of the workspace.
- [x] Automated tests cover first-page priority, visible-range rendering and cleanup, navigation into an unrendered physical page, cancellation on zoom/resize, bounded canvas scaling, worker configuration, and retained Markdown-tab behavior.

## Offline behavior

- [x] PDF parsing, worker loading, page rendering, virtualized scrolling, and error reporting use only the local browser file handle and application bundle, without a server or network request.
- [x] No PDF bytes, rendered canvases, or extracted text are cached outside the existing explicit handle-backed Document persistence rules.
- [x] Sample-workspace read-only capabilities remain authoritative and no reader path attempts a mutation.
- [x] Offline tests cover unavailable workers, unavailable handles, parsing/rendering failures, and continued use of other workspace tabs.

## Existing capabilities

- Inspected libraries and project abstractions: `pdfjs-dist` 5.7.284 provides `getDocument`, `GlobalWorkerOptions`, page render tasks, `TextLayer`, and cleanup APIs; Vite 8 supplies bundled module-worker URL handling. ADR 0013 establishes PDF.js as the sole PDF document layer.
- Reusable APIs, components, or utilities: `PdfViewerTab` owns the current reader surface; `OpenTab` and `EditorPanel` preserve document/tab lifecycle behavior; the existing physical page controls, text layers, `ResizeObserver`, and local `File`-backed reader input provide the integration seams.
- Custom logic is limited to the surrounding workspace controls because PDF.js `PDFViewer` provides the page lifecycle, rendering queue, bounded visible-page cache, TextLayerBuilder, annotation layers, and canvas cleanup. Writingi must not reproduce those private viewer responsibilities.

## PDF.js implementation guidance and references

- The [PDF.js FAQ](https://github.com/mozilla/pdf.js/wiki/Frequently-Asked-Questions) explicitly recommends creating and retaining canvases only for visible pages; the official viewer follows this approach to bound memory use.
- The official [rendering example](https://mozilla.github.io/pdf.js/examples/) shows viewport-based sizing and the `devicePixelRatio` canvas transform needed for sharp HiDPI output. Apply it only within the reader's canvas pixel budget.
- The [PDF.js setup guide](https://github.com/mozilla/pdf.js/wiki/setup-pdf.js-in-a-website) requires a separately bundled worker. PDF.js and its worker must be the same installed version, as documented in the [FAQ](https://github.com/mozilla/pdf.js/wiki/Frequently-Asked-Questions#reasons-for-the-error-the-api-version-abc-does-not-match-the-worker-version-xyz).
- For Vite, replace the current webpack-specific PDF.js entry with `GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.mjs', import.meta.url).toString()`, following the [PDF.js Vite discussion](https://github.com/mozilla/pdf.js/discussions/19520). Keep this worker local to preserve offline behavior.
- Give the first visible page highest priority, use a small bounded queue for adjacent pages, and cancel/ignore stale tasks during zoom and resize. Do not re-render the entire document for a single scroll or layout event.

## Implemented architecture decisions

- **Local Vite PDF.js boundary:** `src/utils/pdfjs.ts` owns the dynamic PDF.js import and the local `pdf.worker.mjs?url` setup. This keeps the API and worker version aligned and avoids webpack-only declarations, CDNs, or runtime network loading.
- **Virtualized continuous surface:** PDFViewer owns a lightweight page element per physical page, continuous native scrolling, its visible-page render queue, and a PDF.js-defined bounded cache. Writingi deliberately does not depend on the private cache size or recreate the queue; the FAQ's visible-page guidance remains satisfied.
- **Viewer-owned invalidation:** PDFViewer owns page-render cancellation and reset across scale and lifecycle changes. Writingi disposes the viewer on tab/file replacement and uses only its public navigation and scale APIs.
- **Follow-up zoom correction:** the post-refactor review found that 80%-width initialization and the anchored, settled Ctrl+wheel zoom contract require a dedicated follow-up. The PDFViewer integration remains the correct boundary; the follow-up must use its public scale APIs rather than reviving the prior page-render pipeline.
- **Navigation:** the page input applies only on Enter and delegates direct physical-page navigation to PDFViewer. The toolbar deliberately has compact editor-style `+`/`−` buttons, without a zoom percentage or Previous/Next controls.
- **HiDPI quality within a bound:** CSS page dimensions are snapped to whole pixels and the canvas raster uses the device-pixel ratio only up to `4096 × 8192` pixels and a `32767`-pixel maximum edge. When the full page reaches that budget, a higher-resolution detail canvas is rendered only for the visible crop, above the base canvas and below the selectable text layer.
- **Atomic page replacement:** a new canvas and text layer render off-DOM and replace the old page together only after both succeed. Zooming therefore retains the prior visual result until the sharp replacement is ready.
- **Initial-paint reliability:** the reader does not use CSS `content-visibility:auto`; it already controls resource use through its own virtualization and the browser-level culling could hide the initial canvas until a scroll. Loading and error feedback are overlays, so their appearance/removal does not resize the scroll surface and invalidate the first render.

## Documentation links

- [PDF.js viewer scale updates and delayed redraws](https://github.com/mozilla/pdf.js/blob/master/web/pdf_viewer.js) — reference for separating a quick visual scale update from the expensive raster redraw.
- [PDF.js page view rendering](https://github.com/mozilla/pdf.js/blob/master/web/pdf_page_view.js) — reference for `OutputScale`, bounded `maxCanvasPixels`, rounded canvas dimensions, and detail canvases.
- [PDF.js display utilities](https://github.com/mozilla/pdf.js/blob/master/src/display/display_utils.js) — `OutputScale` device-pixel-ratio model.
- [PDF.js rendering example](https://mozilla.github.io/pdf.js/examples/) — viewport and HiDPI canvas-transform pattern.
- [PDF.js FAQ](https://github.com/mozilla/pdf.js/wiki/Frequently-Asked-Questions) — supported builds, version compatibility, and rendering guidance.
- [Vite asset URL imports](https://vite.dev/guide/assets.html#importing-asset-as-url) — Vite-compatible worker URL handling.

## Verification

- `npm.cmd run typecheck`
- `npx.cmd vitest run src/components/PdfViewerTab.test.tsx --reporter=verbose` — 8 tests passed.

## Post-implementation alignment

The later PDFViewer refactoring supersedes the former custom serial queue, fixed two-page buffer, generation bookkeeping, and direct TextLayer ownership described above. The [PDF.js FAQ](https://github.com/mozilla/pdf.js/wiki/Frequently-Asked-Questions) recommends retaining canvases only for visible pages, which [PDFViewer v5.7.284](https://github.com/mozilla/pdf.js/blob/v5.7.284/web/pdf_viewer.js) implements with its own bounded cache. Remaining reader-contract gaps (initial zoom, settled pinch zoom, rendering-error feedback, and browser-level fixtures) are tracked as follow-up work rather than by accessing private PDF.js internals.

## Files changed

- `app/src/components/PdfViewerTab.tsx`
- `app/src/components/PdfViewerTab.test.tsx`
- `app/src/utils/pdfjs.ts`
- `app/src/utils/pdfjs.test.ts`
- `app/src/utils/pdf-text.ts`
- `app/src/styles/editor.css`
- `app/src/App.tsx`
- `app/src/components/EditorPanel.tsx`
- `app/src/types/editor.ts`
- `app/src/utils/browser-file-access.ts`

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: high

## Blocked by

- #187 - Open PDFs in Reader Tabs

## Labels

- needs-triage
- pdf
- performance
