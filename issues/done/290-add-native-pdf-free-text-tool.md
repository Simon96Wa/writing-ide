# Add Native PDF Free Text Tool

## Type

AFK

## What to build

Expose PDF.js's FreeText editor as a `Text` tool in the existing PDF toolbar so a writer can place editable, visible text on a PDF page. This is page text, distinct from a selected-text Comment Highlight. Extend the current PDF.js annotation tool mode and Save PDF flow without an app-owned text overlay or another PDF state path.

## Acceptance criteria

- [x] An annotatable PDF shows a `Text` toolbar button alongside Highlight and Draw, including the compact Reading Guide tool surface if that surface continues to mirror the annotation tools. Activating it selects `AnnotationEditorType.FREETEXT`; clicking the page opens PDF.js's text editor. The button's active state, tool switching, Escape behavior, zoom transition, disabled state, and accessible label follow the existing toolbar tools.
- [x] A writer can enter, commit, reselect, edit, move, and remove FreeText using PDF.js's native editor behavior. The Text dropdown exposes a native color picker and a size slider (5–100, default 10) through PDF.js's FreeText parameters.
- [x] A committed FreeText change marks the Document dirty and uses the existing Undo, permission, preview-tab promotion, and explicit Save PDF path. `saveDocument()` is deferred until Save PDF; saved text remains a native FreeText annotation after reopening the PDF. Failed saves remain retryable.
- [x] A read-only or annotation-restricted PDF cannot activate the Text tool, while compatible existing FreeText remains visible. Reconcile `CONTEXT.md`'s selected-text-only PDF Annotation wording with this page-positioned annotation when implementing the feature.
- [x] Add one focused viewer regression and a native-PDF save/reopen assertion for the Writingi wiring. Reuse existing PDF.js fixture and toolbar test seams; remove only code or tests made unambiguously obsolete.

## Offline behavior

- [x] Text annotation and explicit save work entirely on local PDF bytes without server connectivity.
- [x] No new annotation store, implicit upload, or background serialization is introduced.

## Implementation notes

- Key decisions: Extended the existing PDF.js annotation mode route with `FREETEXT` and mirrored its button in the Reading Guide. The Text dropdown uses PDF.js's `FREETEXT_COLOR` and `FREETEXT_SIZE` parameters, following the existing Draw menu layout. PDF.js owns text placement, editing, movement, deletion, Undo, and native serialization. The established annotation command and Save PDF paths handle dirty state, retry, and preview-tab promotion. Updated the domain glossary to distinguish text-anchored from page-positioned annotations.
- Files changed: `app/src/components/PdfViewerTab.tsx`, `app/src/styles/editor.css`, `app/src/components/PdfViewerTab.test.tsx`, `app/src/components/fixtures/pdf-fixtures.test.ts`, `CONTEXT.md`, and this issue file.
- Verification: The original implementation passed `npm --prefix app run test` (633 passed), `npm --prefix app run typecheck`, and `npm --prefix app run lint` (73 warnings under the configured limit). The later Text style extension passed `npm --prefix app run typecheck` and `git diff --check`.
- Blockers or next-iteration notes: A later user request added Text color and size controls; PDF.js remains responsible for applying and saving their values.

## Existing capabilities

- Inspected libraries and project abstractions: `pdfjs-dist` 6.3.289 supplies [FreeTextEditor](https://github.com/mozilla/pdf.js/blob/v6.3.289/src/display/editor/freetext.js), `AnnotationEditorType.FREETEXT`, FreeText color/size parameters, `PDFViewer.annotationEditorMode`, and [`PDFDocumentProxy.saveDocument()`](https://mozilla.github.io/pdf.js/api/draft/module-pdfjsLib-PDFDocumentProxy.html). `PdfViewerTab` already switches Highlight/Ink modes, receives PDF.js editor mode changes, tracks mutations and Undo, checks PDF permissions, and uses Save PDF for persistence.
- Reusable APIs, components, or utilities: existing PDF toolbar button pattern, annotation tool mode request, PDF.js editor layer, annotation storage callbacks, and the deferred serializer and App binary save queue.
- Custom logic exposes the FreeText mode, maps its active state into the toolbar, and forwards the Text dropdown's color and size values to PDF.js. Let PDF.js own text input, placement, editing, Undo, rendering, and serialization.

## Recommended LLM reasoning

- Model: gpt-6-sol
- Reasoning effort: medium

## Blocked by

None - independent of #289.

## Labels

- needs-triage
- pdf
- annotations
- interaction
