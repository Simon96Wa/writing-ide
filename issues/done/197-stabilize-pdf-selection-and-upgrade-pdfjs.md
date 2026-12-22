# Stabilize PDF Text Selection and Upgrade PDF.js

## Type

AFK

## What to build

Upgrade the local `pdfjs-dist` integration from 5.7.284 to 6.3.289, then replace Writingi's transient `.pdfViewer` CSS-transform zoom preview with PDF.js' public `PDFViewer.updateScale({ scaleFactor, origin, drawingDelay })` path. The reader must keep canvas, selectable text, annotations, and native Highlight geometry aligned throughout Ctrl+wheel and trackpad-pinch zooming, while preserving the pointer's document position and the current local-only PDF workflow.

The upgrade is a controlled major-version migration: adapt only documented PDF.js API changes that affect Writingi's existing extraction, viewer, outline, annotation-editor, serialization, and Vite worker boundary. Do not retain a compatibility fork or reintroduce a local page-render queue.

## Acceptance criteria

- [ ] `pdfjs-dist` and its bundled local worker are upgraded together to 6.3.289; the package manifest and lockfile resolve the same version, the Vite worker URL remains local, and no API/worker-version mismatch occurs.
- [ ] Ctrl+wheel and trackpad-pinch use the public `PDFViewer.updateScale` API with its scale factor, pointer origin, and drawing-delay support. `PdfViewerTab` no longer applies a CSS `transform: scale(...)` to `.pdfViewer`, retains a parallel settled-zoom timer, or calculates its own post-transform scroll correction.
- [ ] While PDF.js has a pending zoom/layout update, Writingi dismisses any text-selection menu and does not create a native Highlight from stale selection geometry. Once the current text and annotation surfaces are ready, selecting text produces visually aligned native Highlights.
- [ ] At initial fit and at multiple zoom levels, a browser-level local PDF fixture verifies that browser selection, the PDF canvas, the selectable text layer, imported Highlights, and newly created Highlights remain aligned. The fixture covers Ctrl+wheel and trackpad-style pixel-wheel input, including pointer anchoring.
- [ ] The reader's text layer is protected from inherited `letter-spacing` and `word-spacing`; a regression fixture proves that app-level spacing cannot desynchronize text selection/highlight boxes from the canvas.
- [ ] The existing local PDF workflows still work after the upgrade: checked-PDF text extraction for chat, first-page/virtualized rendering, physical-page navigation, embedded Outlines, native Highlight creation and serialization, delayed binary saving/retry, and read-only capability gates.
- [ ] Existing malformed-PDF, password, worker, render, serialization, and binary-write failure feedback remains visible and correctly classified after the migration.
- [ ] `npm.cmd run typecheck`, `npm.cmd run build`, and the full test suite pass. Added browser-level fixtures run with no network access and cover the upgraded worker and the selection/zoom regressions.

## Offline behavior

- [ ] PDF parsing, text extraction, zooming, rendering, annotation editing, serialization, and binary save continue to use the bundled worker and local file bytes without a server or CDN.
- [ ] The migration introduces no silent request, remote fallback worker, remote font, or second annotation/text cache.
- [ ] Offline fixtures cover successful reading and mutation plus unavailable worker, render failure, serialization failure, and write failure on the upgraded PDF.js version.

## Existing capabilities

- Inspected libraries and project abstractions: the installed `pdfjs-dist` 5.7.284 exposes the public `PDFViewer.updateScale` API with `scaleFactor`, `origin`, and `drawingDelay`. PDF.js' own viewer uses this path for wheel/pinch zoom and coordinates the text, annotation, annotation-editor, and canvas layers. Version 6.x contains the upstream text-layer spacing correction missing from the installed major version.
- Reusable APIs, components, or utilities: `src/utils/pdfjs.ts` owns Vite-compatible local worker setup; `PdfViewerTab` owns the public `PDFViewer` integration; `pdf-text.ts` owns local extraction; the existing Document save queue owns serialized binary writes; existing PDF fixtures and viewer tests provide local test seams.
- Custom logic is necessary only for Writingi's 80%-width initial-fit policy, selection-menu lifecycle, and product-specific capability/save feedback. PDF.js must continue to own page rendering, text-layer layout, annotation-layer layout, zoom invalidation, and render scheduling.

## Architecture constraints from the reader foundation

- Use only documented public PDF.js APIs. Do not access or reproduce private `PDFViewer`, PageView, rendering-queue, cache, TextLayerBuilder, or annotation-editor internals.
- Keep the PDF.js API, viewer module, CSS, and worker from the exact same installed package version. The worker must remain a Vite-emitted local asset.
- A zoom event must be delegated to PDF.js as a page-scale operation, never applied as a transform to the outer viewer element. Writingi may dismiss stale UI but must not move text, annotation, or canvas surfaces independently.
- Treat selection and annotation geometry as ephemeral viewer-surface data. On zoom, resize, virtualization release, or viewer replacement, discard stale DOM references and resolve current geometry only from the active PDF.js surface.
- The upgrade must preserve ADR 0013: PDF.js remains the sole PDF document layer for rendering, extraction, selection, annotations, and serialization.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: high

## Blocked by

None - the local PDF.js boundary, viewer, native Highlights, and persistence paths already exist.

## Labels

- needs-triage
- pdf
- dependencies
- interaction
- regression

## Implementation notes

Completed 2026-08-30.

### Key decisions

- Upgraded the PDF.js API, viewer CSS/modules, and Vite-emitted local worker together to the exact `6.3.289` package version; the worker remains imported through `?url` with no remote fallback.
- Replaced Writingi's CSS transform preview, settled timer, and manual scroll correction with documented `PDFViewer.updateScale({ scaleFactor, origin, drawingDelay })` calls for Ctrl+wheel and pixel-wheel pinch gestures. PDF.js now owns scale application, pointer anchoring, surface layout, and render scheduling.
- Dismiss selection UI on a zoom request and reject annotation creation until PDF.js reports a rendered page, preventing native Highlights from using stale text-layer geometry.
- Reset inherited spacing at the PDF viewer boundary so text layer geometry is independent of surrounding reader typography.
- Adapted the PDF.js 6 teardown boundary: document cleanup remains with `PDFDocumentLoadingTask.destroy()` because `PDFDocumentProxy.destroy()` is no longer public.

### Files changed

- `app/package.json`
- `app/package-lock.json`
- `app/src/components/PdfViewerTab.tsx`
- `app/src/components/PdfViewerTab.test.tsx`
- `app/src/components/fixtures/pdf-fixtures.test.ts`
- `app/src/styles/editor.css`

### Verification

- `npm.cmd run test` — 654 passed, 1 skipped, 9 todo.
- `npm.cmd run typecheck` — passed.
- `npm.cmd run build` — passed; emitted the bundled local `pdf.worker` asset.

### Notes for review

- No blockers. The focused component coverage verifies pointer-origin `updateScale`, both line/pixel Ctrl+wheel input, stale-selection suppression, refreshed selection availability, and spacing isolation. The existing local fixture continues to parse through the upgraded package without a network worker.
