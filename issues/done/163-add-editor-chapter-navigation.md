## Type

AFK

## What to build

Add a collapsible chapter navigation for the active Editor document. Derive its nested entries from the document's H1-H3 headings, while keeping the integration extensible to H4-H6. Use Tiptap's `@tiptap/extension-table-of-contents` as the source of heading positions, hierarchy, and scroll-derived active state; render the Writingi-specific navigation UI beside the editor content.

The navigation is collapsed by default whenever the document contains headings. Its toggle icon is positioned at the upper left of the editor, beside the first text line; icon and menu remain sticky while the editor content scrolls. Opening the navigation never narrows or shifts the document text, but overlays the available left editor space. The open toggle has a visual active state and a contextual hover tooltip. Clicking a chapter entry, or activating it with `Enter` or `Space`, scrolls the editor smoothly to that heading without changing the editor's cursor, selection, or focus. The active entry follows the visible scroll position only, not the cursor position.

Only the complete navigation can be collapsed. Individual chapter groups remain visible, indented by heading level, and the navigation has its own scroll area when long. At limited editor widths, start with the navigation collapsed and open it as an overlay over the left editor edge, so the document text is not narrowed. The overlay closes after a chapter jump or `Escape`.

## Acceptance criteria

- [x] Add the Tiptap `TableOfContents` extension at the project's compatible Tiptap version and use it as the canonical source of chapter entries and active scroll state; do not introduce a separate Markdown-heading parser.
- [x] The active document renders a chapter navigation from H1, H2, and H3 headings, in document order and with indentation reflecting their heading levels. The integration can support H4-H6 through extension configuration without a structural rewrite.
- [x] Editing, adding, removing, or renaming headings updates the navigation for the active document immediately. Switching tabs shows only that document's navigation and active state.
- [x] Clicking a chapter entry scrolls the editor's own scroll container smoothly to its heading without changing editor focus, cursor position, or text selection. Reduced-motion preferences use an immediate scroll instead.
- [x] While the writer scrolls normally, the navigation marks the latest heading at or above the top of the editor viewport as active; the cursor alone never changes that mark.
- [x] Chapter entries are semantic buttons reachable with `Tab` and activatable with `Enter` or `Space`. The navigation uses no global keyboard shortcut that can interfere with editor typing.
- [x] On editor layouts with one or more headings, the navigation is initially collapsed and can be expanded or collapsed with the upper-left toggle. This choice remains stable for the current session but is not persisted per document or across reloads.
- [x] Clicking in the editor's writing surface collapses an open chapter navigation; interacting with the navigation itself does not trigger this dismissal.
- [x] Opening the navigation never reduces or shifts the document's writing width. The icon and navigation remain sticky within the editor viewport while content scrolls; the open icon has an active state and state-appropriate hover tooltip.
- [x] The expanded navigation has an independent scroll area for long outlines. Its entries are not individually expandable or collapsible.
- [x] When the editor cannot accommodate the expanded navigation without compromising its writing width, it begins collapsed. Its toggle opens a left-aligned overlay that does not reduce the text column; selecting a chapter or pressing `Escape` closes that overlay.
- [x] Documents without headings render neither the navigation nor its toggle. Both appear dynamically once a heading exists and disappear once the last heading is removed.
- [x] Automated editor tests cover document-derived hierarchy, live updates, tab changes, pointer and keyboard navigation, focus/selection preservation, scroll-derived active state, reduced motion, collapse behavior, narrow overlay behavior, `Escape`, and heading-free documents.

## Offline behavior

- [x] The complete navigation, including heading updates, scrolling, active-state tracking, and keyboard interaction, remains locally usable without network connectivity.
- [x] The feature introduces no network request, background retry, cache, or server dependency.
- [x] Automated tests verify the interaction through local editor state and DOM behavior.

## Existing capabilities

- Inspected libraries and project abstractions: `EditorPanel` owns the active Tiptap editor, its Markdown content lifecycle, toolbar, and editor-local scroll surface. Tiptap's `@tiptap/extension-table-of-contents` exposes heading content, level, position, identifiers, and scroll-related active state for a custom-rendered table of contents.
- Reusable APIs, components, or utilities: the existing `StarterKit` heading nodes, `EditorContent`, editor update lifecycle, responsive workspace modes, and editor styling variables provide the required document, scrolling, and responsive boundaries.
- Custom logic is necessary because the Tiptap extension provides the outline data but intentionally does not provide Writingi's left editor navigation, its session-local collapse state, or the narrow-width overlay behavior.

## Blocked by

None - completed.

## Implementation

- Added `@tiptap/extension-table-of-contents` at the existing Tiptap 3.22.5 version. Its heading data and editor-scroll state are the single source for the navigation.
- Added an editor-local Chapter Navigation that renders H1-H3 entries, keeps the current document's outline accessible, preserves editor focus and selection on pointer jumps, and honours reduced-motion preferences.
- Kept the navigation collapsed by default across editor widths and introduced a session-local collapse state. The navigation is sticky within the editor scroll surface and overlays the left gutter, so opening it never changes the document's writing width. A `ResizeObserver` plus window-resize fallback still switches narrow surfaces to a dismissible overlay.
- Added the established global-tooltip attributes to the navigation toggle and a visible active state while its menu is open.
- Prevented the wide sticky navigation list from shrinking into a vertical line by giving its flex item an explicit, non-shrinking basis; the narrow overlay retains its responsive width.
- Added editor-surface click dismissal for an open navigation while keeping navigation and toolbar interactions outside that dismissal boundary.
- Rendered the navigation only for the active tab so inactive editor instances do not expose duplicate landmarks to assistive technology.

## Files changed

- `app/package.json`
- `app/package-lock.json`
- `app/src/components/EditorPanel.tsx`
- `app/src/styles/editor.css`
- `app/src/__tests__/EditorPanel.test.tsx`

## Verification

- Passed: `npm.cmd run test -- --run src/__tests__/EditorPanel.test.tsx` (84 tests).
- Passed: `npm.cmd run test`.
- Passed: `npm.cmd run typecheck`.

## Labels

- needs-triage
- enhancement
- editor
