# PDF Reader and Native Annotations

## Problem Statement

Writingi can currently use PDFs only as checked chat-context sources. Opening a PDF from the Explorer produces a warning rather than a Document tab, and writers cannot read its pages, navigate its author-provided structure, or make portable annotations while staying in their writing workspace. This breaks the academic reading workflow and forces writers to switch to a separate PDF application for highlights and notes.

## Solution

Writingi will treat a PDF as a Document that opens in a dedicated `PdfViewerTab`, while preserving the established preview, locked-tab, dirty-state, auto-save, tab-restoration, and close-protection behaviour. The viewer is based solely on PDF.js and presents one continuous scroll surface while rendering only the visible pages and a bounded nearby buffer. Its pages have selectable text, direct physical-page navigation, zoom, and optional embedded Outline navigation.

Selected PDF text exposes a focused menu for native Highlights and Comment Highlights. These annotations are saved back into the original PDF through automatic saving, remain readable and editable in compatible readers such as Adobe Acrobat/Reader, and existing native text annotations from those readers remain editable in Writingi. An active PDF also becomes the active chat-context Document, and an installed Writingi PWA declares support for opening PDF files from the operating system.

## User Stories

1. As a writer, I want a PDF selected in the Explorer to open in a dedicated PdfViewerTab, so that I can read sources without leaving Writingi.
2. As a writer, I want a single-clicked PDF to use the preview-tab workflow, so that inspecting several sources does not accumulate tabs.
3. As a writer, I want a double-clicked PDF to open in a locked tab, so that an important source remains open while I inspect other files.
4. As a writer, I want an already open PDF to be focused rather than duplicated, so that one Document has one editing state.
5. As a writer, I want a PDF tab with annotation changes to become locked and dirty, so that its state follows the established Document-tab contract.
6. As a writer, I want dirty PDF tabs to be restored with the same tab rules as Markdown tabs, so that my reading workspace survives an app restart.
7. As a writer, I want every PDF page rendered in a vertically scrollable viewer, so that I can read a document continuously.
8. As a writer, I want ordinary text in a PDF to be selectable, so that I can highlight and comment on exact passages.
9. As a writer, I want the viewer to start at 80% of the usable reader width, so that a source is immediately readable with surrounding context in the available editor area.
10. As a writer, I want compact PDF zoom controls and responsive trackpad-pinch zoom, so that I can make a source larger or smaller while reading.
11. As a writer, I want to enter a physical one-based page number in a control displayed as `[page] / n`, so that I can jump directly to a known page without smooth scrolling.
13. As a writer, I want page navigation to use physical page numbers rather than PDF Page Labels, so that the page input is unambiguous.
14. As a writer, I want a PDF with an embedded Outline to show a collapsible chapter navigation matching the Markdown editor's interaction model, so that I can move through an author-provided structure consistently.
15. As a writer, I want every depth of an embedded Outline to be preserved, so that nested sections are not silently hidden.
16. As a writer, I want no inferred chapter navigation when a PDF has no Outline, so that Writingi does not invent document structure.
17. As a writer, I want selected PDF text to offer a Highlight action, so that I can mark a passage in the source itself.
18. As a writer, I want selected PDF text to offer a Comment action, so that I can attach a note to an exact passage.
19. As a writer, I want the first-release selection menu to contain only Highlight and Comment, so that the workflow remains focused while AI and quotation actions are designed separately.
20. As a writer, I want a Comment action to create a visible Comment Highlight with a native plain-text PDF note, so that the comment remains understandable in Adobe and other compatible readers.
21. As a writer, I want to choose from PDF.js's standard yellow, green, blue, pink, and red highlight colors, so that color choices follow the PDF layer's familiar defaults.
22. As a writer, I want clicking an existing annotation to open a context-near Annotation Popover, so that I can inspect it without losing my position in the source.
23. As a writer, I want the Annotation Popover to let me edit a comment, change a highlight color, or delete the annotation, so that annotations remain maintainable over time.
24. As a writer, I want the Annotation Popover to use the visual language of existing suggestion cards, so that PDF interactions feel native to Writingi.
25. As a writer, I want annotations created in Adobe or another compatible PDF reader to render in Writingi, so that my source annotations do not depend on the app that created them.
26. As a writer, I want imported and Writingi-created native text annotations to be equally editable and removable, so that their origin does not impose arbitrary limits.
27. As a writer, I want deletion to offer immediate Undo without a confirmation dialog, so that I can recover from a mistake without interrupting reading.
28. As a writer, I want annotation changes to auto-save to the original PDF using the existing delayed-save behaviour, so that the file remains the durable source of truth.
29. As a writer, I want saving an annotation to preserve interoperable native PDF annotations, so that a Writingi-to-Adobe-to-Writingi round trip retains highlights and comments.
30. As a writer, I want a save failure to leave the PDF visibly dirty and report the error through the established save feedback, so that I do not mistake an unsaved annotation for a persisted one.
31. As a writer, I want a password-protected PDF to be reported as unsupported in the first release, so that the viewer does not ask for or store secrets.
32. As a writer, I want a modification-restricted or non-modifiable signed PDF to remain readable but annotation controls to be disabled with an explanation, so that Writingi does not attempt an invalid save.
33. As a writer, I want an image-only PDF to remain readable, so that scan-based sources are still accessible.
34. As a writer, I want annotation actions to be unavailable when no selectable text exists, so that Writingi does not imply OCR capabilities it does not provide.
35. As a writer, I want a PDF to remain eligible for best-effort chat text extraction even when it is image-only, so that existing context behaviour remains available where extraction succeeds.
36. As a writer, I want the active PdfViewerTab to become the active chat-context Document, so that asking about the source uses its extracted text without separately checking it in the Explorer.
37. As a writer, I want the existing PDF context character limit and status feedback to apply to an active PDF, so that large sources have predictable AI-context behaviour.
38. As a writer using an installed Writingi PWA, I want PDF files to be offered as a file type Writingi can handle, so that I can select Writingi to open PDFs from the operating system.
39. As a writer launching a PDF into an existing Writingi PWA session, I want it added or focused as a File Entry and opened in a PDF tab, so that launching a source does not replace my workspace.
40. As a writer using an unsupported browser or without an installed PWA, I want the normal in-app PDF-opening workflow to remain available, so that PWA file handling is additive.

