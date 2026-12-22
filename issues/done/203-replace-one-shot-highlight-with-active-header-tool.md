# Replace One-Shot Highlight with an Active Header Tool

## Parent

- #186 - PDF Reader and Native Annotations

## Type

AFK

## What to build

Replace the PDF Selection Menu's one-shot Highlight flow with an active Highlight tool in the PDF header. A writer selects the tool and one of the existing PDF Highlight Palette colors, then creates native text-anchored Highlights while the tool is active. `Esc`, a tab switch, or another tool returns the viewer to ordinary reading/selection mode. Each completed annotation uses the established native serialization and delayed Auto-save path.

## Acceptance criteria

- [x] The PDF header exposes an accessible Highlight tool with only the established yellow, green, blue, pink, and red PDF Highlight Palette; the contextual one-shot Highlight control is removed.
- [x] Selecting Highlight enters `AnnotationEditorType.HIGHLIGHT`; selected text creates native Highlights with the selected color while the tool remains active.
- [x] `Alt+Shift+H` activates Highlight and `Escape` exits it. Keyboard handling is ignored in text inputs, Find, and editable annotation content; tab deactivation also exits the tool.
- [x] Each completed Highlight serializes via `PDFDocumentProxy.saveDocument()`, enters the existing latest-byte Auto-save lifecycle, and preserves dirty/save-error/retry semantics.
- [x] Highlight controls are disabled according to the permission and workspace capability gates from #200; imported compatible Highlights continue to render.
- [x] Tests cover header activation, every palette color, repeated Highlights in one active session, Escape/tab-switch reset, custom shortcut guards, persistence, and read-only/offline states.

## Offline behavior

- [x] Highlight creation, PDF.js serialization, and delayed binary saving operate only on local PDF bytes and the original handle.
- [x] No annotation data is sent to a service or copied to a second durable annotation store.
- [x] Offline fixtures cover successful saves and serialization/write retry feedback.

## Existing capabilities

- Inspected libraries and project abstractions: `pdfjs-dist` 6.3.289 documents `annotationEditorMode` for creating/editing annotations and `annotationEditorHighlightColors` for the proposed palette; `PDFDocumentProxy.saveDocument()` returns the complete saved PDF bytes. [Viewer editor options](https://github.com/mozilla/pdf.js/blob/v6.3.289/web/pdf_viewer.js#L2380-L2404), [editor types](https://github.com/mozilla/pdf.js/blob/v6.3.289/src/shared/util.js#L2317-L2368), [save API](https://github.com/mozilla/pdf.js/blob/v6.3.289/src/display/api.js#L3915-L3927).
- Reusable APIs, components, or utilities: the existing palette, narrow selection-to-Highlight bridge, public `PDFViewer.annotationEditorMode` reset, `onPdfMutation`/`onPdfMutationError`, and App's delayed per-Document binary Save queue.
- Custom logic is necessary for the product-owned active-tool UI and its shortcut lifecycle. PDF.js remains responsible for selection geometry, annotation layers, page virtualization, editor state, and serialization; do not access private PageView or annotation-storage data.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: high

## Blocked by

- #200 - Honor PDF Permissions in Reader Controls

## Labels

- needs-triage
- pdf
- annotations
- interaction
- persistence

## Implementation notes

- Replaced the transient selection menu with an accessible header toggle and the five fixed PDF.js palette colors. The selected color stays visible, while the active state uses PDF.js' public `PDFViewer.annotationEditorMode` interface.
- The public `PDFDocumentProxy.annotationStorage.onSetModified` lifecycle hook invokes `saveDocument()` without reading annotation-storage data; successful bytes and retry callbacks continue through `onPdfMutation` and `onPdfMutationError` to App's existing delayed binary Save queue.
- Escape and tab deactivation reset the reader to `AnnotationEditorType.NONE`; `Alt+Shift+H` is scoped to the active reader and ignored by Find, text inputs, and editable annotation content.

## Files changed

- `app/src/components/PdfViewerTab.tsx`
- `app/src/components/PdfViewerTab.test.tsx`
- `app/src/styles/editor.css`

## Verification

- `npm.cmd run test -- PdfViewerTab.test.tsx` — 44 passing
- `npm.cmd run test` — passing
- `npm.cmd run typecheck` — passing
- `npm.cmd run lint` — passing

## Blockers / next iteration

- None.
