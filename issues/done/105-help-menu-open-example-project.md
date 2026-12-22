## What to build

Add a dedicated Help entry in the left menu that opens the Sample Workspace on demand.

The Help entry should be represented by a question-mark icon and placed directly above the existing Feedback icon. This issue is about discoverability and re-entry into onboarding after first use. It should build on the Sample Workspace source introduced separately.

## Acceptance criteria

- [x] The left menu contains a new Help action represented by a question-mark icon.
- [x] The Help action is positioned directly above the existing Feedback action.
- [x] Hovering the Help action shows a clear tooltip such as `Open example project`.
- [x] Activating the Help action opens the Sample Workspace.
- [x] The Help action remains available while a real workspace is open.
- [x] If the Sample Workspace is already active, activating the Help action does not break the current app state.
- [x] If a real workspace is active and there are no unsaved changes, activating Help switches cleanly into the Sample Workspace.
- [x] If a real workspace has unsaved tabs, activating Help uses the existing unsaved-changes protection pattern before switching into the Sample Workspace.
- [x] The Help action behaves like a first-class global utility action and does not depend on the Explorer being visible.

## Why this matters

- It makes onboarding revisitable instead of only available on first launch.
- It places help where users already expect app-level utility actions.
- It keeps the example project easy to reach without introducing a separate modal or external docs flow.

## Implementation Notes

- Reuse the existing left-menu action pattern in `MenuBar` so the new entry feels consistent with Feedback and Settings.
- Keep this issue focused on the menu entry and workspace-switch behavior; do not expand it into broader sample-mode capability work.
- Reuse the existing workspace-switch confirmation approach for unsaved tabs instead of inventing a second confirmation system.
- The Help action should open the in-app Sample Workspace, not a browser URL and not a detached dialog.
- If an active-state treatment is useful, it should reflect that the Sample Workspace is currently active without implying a persistent toggle requirement.

## Out of scope

- Startup fallback into the Sample Workspace
- Full read-only behavior inside sample mode
- Additional documentation destinations beyond the Sample Workspace

## Dependencies

- [issues/104-sample-workspace-source-and-startup-fallback.md](104-sample-workspace-source-and-startup-fallback.md)

## Related

- [ADR 0005: Explicit real and sample workspace modes](../../docs/adr/0005-explicit-real-and-sample-workspace-modes.md)

## Implementation summary

- Added a dedicated Help action to `MenuBar` with a question-mark icon, `Open example project` tooltip text, and active-state styling while the sample workspace is active.
- Generalized the workspace-switch confirmation state in `App.tsx` so folder switching and example-project switching reuse the same unsaved-changes dialog and action flow.
- Made the Help action a safe no-op when the sample workspace is already active, which preserves the current sample tabs and any in-memory state until issue `106` introduces read-only gating.
- Covered the new flow with app tests for tooltip presence, clean switching from a real workspace, guarded switching with dirty tabs, and re-activating Help inside sample mode.

## Files changed

- `app/src/App.tsx`
- `app/src/components/MenuBar.tsx`
- `app/src/__tests__/App.test.tsx`

## Verification

- `npm.cmd run test`
- `npm.cmd run typecheck`

## Notes for next iteration

- Sample-mode edits are still possible in-memory until issue `106` lands, so the Help no-op intentionally preserves that transient state instead of resetting the sample workspace.
