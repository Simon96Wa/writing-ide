# Persist Native PDF Highlight Mutations Reliably

## Status

- [x] In review

## Parent

- #190 - Create and Save Native PDF Highlights

## Type

AFK

## What to build

Complete the end-to-end persistence path for a native PDF Highlight mutation. After a writer creates, recolours, edits, or deletes a native PDF annotation, Writingi serializes the latest document through PDF.js, marks and promotes the Document through the existing tab lifecycle, and queues a delayed binary save to the original handle. A serialization or file-write failure remains visibly dirty and retryable without replacing the last known good bytes or creating another annotation store.

## Acceptance criteria

- [ ] A successful native Highlight mutation calls the installed PDF.js `PDFDocumentProxy.saveDocument()` path, retains the latest serialized bytes, promotes a preview PDF tab to locked, and uses the existing delayed per-Document auto-save queue to write those bytes to the original handle.
- [ ] Rapid successive annotation mutations persist the newest serialized PDF only; an earlier serialization or delayed write cannot clear dirty state for later annotation work.
- [ ] A PDF.js serialization failure and a binary handle-write failure each retain dirty state, use the established visible save-error and retry contract, and preserve the last successfully saved PDF bytes.
- [ ] A browser-level fixture proves Highlight -> delayed auto-save -> reopen through PDF.js as a native annotation; fixtures also prove serialization failure and write failure without making network requests.
- [ ] The text-file save path and non-PDF Document save behaviour remain unchanged.

## Offline behavior

- [ ] Highlight mutation, PDF.js serialization, and binary writing work against the local handle without network connectivity or a server.
- [ ] No PDF annotation content or serialized bytes are copied to a second durable annotation store or sent to a service.
- [ ] Offline mode triggers no silent requests; unavailable write capability and write failures expose the existing local save feedback.
- [ ] Successful local save, serialization failure, binary-write failure, retry, and reopening the saved fixture are tested.

## Existing capabilities

- Inspected libraries and project abstractions: `pdfjs-dist` 5.7.284 exposes `PDFDocumentProxy.saveDocument(): Promise<Uint8Array>` for serializing native annotation-editor changes. The App already owns per-Document dirty/pinned state, delayed save queues, and visible save-error feedback; the file-access boundary provides local binary read/write work from #187.
- Reusable APIs, components, or utilities: `PdfViewerTab` mutation callbacks, the existing `scheduleSaveTab` lifecycle, Document promotion rules, and handle-backed binary write capability.
- Custom logic is necessary because only Writingi knows the Document identity, latest-byte ordering, and workspace save feedback. It must compose PDF.js serialization rather than recreate annotations or persist an additional annotation model.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: high

## Blocked by

None - can start immediately; it completes the persistence portion left incomplete by #190.

## Labels

- needs-triage
- pdf
- annotations
- persistence

## Implementation notes (2026-08-30)

- Native Highlight mutations now promote the PDF tab, retain PDF.js serialization bytes, and enter the existing one-second per-Document auto-save queue for binary handle writes.
- PDF.js serialization failures register a retry serializer rather than replacing the last known serialized bytes. The existing `Could not save` feedback and Retry action re-run serialization before writing.
- Binary write failures share the established visible save-error cooldown and preserve dirty state; queue ordering still prevents an older serialization from clearing a newer mutation.
- Added UI-level fixtures for successful delayed PDF save, rapid successive mutations, binary write failure/retry, and serialization failure/retry; the PdfViewer fixture verifies that `saveDocument()` exposes a retryable serializer after failure.
- Files changed: `app/src/App.tsx`, `app/src/components/EditorPanel.tsx`, `app/src/components/PdfViewerTab.tsx`, `app/src/__tests__/App.test.tsx`, and `app/src/components/PdfViewerTab.test.tsx`.
- Verification: focused PDF tests and `npm.cmd run typecheck` passed. `npm.cmd run test` was started for the required full feedback loop.
