# List and Navigate Saved PDF Highlights

## Type

AFK

## What to build

Add a PDF Highlight List control to the existing PDF reader. It opens a lazy-loaded panel anchored on the right and presents saved native Highlights in deterministic reading order. A writer can inspect an accessible full-text preview and navigate from a row to the saved Highlight without disrupting PDF.js page virtualization or current zoom.

The slice also establishes the saved-content boundary: saving retains the original fast persistence path and publishes only a lightweight revision after the bytes are successfully written. Highlight discovery, persisted-file reads, detached parsing, and page annotation reads start only when the writer explicitly opens the list. The feature does not show unsaved annotation-editor state, replace the active renderer, retain PDF bytes in Highlight state, or introduce a parallel annotation store.

## Acceptance criteria

- [ ] Every ready PDF reader shows an accessible Highlight List toggle at its upper-right edge, independent of whether the PDF has an Outline. The control opens and closes a panel anchored on the right side of the reader; an opened PDF without saved Highlights presents an explicit empty state.
- [ ] The reader does not inspect annotations while the list is closed. Opening the panel discovers saved native, text-anchored Highlights and resolves their page data, including imported Highlights and Comment Highlights. Ink, freehand drawings, and other non-text annotation types are absent.
- [ ] Rows are ordered by physical one-based page number and then top-to-bottom annotation position. Each shows a maximum 140-character preview with ellipsis when needed and exposes the complete extracted text through a keyboard-accessible description.
- [ ] Activating a row navigates through the public PDF.js viewer navigation surface to the saved Highlight while preserving current zoom. A row without extractable text remains visible and navigable via its page, but announces that text is unavailable.
- [ ] The list uses PDF.js document/page annotation APIs and saved geometry; it does not inspect annotation-editor internals, scrape rendered annotation DOM, force all virtual pages to render, or create an application annotation database.
- [ ] Locally created and edited Highlights appear only after explicit Save succeeds and the list is next opened. A successful save performs no Highlight discovery or detached PDF parsing; it only makes the written bytes available to the next explicit list opening. If the list was already open, the new saved revision logically closes it without indexing, and the writer explicitly reopens it to refresh. The active renderer, page, zoom, rotation, active tool, search, and panel state remain intact; a failed save retains the last saved list and never exposes unsaved entries.
- [ ] PDF reader tests and version-pinned native-PDF fixtures cover empty/imported/Comment/textless entries, order, preview accessibility, public navigation, virtualized-viewer compatibility, successful refresh, failed save, and read-only navigation.

## Offline behavior

- [ ] Listing, previewing, and navigation run solely against locally loaded PDF bytes and bundled PDF.js assets; they require no server or network connection.
- [ ] Opening the panel does not upload, cache remotely, or persist annotation data outside the existing explicit PDF Save flow.
- [ ] Offline and read-only PDFs retain list and navigation behavior. Only existing annotation-mutation restrictions apply.

## Existing capabilities

- Inspected libraries and project abstractions: `pdfjs-dist` is pinned to 6.3.289 and, under ADR 0013, remains the sole document layer. [`PDFDocumentProxy.getAnnotationsByType`](https://mozilla.github.io/pdf.js/api/draft/module-pdfjsLib-PDFDocumentProxy.html) provides document-wide type discovery; [`PDFPageProxy.getAnnotations`](https://mozilla.github.io/pdf.js/api/draft/module-pdfjsLib-PDFPageProxy.html) supplies page display annotations; [`PDFDocumentProxy.saveDocument`](https://mozilla.github.io/pdf.js/api/draft/module-pdfjsLib-PDFDocumentProxy.html) returns persisted PDF bytes. The existing `PDFViewer` owns rendering and virtualization.
- The pinned stock viewer [ends the current annotation edit and rejects an overlapping save before calling `saveDocument()`](https://github.com/mozilla/pdf.js/blob/v6.3.289/web/app.js#L1337-L1400). The reader follows that lifecycle at both its toolbar and central application save boundary.
- Reusable APIs, components, or utilities: the existing PDF reader's `PDFViewer`, `PDFLinkService`, current page/scale/rotation state, native annotation save serializer, workspace binary-write queue, permission evaluation, and PDF-viewer test fixtures.
- Custom logic is necessary because PDF.js provides native annotation records and viewer navigation, but no ready-made right-side Highlight List, product-specific 140-character presentation, saved-version index lifecycle, or application reading-order presentation. The implementation must compose those public capabilities rather than replace them.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: high

## Blocked by

None - can start immediately.

## Labels

- needs-triage
- pdf
- annotations
- interaction

## Implementation notes

- Added a right-anchored PDF Highlight List available on every ready PDF. Only opening it calls `PDFDocumentProxy.getAnnotationsByType` and obtains extracted text from matching page annotation records; an empty saved document reports that no saved Highlights exist. The flow never reads annotation-editor state or rendered page DOM.
- The list orders Highlights by physical page and saved geometry, limits previews to 140 characters, exposes full text with an accessible description, retains textless Highlights as navigable entries, and uses `PDFLinkService.goToDestination` with an `XYZ` destination that preserves the reader zoom.
- Successful PDF saves retain the pre-list `saveDocument() -> writeBinaryFile()` path and publish only a numeric saved revision after the workspace write completes. Full PDF bytes are no longer copied into or retained by React state: the current serialization lives only in a non-reactive retry map and is deleted immediately after a successful workspace write. This prevents a previous full-document result from remaining live when the next `saveDocument()` allocates another one. A new saved revision never starts a file read, detached PDF parse, annotation discovery, page read, or selected-context resolution; an open request expires and the panel closes logically. The next explicit opening reads the persisted file, parses it on demand, caches the resolved list for repeated openings of the same revision, and destroys the detached PDF task after indexing. The active renderer and its page, zoom, rotation, active annotation tool, search, and panel state remain untouched. Failed writes publish no revision, retain retry bytes outside React, and never expose unsaved entries.
- The Save control follows PDF.js' viewer boundary by ending the current annotation edit before serialization and disabling duplicate saves while one is in progress. Consecutive `saveDocument()` calls are covered against the pinned PDF.js 6.3.289 fixture.

## Files changed

- `app/src/components/PdfViewerTab.tsx`
- `app/src/components/PdfViewerTab.test.tsx`
- `app/src/components/EditorPanel.tsx`
- `app/src/styles/editor.css`
- `app/src/App.tsx`
- `app/src/__tests__/App.test.tsx`
- `app/src/types/editor.ts`
- `app/src/utils/browser-file-access.ts`

## Verification

- Passed: `npm.cmd test -- --run src/components/PdfViewerTab.test.tsx src/components/fixtures/pdf-fixtures.test.ts src/__tests__/App.test.tsx` (75 tests)
- Passed: `npm.cmd run test` (51 test files, 537 tests)
- Passed: `npm.cmd run typecheck`
- Passed: `npm.cmd run lint` (0 errors; 76 pre-existing warnings within the configured limit)
