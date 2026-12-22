## What to build

Introduce a dedicated app-owned Sample Workspace source and use it as the startup fallback when no real workspace can be restored.

This issue establishes the core `sample` workspace mode, the example tree shape, and the automatic first-run / no-restore behavior. It should not yet cover the menu-bar help entry or the full read-only gating of every mutating UI action.

## Acceptance criteria

- [x] The app supports an explicit workspace-mode distinction that can represent at least a real workspace and a sample workspace.
- [x] A dedicated Sample Workspace data source exists outside the browser file-system access implementation.
- [x] The Sample Workspace renders in the Explorer as a normal visible root item instead of the current bare empty state when no real workspace can be restored.
- [x] The Sample Workspace contains at least these two documents:
  - `GettingStarted.md`
  - `ACKNOWLEDGEMENTS.md`
- [x] Both sample documents can be opened in the editor and their content is readable.
- [x] On app startup, if no restorable real workspace is available, the app shows the Sample Workspace automatically.
- [x] On app startup, if a real workspace can be restored successfully, the app restores that real workspace instead of showing the Sample Workspace.
- [x] The Sample Workspace is not stored as the last real workspace for future restore behavior.
- [x] Sample document ids are clearly separated from real workspace paths so they cannot collide with real files.
- [x] Existing real-workspace restore behavior remains intact.

## Why this matters

- It turns the current empty startup into a meaningful first-run experience.
- It creates a clean architectural split between app-owned onboarding content and user-owned file-system content.
- It gives later help-entry and read-only work a stable foundation instead of mixing concerns into the existing null-tree state.

## Implementation Notes

- Prefer an explicit workspace-mode or workspace-source model over adding more special cases around `tree === null`.
- Keep `BrowserWorkspaceFileAccess` focused on real file-system workspaces only.
- Add a dedicated sample-workspace module that owns:
  - sample root label
  - sample tree structure
  - sample file content lookup
- Keep the initial sample content in app-owned source files, for example under `app/src/onboarding/`.
- Use clearly segregated ids such as `sample://...` so open tabs, checked files, and tree selection logic cannot confuse sample files with real files.
- Startup resolution should follow this intent:
  - successful real restore -> show real workspace
  - no real restore -> show sample workspace
- This issue should not yet expand scope into complete read-only UX treatment for all toolbar, editor, and feedback actions. Basic behavior may be temporarily rough as long as the sample workspace exists and loads correctly.

## Out of scope

- Help menu / question-mark entry point
- Full read-only gating of all mutating features
- Unsaved-changes switching flow from a real workspace into the sample workspace
- Rich onboarding copy polish inside `GettingStarted.md`

## Related

- [ADR 0005: Explicit real and sample workspace modes](../../docs/adr/0005-explicit-real-and-sample-workspace-modes.md)

## Implementation summary

- Added an explicit app-level workspace mode distinction in `App.tsx` with `real` and `sample`.
- Introduced a dedicated app-owned sample workspace module under `app/src/onboarding/` that owns the sample tree, `sample://...` ids, and bundled file contents.
- Startup now restores a real workspace when possible and otherwise falls back to the sample workspace without persisting it as the last real workspace.
- The Explorer keeps `Open folder` wording while sample mode is active, so the onboarding workspace does not masquerade as a restored real folder.

## Files changed

- `app/src/App.tsx`
- `app/src/components/ExplorerPanel.tsx`
- `app/src/onboarding/sample-workspace.ts`
- `app/src/types/layout.ts`
- `app/src/__tests__/App.test.tsx`

## Verification

- `npm.cmd run test`
- `npm.cmd run typecheck`

## Notes for next iteration

- Sample mode currently relies on temporary read-only failures for mutating actions; issue `106` should replace that with capability-driven gating across Explorer, Editor, and feedback flows.
