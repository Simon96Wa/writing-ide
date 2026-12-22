# Add Native PDF Comment Highlights

## Type

HITL

## What to build

Let a writer attach a plain-text comment to selected PDF text as a native Comment Highlight, then view, edit, and remove that comment in the PDF reader. Reuse PDF.js annotation editing and the existing PDF Selection Menu, permission gates, dirty state, and explicit Save PDF flow. The human decision is the supported PDF.js integration route: the installed `pdfjs-dist` package includes the annotation editor but does not export the full viewer's `CommentManager`.

## Acceptance criteria

- [ ] Before implementation, demonstrate against installed `pdfjs-dist` 6.3.289 how the official PDF.js comment workflow can be integrated without a second PDF document model, private PDF.js mutations, copied editor internals, or replacing the current PDF load/render/save path; record and review the smallest viable route. If no supported route exists, resolve that boundary before implementing a parallel comment editor.
- [ ] The existing PDF Selection Menu offers `Comment` for a valid text selection in an annotatable PDF, even when AI Features or chat attachment actions are unavailable. Keep each action's own permission gate: chat attachment still requires its existing copy permission, while comment creation requires annotation permission. Creating a comment produces a visible native Highlight with an attached plain-text PDF comment, preserving the selected passage as its anchor.
- [ ] A writer can open, edit, and remove comments on compatible imported and locally created Comment Highlights. Existing comments remain readable when editing is unavailable. Reuse PDF.js comment UI and annotation controls where the chosen integration permits; add a PDF toolbar entry only if it is needed to reach the comment list or mode.
- [ ] Comment changes use the current annotation modification, Undo, dirty-state, permission, and explicit Save PDF lifecycle. `saveDocument()` runs only when Save PDF is activated; saving and reopening retains the native comment in a compatible reader. Save failures retain the dirty state for retry.
- [ ] One focused viewer interaction test and a native-PDF round-trip fixture verify selection anchoring, comment mutation, read-only behavior, and saved comment data. Remove only code or tests made unambiguously obsolete by the chosen integration.

## Offline behavior

- [ ] Comment creation, viewing, editing, deletion, and saving work on a local PDF without a server.
- [ ] No separate durable comment store, implicit upload, or background PDF serialization is introduced.

## Existing capabilities

- Inspected libraries and project abstractions: `pdfjs-dist` 6.3.289 exposes `AnnotationEditorType.HIGHLIGHT`, `AnnotationEditorType.POPUP`, `PDFViewer.annotationEditorMode`, annotation storage, and `PDFDocumentProxy.saveDocument()`. Mozilla's [full viewer](https://github.com/mozilla/pdf.js/blob/v6.3.289/web/app.js) constructs a [CommentManager](https://github.com/mozilla/pdf.js/blob/v6.3.289/web/comment_manager.js) with dialog and sidebar UI and passes it to `PDFViewer`; the installed `pdfjs-dist/web/pdf_viewer.mjs` does not export that manager. `AnnotationEditorType.COMMENT` alone does not wire up that UI. The existing `PdfViewerTab` uses `PDFViewer` directly, and [ADR 0013](../../docs/adr/0013-pdfjs-is-the-pdf-document-layer.md) keeps PDF.js as the PDF document layer.
- Reusable APIs, components, or utilities: PDF Selection Menu selection capture and dismissal, Highlight editor and palette, PDF.js annotation layer, reader permission checks, current Undo and dirty tracking, and the deferred `saveDocument()` callback behind Save PDF. The selection menu currently requires AI Features, a chat action, and copy permission, so its action availability must be widened without duplicating its interaction lifecycle.
- Custom logic is necessary only to connect the chosen upstream comment UI route to Writingi's selection and toolbar, plus its existing save feedback. Do not build a second PDF annotation renderer, serializer, or independent comment persistence path.

## Recommended LLM reasoning

- Model: gpt-6-astra
- Reasoning effort: high

## Blocked by

None - can start immediately; the PDF.js comment integration route requires a human review before implementation proceeds.

## Labels

- needs-triage
- pdf
- annotations
- interaction
