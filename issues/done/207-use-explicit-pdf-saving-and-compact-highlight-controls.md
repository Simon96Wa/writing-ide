# Use Explicit PDF Saving and Compact Highlight Controls

## Parent

- #186 - PDF Reader and Native Annotations

## Type

AFK

## What to build

Keep native PDF annotations in the open Document until the writer explicitly saves them through the existing Save PDF header control. Remove PDF binary Auto-save while retaining the latest serialized annotation bytes, dirty-state and retry behavior. Present Highlight as an icon-based active tool with a compact, accessible color menu.

## Acceptance criteria

- [x] Completing a Highlight or Ink annotation serializes the current PDF bytes, pins the tab, and marks it dirty without scheduling a binary file write.
- [x] The existing Save PDF header icon is enabled for a dirty, modifiable PDF and writes the latest annotation bytes only when the writer activates it.
- [x] Multiple unsaved annotation changes retain only the newest bytes for the explicit save; failed binary writes remain dirty and retryable.
- [x] The Highlight tool is an accessible icon button and its fixed five-color PDF Highlight Palette is available through a collapsed menu with keyboard-safe dismissal.
- [x] PDF modification permissions continue to disable annotation and saving controls without affecting permitted reader controls.

## Offline behavior

- [x] Annotation serialization and explicit saving use local PDF.js bytes and the original workspace handle only.
- [x] No annotation data, PDF bytes, or palette state leaves the browser or is copied to a separate durable store.
- [x] Offline tests cover dirty-state retention, explicit saving of the newest bytes, binary-write retry, and reader controls.

## Implementation notes

- `App` records PDF mutation bytes as dirty state but no longer routes them through the delayed `scheduleSaveTab` queue.
- `PdfViewerTab` keeps PDF.js responsible for annotation creation and serialization; its existing Save PDF icon delegates the explicit write to the document save handler.
- The Highlight palette remains the established five PDF.js colors while its menu and outside-click/Escape lifecycle stay owned by the reader UI.

## Files changed

- `CONTEXT.md`
- `app/src/App.tsx`
- `app/src/__tests__/App.test.tsx`
- `app/src/components/PdfViewerTab.tsx`
- `app/src/components/PdfViewerTab.test.tsx`
- `app/src/styles/editor.css`

## Verification

- `npm.cmd run test -- --run src/components/PdfViewerTab.test.tsx` — 54 passing
- `npm.cmd run test -- --run src/__tests__/App.test.tsx -t "keeps a serialized PDF annotation"` — passing
- `npm.cmd run test -- --run src/__tests__/App.test.tsx -t "saves only the newest PDF annotation bytes"` — passing
- `npm.cmd run test -- --run src/__tests__/App.test.tsx -t "keeps PDF annotations dirty and retryable when their binary save fails"` — passing
- `npm.cmd run build` — passing

## Existing capabilities

- Inspected libraries and project abstractions: `pdfjs-dist` 6.3.289 owns native annotation editing and `PDFDocumentProxy.saveDocument()` produces bytes for the existing workspace binary-write boundary.
- Reusable APIs, components, or utilities: `PdfViewerTab` header controls, `onPdfMutation`/`onPdfMutationError`, `App`'s explicit `handleSaveTab` queue, and PDF reader permission evaluation.
- Custom logic is limited to the reader-owned Highlight menu and removing PDF mutations from the shared delayed save scheduler; PDF.js remains the sole PDF document layer under ADR 0013.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: medium

## Blocked by

None - can start immediately.

## Labels

- needs-triage
- pdf
- annotations
- interaction
- persistence
