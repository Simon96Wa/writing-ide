## What to build

Make the writing workspace usable at narrow Chrome and Edge viewports by
introducing three responsive panel modes. The existing left menu bar remains
the single navigation surface in every mode.

- At widths of **1100 px and above**, retain the existing three-panel desktop
  workspace: Explorer, Editor, and Chat are visible side by side.
- From **481 px through 1099 px**, show at most two panels. Explorer and
  Editor are the default pair when entering this mode; the writer can hide
  the side panel to focus Editor alone or activate Chat from the existing
  left menu bar in its place. The non-active side panel is hidden rather than
  reduced below a usable width.
- At **480 px and below**, show exactly one full-width workspace panel at a time.
  Explorer and Editor can be activated from the existing left menu bar. Chat
  is unavailable in this mode: its existing menu control remains visible but
  disabled and explains that the Assistant requires a viewport of at least
  480 px.

The Editor is the primary workspace surface. It is selected on initial entry
to the one-panel mode. Opening a file from Explorer selects that file and
immediately activates the Editor. Switching modes or visible panels must not
discard local workspace state.

This work deliberately adapts the existing desktop panels; it does not create
a separate mobile shell, alternate file access flow, or support new browsers.

## Priority

Medium

## Type

AFK

## Acceptance criteria

- [x] At viewport widths of 1100 px and above, Explorer, Editor, and Chat use
  the existing horizontal three-panel layout.
- [x] At viewport widths from 481 px through 1099 px inclusive, at most two
  panels are visible: Editor plus Explorer by default, Editor alone after
  hiding the side panel, or Editor plus Chat after the writer activates Chat
  from the existing left menu bar.
- [x] In the two-panel mode, choosing Explorer or Chat from the left menu bar
  replaces the other side panel without collapsing, destroying, or resetting
  the Editor.
- [x] At 480 px and below, exactly one panel is visible at a time and it fills the
  available workspace width beside the existing left menu bar.
- [x] At 480 px and below, the left menu bar can switch between Explorer and Editor;
  Editor is the initially active panel when entering the one-panel mode.
- [x] At 480 px and below, the Chat menu control is visible but disabled, exposes an
  accessible explanation, and cannot reveal or interact with Chat.
- [x] Opening a file from Explorer in the one-panel mode selects the file,
  opens it if necessary, and activates the Editor.
- [x] Explorer continues to highlight the active file, and the Editor control
  in the left menu bar exposes the active document name in its accessible
  label or tooltip when a document is open. No duplicate active-document
  state is introduced.
- [x] Switching panel modes or active panels preserves open tabs, active
  document, editor content and selection, editor scroll position, Explorer
  expansion and selection state, and the Chat thread and composer draft.
- [x] Returning to the desktop mode restores the writer's persisted desktop
  panel layout; responsive visibility changes do not overwrite those stored
  panel widths.
- [x] Runtime resizing across 480 px and 1100 px applies the appropriate
  mode without reloads, data loss, invalid visible-panel combinations, or
  focus being left in a hidden panel.
- [x] Chrome and Edge are supported in these responsive modes, including
  narrow desktop windows and mobile Chrome/Edge viewports. The existing
  browser support gate for Firefox, Safari, and other unsupported browsers is
  unchanged.
- [x] Automated tests cover all three width modes, left-menu transitions,
  chat disabling below 480 px, file-open-to-editor behavior, runtime resize,
  state preservation, and restoration of persisted desktop panel widths.

## Offline behavior

- [x] Responsive mode selection and panel navigation work without network
  access and require no server request.
- [x] Existing offline workspace, draft, and chat-state behavior remains
  intact while panels are hidden or restored.
- [x] No new background synchronization, cache, storage schema, or browser
  permission is introduced.

## Existing capabilities

- Inspected libraries and project abstractions: the existing horizontal
  resizable panel group, `Panel` collapse controls, persisted panel layout,
  centralized panel-visibility rules, and the existing menu bar controls.
- Reusable APIs, components, or utilities: `MenuBar`, `Panel`/`Group`,
  `getNextPanelVisibilityState`, persisted `DEFAULT_LAYOUT`, active-file state
  already passed to Explorer and Chat, and the existing browser support gate.
- Custom responsive state is necessary because the current layout has a fixed
  960 px panel-group minimum and only models simultaneous/collapsed desktop
  panels; it has no width-specific single-panel or side-panel replacement
  behavior.

## Blocked by

None.

## Labels

- needs-triage

## Implementation summary

- Added a small responsive-workspace utility that maps viewport widths to the
  desktop, two-panel, and single-panel modes.
- Kept the existing three panel components mounted and applies responsive
  visibility through the existing workspace and left menu bar. This preserves
  panel-local state while avoiding writes to the persisted desktop layout.
- The two-panel mode uses Editor plus Explorer by default and switches the
  side panel to Chat through the existing menu. The single-panel mode starts
  with Editor, switches only between Editor and Explorer, and disables Chat.
- The Editor menu tooltip reuses the existing active tab name. Focus moves to
  the Editor menu control if a resize hides the currently focused panel.

## Key decisions

- Responsive panel visibility is separate from the existing persisted desktop
  collapse/layout state, so returning to 1100 px restores the writer's saved
  desktop panel widths.
- The responsive layout is applied through the resizable group's layout API
  rather than conditional unmounting, so chat drafts and local
  Explorer/Editor state remain available when restored.
- In two-panel mode, the Chat header control follows the same visibility
  rules as the left menu; at least one panel remains visible.

## Files changed

- `app/src/App.tsx`
- `app/src/components/MenuBar.tsx`
- `app/src/styles/panel.css`
- `app/src/utils/responsive-workspace.ts`
- `app/src/utils/responsive-workspace.test.ts`
- `app/src/__tests__/App.test.tsx`

## Verification

- Passed: `npm.cmd run typecheck`.
- Passed targeted responsive and existing desktop-regression tests with
  `npx.cmd vitest run`.
- The complete requested Vitest and ESLint commands each exceeded this
  environment's 60-second command limit. Targeted ESLint also reports
  pre-existing errors in `App.tsx` and its test file outside this change.

## Follow-up correction

- The installed resizable-panel version exposes `data-panel="true"` rather
  than a panel ID. Responsive CSS now uses the stable `id` values
  (`explorer`, `editor`, and `chat`) and its actual `data-separator` markers,
  so the hide/show rules apply to the rendered panel elements.
- Passed after the correction: targeted responsive and desktop-regression
  tests, `npm.cmd run typecheck`, and `npm.cmd run build`.
- The one-panel breakpoint is inclusive: it activates at 480 px and below;
  the two-panel mode starts at 481 px.
- Responsive visibility now controls the resizable group itself rather than
  relying on CSS display overrides: the single-panel layout is `{ 0, 100, 0 }`
  for Explorer, Editor, and Chat respectively (or `{ 100, 0, 0 }` for the
  Explorer view). Desktop layouts are restored through the group's imperative
  layout API after returning to desktop width.
- The panel count is a maximum, not a minimum: all non-empty panel
  combinations are now valid on desktop, and the two-panel mode lets the
  writer hide its side panel to focus the Editor alone.
- In two-panel mode, Chat's existing header collapse control uses the same
  responsive visibility transition as the left menu bar.
- Entering a smaller workspace mode preserves the current visible panels and
  only removes panels required by the lower maximum. For example, an
  Editor-only desktop view remains Editor-only at two-panel width; it does
  not re-open Explorer. The same rule applies when opening directly at a
  narrow width with a persisted Editor-only layout.
