# Recover PDF Highlight Text from Nested Form XObjects

## Parent

- #226 List and Navigate Saved PDF Highlights

## Type

AFK

## What to build

Restore PDF.js' native glyph-level Highlight extraction inside nested Form XObjects by forwarding its existing `intersector` through recursive text extraction. Keep the previously added, feature-detected page-text fallback as a safety net for any remaining textless Highlight, and allow it to bridge only narrow whitespace QuadPoints that are bounded by confidently matched words on the same line.

The dependency patch must be versioned, reproducible after installation, and covered by a generated nested-Form-XObject fixture that marks only a substring of one larger PDF text operator. Neither path may inspect the rendered viewer DOM, introduce another PDF parser, use annotation-editor state, read annotation comments as selected text, or alter rendering, serialization, persistence, and save flows. Ambiguous fallback matches remain textless but navigable.

## Acceptance criteria

- [x] A local native-PDF fixture contains a Highlight over text painted through two nested Form XObjects and contains no user-provided or copyrighted source PDF.
- [x] The version-pinned PDF.js contract test proves that a Highlight over only `Exact` inside the nested Form-XObject text operator `BeforeExactAfter` exposes exactly `Exact` as native `overlaidText`.
- [x] The modern and legacy PDF.js workers receive the same two-line recursive `intersector` forwarding patch through a versioned install-time patch.
- [x] Existing non-empty PDF.js `overlaidText` remains authoritative and does not trigger page-text extraction.
- [x] A textless Highlight with valid horizontal QuadPoints requests public `PDFPageProxy.getTextContent()` at most once per affected page and exposes only TextItems whose horizontal baseline is clearly covered by the Highlight geometry.
- [x] Narrow unmatched QuadPoints are accepted only when confidently bounded by matched horizontal TextItems on both sides of the same line; genuinely unmatched rows remain textless.
- [x] Partial TextItems and intersecting rotated or vertical TextItems in the fallback remain ambiguous and leave the Highlight textless.
- [x] A fallback failure, invalid geometry, or ambiguous match preserves the existing textless-but-navigable Highlight row and keeps it ineligible for Prioritized PDF Highlight Context.
- [x] Successfully recovered text follows the existing full-text Highlight List and Prioritized PDF Highlight Context paths without a parallel annotation model, render path, persistence path, or save-flow change.
- [x] Existing direct-text, textless, saved-revision, viewer-virtualization, read-only, navigation, and context-selection coverage remains valid.

## Offline behavior

- [x] Runtime Highlight discovery, fallback extraction, previewing, navigation, and selected Highlight context use only locally loaded PDF bytes and bundled PDF.js assets.
- [x] The fixture and regression suite run with no network connection and make no requests for workspace or user PDF content.
- [x] The fallback adds no runtime network dependency, remote cache, or new persistence path.

## Existing capabilities

- `pdfjs-dist` remains pinned to 6.3.289. `PDFDocumentProxy.getAnnotationsByType()` discovers saved Highlights, `PDFPageProxy.getAnnotations()` supplies native annotation data and normally supplies `overlaidText`, and `PDFPageProxy.getTextContent()` already supplies the page TextItems through the public PDF.js document boundary.
- In unpatched PDF.js 6.3.289, recursive Form-XObject text extraction does not receive the Highlight intersector used to construct `overlaidText`, so normal page text is available while the native Highlight text remains empty.
- `patch-package` reapplies the pinned worker patch after dependency installation. The patch reuses PDF.js' existing glyph-level `Intersector`; it does not add a parallel extractor or public application API.
- `PdfViewerTab` already lazily resolves saved Highlight page annotations, retains textless entries for public PDF.js navigation, and sends only text-bearing entries through the existing Prioritized PDF Highlight Context path.
- WritingIDE-specific fallback logic remains limited to conservative QuadPoint/TextItem association after the native annotation result is empty. Exact character-level selection stays inside PDF.js' own intersector.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: high

## Blocked by

None.

## Labels

- pdf
- annotations
- bugfix

## Key decisions

- Prefer capability detection over a PDF.js version check: a non-empty `overlaidText` bypasses the fallback automatically when upstream behavior improves.
- Treat the versioned PDF.js worker patch as an explicit, tested exception because the public `getTextContent()` API has no per-glyph positions and cannot recover partial TextItems reliably.
- Patch both distributed worker builds and apply the patch through `postinstall`; remove it when a future pinned PDF.js release passes the nested Form-XObject contract test without the patch.
- Cache the page, page annotations, and fallback TextItems per affected page during one list resolution.
- Limit fallback recovery to axis-aligned horizontal QuadPoints and horizontal TextItem baselines. Require at least 80% coverage of every accepted TextItem. Tolerate an otherwise unmatched QuadPoint only when it is narrow and lies directly between matched same-line text segments.
- Fail soft for unavailable text content and reject incomplete or unsupported geometry instead of returning plausible but unverified text.

## Implementation notes

- Added conservative saved-Highlight text recovery inside the existing `resolveSavedHighlightItems` flow. It uses only public PDF.js page APIs and feeds recovered text into the same list, selection, and chat-context outputs as native `overlaidText`.
- Added a pinned `pdfjs-dist` worker patch that forwards the existing `intersector` into recursive Form-XObject text extraction. `patch-package` reapplies it after every dependency installation.
- Tightened the offline fixture to one larger `BeforeExactAfter` text operator with a native Highlight only over `Exact`, proving glyph-level extraction rather than whole-TextItem recovery.
- Added focused UI regressions for native-text precedence, one text-content read per affected page, recovered context eligibility, narrow whitespace bridging, ambiguous vertical geometry, genuinely unmatched multi-row geometry, fail-soft textless behavior, and retained public navigation.
- The reported PDFs now expose text for every saved Highlight. Some source PDFs still produce private-use ligature glyphs or concatenate text from complex multi-quad annotations; those are text-quality concerns separate from missing Highlight extraction.

## Files changed

- `app/src/components/PdfViewerTab.tsx`
- `app/src/components/PdfViewerTab.test.tsx`
- `app/src/components/fixtures/pdf-fixtures.ts`
- `app/src/components/fixtures/pdf-fixtures.test.ts`
- `app/package.json`
- `app/package-lock.json`
- `app/patches/pdfjs-dist+6.3.289.patch`
- `issues/review/272-revalidate-pdfjs-form-xobject-highlight-text-extraction.md`

## Verification

- Verified the native contract test fails with empty `overlaidText` after reverting the workers, then passes with exact `Exact` after applying `app/patches/pdfjs-dist+6.3.289.patch` through `patch-package`.
- Passed focused TDD and integration loops for `PdfViewerTab.test.tsx` and `pdf-fixtures.test.ts` (81 tests).
- Passed `npm.cmd --prefix app run test` (51 test files, 553 tests).
- Passed `npm.cmd --prefix app run typecheck`.
- Passed `npm.cmd --prefix app run lint` (0 errors; 76 pre-existing warnings within the configured limit).
- Passed `npm.cmd --prefix app run build`; Vite emitted the patched modern PDF.js worker as the bundled reader worker.
- A local read-only check against the two originally reported PDFs found native `overlaidText` for 5 of 5 and 31 of 31 saved Highlights with the patched worker, compared with 1 of 5 and 11 of 31 recoveries from the public-API fallback alone.
