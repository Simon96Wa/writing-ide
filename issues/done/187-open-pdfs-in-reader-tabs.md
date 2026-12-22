# Open PDFs in Reader Tabs

## Type

AFK

## What to build

Make a PDF Document open from the Explorer as a `PdfViewerTab`, rather than showing the current unsupported-PDF warning. The tab must participate in the same preview, locked-tab, dirty-state, delayed-auto-save, close-protection, and restoration workflows as other Documents, while rendering a continuous, vertically scrollable PDF.js reading surface with selectable text.

Deliver page-width initial zoom, PDF.js-oriented zoom controls, and the physical page input displayed as `[page] / n`. Open image-only PDFs for reading but disable text-annotation entry points; report password-protected PDFs as unsupported; and open other non-modifiable PDFs read-only with a clear explanation.

## Acceptance criteria

- [x] Single-clicking a workspace PDF opens or replaces the preview PdfViewerTab; double-clicking opens or promotes it to a locked tab, and focusing an already open PDF does not create a duplicate Document tab.
- [x] The reader presents every PDF page in a continuous vertically scrollable view with a selectable PDF.js text layer, page-width initial zoom, zoom controls, and a one-based physical page input shown as `[page] / n`.
- [x] Page input and navigation use physical PDF page numbers only; PDF Page Labels are neither displayed nor accepted.
- [x] PdfViewerTab state follows existing dirty, delayed-save, close-protection, tab-order, and restoration contracts without regressing Markdown tabs.
- [x] Password-protected PDFs are reported as unsupported; readable modification-restricted or non-modifiable signed PDFs open read-only with annotation actions unavailable; image-only PDFs remain viewable but have no text-selection actions.
- [x] Reader loading, parsing, and rendering failures are visible to the writer and leave the existing workspace/tabs usable.

## Offline behavior

- [x] PDF opening and rendering operate entirely on local browser file handles and PDF.js, without network or server dependency.
- [x] Sample-workspace read-only capabilities remain authoritative and prevent any mutation attempt without a network request.
- [x] Offline mode triggers no silent requests and does not cache PDF content or user data outside the existing explicit local persistence rules.
- [x] Reader loading failures and unavailable-handle states are tested while offline.

## Existing capabilities

- Inspected libraries and project abstractions: the installed `pdfjs-dist` package exposes document loading, page rendering, text content, page labels, annotation reads, permissions, and document cleanup; the App already owns preview/locked tabs, delayed save queues, restoration, and close protection.
- Reusable APIs, components, or utilities: the handle-backed Document model, `WorkspaceFileAccess.readBinaryFile`, existing PDF text extraction, EditorPanel tab chrome, save-status feedback, and the PDF.js bundler-aware entry point.
- Custom logic is necessary because the current tab model and editor surface represent only string-backed text Documents, while a PdfViewerTab needs a dedicated rendered PDF surface sharing the same Document lifecycle.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: high

## Blocked by

None - can start immediately.

## Labels

- needs-triage
- pdf

## Implementation notes

- Added a dedicated `PdfViewerTab` to the existing `OpenTab` lifecycle. PDF files remain local `File` objects while open; only the existing lightweight tab metadata is persisted, and restoration reloads the file through `readBinaryFile`.
- The reader uses the Vite-aware PDF.js entry point, owns one continuous vertical scroller, overlays PDF.js `TextLayer` instances for native text selection, and calculates the initial scale from the reader width. It intentionally never reads PDF Page Labels. Issue 192 replaces eager all-page surfaces with a virtualized rendering window.
- PDF permissions surface a read-only explanation. Password, malformed, rendering, and unavailable-handle failures leave Explorer and other tabs usable. Image-only PDFs remain readable; this release exposes no annotation entry point, so they cannot initiate text annotations.

## Files changed

- `app/src/App.tsx`
- `app/src/types/editor.ts`
- `app/src/components/EditorPanel.tsx`
- `app/src/components/PdfViewerTab.tsx`
- `app/src/styles/editor.css`
- `app/src/components/PdfViewerTab.test.tsx`
- `app/src/__tests__/App.test.tsx`

## Verification

- `npm.cmd run typecheck`
- Focused PDF reader, Explorer opening/promotion/restoration, and unavailable-handle tests
- `npm.cmd run test -- --pool=forks --maxWorkers=1`: 631 passed, 1 failed, 1 skipped, 9 todo. The unrelated existing Explorer creation test `src/__tests__/App.test.tsx > App > keeps the Writing IDE visible after creating a File and Folder in an opened Directory` fails at `App.test.tsx:1397` because it cannot find `chapter.md` after creating it.

## Notes for next iteration

- Native annotation creation/editing and annotation-specific dirty persistence are intentionally owned by Issues 190 and 191; this reader supplies their handle-backed PDF tab foundation.
- The required full-suite failure was reproduced in isolation with `npx.cmd vitest run src/__tests__/App.test.tsx --pool=forks --maxWorkers=1 --testNamePattern="keeps the Writing IDE visible after creating a File and Folder" --testTimeout=10000 --reporter=verbose`; it fails before and outside the PDF open/render paths. The ticket's focused PDF tests and final typecheck pass.
