# Search Explorer Files and Folders

## Type

AFK

## What to build

Add a persistent search field to the second row of the Explorer header (the marked area below `Explorer` and Refresh). Search the names of files and folders already represented by the Explorer, including descendants of collapsed folders. While a query is present, show a compact, flat result list in the Explorer body instead of the normal Favorites, Files, and Directories sections. Keep the existing Explorer tree and file-access flow as the source of truth.

## Acceptance criteria

- [x] The header's second row contains an accessible search input with a clear action and the placeholder `Search files and folders`. It remains available in the empty Explorer and sample workspace. Clearing the input or pressing Escape restores the normal Explorer view without changing the previous tree expansion state.
- [x] Search is case-insensitive and matches file and folder names across all currently opened Explorer Entries, including descendants of collapsed folders. Ignore synthetic collection nodes and temporary create placeholders. A file represented through more than one Explorer Entry appears only as it does in the existing derived Explorer tree; Favorites do not create duplicate hits.
- [x] Results update as the writer types. Each row shows the existing file or folder icon, the displayed name, and a compact parent path to distinguish duplicate names. Long names and paths truncate within the narrow panel. Show a simple empty-result message when nothing matches. A blank query displays the unchanged normal sections.
- [x] Activating a file result uses the existing Explorer file-open behavior. Activating a folder result clears the search and reveals that folder in the existing tree using its established expansion and focus behavior. Results remain keyboard reachable with native button semantics and visible focus.
- [x] Add one focused Explorer interaction regression covering a match in a collapsed folder, result activation, and restoration of the prior tree view. Do not add a second tree model, persistent search index, file-content reads, or new file-system scanning for this feature.

## Offline behavior

- [x] Search works on the locally available Explorer tree without a server or network request.

## Key decisions

- Search traverses the existing derived Explorer tree on each query. Synthetic collection nodes and temporary create placeholders never become hits; the existing working-set derivation remains responsible for duplicate File Entries.
- File results call the current preview-open callback. Folder results reuse controlled expansion and React Complex Tree's public `focusItem` action after the normal tree returns. Clearing a query leaves prior expansion intact.
- The legacy header creation buttons occupy the space beside the search input; starting creation clears search so the temporary row is visible.

## Files changed

- `app/src/components/ExplorerPanel.tsx`
- `app/src/styles/explorer.css`
- `app/src/__tests__/ExplorerPanel.test.tsx`

## Verification and next iteration

- `npm --prefix app run test`: 634 passed.
- `npm --prefix app run typecheck`: passed.
- `npm --prefix app run lint`: passed with 73 existing warnings and no new warning from this issue.
- No blockers.

## Existing capabilities

- Inspected libraries and project abstractions: `react-complex-tree` 2.6.1 powers the controlled Explorer tree. Its [native search](https://rct.lukasbach.com/docs/guides/search/) is a type-to-jump interaction over currently visible items; the same guide leaves searching hidden descendants to application data traversal. `deriveExplorerTree` already supplies the current Files and Directories collection from the Explorer working set, and `ExplorerPanel` owns the header, tree presentation, file-open action, and expansion state.
- Reusable APIs, components, or utilities: the existing derived `TreeNode` hierarchy, Explorer item title and icon rendering, file-open callback, folder reveal/expansion behavior, and React Complex Tree focus/expansion APIs. Preserve React Complex Tree's native type-to-jump behavior when the normal tree has focus.
- Custom logic should be limited to a local query, matching nodes in the existing tree, presenting result rows, and connecting their activation to existing actions. Do not filter or replace the controlled tree data to implement search.

## Recommended LLM reasoning

- Model: gpt-6-sol
- Reasoning effort: medium

## Blocked by

None.

## Labels

- needs-triage
- explorer
- interaction
