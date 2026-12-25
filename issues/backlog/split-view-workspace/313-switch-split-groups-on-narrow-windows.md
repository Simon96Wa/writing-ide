## Parent

- [Split-View Workspace PRD](PRD.md), especially stories 48–49.

## Type

AFK

## What to build

On a window too narrow for two usable side-by-side content groups, temporarily show the last focused group with an accessible control to switch to the other. Restore the saved two-group arrangement as space returns, retaining the separately collapsible Explorer and Chat access.

## Acceptance criteria

- [ ] When two groups no longer fit, show the last focused group and a visible keyboard-accessible control for the other; switching does not close, merge or discard tabs.
- [ ] When width permits again, restore both groups and their assignments, active tabs and saved sizes. Focus never remains in a hidden or unavailable group; Explorer and Chat remain reachable.
- [ ] Breakpoint changes, toggling Explorer, reset and persisted desktop intent interact consistently with existing workspace modes and do not overwrite the saved split simply because the window became narrow.
- [ ] Cover the responsive transition, accessible switch and restoration through existing controller and app seams. Remove obsolete fixed-panel responsive logic and tests that no longer describe the layout, retaining surviving behavior.

## Offline behavior

- [ ] Width transitions and group switching remain local and usable offline, with no silent requests or workspace-content caching.
- [ ] Server-dependent Chat actions continue to use connectivity/capabilities gating. Verify the local responsive path offline and preserve existing reconnection/server-unavailable tests.

## Existing capabilities

- Inspected libraries and project abstractions: the existing workspace panel state controller owns responsive mode, focus transfer and persistence policy; `react-resizable-panels` 4.11.0 owns the physical resize and separators.
- Reusable APIs, components, or utilities: controller transitions, app layout and focus handling, Explorer collapse, the shared group state and existing responsive layout tests.
- Custom logic is necessary because Writingi's rule for temporarily displaying one of two content groups is application-specific; extend the existing controller rather than create parallel responsive state.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: high

## Blocked by

- [#307 Open Documents in two tab groups](../../review/307-open-documents-in-two-tab-groups.md)
- [#309 Open Chat as a workspace tab](../../review/309-open-chat-as-a-workspace-tab.md)

## Labels

- needs-triage
- layout
- responsive
