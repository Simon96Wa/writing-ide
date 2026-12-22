# Create and Save Native PDF Highlights

## Type

AFK

## What to build

Let writers create native PDF Highlight annotations from selected text in PdfViewerTab, choose from the PDF.js standard color palette, and see compatible existing native Highlights. Persist annotation mutations back to the original PDF using PDF.js serialization and the established delayed auto-save/error lifecycle, without introducing a second annotation store.

## Acceptance criteria

- [ ] Selecting text in an annotatable PDF reveals a PDF Selection Menu with a Highlight action and no unsupported AI, quote, translation, or standalone-note actions.
- [ ] Creating a Highlight uses a native text-anchored PDF annotation and offers yellow, green, blue, pink, and red choices aligned with the PDF.js standard palette.
- [ ] Existing compatible Highlights created outside Writingi render in the reader with their source color and remain selectable for later lifecycle actions.
- [ ] Creating or changing a Highlight makes its Document dirty, promotes a preview tab to locked according to the existing rule, and serializes the resulting PDF bytes to the original file through delayed auto-save.
- [ ] A save failure retains the dirty state and uses the established visible save-error feedback; a successful save clears dirty state only after the latest annotation state has persisted.
- [ ] Saved Highlight fixtures can be reopened through PDF.js and remain native annotations rather than Writingi-only overlays.
- [ ] Annotation and annotation-editor layers are created only for pages in the reader's virtual render window, are aligned to the same current viewport as canvas and text layer, and are released with the page surface. Annotation identity/state is keyed by PDF page and annotation id, never by an overlay DOM node.

## Offline behavior

- [ ] Highlight creation, rendering, serialization, and persistence are local browser operations and work without server connectivity.
- [ ] No annotation or PDF content is sent to a server or cached in a separate local annotation store.
- [ ] Offline mode triggers no silent requests and respects existing sample-workspace and file-write capability gates.
- [ ] Local success, serialization failure, file-write failure, and retry-visible-state paths are tested.

## Existing capabilities

- Inspected libraries and project abstractions: PDF.js 5.7.284 exposes `PDFViewer`, `AnnotationEditorUIManager`, annotation storage, and `PDFDocumentProxy.saveDocument()` serialization; the App has delayed per-Document save queues and visible save states. PDFViewer owns its bounded visible-page lifecycle and aligned page layers.
- Reusable APIs, components, or utilities: PDF.js' viewer-managed text/annotation/editor layers, the existing Document dirty/pinned promotion and save queue contract, binary read/write from #187, and the handle-backed workspace file boundary.
- Custom logic is necessary because the current workspace boundary writes text strings only and the current UI has no translation from PDF text selection to native PDF.js annotation-editor state or serialized binary writes. This issue must add an explicit binary-write path; it must not coerce serialized bytes into the text-file save path.

## Architecture constraints from the reader foundation

- Let PDFViewer create, align, and release canvas, selectable text, annotation, and annotation-editor layers as one upstream page surface. Do not access private PageView, queue, cache, or builder state to impose a local release policy.
- Annotation state must survive a PDFViewer scale or page-surface replacement in PDF.js annotation storage and app state; it must not be stored only in component-local DOM state.
- Existing annotations and new Highlight editor operations must use PDFViewer's current viewport, canvas budget, and vector/DOM layers. Annotation overlays must not be rasterized into a detail canvas.
- Persist only PDF.js serialized PDF bytes to the original handle after a mutation. Transient annotation-editor state may exist in memory for Undo and rendering, but no second durable annotation store is introduced.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: high

## Blocked by

None - the PDF tab and virtualized reader foundation from #187 and #192 are complete.

## Labels

- needs-triage
- pdf
- annotations
