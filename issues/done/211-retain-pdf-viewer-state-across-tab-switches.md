# Retain PDF Viewer State Across Tab Switches

## Parent

- #186 - PDF Reader and Native Annotations

## Type

AFK

## Status

Done

## What to build

Keep each open PDF Document's PDF.js reader instance alive when the writer changes to another editor tab and returns. Reinitialize the reader only when the PDF tab is closed, replaced, or the application reloads.

## Acceptance criteria

- [x] Switching from a PDF tab to another tab and back does not recreate the PDF.js viewer or reload the PDF Document.
- [x] Selection updates continue to target the active Document after a tab switch.
- [x] Closing or replacing a PDF tab still releases its PDF.js reader resources.
- [x] A component regression test proves that tab activity and callback changes do not clean up the retained viewer.

## Offline behavior

- [x] The reader remains fully local, using the open PDF File and bundled PDF.js worker.
- [x] Tab switches make no network request and do not persist PDF content or view state.
- [x] The retained reader lifetime is bounded by the existing maximum of ten open editor tabs.

## Existing capabilities

- Inspected libraries and project abstractions: `pdfjs-dist` 6.3.289 already owns the PDF Document, page virtualization, and cleanup lifecycle.
- Reusable APIs, components, or utilities: `PdfViewerTab` already remains mounted for open tabs and uses refs for callbacks whose identity must not recreate the reader.
- Custom logic is limited to retaining the latest selection callback in a ref, preventing an active-tab callback identity change from invalidating the document-loading effect.

## Implementation notes

- `onSelectionChange` now follows the same ref-based pattern as the existing PDF mutation callback.
- The document-loading effect depends only on the PDF identity and stable reader setup, rather than on the active-tab-dependent selection callback.

## Files changed

- `app/src/components/PdfViewerTab.tsx`
- `app/src/components/PdfViewerTab.test.tsx`

## Verification

- `npm.cmd test -- --run src/components/PdfViewerTab.test.tsx` - 55 passed.
- `npm.cmd run typecheck` - passed.
- `npm.cmd run lint` - passed.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: low

## Blocked by

None - completed.

## Labels

- pdf
- performance
- regression
