# Decide the PDF Initial-Width Contract

## Type

HITL

## What to build

Record and apply the product decision for the PDF reader's initial width. The
reader must use PDF.js' public `page-width` scale preset once during initial
viewer setup. Panel collapse, expansion, and width changes must not initiate
new fitting, page-render refreshes, or PDF document loads. A changed layout may
therefore leave the rendered PDF at its previous scale or create horizontal
overflow; that is an intentional stability trade-off.

## Acceptance criteria

- [x] The product decision chooses PDF.js `page-width` for the initial reader state.
- [x] The former eighty-percent margin is not a required desktop or compact-layout contract.
- [x] `PdfViewerTab` sets the public symbolic `currentScaleValue = 'page-width'` only once, in response to PDF.js' `pagesinit` event, and does not recreate PDF.js page-width arithmetic.
- [x] Reader, panel, and browser-width changes do not call `currentScaleValue`, `currentScale`, or `PDFViewer.update()` from Writingi code.
- [x] An ancestor rerender while PDF permissions/loading are pending does not start a second document load or a second scale update.
- [x] A real PDF source replacement aborts the retired viewer lifecycle, including its PDF.js-owned observers.
- [x] Explicit writer zoom, page navigation, Find, Outline, permissions, native annotations, dirty tracking, and saving retain their existing PDF.js viewer boundary and focused coverage.

## Offline behavior

- [x] PDF loading, initial fitting, navigation, rendering, and annotation handling remain local browser operations.
- [x] Panel changes add no network call, document cache, or persistence path.

## Existing capabilities

- Inspected libraries and project abstractions: PDF.js 6.3.289 `PDFViewer`, `EventBus`, `PDFLinkService`, `PDFFindController`, and the established `PdfViewerTab` document/load/save boundary.
- Reusable APIs, components, or utilities: the PDF.js `pagesinit` event, symbolic `currentScaleValue`, the existing viewer lifecycle, `AbortController`, and the local multi-page PDF fixture.
- Custom logic is necessary only for the Writingi rule that initial fitting happens once. PDF.js remains solely responsible for page metrics, scale calculation, refresh scheduling, page rendering, text/annotation layers, and document representation.

## Recommended LLM reasoning

- Model: gpt-6-astra
- Reasoning effort: high

## Blocked by

None - the human product decision was made during implementation review.

## Labels

- needs-triage
- pdf
- pdfjs
- decision
- bugfix

## Original problem

The previous reader contract calculated a numeric scale itself: it loaded page
one, read its viewport width, converted PDF points to CSS pixels, multiplied the
available reader width by `0.8`, and assigned the resulting number to
`PDFViewer.currentScale`. A Writingi-owned `ResizeObserver` repeated this work
whenever the reader width changed until the writer selected an explicit zoom.

That policy made panel interaction part of the PDF rendering lifecycle. Closing
or opening the Chat panel changes the Editor/reader width. Each size change
could therefore schedule a new asynchronous first-page measurement and then
write a new viewer scale. PDF.js correctly treats a scale change as a request to
refresh affected page views and can cancel in-progress drawing. When a panel
changed again while PDF initialization or a preceding refresh was still active,
the next application fit could start before the prior rendering work settled.
The visible result was a repeated loading state and, in the reported timing,
an apparent endless reload after reopening the Chat panel.

An intermediate version replaced the arithmetic with `page-width`, but still
reapplied it after every completed panel layout and window resize. That retained
the same essential feedback path: assigning the PDF.js symbolic scale is itself
a viewer refresh operation. It prevented a second `getDocument` in the unit
case, but it still restarted visible page rendering during panel transitions.

## Decision and adjustment

The agreed contract is deliberately narrower than the historic reader behavior:

- `page-width` is applied once after PDF.js announces `pagesinit` and only when
  the reader has a non-zero width.
- A ref records that this initial fit has happened. An inactive/zero-width
  reader gets one deferred attempt when its PDF tab becomes active and ready.
- No `ResizeObserver`, panel-size prop, or `window.resize` listener changes PDF
  scale after that point. Collapsing, expanding, or resizing panels only changes
  CSS layout around the existing PDF.js viewer.
- Writingi does not call `PDFViewer.update()` for fitting. PDF.js performs the
  initial public-scale update itself.
- A real PDF source change still owns the lifecycle: the effect depends on the
  tab identity and `pdfFile`, destroys its loading task, and now aborts the
  `PDFViewer` lifecycle so its internal observer/listener resources cannot
  survive into a replacement viewer.
- Toolbar and Ctrl+wheel zoom remain explicit PDF.js zoom operations. They are
  not overridden by any later automatic fit.

This intentionally prefers a stable document and rendered surface over a
responsive fit. After a panel width change, pages may be narrower than the
available reader area or horizontally overflow. That is acceptable under the
approved contract because it eliminates panel-driven PDF refresh work rather
than attempting to hide it with another application-side render loop.

## Files changed

- `app/src/components/PdfViewerTab.tsx`
  - Removed the first-page/80-percent arithmetic and Writingi-owned resize fit.
  - Delegated the single initial fit to PDF.js `pagesinit` and `page-width`.
  - Removed panel and browser resize scale updates.
  - Passed an abort signal into the PDF.js viewer lifecycle and aborts it during
    a genuine document replacement.
- `app/src/components/PdfViewerTab.test.tsx`
  - Replaced the 80-percent and resize-refit tests with tests for one initial
    `page-width` delegation, no panel/window-resize refresh, no reload while
    initialization is pending, retained explicit zoom, and lifecycle aborting.

## Verification

- `npm.cmd test -- --run` from `app/` - 51 test files and 591 tests passed.
- `npm.cmd test -- --run src/components/PdfViewerTab.test.tsx` from `app/` - 75 focused PDF reader tests passed.
- Focused ESLint for `PdfViewerTab.tsx`, `PdfViewerTab.test.tsx`, and
  `EditorPanel.tsx` - 0 errors; existing repository warnings remain.
- `git diff --check` for the PDF reader files - passed.
- The global typecheck currently reports four unrelated existing errors in
  `App.tsx` and `App.test.tsx` concerning timer types/implicit callback types;
  it reports no error in the PDF reader changes.
- No browser-control surface was available in this session, so the exact
  collapse/reopen gesture could not be replayed manually. The focused
  regression covers the same lifecycle seam with parent rerenders, width
  changes, `window.resize`, and delayed permission resolution.

## Blockers or next iteration

No implementation blocker remains. A manual smoke test of repeatedly
collapsing and reopening the Chat panel around a large, still-loading PDF is
recommended when a browser UI test surface is available; the expected outcome
is that the PDF stays at its prior initial/manual scale and never returns to
`Loading PDF...` solely because of the panel transition.
