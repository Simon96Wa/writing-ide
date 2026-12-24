# List and Flash Saved PDF FreeText Annotations

## Parent

- #290 - [Add Native PDF Free Text Tool](review/290-add-native-pdf-free-text-tool.md).

## Type

AFK

## What to build

Show saved native FreeText annotations alongside Highlights in the PDF reader's annotation list. A click on a FreeText row navigates to that text field at the current zoom and briefly illuminates its position, including immediately after Save PDF while the document remains open. Keep PDF.js responsible for annotation data, navigation, editing, rendering, and persistence.

## Acceptance criteria

- [ ] The list includes saved FreeText from imported PDFs and FreeText created with the Text tool after explicit Save PDF. Use PDF.js annotation text and page rectangle for the preview, page number, and reading order alongside saved Highlights. Unsaved edits do not appear as saved entries.
- [ ] FreeText rows are visibly distinguished from Highlights. Update the list's visible and accessible name and the `CONTEXT.md` glossary to describe both annotation types. Highlight context checkboxes and Select all context continue to apply only to eligible Highlights; FreeText rows are navigation entries.
- [ ] Activating a FreeText row preserves zoom, navigates to its page position through the existing PDF.js link service, and briefly illuminates that specific text field. This works on a newly rendered or virtualized page, on repeated clicks, and immediately after saving a new FreeText field without requiring the writer to close and reopen the PDF. Navigation does not enter text editing or mutate the PDF.
- [ ] A missing or deleted annotation, failed persisted-file read, or stale list request fails gracefully without flashing another field. Keep the current saved-revision invalidation and read-on-open behavior of the list.
- [ ] Use the existing PDF viewer, saved-annotation indexing, navigation, and transient-flash seams. Cover the FreeText extraction and click-to-flash path with focused Writingi tests, including the just-saved open-viewer case; remove any code or coverage made obsolete by the change.

## Offline behavior

- [ ] Listing, navigation, and illumination use local PDF bytes and bundled PDF.js without network connectivity.
- [ ] The interaction triggers no upload, implicit save, or separate annotation store.

## Existing capabilities

- Inspected libraries and project abstractions: `pdfjs-dist` 6.3.289 provides [`PDFDocumentProxy.getAnnotationsByType`](https://mozilla.github.io/pdf.js/api/draft/module-pdfjsLib-PDFDocumentProxy.html), [`PDFPageProxy.getAnnotations`](https://mozilla.github.io/pdf.js/api/draft/module-pdfjsLib-PDFPageProxy.html), native FreeText `textContent` and `rect`, annotation-layer IDs, and [`PDFLinkService.goToDestination`](https://github.com/mozilla/pdf.js/blob/v6.3.289/web/pdf_link_service.js). `PdfViewerTab` already indexes saved Highlights on list open, navigates to their PDF coordinates, and flashes rendered annotations after `annotationlayerrendered`.
- Reusable APIs, components, or utilities: the persisted PDF revision and read-on-open path, Highlight list rows and reading-order sort, `getHighlightPosition`, `navigateToSavedHighlight`, `flashAnnotation`, and the existing reduced-motion flash style. Extend these seams for the second annotation type without changing PDF load, save, or editor ownership.
- Custom logic is necessary because PDF.js exposes FreeText data and rendering but no application-level list or command to illuminate one saved field. A newly created field may have a different saved annotation ID from its live editor ID while the original viewer remains open; resolve this case through a precise transient visual target rather than matching text alone or flashing a neighboring field.

## Recommended LLM reasoning

- Model: gpt-6-astra
- Reasoning effort: high

## Blocked by

- #290

## Labels

- needs-triage
- pdf
- annotations
- interaction
