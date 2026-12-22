## Type

AFK

## What to build

Show the complete native filesystem path in the Explorer hover tooltip for every real Explorer item: individual File Entries, Directory roots, nested Folders, and nested Files. The tooltip must start at the filesystem root (for example `C:\\Users\\...`) instead of reconstructing a path relative to the opened Directory.

## Acceptance criteria

- [ ] Hovering an individual File Entry shows its complete native filesystem path, including its drive or filesystem root.
- [ ] Hovering a Directory root shows that Directory's complete native filesystem path.
- [ ] Hovering any nested Folder or File shows its complete native filesystem path, rather than a path relative to the Directory root.
- [ ] The visible Explorer labels, nesting, selection, context menus, and file-opening behavior remain unchanged.
- [ ] Synthetic Explorer structure such as the Files and Directories section headers, placeholders, and the example project keep their existing non-filesystem tooltip behavior.
- [ ] Automated Explorer tests cover absolute-path tooltips for a File Entry, a Directory root, a nested Folder, and a nested File.

## Offline behavior

- [ ] Tooltip content is available from the locally opened Explorer entry without a network request.
- [ ] The feature introduces no server dependency, background request, or workspace-data cache.
- [ ] Automated tests verify the local tooltip behavior.

## Existing capabilities

- Inspected libraries and project abstractions: `ExplorerPanel` already renders `data-tooltip` for Explorer rows and title content; `getExplorerItemTooltipPath` centralizes the current relative-path calculation.
- Reusable APIs, components, or utilities: Explorer tree nodes and file-access adapters already provide the entry identity used for rendering and opening files; extend this metadata through that boundary rather than deriving paths separately in the UI.
- Custom logic is necessary because Explorer node IDs and the current tooltip helper are intentionally relative to the opened Directory, so they cannot represent a drive-rooted path on their own.

## Blocked by

Browser File System Access API handles deliberately expose only an entry name, not a native absolute path (drive/root and ancestors). The current browser-only `WorkspaceFileAccess` implementation, its `BrowserWorkspaceFileAccess` adapter, and `TreeNode` metadata therefore have no truthful source for the required tooltip value. Constructing an absolute path from the current relative IDs would fabricate a filesystem location and fail the issue's acceptance criteria.

## Implementation status (2026-08-25)

Blocked and correctly archived. `getExplorerItemTooltipPath` still derives relative Explorer paths, and no native-path provider has been introduced.

## Ralph run notes

- Decision: did not implement a synthetic or guessed absolute path. A complete native path requires a desktop/native workspace adapter (or an explicit product decision to change the browser constraint) that can supply it through `WorkspaceFileAccess` into Explorer node metadata.
- Files changed: this issue file only.
- Next iteration: introduce a native host path provider and extend the workspace snapshot/node boundary with that metadata; preserve the sample workspace's current non-filesystem tooltip behavior.

## Labels

- needs-triage
- enhancement
- explorer
