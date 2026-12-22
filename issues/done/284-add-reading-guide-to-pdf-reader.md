# Add a Reading Guide to the PDF Reader

## Type

AFK

## What to build

Add an optional horizontal Reading Guide to the PDF reader. It is a thin, translucent line across the full visible reading area, centered one third of the way down from the top. It helps the reader keep their place while PDF pages scroll underneath. One icon button in the existing PDF toolbar toggles the guide on and off.

Keep this strictly a reader display feature. The guide is not a PDF Highlight, annotation, page element, or saved document change.

Use the supplied eyeglasses SVG for the toolbar button (React `className` and decorative `aria-hidden` shown here):

```tsx
<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" className="bi bi-eyeglasses" viewBox="0 0 16 16" aria-hidden="true">
  <path d="M4 6a2 2 0 1 1 0 4 2 2 0 0 1 0-4m2.625.547a3 3 0 0 0-5.584.953H.5a.5.5 0 0 0 0 1h.541A3 3 0 0 0 7 8a1 1 0 0 1 2 0 3 3 0 0 0 5.959.5h.541a.5.5 0 0 0 0-1h-.541a3 3 0 0 0-5.584-.953A2 2 0 0 0 8 6c-.532 0-1.016.208-1.375.547M14 8a2 2 0 1 1-4 0 2 2 0 0 1 4 0" />
</svg>
```

## Acceptance criteria

- [x] The PDF toolbar uses the supplied eyeglasses icon for an accessible Reading Guide toggle with a visible active state, `aria-pressed`, and a tooltip. It is usable at the supported editor widths.
- [x] The guide starts off. When enabled, a 3 px thin translucent line using the existing orange accent color spans the full PDF reading viewport, including the space beside a narrow PDF page. Its center stays one third below the top of the visible reading area when scrolling, zooming, changing pages, or resizing the panel.
- [x] The guide sits over the page display without obscuring the text completely or intercepting pointer, selection, scrolling, link, or annotation interactions. Toolbar and other workspace panels remain outside the overlay.
- [x] The toggle state belongs to the open PDF tab: switching away and back preserves it while that tab remains open; a newly opened tab starts off. No workspace setting or persistent preference is added.
- [x] Toggling the guide neither marks the PDF dirty nor invokes PDF.js annotation, serialization, save, or print behavior. The line is absent from saved and printed PDF content.
- [x] One focused PDF reader regression test covers the toggle state and its independence from PDF mutation/save callbacks.
- [ ] Visually check placement, translucency, and click-through behavior with a scrolling PDF and a resized editor panel.

## Offline behavior

- [x] The guide and its toggle work entirely in the local reader without network access or a server.
- [x] Offline, reconnecting, and server-unavailable states do not affect the guide or trigger requests. No guide state is cached as workspace data.

## Implementation notes

- Added one local toggle to `PdfViewerTab` and a decorative sibling of the existing PDF.js scroll container. The overlay uses the page shell as its positioning reference, `pointer-events: none`, and a 50% mix of `--accent` with transparency. No PDF.js document, annotation, or save logic changed.
- Changed `app/src/components/PdfViewerTab.tsx`, `app/src/styles/editor.css`, and `app/src/components/PdfViewerTab.test.tsx`.
- The focused regression test went red before implementation and green afterward. The in-app browser runtime reports no available browser. A local headless Chrome screenshot reached the app, but the request to keep Chrome open for PDF interaction was rejected. The visual check with a scrolling PDF and resized panel remains open. This is the only unfinished acceptance check.
- Required feedback loops passed: `npm.cmd --prefix app run test` (610 tests), `npm.cmd --prefix app run typecheck`, and `npm.cmd --prefix app run lint` (73 existing warnings, no errors).

## Existing capabilities

- Inspected libraries and project abstractions: `pdfjs-dist` 6.3.289 supplies the existing `PDFViewer` and its scroll container; no existing reading-guide capability was found in the installed viewer or Writingi. ADR 0013 keeps PDF.js responsible for the PDF document layer.
- Reusable APIs, components, or utilities: `PdfViewerTab` already owns the per-tab reader toolbar and session-only view state. `.pdf-viewer-pages-shell` already frames the scrollable `.pdf-viewer-pages` and app-owned navigation overlays; `--accent` supplies the theme color.
- Custom logic is limited to one local toggle and a decorative, non-interactive overlay positioned relative to the visible reading area. Do not modify PDF.js page DOM, PDF loading, document state, rendering, annotation tools, serialization, or save flow. Reuse the existing toolbar button conventions rather than introducing a new control abstraction.

## Recommended LLM reasoning

- Model: GPT-6 Sol
- Reasoning effort: medium

## Blocked by

None - can start immediately.

## Labels

- needs-triage
- pdf
- accessibility
- reader
