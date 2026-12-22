# Render Files and Directories as independent Explorer sections

## Type

AFK

## What to build

Render independently opened File Entries and Directories in two permanent, visually separate Explorer sections: **Files** above **Directories**. Each section has its own accessible, collapsible header and is separated from the other section by a horizontal divider. The File and Directory pick actions move from the global Explorer header into the right side of their respective section headers; the Directory action retains its established `Open directory` / `Open another directory` label.

Keep section expansion separate from the existing per-Folder expansion state. Persist the two section states locally and restore them after restart. Opening a File Entry or Directory automatically expands only its own section; adding a File Entry must never collapse, expand, reorder, or otherwise alter an open Directory or Folder path.

## Acceptance criteria

- [x] The Explorer always renders Files and Directories as two individually collapsible sections, with Files above Directories and a visible horizontal divider between them, including an empty Files section when no File Entry is open.
- [x] Each section header exposes an accessible expand/collapse control and a right-aligned icon action: `Open file` for Files, and `Open directory` or `Open another directory` for Directories. The duplicated global File/Directory opening actions are removed from the Explorer header while unrelated actions retain their existing behaviour.
- [x] File Entries appear only inside Files; Directory paths and their recursive Folder/File trees appear only inside Directories. Entries remain alphabetically ordered within their respective sections.
- [x] A user-controlled Files or Directories collapse state persists locally and restores after an app restart; missing or invalid persisted state falls back to expanded without a special migration.
- [x] Opening a File Entry expands Files only. It leaves the Directories section's collapse state and every already expanded/collapsed Directory or Folder path unchanged, both immediately and after the Explorer tree is rebuilt.
- [x] Opening a Directory expands Directories only and leaves Files plus all existing Directory/Folder expansion state unchanged.
- [x] Explorer component and App workflow regression tests cover the separated layout, accessible controls and picker actions, persistence/restoration, and adding a File Entry while Directory paths remain expanded.

## Offline behavior

- [x] Section rendering, collapsing, local persistence, and File/Directory picking continue to work without network connectivity or a server.
- [x] This slice introduces no server request outside the existing `connectivity/capabilities` boundary.
- [x] Offline mode triggers no silent requests and saves only the explicit local Explorer display preferences alongside the existing locally persisted Explorer-Entry and Folder-expansion state.
- [x] Automated tests cover the offline UI and restoration behaviours without a server.

## Existing capabilities

- Inspected libraries and project abstractions: React Complex Tree 2.6.1 controlled expansion API, `App` Explorer-Entry composition, `ExplorerPanel`, `explorer-open-folders` persistence, and the App/Explorer component test harnesses.
- Reusable APIs, components, or utilities: `ControlledTreeEnvironment` with `viewState`, `onExpandItem`, and `onCollapseItem`; `createExplorerTree`; `buildTreeData`; `loadOpenFolders` / `saveOpenFolders`; existing File/Directory pick callbacks; and Explorer CSS.
- Custom logic is necessary because the current shared synthetic `Explorer Entries` tree root owns both section visibility and Directory expansion. It cannot persist independent section state or rebuild after a File Entry is added without changing that shared tree expansion state.

## Blocked by

None - completed.

## Verification update (2026-08-25)

- The separated tree containers used by the current Explorer preserve the section behaviour and remove section chrome from drag-row measurement.
- `npm.cmd run test -- --run src/__tests__/ExplorerPanel.test.tsx` passed (79 tests).
- `npm.cmd run typecheck` passed.

## Labels

- needs-triage
