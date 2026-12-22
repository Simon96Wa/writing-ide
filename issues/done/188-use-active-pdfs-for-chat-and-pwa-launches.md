# Use Active PDFs for Chat and PWA Launches

## Type

AFK

## What to build

Make an active PdfViewerTab an active chat-context Document, using the established local PDF text-extraction limit and status feedback. Extend the installed Writingi PWA's file-handler declaration and launch queue workflow so a launched PDF adds or focuses its File Entry and opens in the existing session's PdfViewerTab.

## Acceptance criteria

- [ ] When a PdfViewerTab is active, chat requests include its best-effort extracted text as the active Document context without requiring an Explorer checkmark.
- [ ] When text is selected in the active PdfViewerTab, chat requests include the exact browser-selected text as `selectedText`, with the same precedence, context chip, and clearing behavior as editor selections.
- [ ] Active-PDF context preserves the established character limit and reports empty extraction, extraction errors, and truncation through the existing chat feedback.
- [ ] Switching from an active PDF to another Document updates the active chat source without duplicate checked context.
- [ ] The installed-PWA manifest advertises `application/pdf` with the PDF extension alongside existing supported file types.
- [ ] A PDF received through the browser launch queue adds or focuses its File Entry and opens its PdfViewerTab without replacing the running Explorer or other tabs.
- [ ] Browsers without installed-PWA launch support retain the ordinary in-app PDF workflow and do not show a false file-association guarantee.

## Offline behavior

- [ ] Active-PDF context extraction and PWA file launch operate locally without a server request.
- [ ] PDF text selection is assembled locally and remains available as chat context for read-only PDFs; selection changes, tab switching, and cleared selections do not leave stale selected text in chat.
- [ ] PDF context respects the central existing connectivity boundary: it is assembled locally, while only an actual chat request uses the existing assistant availability rules.
- [ ] Offline mode triggers no silent requests and does not cache workspace PDF content beyond explicit browser file-handle persistence.
- [ ] Offline context assembly, extraction failure feedback, and the no-launch-queue fallback are tested.

## Existing capabilities

- Inspected libraries and project abstractions: `pdfjs-dist` 6.3.289 already backs the local PDF extraction utility through the documented display-layer flow: `getDocument`, `PDFDocumentLoadingTask.promise`/`destroy`, `PDFDocumentProxy.getPage`, and `PDFPageProxy.getTextContent` ([PDF.js 6.3.289 API](https://github.com/mozilla/pdf.js/blob/v6.3.289/src/display/api.js)). Chat-context assembly already supports checked PDF sources and warnings; the PWA launch queue and installed-app manifest already handle Markdown and text files. Issues #187 and #192 provide a local `File`-backed `PdfViewerTab` and the Vite-safe PDF.js boundary.
- Reusable APIs, components, or utilities: existing PDF text extraction and maximum-context contract, active-tab context summary, `WorkspaceFileAccess.openFileHandle`, `WorkspaceFileAccess.readBinaryFile`, File Entry workflow, PWA launch queue, and connectivity capabilities.
- Custom logic is necessary because active-file chat context currently accepts only text-editor tabs and the PWA manifest/file-opening eligibility currently excludes PDFs.

## Architecture constraints from the reader foundation

- Whole-document chat context must use the active tab's local `pdfFile` through the existing `extractPdfText`/`loadPdfJs` text-extraction boundary. It must not read rendered canvases, text-layer DOM, or depend on which pages happen to be in the reader's virtual rendering window. The loading task, display API, and local worker must remain from the same 6.3.289 package boundary.
- Native browser selection may be read only to preserve the user's explicit visible PDF selection. It must be scoped to the active PdfViewerTab's PDF.js text layer and forwarded through the existing editor-selection callback; it must not be used to assemble whole-document context.
- Extraction remains independent of scrolling, zooming, and PDFViewer-managed page-surface cancellation. It reports its own best-effort/truncation state through the existing chat feedback.
- PWA launch routing creates or focuses the normal handle-backed PDF tab. It does not create a second viewer, retain a separate binary copy, or bypass the existing preview/locked-tab lifecycle.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: medium

## Blocked by

None - the PDF tab and rendering foundation from #187 and #192 are complete.

## Implementation notes

- `assembleChatContext` now extracts the active PDF directly from its in-memory `pdfFile`, using the existing `extractPdfText` boundary and `PDF_CONTEXT_MAX_CHARS`; checked active entries remain de-duplicated.
- `PdfViewerTab` forwards only selections whose anchor and focus both belong to its active PDF.js text layer. The browser selection remains the source for the explicitly selected excerpt, while whole-document context never reads the rendered text layer.
- Added `application/pdf` / `.pdf` to the installed-PWA file-handler manifest. The existing launch-queue-to-`openFileHandle` workflow already preserves Explorer entries and creates or focuses the normal handle-backed PDF tab.

## Files changed

- `app/src/utils/chat-context.ts`
- `app/src/utils/chat-context.test.ts`
- `app/src/components/PdfViewerTab.tsx`
- `app/src/components/PdfViewerTab.test.tsx`
- `app/src/components/EditorPanel.tsx`
- `app/src/__tests__/App.test.tsx`
- `app/public/manifest.webmanifest`

## Verification

- Passed: `npx vitest run src/utils/chat-context.test.ts --reporter=verbose` (with the project single-worker environment settings).
- Passed: `npx vitest run src/components/PdfViewerTab.test.tsx --reporter=verbose` (with the project single-worker environment settings).
- Passed: `npx vitest run src/__tests__/App.test.tsx -t "PWA-launched PDF" --reporter=verbose` (with the project single-worker environment settings).
- Passed: `npm run typecheck`.
- Note: the full `npm run test` was attempted with a single worker twice, but the runner remained CPU-active after partial progress and produced no failing test or completion result; the spawned runners were stopped after the focused suites passed.

## Labels

- needs-triage
- pdf
- pwa
- chat-context
