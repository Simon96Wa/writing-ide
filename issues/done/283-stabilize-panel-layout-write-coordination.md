# Stabilize Panel Layout Write Coordination

## Type

AFK

## Review scope

Record the completed remediation for the visible flicker when the Explorer,
Editor, or Chat Panel is collapsed or expanded. The reviewed implementation
keeps `react-resizable-panels` responsible for physical desktop Panel resizing
and collapse mechanics. Writingi owns only its responsive intent, persisted
desktop layout, and the translation between the two boundaries.

The related PDF initial-width decision is already recorded in
[#253](../done/253-decide-pdf-initial-width-contract.md). This review does not
duplicate or alter the PDF document, rendering, or save pipeline; it records
the Panel-side follow-up that prevents application layout feedback from
repeatedly reapplying geometry during a Panel transition.

## Original problem

Opening or closing any workspace Panel could visibly flicker. The initial
investigation found two independent sources of unnecessary visual work:

- Panel content was allowed to paint outside of its resized bounds and carried
  a rise animation, so layout changes could expose transient content.
- A `react-resizable-panels` layout callback updated the application controller
  and a generic application effect immediately wrote the derived layout back to
  the Group. That created a feedback path:
  `Panel SDK -> controller -> Group.setLayout -> Panel SDK`.

An earlier fix removed the animation and constrained the Panel surface, but the
callback/writeback loop remained. Rapid responsive requests could also observe
stale React state before a render committed.

## Decision and implementation

- Desktop collapse and expansion now use the installed
  `react-resizable-panels` 4.11.0 Panel imperative API (`collapse` and
  `expand`) through the existing Panel refs. Writingi no longer computes a
  replacement desktop split for a toggle.
- A completed SDK layout (`onLayoutChanged`) now only updates Writingi's
  controller and persistence. It never writes the same geometry back into the
  Group.
- Application-owned whole-layout transitions (responsive mode changes, reset,
  show-all, and onboarding) use one request path. It retains only the latest
  requested layout until the next animation frame and compares it with the
  Group's current layout before calling `setLayout`.
- The controller reads its current state from a ref while handling events. Two
  state transitions received before React renders therefore compose in order;
  the final requested layout wins rather than a stale closure overwriting it.
- Panel content has a minimum width and clips to its own bounds. The retired
  `panel-rise` animation and `overflow: visible` overrides were removed.
- The retired Writingi desktop-toggle calculation
  (`getNextDesktopPanelLayout`), its event branch, and its unit test were
  removed. Responsive visibility transitions remain in
  `workspace-panel-state` because they are product behavior beyond the SDK.

This follows the relevant Visual Studio Code layout principle: one layout
owner performs an idempotent update for the intended state, rather than a FIFO
queue that replays obsolete intermediate sizes. Requests are not ignored
indefinitely; only superseded, not-yet-painted full-layout requests are
coalesced.

## Acceptance criteria

- [x] Desktop Panel controls use the Panel SDK's collapse and expand API.
- [x] A completed SDK layout updates local state and persistence without a
  `setLayout` echo.
- [x] Multiple responsive layout requests before a frame yield one Group write
  for the latest requested layout.
- [x] An already active layout does not trigger a redundant Group write.
- [x] Panel bounds clip their content and no Panel-rise animation remains.
- [x] Obsolete desktop-toggle code and its coverage are removed.
- [x] PDF fitting, loading, rendering, document identity, and saving remain
  outside this change; #253 remains the authoritative PDF-width record.

## Offline behavior

- [x] Panel transitions and layout persistence are local browser behavior and
  make no network request.
- [x] Offline, reconnecting, and server-unavailable states do not change the
  Panel coordination path.

## Existing capabilities

- Inspected library and API: `react-resizable-panels` 4.11.0 Group completed
  layout callback, Group imperative `getLayout`/`setLayout`, and Panel
  imperative collapse/expand API.
- Reused Writingi capabilities: `workspace-panel-state` for responsive intent,
  existing layout storage normalization, the Group ref, and the existing Panel
  composition in `App`.
- Custom logic is limited to product-owned responsive intent coalescing and
  persisted-layout synchronization. It is needed because the SDK correctly
  owns physical Panel mechanics but cannot know which responsive intent should
  supersede another application request.

## Files reviewed

- `app/src/App.tsx`
  - Delegates desktop toggles to Panel refs.
  - Removes the generic controller-to-Group writeback effect.
  - Adds the one-frame, last-intent-wins request path for application-owned
    full layouts.
- `app/src/styles/panel.css`
  - Removes the rise animation and visible-overflow overrides; clips Panel
    content to its resized boundary.
- `app/src/utils/workspace-panel-state.ts`
  - Retains responsive transitions and removes the retired desktop toggle
    calculation.
- `app/src/utils/workspace-panel-state.test.ts`
  - Removes coverage for the retired desktop calculation.
- `app/src/__tests__/App.panel-layout.test.tsx`
  - Adds focused seams proving that completed SDK callbacks are not echoed and
    that pre-frame responsive requests coalesce to their latest intent.

## Verification

- `npm.cmd test -- --run src/__tests__/App.panel-layout.test.tsx src/utils/workspace-panel-state.test.ts src/__tests__/App.test.tsx`
  from `app/`: passed, 3 files / 36 tests.
- `npm.cmd test -- --run` from `app/`: 50 files / 594 tests passed. One
  unrelated integration test failed because its `ExplorerPanel` mock does not
  export `getExplorerItemTooltipPath`.
- Focused ESLint for the touched Panel files: 0 errors; the existing
  repository warnings remain. The full lint run also completed with 0 errors
  and 73 warnings.
- `npm.cmd run typecheck` from `app/` remains blocked by pre-existing errors
  in `App.test.tsx`, `ExplorerPanel.test.tsx`, and the unrelated `App.tsx`
  timer type. It reports no error from the reviewed Panel coordination code.
- `git diff --check`: passed.
- A browser-control surface was unavailable in this session, so the exact
  repeated click gesture could not be replayed visually. The focused tests
  cover the feedback and request-coalescing seams that caused the redundant
  layout writes.

## Blocked by

None - implementation is complete. A manual smoke test that repeatedly opens
and closes Explorer and Chat at desktop, two-panel, and single-panel widths is
the remaining visual confirmation when a browser test surface is available.

## Labels

- review
- layout
- bugfix
- react-resizable-panels
- performance
