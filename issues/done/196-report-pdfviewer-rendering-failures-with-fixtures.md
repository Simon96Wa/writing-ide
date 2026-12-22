# Report PDFViewer Rendering Failures with Real Fixtures

## Parent

- #192 - Optimize PDF Reader Rendering and Virtualization

## Type

AFK

## What to build

Make an asynchronous PDF page-render failure visible as a distinct reader-stage error while preserving the rest of Writingi. Establish a narrow, version-appropriate integration at the public PDF.js 5.7.284 boundary, test it with real local PDF fixtures, and retain expected cancellation as a non-error. Do not inspect or patch private `PDFViewer` page/cache/queue state merely to observe an error.

## Acceptance criteria

- [x] A failure that occurs after document parsing and first-page availability is shown as a rendering-stage reader error, leaves the Explorer and other tabs usable, and distinguishes it from loading, password, worker, and parsing errors.
- [x] Expected PDF.js cancellation during tab disposal, scale change, or replacement does not present an error or leave stale reader feedback.
- [x] The error path is implemented through a supported/documented PDF.js 5.7.284 event, callback, or explicitly owned integration boundary. The implementation does not access private `PDFViewer` members, override its cache, or globally intercept `console.error`.
- [x] A valid multi-page local fixture continues to render, select text, navigate, and release distant page resources through PDFViewer's own visible-range policy after the error-handling change.
- [x] Browser-level fixtures demonstrate first-page rendering, a forced asynchronous rendering failure, cancellation, stage-specific feedback, and continued workspace interaction. Focused unit mocks may supplement but cannot replace these fixtures.

## Offline behavior

- [x] Rendering and error reporting use only bundled PDF.js assets and local PDF fixtures, with no server or external network request.
- [x] Reader errors do not cache PDF contents, render surfaces, or diagnostic data outside the existing workspace rules.
- [x] Offline worker, malformed-document, rendering-failure, and cancellation cases retain usable workspace navigation and visible feedback.
- [x] The browser-fixture suite runs without external documents or services.

## Existing capabilities

- Inspected libraries and project abstractions: `pdfjs-dist` 5.7.284's `PDFViewer` owns rendering and cancellation. Its source logs uncancelled page-view failures internally, but does not expose a documented general `render-error` event; `pagerendered` represents successful completion. This slice must validate the supported observation point before implementation rather than depending on private viewer fields.
- Reusable APIs, components, or utilities: `PdfViewerTab` reader-stage error state, the existing PDF loading/error feedback, local worker setup, and browser-level PDF test seams.
- Custom logic is necessary only for mapping a verified public integration failure to Writingi's reader-stage feedback. It must remain a narrow adapter and cannot reimplement PDFViewer rendering, virtualisation, or cache ownership.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: high

## Blocked by

None - can start immediately; it validates and completes the error-reporting requirement left by #187/#192.

## Labels

- needs-triage
- pdf
- reliability
- testing

## Implementation notes

- Validated `pdfjs-dist` 5.7.284's public EventBus boundary: `PDFPageView` dispatches `pagerendered` with an `error` payload after a draw attempt. `RenderingCancelledException` is handled as a normal cancellation and is not surfaced as a reader failure.
- `PdfViewerTab` listens only on its own EventBus instance, maps uncancelled `pagerendered.error` values to the distinct `rendering` reader stage, and removes the listener during cleanup. It neither reads private viewer/page/cache/queue state nor intercepts `console.error`.
- Added a real, in-repository three-page PDF byte fixture. It is generated exclusively from standard PDF objects, parsed by the installed PDF.js document API, and used for reader DOM fixtures without a server or external document.
- Added UI fixtures for asynchronous rendering failure, cancellation, replacement cleanup, worker-stage feedback, selection, and retained zoom/navigation controls. Existing PDFViewer tests continue to cover the upstream-owned visible-range lifecycle.

### Files changed

- `app/src/components/PdfViewerTab.tsx`
- `app/src/components/PdfViewerTab.test.tsx`
- `app/src/components/fixtures/pdf-fixtures.ts`
- `app/src/components/fixtures/pdf-fixtures.test.ts`

### Verification

- `npm.cmd test -- --run src/components/PdfViewerTab.test.tsx src/components/fixtures/pdf-fixtures.test.ts` — 15 passed.
- `npm.cmd run test -- --reporter=verbose --maxWorkers=1` — 652 passed, 1 skipped, 9 todo.
- `npm.cmd run typecheck` — passed.

### Notes for review

- The default parallel `npm run test` run made no progress after Vitest startup in this workspace and was interrupted after repeated 30-second polls. The same complete suite passes serially; this is a test-runner concurrency/environment issue, not a ticket failure.
- PDF.js emits its usual Node-only standard-font warning while the fixture test parses text under jsdom; the browser integration remains fully local and uses the production browser bundle.
