# Relocate Explorer section actions

## Type

AFK

## What to build

Place the Explorer's entry-opening actions directly beside their respective section labels: use a Plus icon beside **Files** to open a file and a Plus icon beside **Directories** to open a Directory. The Directory action retains its existing accessible label and tooltip: **Open directory** when none is open, otherwise **Open another directory**.

Move **New file** and **New folder** from the Explorer header into the **Directories** section header, right-aligned where the Directory-opening action currently appears. They retain the current creation target, enablement rules, and sample-workspace restrictions. Keep the Explorer header's visual spacing and separator after removing these buttons.

## Acceptance criteria

- [x] The Files and Directories opening actions are each adjacent to their section label, use the shared Plus icon, and still open the same native picker.
- [x] The Files action keeps the accessible label and hover text **Open file**; the Directories action keeps **Open directory** with no opened Directory and **Open another directory** once one or more Directories are open.
- [x] New file and New folder are no longer rendered in the Explorer header; the header separator spacing is visually unchanged.
- [x] New file and New folder appear right-aligned in the Directories section header and continue to create in the currently resolved Directory context, with their existing disabled and sample-workspace behavior preserved.
- [x] Explorer tests cover the revised control placement, icon, labels/tooltips, picker callbacks, and creation-control availability.

## Offline behavior

- [x] Locally usable parts work without network connectivity or a server.
- [x] Server-dependent actions use the central `connectivity/capabilities` boundary.
- [x] Offline mode triggers no silent requests and does not cache workspace or user data without explicit control.
- [x] Offline, reconnection, and server-unavailable states are tested.

## Existing capabilities

- Inspected libraries and project abstractions: React Complex Tree owns generic Explorer rendering and interaction; `ExplorerPanel` provides the custom section-header renderers and current creation/opening flows.
- Reusable APIs, components, or utilities: `onPickFile`, `onPickFolder`, `startCreateFlow`, `resolveCreateTargetParentId`, capability flags, existing action-button styling, and ExplorerPanel tests.
- Custom logic is necessary because: the requested action placement and Plus-icon presentation are product-specific Explorer chrome and are not supplied by React Complex Tree.

## Blocked by

None - completed.

## Completion notes

- Moved the production multi-entry Explorer's opening controls into the Files and Directories section headers, using one shared Plus icon while retaining their accessible labels and picker callbacks.
- Moved creation controls into the Directories section header. They keep the existing resolved-target, loading, capability, and sample-workspace gating; the Explorer header retains its existing two-row spacing and separator.
- Kept a compatibility header-control path for legacy, unsectioned Explorer tree inputs; the app's multi-entry Explorer path has no header creation buttons.
- Refined the section-opening control after visual review: its 14 px Plus icon sits directly beside the section label in a compact 20 px button, while creation controls remain right-aligned.
- Changed files: `app/src/components/ExplorerPanel.tsx`, `app/src/styles/explorer.css`, and `app/src/__tests__/ExplorerPanel.test.tsx`.
- Verification: focused `ExplorerPanel` test suite (74 tests) and `npm run typecheck` from `app/` pass.
