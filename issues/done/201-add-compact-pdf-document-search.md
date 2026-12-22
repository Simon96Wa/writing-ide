# Add Compact PDF Document Search

## Parent

- #186 - PDF Reader and Native Annotations

## Type

AFK

## Status

Done

## What to build

Add a compact, temporary Find bar beneath the PDF reader header. Writers can search the full selectable text of the active PDF, see the current/total match count, and move to the previous or next result without leaving the reader. The feature uses PDF.js' `PDFFindController`; it does not add OCR or a separate text index.

## Acceptance criteria

- [x] The PDF header has an accessible Find action that opens and focuses a compact search field below the header; closing it restores reader focus without changing the document.
- [x] Search covers all extractable PDF text, shows current/total match count, and provides previous/next controls that navigate to each result.
- [x] `Ctrl/Cmd+F` opens and focuses Find; `Ctrl/Cmd+G` and `Shift+Ctrl/Cmd+G` move through results, while browser defaults are prevented only when the active PDF reader owns the command.
- [x] Image-only PDFs remain readable and report no matches; OCR, remote indexing, and background uploads are not introduced.
- [x] Find state is scoped to the active PdfViewerTab, is disposed when that viewer is replaced, and does not make the Document dirty or alter the saved PDF.
- [x] Local PDF fixtures cover matching across pages, next/previous wrapping, keyboard access, no-result state, image-only PDFs, and viewer/tab disposal.

## Offline behavior

- [x] Searching runs against the locally opened PDF through the bundled PDF.js worker.
- [x] No search term, extracted text, or result data leaves the browser or enters a durable workspace cache.
- [x] Offline and sample-workspace tests confirm that Find has no network dependency.

## Implementation notes

- Added one `PDFFindController` per `PdfViewerTab`, connected to its existing local PDF.js `EventBus` and `PDFLinkService`; Find events therefore retain PDF.js' full-document matching, wrapping, and virtualized-page navigation without a second text index.
- Added a transient, accessible Find bar with live match counts, previous/next and close controls, plus scoped Ctrl/Cmd+F and Ctrl/Cmd+G shortcuts. It never invokes PDF serialization or a mutation callback.
- The controller is explicitly detached during tab cleanup. A local graphics-only PDF fixture verifies that image-only documents expose no extractable text; no OCR or network path was added.

## Files changed

- `app/src/components/PdfViewerTab.tsx`
- `app/src/components/PdfViewerTab.test.tsx`
- `app/src/components/fixtures/pdf-fixtures.ts`
- `app/src/components/fixtures/pdf-fixtures.test.ts`
- `app/src/styles/editor.css`

## Verification

- `npm.cmd run test -- --run src/components/PdfViewerTab.test.tsx`
- `npm.cmd run test -- --run src/components/fixtures/pdf-fixtures.test.ts`
- `npm.cmd run typecheck`

## Notes for review

- No blockers.

## Existing capabilities

- Inspected libraries and project abstractions: `pdfjs-dist` 6.3.289 provides `PDFFindController`, which is designed for document search, binds to the viewer EventBus, and is passed to `PDFViewer` via `findController`. [Find controller](https://github.com/mozilla/pdf.js/blob/v6.3.289/web/pdf_find_controller.js#L2878-L2954), [viewer composition](https://github.com/mozilla/pdf.js/blob/v6.3.289/web/pdf_viewer.js#L2349-L2365).
- Reusable APIs, components, or utilities: `PdfViewerTab` already owns its `EventBus`, `PDFLinkService`, text layer, active-tab state, and reader header; PDF.js owns cross-page text extraction and match rendering.
- Custom logic is necessary only for Writingi's compact Find UI and keyboard focus lifecycle. Do not manually extract all text, create another search index, or force virtualized pages to remain rendered.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: medium

## Blocked by

None - can start immediately.

## Labels

- needs-triage
- pdf
- search
- interaction