## Implementation Decisions

- PDF.js is the sole PDF document layer for rendering, text extraction and selection, embedded Outline handling, native annotations, and PDF serialization, as recorded in ADR 0013. No additional PDF library is introduced for this feature.
- The application distinguishes the existing text-editor tab surface from a dedicated PdfViewerTab while retaining one shared Document identity, preview/locked ordering, dirty state, delayed auto-save queue, close handling, and restorable tab metadata.
- The file-access boundary gains the binary read/write capability necessary to persist serialized PDF bytes to the original browser file handle. Text-file save behaviour remains unchanged.
- PDF serialization occurs only after an annotation mutation. The saved PDF bytes returned by PDF.js are the persisted representation; Writingi must not maintain a competing annotation store.
- The PDF viewer composes PDF.js' supported `PDFViewer`, which owns the continuous page surface, page rendering queue, canvas/text/annotation/editor layers, cancellation, and release of distant page resources. The application relies on its visible-page range and PDF.js-defined bounded cache rather than reproducing private page-view or queue logic; no fixed cache size is part of the product contract.
- Resize, tab disposal, and scale changes use PDFViewer's public lifecycle. Writingi must not retain its own competing page-surface generation, cache, or DOM-layer state; canvas, text, annotation, and editor layers remain coordinate-compatible because the upstream viewer owns them together.
- The viewer starts at 80% of usable reader width and centres the page. The compact editor-style `+`/`−` toolbar controls and Ctrl+wheel trackpad-pinch gesture alter zoom; the latter uses an anchored CSS preview during the gesture and commits one PDF.js rerender after it settles. No zoom percentage or Previous/Next controls are shown.
- The page input accepts only physical one-based page numbers, displays the total physical page count, and performs an immediate direct jump. Page Labels are not displayed or accepted.
- CSS page dimensions are snapped to whole pixels. A base canvas uses device-pixel-ratio output only up to `4096 × 8192` pixels and a `32767`-pixel maximum edge; a visible-crop detail canvas supplies additional sharpness when a full page reaches that bound. This budget applies only to raster surfaces, not selectable-text or future annotation DOM layers.
- Browser-level `content-visibility` is not used for PDF pages because the reader already owns virtualisation and browser culling can hide an initial canvas. Reader loading/error feedback is an overlay so it does not resize the scroll surface during initial rendering.
- PDF Chapter Navigation reuses the text editor's collapsed/expanded, active-location, narrow-layout, and click-navigation interaction patterns. It maps embedded Outline destinations to a physical page and coordinate, asks the virtualized reader to render/navigate there, and preserves all Outline depths; no content-based chapter reconstruction is permitted.
- A PDF Selection Menu appears only for selectable text and initially exposes Highlight and Comment. Translate, Ask AI, Add to Context, Quote, and standalone page notes are excluded.
- A Comment action creates a visible Highlight with a native plain-text comment. Highlight colors use the PDF.js standard palette. The Annotation Popover supports comment editing, color changes, and removal, and visually follows the existing suggestion-card language.
- Native text annotations are not restricted by authoring application: compatible imported Highlights and Comment Highlights are displayed, edited, recolored, and removed through the same interaction model as Writingi-created annotations. Annotation identity and editor state are keyed by page and annotation id rather than by a rendered DOM node, so they survive virtual page release and replacement.
- Annotation deletion is non-modal and exposes an immediate Undo action. The undo applies to the deletion action without introducing a general cross-session revision history.
- Password-protected PDFs are not opened in the first release. PDFs that are readable but may not be modified due to permissions or signatures use a read-only viewer state with annotation actions disabled. Image-only PDFs are viewable but not text-annotatable; OCR is not added.
- Chat-context assembly treats an active PDF like an active text Document: it extracts text through the existing PDF extraction boundary and applies the established character limit and warnings. The selection menu does not add new AI request behaviour.
- The installed-PWA manifest advertises `application/pdf` and the PDF extension. The existing PWA launch workflow adds or focuses the file's File Entry and opens its tab. Operating-system default association remains a browser/user/OS decision, not an app guarantee.
- The project domain glossary is the authority for Document, PDF Annotation, Comment Highlight, PDF Chapter Navigation, PDF Page Navigation, PDF Initial Zoom, PDF Selection Menu, PDF Highlight Palette, Protected PDF, Image-only PDF, PDF Annotation Popover, and PDF Annotation Undo.
- The PDF.js 5.7.284 API, component declarations, and upstream viewer source are the integration baseline. The component package's `PDFViewer`, `TextLayerBuilder`, `AnnotationEditorUIManager`, `PDFDocumentProxy.saveDocument()`, and `PermissionFlag` replace hand-written replicas wherever their public API satisfies this PRD. The [PDF.js FAQ](https://github.com/mozilla/pdf.js/wiki/Frequently-Asked-Questions) is the primary guidance for bounded visible-page rendering and API/worker version matching.

