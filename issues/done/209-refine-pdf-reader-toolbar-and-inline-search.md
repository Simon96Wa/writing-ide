# Refine PDF Reader Toolbar and Inline Search

## Parent

- #186 - PDF Reader and Native Annotations

## Type

AFK

## Status

Done

## What to build

Refine the PDF reader header so PDF Page Navigation remains centered, its Zoom and Rotate controls sit directly beside it, and Save PDF is anchored at the right toolbar edge. Turn the PDF.js Find interaction into a compact, animated inline toolbar control that keeps the rest of the header fixed and hides covered controls cleanly.

## Acceptance criteria

- [x] PDF Page Navigation remains centered while Zoom is immediately to its left and Rotate immediately to its right.
- [x] Save PDF is anchored to the far right of the reader header with the standard toolbar inset.
- [x] Find expands and collapses beside its icon in the reader header without reflowing the other header controls.
- [x] The expanded Find control shows the local PDF.js match count and previous/next navigation, uses the toolbar background to cover controls beneath it, and honors reduced-motion preferences.
- [x] Closing Find clears its query and match count; delayed PDF.js match events cannot repopulate a newly opened Find control.
- [x] PdfViewerTab tests cover the stale match-count case and all existing reader-control tests remain green.

## Offline behavior

- [x] Find continues to run against the locally opened PDF through the bundled PDF.js worker.
- [x] The refined reader controls make no network request and persist no search terms or view state.
- [x] Closing, reopening, and stale-event behavior are covered by local component tests.

## Existing capabilities

- Inspected libraries and project abstractions: `pdfjs-dist` 6.3.289 supplies the existing `PDFFindController` and reader `EventBus` match notifications.
- Reusable APIs, components, or utilities: `PdfViewerTab` already owns the reader toolbar, Find lifecycle, match-count state, and local PDF.js event routing.
- Custom logic is limited to the inline toolbar layout and stale-event guard because PDF.js emits match-count notifications asynchronously after closing Find.

## Implementation notes

- The centered page-navigation group uses the existing toolbar layout; Save PDF receives a specific absolute-position rule so the generic toolbar-button positioning cannot override it.
- Find remains mounted while collapsed and expands through width, opacity, and visibility transitions, keeping surrounding controls fixed.
- A synchronous open-state ref rejects late `updatefindmatchescount` and `updatefindcontrolstate` events after `findbarclose`.

## Files changed

- `app/src/components/PdfViewerTab.tsx`
- `app/src/components/PdfViewerTab.test.tsx`
- `app/src/styles/editor.css`

## Verification

- `npm.cmd run typecheck`
- `npm.cmd test -- PdfViewerTab.test.tsx --reporter=dot`

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: medium

## Blocked by

None - completed.

## Labels

- pdf
- search
- interaction
- polish
