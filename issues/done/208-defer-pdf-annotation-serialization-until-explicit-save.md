# Defer PDF Annotation Serialization Until Explicit Save

## Parent

- #186 - PDF Reader and Native Annotations

## Type

AFK

## What to build

Prevent Highlight and Ink interaction from stalling the PDF reader by deferring PDF.js document serialization. Each native PDF Annotation marks its Document dirty and registers the current serializer; `PDFDocumentProxy.saveDocument()` runs only after the writer activates the existing Save PDF control.

## Acceptance criteria

- [x] Completing a Highlight or Ink annotation does not call `saveDocument()` while the writer is interacting with the PDF reader.
- [x] Annotation changes pin and mark the Document dirty while retaining only the newest deferred serializer for its explicit save.
- [x] Save PDF serializes the current native PDF state, then writes the resulting bytes through the existing workspace binary-write boundary.
- [x] A serialization failure is reported only from an explicit save and remains retryable; no background retry competes with rendering or interaction.
- [x] If another annotation arrives while a save is running, the newer change remains dirty and is not cleared by the older save.

## Offline behavior

- [x] Annotation editing and deferred serialization run locally in PDF.js against the open PDF Document.
- [x] PDF bytes leave the browser only through the existing writer-initiated workspace handle write.
- [x] No network request, telemetry event, or additional annotation store is introduced.

## Existing capabilities

- Inspected libraries and project abstractions: `pdfjs-dist` 6.3.289 owns annotation editing and `PDFDocumentProxy.saveDocument()` performs complete document serialization; ADR 0013 keeps PDF.js as the sole PDF document layer.
- Reusable APIs, components, or utilities: `PdfViewerTab`'s public `annotationStorage.onSetModified` callback, the Save PDF header control, `EditorPanel` mutation forwarding, and `App`'s per-Document save queue.
- Custom logic is limited to retaining a deferred serializer in `App`, since PDF.js does not expose native annotation bytes individually.

## Implementation notes

- `PdfViewerTab` now reports a serializer callback from `onSetModified` instead of immediately invoking `saveDocument()`.
- `App` stores that callback until an explicit save, preserves newer callbacks that arrive during an in-flight save, and releases callbacks when their tabs close.
- The obsolete background serialization-error callback was removed from the viewer-to-app boundary.

## Files changed

- `app/src/App.tsx`
- `app/src/__tests__/App.test.tsx`
- `app/src/components/EditorPanel.tsx`
- `app/src/components/PdfViewerTab.tsx`
- `app/src/components/PdfViewerTab.test.tsx`

## Verification

- `npm.cmd run typecheck` — passed.
- `npx.cmd vitest run src/components/PdfViewerTab.test.tsx --reporter=dot` — 54 passed.
- `npx.cmd vitest run src/__tests__/App.test.tsx --reporter=dot -t "PDF annotation|PDF annotations"` — 4 passed.

## Blocked by

None - completed.

## Labels

- pdf
- annotations
- performance
- persistence
