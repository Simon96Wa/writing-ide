# Add Active Native Ink Drawing Tool

## Parent

- #186 - PDF Reader and Native Annotations

## Type

AFK

## What to build

Add an active Draw tool to the PDF reader header that creates native PDF Ink annotations. Writers choose from the same five PDF Highlight Palette colors and adjust Ink thickness and opacity; the tool stays active for multiple strokes until `Escape`, a tab switch, or another tool exits it. Every completed stroke is serialized through PDF.js and follows the existing delayed Auto-save/error lifecycle.

## Acceptance criteria

- [x] The PDF header exposes an accessible Draw tool with the yellow, green, blue, pink, and red palette plus PDF.js Ink thickness and opacity controls.
- [x] Activating Draw enters `AnnotationEditorType.INK`; drawing one or more strokes creates native Ink annotations with the selected parameters.
- [x] `Alt+Shift+D` activates Draw and `Escape` exits it. Shortcuts do not interfere with Find fields, annotation text editing, or other keyboard-editable controls; tab deactivation exits Draw.
- [x] Each completed Ink stroke serializes through `PDFDocumentProxy.saveDocument()` and reaches the existing latest-byte delayed binary Save queue without adding another annotation store.
- [x] Draw is unavailable when the capability gates from #200 forbid PDF modification, but reading, search, and permitted non-mutating controls remain available.
- [x] Tests cover all palette choices, thickness/opacity changes, multiple strokes in one session, custom shortcut guards, Escape/tab-switch reset, serialization retry, and reopenability as native PDF Ink.

## Offline behavior

- [x] Ink editing, serialization, and persistence run only in the browser against local PDF bytes and the original handle.
- [x] No drawing data is sent to a server, used for telemetry, or stored separately from the PDF Document.
- [x] Offline and sample-workspace fixtures cover capability gates, successful saving, and failures/retries.

## Existing capabilities

- Inspected libraries and project abstractions: PDF.js 6.3.289 provides `AnnotationEditorType.INK` and Ink color, thickness, and opacity parameters in `AnnotationEditorParamsType`. [Editor types and Ink parameters](https://github.com/mozilla/pdf.js/blob/v6.3.289/src/shared/util.js#L2317-L2368).
- Reusable APIs, components, or utilities: `PdfViewerTab` owns the PDF.js editor lifecycle and standard palette, while the existing PDF mutation callbacks and App Save queue preserve native serialized bytes.
- Custom logic is necessary for the Writingi tool controls, five-color restriction, and shortcuts. Do not generate ink geometry, mutate annotation storage, or retain page-layer DOM outside PDF.js.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: high

## Blocked by

- #200 - Honor PDF Permissions in Reader Controls

## Labels

- needs-triage
- pdf
- annotations
- drawing
- persistence

## Implementation notes

- Added an active Draw header tool that selects PDF.js `AnnotationEditorType.INK`, with the standard five-color PDF Highlight Palette and direct PDF.js Ink color, thickness, and opacity parameters.
- Draw remains active for multiple PDF.js strokes, exits on `Escape`, tab deactivation, or another annotation tool, and is available through `Alt+Shift+D` only when focus is not in an editable reader control.
- Ink uses the existing PDF.js annotation-storage modification callback and `saveDocument()` lifecycle, so the existing delayed latest-byte save queue receives serialized document bytes without a second annotation store.
- The existing modification capability gate now applies to Draw and its controls.

## Files changed

- `app/src/components/PdfViewerTab.tsx`
- `app/src/components/PdfViewerTab.test.tsx`
- `app/src/components/fixtures/pdf-fixtures.test.ts`
- `app/src/styles/editor.css`

## Verification

- `npm.cmd run test` — 700 passed, 1 skipped, 9 todo.
- `npm.cmd run typecheck` — passed.
- Added a local PDF.js fixture round-trip that saves and reopens a native `/Ink` annotation.

## Blockers or notes for next iteration

- None.
