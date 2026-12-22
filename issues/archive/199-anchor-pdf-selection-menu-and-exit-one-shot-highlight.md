# Anchor PDF Selection Menu and Exit One-Shot Highlight Mode

## Type

AFK

## What to build

Make the PDF Selection Menu behave like the editor's contextual Bubble Menu: when a writer selects text in an annotatable PDF, show a context-near Highlight icon instead of a reader-corner control. Choosing a PDF Highlight Palette color creates exactly one native Highlight for that captured selection, then immediately returns the PDF viewer to ordinary reading/selection mode. A later text selection must not create another Highlight unless the writer explicitly invokes the menu again.

## Acceptance criteria

- [ ] A selectable text range in an annotatable PDF opens the PDF Selection Menu adjacent to the current selection, within the reader viewport; it no longer renders at a fixed top-right reader coordinate.
- [ ] The collapsed menu exposes an accessible Highlight icon/button. Activating it exposes only the existing PDF.js standard yellow, green, blue, pink, and red palette for the current selection.
- [ ] Selecting a color creates one native, text-anchored PDF Highlight on the originally selected text and preserves the existing delayed binary save/error lifecycle.
- [ ] Once that Highlight is created, `PdfViewerTab` returns PDF.js to `AnnotationEditorType.NONE`; selecting text afterwards remains an ordinary browser text selection and does not create a second Highlight or retain the Highlight cursor/status.
- [ ] The menu dismisses safely when the selection is cleared, leaves the reader, or becomes stale during zoom, resize, tab deactivation, or PDFViewer page-surface replacement. It must never display stale coordinates.
- [ ] A browser-level local PDF fixture covers selection -> icon -> color -> exactly one saved native Highlight -> subsequent ordinary selection, including an assertion of the `HIGHLIGHT` to `NONE` viewer-mode transition. Existing unit mocks alone are not sufficient evidence.
- [ ] Existing read-only/protected-PDF gates, offline behavior, and PDF highlight save-retry feedback are unchanged.

## Offline behavior

- [ ] Menu positioning, Highlight creation, serialization, and persistence continue to run locally with the bundled PDF.js worker and local PDF bytes.
- [ ] The interaction adds no remote request, CDN asset, or separate annotation cache.
- [ ] Browser fixture coverage runs without network access.

## Existing capabilities

- Inspected libraries and project abstractions: installed `pdfjs-dist` 6.3.289 documents `PDFViewer.annotationEditorMode` and `annotationEditorHighlightColors`, but exposes no public one-shot `createHighlightFromSelection` API. PDF.js internally creates selection Highlights through `AnnotationEditorUIManager.highlightSelection()` and its own floating toolbar; the application already uses that narrow bridge and returns the public `PDFViewer` mode to `NONE`.
- Reusable APIs, components, or utilities: `PdfViewerTab` already validates PDF text-layer selections, owns current PDF.js viewer/event-bus references, uses the standard palette and native `saveDocument()` path, and dismisses stale selection UI during zoom. The editor has an established Bubble Menu interaction language; PDF.js continues to own Highlight geometry, editor layers, page virtualization, and serialization.
- Custom logic is necessary only to position the product-owned selection menu from the current browser selection range and to dismiss it when that geometry becomes invalid. Do not calculate Highlight boxes, create annotations outside PDF.js, retain page DOM references, or introduce an application annotation model.

## Architecture constraints from the reader foundation

- Keep the selection-menu anchor as ephemeral range/viewport geometry. Recompute it only from the live selection and dismiss it whenever the range or active reader surface is no longer valid.
- Continue using the existing narrow PDF.js selection-to-Highlight bridge for 6.3.289; do not replace it with private PageView, annotation-layer, annotation-storage, or editor-state access. The public `PDFViewer.annotationEditorMode = { mode: NONE }` remains the only mode-reset operation.
- Do not enable or copy PDF.js's internal floating-toolbar implementation: it is not exposed as a documented `PDFViewer` configuration in 6.3.289 and does not provide the required one-shot exit behavior.
- Preserve ADR 0013: PDF.js is the sole layer for rendering, text selection, native annotations, and PDF serialization.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: high

## Blocked by

None - the native Highlight and PDF.js 6.3.289 integration already exist.

## Labels

- needs-triage
- pdf
- annotations
- interaction
- regression
