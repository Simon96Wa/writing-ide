## What to build

Make the Sample Workspace clearly read-only and gate real-workspace-only features accordingly.

Once the Sample Workspace can load and can be reopened from Help, the rest of the UI needs to respect that this is app-owned onboarding content rather than a user-owned writable project. This issue covers capability-driven behavior and user-facing clarity around what is and is not available in sample mode.

## Acceptance criteria

- [x] The Sample Workspace is treated as read-only across Explorer and Editor interactions.
- [x] Explorer create actions are hidden or disabled while the Sample Workspace is active.
- [x] Any existing or future Explorer mutation affordances shown in sample mode do not perform real mutations and provide clear behavior rather than failing silently.
- [x] Saving sample documents is disabled or otherwise clearly prevented from pretending to persist real project changes.
- [x] Sample documents remain readable and openable in the editor.
- [x] The Explorer empty/onboarding surface exposes both `Open folder` and `View example project` actions when no real workspace is active.
- [x] Project-scoped features that require a real workspace, especially Feedback, are unavailable in sample mode or explain clearly why they cannot be used there.
- [x] Real-workspace persistence behavior such as last-workspace restore remains scoped to real workspaces only.
- [x] UI copy or labeling makes it understandable that the Sample Workspace is an example/read-only project.

## Why this matters

- It prevents the sample project from feeling like a broken real project.
- It keeps onboarding trustworthy by avoiding fake saves or dead-end mutation controls.
- It gives the app a cleaner long-term model for capability-driven workspace behavior beyond this single feature.

## Implementation Notes

- Prefer explicit workspace capabilities over scattered one-off `if sample` checks.
- A shared capability object can drive behavior such as:
  - `readOnly`
  - `canCreate`
  - `canRefresh`
  - `supportsProjectFeedback`
- Explorer and Editor should consume those capabilities instead of assuming every rendered tree is writable.
- Keep the initial scope centered on visible gating and clear user behavior, not on inventing a broad permissions framework for every future feature.
- Sample mode should not write to real workspace local persistence in ways that pollute restore behavior.

## Out of scope

- Adding more sample documents beyond the initial onboarding set
- Modal walkthroughs, coach marks, or tutorial overlays
- Exporting or cloning the Sample Workspace into a real folder

## Dependencies

- [issues/104-sample-workspace-source-and-startup-fallback.md](104-sample-workspace-source-and-startup-fallback.md)
- [issues/105-help-menu-open-example-project.md](105-help-menu-open-example-project.md)

## Related

- [ADR 0005: Explicit real and sample workspace modes](../../docs/adr/0005-explicit-real-and-sample-workspace-modes.md)

## Implementation summary

- Added a dedicated `workspace-capabilities` seam so sample-mode behavior is driven by explicit capabilities instead of scattered `if sample` checks.
- Wired those capabilities into `App`, `ExplorerPanel`, `EditorPanel`, and `MenuBar` so the example project is visibly read-only, hides create affordances, disables save/refresh/feedback paths, and explains the restriction in UI copy.
- Scoped tab and checked-file persistence writes to real workspaces only, which preserves the last real workspace restore state when users open the example project.
- Expanded app and explorer tests to cover read-only sample documents, disabled feedback, dual empty-state actions, sample path labeling, and persistence protection.

## Key decisions

- Kept the capability model intentionally small: `readOnly`, `canCreate`, `canRefresh`, `canSave`, and `supportsProjectFeedback`.
- Chose clear prevention over fake success: sample-mode save and create handlers now short-circuit with explanatory messaging instead of attempting mutations.
- Preserved the user's last real workspace tab and checked-file restore data when switching into sample mode instead of overwriting storage with sample-state data.

## Files changed

- `app/src/App.tsx`
- `app/src/components/EditorPanel.tsx`
- `app/src/components/ExplorerPanel.tsx`
- `app/src/components/MenuBar.tsx`
- `app/src/styles/panel.css`
- `app/src/workspace-capabilities.ts`
- `app/src/__tests__/App.test.tsx`
- `app/src/__tests__/ExplorerPanel.test.tsx`

## Verification

- `npm.cmd run test`
- `npm.cmd run typecheck`

## Notes for next iteration

- Future workspace-mutation affordances such as delete or rename should plug into the same capability seam so sample mode stays consistently read-only without new one-off guards.
