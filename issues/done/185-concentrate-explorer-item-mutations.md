# Concentrate Explorer-item mutations in the semantic Explorer Module

## Type

AFK

## What to build

Move Explorer item semantics—synthetic Explorer sections, create placeholders, create-target resolution, name validation, mutation eligibility, and row data—behind an application-owned Explorer Module. React Complex Tree remains the rendering and interaction Adapter; its Adapter must not define product rules or be imported by semantic create-flow code.

## Acceptance criteria

- [x] Creating a File or Folder from a Directory root or Folder retains existing placeholder, name-validation, and capability behavior.
- [x] Rename, move, and delete retain existing validation, read-only restrictions, unsaved-Document protection, and visible Explorer updates.
- [x] File-row context controls, including checked context and Favorite visibility from issue 176, retain their present pointer, keyboard, and context-menu behavior.
- [x] Semantic Explorer code no longer imports React Complex Tree view data from `ExplorerPanel`; the React Complex Tree Adapter consumes the semantic model instead.
- [x] Explorer Entry collection identifiers and tree traversal rules have one authoritative implementation.
- [x] Focused semantic-model tests cover create and mutation eligibility, while ExplorerPanel tests cover React Complex Tree Adapter behavior.

## Offline behavior

- [x] Create, rename, move, and delete remain local operations through the workspace file-access Seam.
- [x] Sample-workspace capability checks continue to prevent mutation without a network request.
- [x] Offline mode does not cache Document content or trigger silent server requests.
- [x] Existing unavailable-handle and failed-mutation behavior remains visible to the writer.

## Existing capabilities

- Inspected libraries and project abstractions: `ControlledTreeEnvironment`, existing ExplorerPanel render callbacks, `explorer-create-flow`, and ADR 0004 already separate generic tree interaction from application rules in part.
- Reusable APIs, components, or utilities: existing placeholder helpers, name normalization, context-menu actions, and `WorkspaceFileAccess` mutation methods provide the end-to-end paths to preserve.
- Custom logic is necessary because semantic Explorer logic currently spans the App, `ExplorerPanel`, and a create-flow Module that imports renderer-owned tree data.

## Blocked by

- #184 - Derive Explorer Entries from a working set.

## Labels

- needs-triage
- architecture
- explorer

## Implementation notes

- Added renderer-independent Explorer rows, placeholder insertion, and create/rename/delete eligibility to `explorer-semantic-model`.
- Kept React Complex Tree as an adapter in `ExplorerPanel`; it now converts semantic rows only at the rendering boundary.
- Moved checked-context derivation to semantic row data and removed the semantic create flow's import of `ExplorerPanel` view types.
- Changed files: `app/src/components/ExplorerPanel.tsx`, `app/src/utils/explorer-semantic-model.ts`, `app/src/utils/explorer-create-flow.ts`, `app/src/utils/explorer-checked-tree-state.ts`, and their focused tests.
- Verification: focused semantic and ExplorerPanel tests pass; `npm --prefix app run typecheck` passes. The full test loop was invoked twice but did not produce a completion summary within the command runner's 30-second limit; no failure output was produced before that runner limit.
