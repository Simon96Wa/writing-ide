# Manage Comment Highlights

## Type

AFK

## What to build

Extend native PDF Highlights into Comment Highlights: a selected-text Comment action creates a visible Highlight with a native plain-text PDF note. Selecting an imported or Writingi-created annotation opens a context-near Annotation Popover, styled after suggestion cards, for comment editing, recoloring, and deletion with immediate Undo.

## Acceptance criteria

- [ ] The PDF Selection Menu exposes a Comment action for selectable text; creating it produces a visible native Highlight with an attached plain-text PDF comment.
- [ ] Existing compatible Comment Highlights from other PDF readers display their highlight and note in Writingi.
- [ ] Selecting any compatible local or imported text annotation opens an Annotation Popover near its source, with the established suggestion-card visual language.
- [ ] The popover supports editing comment text, changing a highlight color from the standard palette, and deleting the annotation regardless of its authoring application.
- [ ] Deletion has no blocking confirmation dialog and offers immediate Undo that restores the removed annotation.
- [ ] Comment edits, recolors, deletion, and Undo use the native PDF persistence and save-feedback contract from #190.
- [ ] The Annotation Popover never retains a direct reference to a PDFViewer-managed page DOM node. If its source surface is released or replaced after scroll, zoom, or resize, the popover is dismissed or re-anchored from annotation identity and current page geometry without showing stale coordinates.

## Offline behavior

- [ ] Comment creation, editing, deletion, Undo, rendering, and persistence run locally with no server dependency.
- [ ] Annotation Popover actions respect read-only and sample-workspace capability gates and make no silent requests.
- [ ] Offline mode triggers no silent requests and does not cache comments outside the original PDF and existing explicit Document persistence.
- [ ] Local/imported comment fixtures, edit/recolor/delete/Undo flows, read-only gating, and save failures are tested offline.

## Existing capabilities

- Inspected libraries and project abstractions: PDF.js 6.3.289 provides the display-layer `PDFDocumentProxy.saveDocument()` persistence boundary and the viewer-layer `PDFViewer.annotationEditorMode` integration surface for annotation editing ([display API](https://github.com/mozilla/pdf.js/blob/v6.3.289/src/display/api.js), [viewer API](https://github.com/mozilla/pdf.js/blob/v6.3.289/web/pdf_viewer.js)). Existing suggestion cards provide the visual and interaction language for a contextual detail surface. #192 establishes PDFViewer-managed page-surface release and replacement. `AnnotationStorage.serializable` is explicitly internal API and is not an implementation option.
- Reusable APIs, components, or utilities: the native Highlight and binary auto-save contract from #190, PDF.js annotation/popup facilities, standard color palette, existing suggestion-card styles, existing save-status feedback, and the PDFViewer page lifecycle from #192.
- Custom logic is necessary because Writingi has no annotation-specific contextual popover, no mapping from PDF.js comment data to a plain-text editing surface, and no immediate deletion-Undo interaction.

## Architecture constraints from the reader foundation

- Keep popover state as `{ pageNumber, annotationId }` plus model data, not as a retained annotation-element reference. Resolve its visual anchor from the current page surface only while that page is rendered.
- PDFViewer page-surface release, zoom, resize, and viewer replacement must cancel any pending anchor calculation. On a released source page, dismissing the popover is acceptable; reopening it after navigation must use the currently rendered annotation layer.
- Edit, recolor, delete, and Undo must use documented `PDFDocumentProxy`/`PDFViewer` APIs and persist through `saveDocument()` and #190's binary save queue. They must not use `AnnotationStorage.serializable`, `AnnotationEditorUIManager`, `CommentManager`, `AnnotationLayer`, private page-view state, or underscore/private PDF.js members; they must not force all PDF pages to render.
- Before implementation, a local fixture must demonstrate that the selected public 6.3.289 path can create, edit, recolor, delete, and undo both Writingi-created and compatible imported Highlights. If a required operation has no documented public path, stop and revise this issue rather than recreating PDF.js editor or comment internals.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: high

## Blocked by

- #190 - Create and Save Native PDF Highlights.

## Labels

- needs-triage
- pdf
- annotations
