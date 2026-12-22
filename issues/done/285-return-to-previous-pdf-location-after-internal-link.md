# Return to Previous PDF Location After an Internal Link

## Type

AFK

## Review scope

Review the implemented one-step return control for links inside a PDF. When a
reader clicks an internal destination link and PDF.js moves the view, an up-arrow
button appears in the left page gutter. Activating it returns to the position
before the link click and dismisses the button.

A brief orange marker shows the landing position after the forward jump. On
return, the clicked source link annotation briefly receives an orange tint.
Both cues are visual only and follow the project's existing accent colors.

The behavior applies to internal destination links throughout the PDF, not only
citations. It does not attempt to identify citations from text or create links
where the PDF has none.

## Original problem

Following a linked citation into the references leaves the reader without a
convenient way to return to the passage they were reading. The supplied PDFs
demonstrate both explicit and named PDF destinations, so a solution limited to
one destination representation would miss valid internal links.

## Decision and implementation

- The existing `PDFViewer` and `PDFLinkService` remain responsible for resolving
  destinations, zoom, page layout, and scrolling. No PDF document, render, or
  save path was added.
- `PdfViewerTab` observes a click on a PDF.js internal destination annotation
  and records the latest `updateviewarea` position. It shows the return button
  only after PDF.js reports a different view position. External links and
  non-navigation annotation actions do not trigger it.
- The return button supplies the recorded PDF open parameters to
  `PDFLinkService.setHash`. It represents the most recent internal link jump,
  not a browser-wide or multi-step navigation history.
- The button is an app-owned overlay beside the PDF page and uses the existing
  tooltip convention. Navigation state is cleared when the PDF is replaced.
- The landing cue uses the destination supplied through PDF.js (including named
  destinations) and its page viewport transform where an exact `XYZ` or `FitR`
  point exists. Other destination modes receive a marker at the visible page
  entry area; the PDF link does not identify a complete target text span.
- The return cue styles the original PDF.js link annotation by its annotation
  ID after the source page is visible again. Both cues expire after 1.6 seconds,
  accept no pointer events of their own, and never enter PDF annotation storage.

## Acceptance criteria

- [x] Clicking a named or explicit internal destination and moving to its
  target shows an accessible up-arrow return button with a hover tooltip.
- [x] Activating the button returns to the prior PDF view through
  `PDFLinkService` and hides the button.
- [x] A click without a reported view change does not show the button; external
  links retain their existing behavior.
- [x] The PDF load, document, render, annotation, serialization, and save flows
  are unchanged by this feature.
- [x] The arrival position and returned source annotation receive brief visual
  cues using the existing orange accent palette; no PDF Highlight is created.
- [ ] Visually confirm the button stays usable in the left page gutter at narrow
  editor widths and after zoom or panel resize. Also confirm the transient cues
  with both supplied PDFs.

## Offline behavior

- [x] Link navigation and the return control use the locally loaded PDF and
  require no server request or network connection.
- [x] No workspace data or return history is persisted.

## Existing capabilities

- Inspected library: `pdfjs-dist` 6.3.289. Its annotation layer distinguishes
  internal destination links and delegates named and explicit targets to
  `PDFLinkService.goToDestination`; `updateviewarea` reports the current PDF
  open parameters, which `PDFLinkService.setHash` can restore.
- Reused Writingi capabilities: the existing PDF.js viewer and link service in
  `PdfViewerTab`, its EventBus subscription, the page-shell overlay pattern,
  and the shared `data-tooltip` convention.
- Reused PDF.js display APIs for the cues: `getDestination` resolves named
  coordinates, `getPageView().viewport` maps a destination point to the rendered
  page, and `annotationlayerrendered` plus `data-annotation-id` identify the
  original link when its page is rendered again.
- Custom logic retains one source location and link annotation for the return
  control and briefly draws cues on top of the reader. PDF.js does not provide
  this app-scoped, one-step control or identify the full text of a destination.

## Files reviewed

- `app/src/components/PdfViewerTab.tsx`: records the source location, confirms
  a view change, renders the return control and visual cues, and clears
  transient state.
- `app/src/styles/editor.css`: positions and styles the return control and
  brief accent-colored cues.
- `app/src/components/PdfViewerTab.test.tsx`: covers named and explicit link
  clicks, delayed display until a view change, cue position and expiry,
  restoration, and dismissal.

## Verification

- The supplied PDFs were inspected with the installed PDF.js parser. One
  contains explicit and named destinations; the other contains named citation
  destinations.
- `npm.cmd test -- --run src/components/PdfViewerTab.test.tsx` from `app/`:
  passed, 80 tests after the visual-cue follow-up.
- `npm.cmd run typecheck`: passed.
- `npm.cmd run lint`: passed with 0 errors and 73 repository warnings.
- `git diff --check`: passed.
- A manual browser check with the supplied PDFs remains for review, including
  the button position and the returned reading position after resizing.

## Blocked by

None - implementation is ready for review.

## Labels

- review
- pdf
- reader
- navigation
