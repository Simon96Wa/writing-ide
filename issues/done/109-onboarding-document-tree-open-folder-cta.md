## What to build

Show a small call-to-action button in the document tree sidepanel while the user is in onboarding. The button should make it easy to open a local folder directly from the place where the document tree would normally become relevant.

For v1, this CTA only needs to appear during onboarding and only in the explorer / document tree panel.

## Acceptance criteria

- [x] While onboarding is active, the document tree sidepanel shows a visible CTA button for opening a folder.
- [x] Activating the CTA triggers the existing "open folder" flow instead of introducing a separate implementation.
- [x] The CTA is placed in the document tree panel so it feels contextual to the file-explorer area.
- [x] When onboarding is not active, this CTA is not shown in the document tree panel by default.
- [x] The CTA copy is short, clear, and user-facing.
- [x] The addition does not break the existing empty or loaded states of the document tree.

## Why this matters

- It gives onboarding users a direct next step at the moment they are learning the app shell.
- It connects the concept of the document tree with the action that makes it useful.
- It reduces friction compared with making users hunt for the folder-opening action elsewhere.

## Implementation Notes

- Reuse the existing folder-picker / workspace-opening action.
- Keep the scope narrow: this is an onboarding-only affordance, not a broader redesign of the explorer empty state.
- Prefer rendering this as part of the explorer's onboarding or empty-state treatment instead of adding a floating global action.
- Make sure the button remains understandable even if the document tree is currently empty.

## Out of scope

- A general explorer empty-state redesign for all users
- Additional onboarding hints outside the document tree panel
- Changes to the actual folder-opening behavior

## Implementation summary

- Reused the existing folder-picking flow and surfaced it as an onboarding CTA directly in the Explorer header while the sample workspace is active.
- Kept the CTA scoped to onboarding only, so real workspaces continue to show the regular Explorer header actions instead of the onboarding affordance.
- Iterated the header layout and copy so the CTA fits the Explorer chrome, remains contextual to the tree area, and stays visually distinct from the normal workspace controls.
- Added regression coverage for both Explorer-level rendering and the app-level sample-workspace fallback flow.

## Key decisions

- Treated the sample workspace as the onboarding signal instead of adding a second onboarding state just for the Explorer.
- Let the CTA replace the sample-workspace Explorer header controls so the affordance feels like a contextual next step instead of an extra stacked panel element.
- Preserved the existing empty-state `Open folder` action for the no-tree case while adding the new CTA for the loaded onboarding tree state.

## Files changed

- `app/src/components/ExplorerPanel.tsx`
- `app/src/styles/explorer.css`
- `app/src/__tests__/ExplorerPanel.test.tsx`
- `app/src/__tests__/App.test.tsx`
- `issues/109-onboarding-document-tree-open-folder-cta.md`

## Verification

- `npm.cmd run test -- --run src/__tests__/ExplorerPanel.test.tsx`
- `npm.cmd run test -- --run src/__tests__/App.test.tsx`
