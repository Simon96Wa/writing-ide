# Unify Viewport-Aware Popovers

## Type

AFK

## Status

Done

## What to build

Provide one shared, viewport-aware overlay primitive for product dropdowns and popovers. It must render outside clipped panel containers, keep its content reachable at viewport edges, and be adopted by the PDF annotation palettes, editor-toolbar popovers, and Gemini model picker.

## Acceptance criteria

- [x] Open PDF Highlight and Ink palettes are not clipped by the reader toolbar, panel, or viewport edge.
- [x] A popover rendered from any adopted control is portalled to `document.body`, is positioned relative to its trigger, and is updated on scroll, resize, and content-size changes.
- [x] Menus clamp horizontally, flip above their trigger when that provides more vertical space, and constrain their own height when needed.
- [x] The editor's style, link, and table popovers and the Gemini model picker use the shared primitive without changing their accessible menu/dialog roles.
- [x] Positioning behavior and the affected component paths are covered by automated tests and production build verification.

## Offline behavior

- [x] Overlay placement is browser-local and has no server, network, or persistence dependency.
- [x] No workspace or user data is read, cached, or transmitted while opening, repositioning, or dismissing a popover.
- [x] Local component and positioning tests cover the behavior without external services.

## Existing capabilities

- Inspected libraries and project abstractions: React 19 portals and the existing reader/editor menu implementations; no new positioning dependency was required.
- Reusable APIs, components, or utilities: `createPortal`, trigger refs, existing outside-click and Escape handling, and the existing toolbar/menu CSS.
- Custom logic is necessary because the project did not have a shared positioning primitive. `FloatingPopover` centralizes the escaping, measuring, clamping, flipping, and resize/scroll updates instead of duplicating per-menu CSS rules.

## Implementation notes

- Added `FloatingPopover` and a pure `getFloatingPopoverPosition` helper.
- Migrated PDF Highlight/Ink color menus, editor style/link/table popovers, and the Gemini model dropdown.
- Preserved the existing PDF Find-bar changes and existing menu semantics while removing local absolute placement from the migrated overlays.

## Files changed

- `app/src/components/FloatingPopover.tsx`
- `app/src/components/floatingPopoverPosition.ts`
- `app/src/components/floatingPopoverPosition.test.ts`
- `app/src/components/PdfViewerTab.tsx`
- `app/src/components/EditorPanel.tsx`
- `app/src/components/GeminiModelPicker.tsx`
- `app/src/styles/editor.css`
- `app/src/styles/chat.css`

## Verification

- `npm.cmd run typecheck` — passing
- `npm.cmd run lint` — passing
- `npm.cmd run build` — passing
- `npm.cmd test -- src/components/floatingPopoverPosition.test.ts` — 2 passing
- `npm.cmd test -- src/components/PdfViewerTab.test.tsx` — 54 passing
- `npm.cmd test -- src/__tests__/ChatPanel.test.tsx` — 28 passing
- `npm.cmd test -- src/__tests__/EditorPanel.test.tsx -t "opens a link popover"` — passing

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: medium

## Blocked by

None - completed.

## Labels

- interaction
- editor
- pdf
- accessibility