## Testing Decisions

- The primary test seam is the observable App workflow: open a PDF from an Explorer row or PWA launch, observe preview/locked tab semantics, interact with the PdfViewerTab, annotate selected text, and observe delayed persistence and visible state. Assertions describe user-facing results and persistence contracts rather than PDF.js internal objects.
- App workflow tests extend established preview, promotion-to-locked-on-change, dirty-tab, auto-save, close protection, restored-tab, active-document, and selected-context coverage to PDFs.
- Dedicated PdfViewerTab tests cover first-page priority, visible-page rendering and bounded upstream-cache release through public viewer effects, direct physical-page navigation, 80%-width initialization, button and trackpad zoom, bounded HiDPI/detail-canvas allocation, initial-paint reliability, text-selection menu availability, outline visibility and depth, destination navigation, read-only states, image-only states, Annotation Popover interactions, standard color choices, deletion Undo, and accessibility labels.
- PDF utility tests mock only the established PDF.js boundary where appropriate: local worker setup, loading, Outline and destination resolution, annotation enumeration, native save serialization, error propagation, and safe cleanup. Browser-level integration fixtures verify PDFViewer-managed rendering, annotation layers, and text selection rather than duplicating PDF.js internals in test doubles.
- File-access tests cover binary read/write through the same handle-backed Document identity as text Documents, write failures, and preservation of the existing text-file contract.
- Chat-context tests cover an active PDF being assembled as the active source, the existing extraction limit, empty extraction, and extraction-failure messages.
- PWA and manifest tests cover PDF file-handler declaration, launch-queue routing into the existing session, and the browser-capability fallback. They must not claim that Writingi can force an operating-system default association.
- Regression coverage preserves Markdown editing, existing checked-PDF context extraction, Explorer selection and context toggles, tab ordering, sample-workspace read-only safeguards, and supported-browser fallbacks.
- Existing App, EditorPanel, ExplorerPanel, browser-file-access, chat-context, PDF-text, PWA file-launch, and offline/PWA tests are prior art. New tests should use their highest practical public seam.

## Out of Scope

- OCR, scanned-text recognition, or annotations anchored to image-only PDFs.
- Password prompts, storing passwords, or opening password-protected PDFs.
- Modifying a PDF that its permissions or signature prohibits changing, or preserving/re-signing digital signatures after modification.
- Reconstruction of chapter structure when the document lacks an embedded Outline.
- PDF Page Labels in the page input or navigation display.
- Translate, Ask AI, Add to Context, Quote, or other AI actions in the PDF Selection Menu.
- Standalone or freely positioned page notes, drawings, stamps, free text, form editing, signatures, or other annotation types beyond text-anchored Highlights and Comment Highlights.
- Rich-text or Markdown comment bodies, a global comments sidebar, cross-document annotation search, or a general annotation history.
- A general undo/redo system or cross-session history for annotations beyond immediate deletion Undo.
- Forced operating-system default file associations, unsupported-browser PWA integration, concurrent-window synchronization, or external-file-change conflict resolution.
- A second PDF library or a non-PDF local annotation store.

## Further Notes

- Existing editor-tab and save-status terminology remains applicable to PDFs; a PDF Annotation is a Document change, not viewer-only markup.
- Native PDF interoperability is verified through a Writingi → compatible reader → Writingi round trip and a compatible reader → Writingi → compatible reader round trip using Highlights and Comment Highlights.
- PDF.js version behaviour is the compatibility baseline. If a later requirement cannot be met with PDF.js, the limitation must be verified before reconsidering the single-library ADR.
- Browser file-handler support is progressive: an installed Chromium-family PWA can advertise handling support, but the user and operating system determine the actual default application.
- The reader-rendering implementation record is [Issue 192](../../done/192-optimize-pdf-reader-rendering-and-virtualization.md). Follow-on work must retain its PDFViewer-owned bounded page lifecycle, canvas budget, no-browser-culling decision, and public viewer API boundary.
