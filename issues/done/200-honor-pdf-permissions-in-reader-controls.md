# Honor PDF Permissions in Reader Controls

## Parent

- #186 - PDF Reader and Native Annotations

## Type

AFK

## What to build

Make `PdfViewerTab` honour the actual capabilities of a Protected PDF rather than treating every PDF that returns a permissions list as read-only. Annotation tools and saving remain available when the document grants the required modification rights; printing remains available only when the document grants print rights. Disabled reader controls stay visible and explain the specific restriction.

## Acceptance criteria

- [x] `PDFViewer` is configured to enforce PDF permissions, and the app uses the installed PDF.js `PermissionFlag` values rather than `getPermissions() !== null` as a read-only test.
- [x] A PDF that permits annotation/content modification exposes Highlight and Ink tools; a PDF that forbids the relevant modification capability keeps them disabled with an accessible explanation.
- [x] The Print control is enabled only when the PDF grants normal or high-quality printing, and otherwise remains visible but disabled with its reason.
- [x] Unrestricted PDFs retain the current annotation and save behaviour; password-protected PDFs remain unsupported.
- [x] Unit fixtures cover unrestricted, annotation-allowed, annotation-forbidden, print-allowed, and print-forbidden permission combinations without network access.

## Offline behavior

- [x] Permission evaluation uses only the locally opened PDF and bundled PDF.js worker.
- [x] No PDF content, permission data, or annotation state is sent to a server or copied to another durable store.
- [x] Sample-workspace and file-write capability gates remain authoritative and are covered by offline tests.

## Existing capabilities

- Inspected libraries and project abstractions: `pdfjs-dist` 6.3.289 exposes `PDFViewer`'s `enablePermissions` option and `PermissionFlag`; PDF.js disables editor modes according to document permissions. [PDFViewer options](https://github.com/mozilla/pdf.js/blob/v6.3.289/web/pdf_viewer.js#L2349-L2404), [permission handling](https://github.com/mozilla/pdf.js/blob/v6.3.289/web/pdf_viewer.js#L3401-L3467), [permission constants](https://github.com/mozilla/pdf.js/blob/v6.3.289/src/shared/util.js#L2370-L2388).
- Reusable APIs, components, or utilities: `PdfViewerTab`'s current protected-PDF notice, `EditorPanel` capability propagation, `App`'s binary mutation/save callbacks, and `WorkspaceFileAccess` capability boundary.
- Custom logic is necessary because Writingi must translate PDF.js capabilities into its own disabled controls and explanatory copy; it must not duplicate PDF.js annotation permission enforcement or create a second permission model.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: high

## Blocked by

None - can start immediately.

## Labels

- needs-triage
- pdf
- permissions
- regression

## Implementation notes

- Configured `PDFViewer` with `enablePermissions: true` and translate the installed PDF.js `PermissionFlag` values into the reader's annotation, save, and print capabilities. A non-null permissions list is no longer treated as a blanket read-only state.
- Content-modification permission controls native annotation and saving; normal or high-quality print permission controls printing. Disabled controls remain visible and point to the specific local-PDF restriction notice.
- Kept PDF.js responsible for enforcing its own editor permissions. The app-level `isReadOnly` gate continues to disable annotation and saving even when the opened PDF permits them.

## Files changed

- `app/src/components/PdfViewerTab.tsx`
- `app/src/components/PdfViewerTab.test.tsx`
- `app/src/utils/pdf-permissions.ts`
- `app/src/utils/pdf-permissions.test.ts`

## Verification

- `npm run test` (from `app/`)
- `npm run typecheck` (from `app/`)

## Notes for review

- Permission fixtures are fully local and cover unrestricted, annotation-allowed, annotation-forbidden, normal-print, high-quality-print, and print-forbidden combinations. No PDF data or permission state leaves the browser.
