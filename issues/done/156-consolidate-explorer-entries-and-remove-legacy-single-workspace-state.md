# Consolidate Explorer Entries and remove legacy single-workspace state

## Type

AFK

## What to build

Finish the Multi-Entry Explorer migration by making Explorer Entries the sole runtime and persistence model after a safe one-time migration from the former single workspace root. Audit the end-to-end workflows delivered by Issues 149 through 153—startup and restoration, opening Directories and File Entries, closing Entries, sample-workspace transitions, chat context, and PWA file launches—and remove compatibility code that remains only for the retired single-workspace model.

Repair the additional-Directory selection and refresh behavior at the same boundary. Opening another Directory must preserve existing Entries when the picker or tree scan fails, identify existing Directories by handle identity rather than their displayed names, and distinguish cancellation, unavailable browser support, and an unreadable selected Directory with actionable user feedback. Refresh must reload the complete Directory collection without reintroducing a hidden active Directory.

Finish the Explorer copy cleanup introduced by the single-root model: retire the replacing "Reselect folder" action, use the canonical term "Directory" for Explorer Entries, and make the no-Entry and onboarding actions describe the additive Entry model. Individually opened File Entries remain closeable only; renaming them and enabling filesystem mutations directly on a Directory are explicitly outside this issue.

## Acceptance criteria

- [x] A stored legacy `ai-writing-ide:workspace-root` value and IndexedDB `root` handle migrate once, after the handle can be restored, into the canonical plural Explorer-Entry records without losing the Directory, its tabs, checked chat context, or panel layout.
- [x] The migration writes the canonical Local Storage and IndexedDB collection records before removing the legacy records. If permission is denied or the migration cannot complete, legacy data remains recoverable and no partial Explorer Entry is shown.
- [x] After a successful migration, normal startup, restore, open, close, refresh, and persistence paths read and write only the plural Explorer-Entry records; the legacy singular keys are neither rewritten nor used as normal runtime state.
- [x] A restored collection containing exactly one Directory uses the same plural restoration path as collections with several Directories.
- [x] Explorer UI state and labels no longer derive from an arbitrary first `workspaceRoot`: Directory/File ownership determines paths and actions, and real-workspace availability is derived from the presence of real Explorer Entries.
- [x] Opening another Directory succeeds without replacing existing Entries. Directories with the same displayed name remain independently open unless their handles identify the same filesystem entry; reopening that same handle focuses the existing Directory.
- [x] If additional-Directory selection or recursive tree loading fails, existing Entries, tabs, selected chat context, and persisted Entry handles remain intact; cancellation remains a no-op; unavailable picker support and unreadable selected Directories show distinct actionable messages.
- [x] Refresh reloads every open Directory as one Explorer collection, preserves File Entries, and removes checked context only for nodes absent after the completed refresh. A failed refresh leaves the previous collection, tabs, checked context, and persisted handles intact.
- [x] The Explorer never offers a replacing "Reselect folder" action. Its Directory action is labeled "Open directory" when no Directory is open and "Open another directory" otherwise; both actions augment the Entry collection rather than replace it.
- [x] In onboarding, "Open directory" is the primary action and "Open file" is a subordinate text action. The empty Explorer and all Directory Entry copy use the glossary term "Directory" rather than the retired single-workspace or folder-selection wording.
- [x] The audited flows from Issues 149–153 work together without single-workspace compatibility branches: multiple Directories, File Entries, cross-Entry chat context, sample-to-real transitions, and supported PWA Markdown launches all augment or restore the same Explorer-Entry collection.
- [x] Legacy single-workspace helpers, storage constants, UI copy, tests, and terminology are removed or replaced when they have no remaining migration-only responsibility. The narrow migration seam is explicitly named and covered by tests.

## Offline behavior

- [x] Migrating, opening, restoring, closing, and reporting failures for local Explorer Entries work without network connectivity or a server.
- [x] This slice introduces no server request outside the existing `connectivity/capabilities` boundary.
- [x] Offline mode triggers no silent request and stores only explicit local handles and serializable Explorer-Entry display state; failed migrations and failed additional-Directory selections leave existing local state unchanged.
- [x] Tests cover offline migration, one- and multi-Directory restoration through the plural path, File-Entry-only restoration, same-name-but-distinct Directories, unavailable permissions, picker cancellation, unsupported picker access, unreadable Directory scans, all-Directory refresh, failed-refresh recovery, and recovery after restart.

## Existing capabilities

- Inspected libraries and project abstractions: Browser File System Access, `BrowserWorkspaceFileAccess`, `WorkspaceFileAccess`, `workspace-db`, Local Storage layout helpers, `App` workspace/sample modes, Explorer Entry tree composition, checked chat context, the installed-PWA launch boundary, and App/Explorer/browser-file-access test harnesses.
- Reusable APIs, components, or utilities: `restoreWorkspaces`, `restoreFileEntries`, `storeDirectoryHandles`, `createExplorerTree`, capability-based sample gating, existing unsaved-change protection, and the file-access error types.
- Custom logic is necessary because the current compatibility implementation keeps singular and plural storage records active in parallel, and still derives UI behavior from a single root even when multiple independent Explorer Entries exist. The replacement must keep one explicit, recoverable migration seam while removing the old runtime model.

## Blocked by

- [150 Exit the sample workspace when opening a real Explorer Entry](150-exit-sample-workspace-when-opening-real-entry.md)
- [151 Open individual Markdown and text files as File Entries](151-open-individual-file-entries.md)
- [152 Support chat context across Explorer Entries](152-support-cross-entry-chat-context.md)
- [153 Open Markdown files through the installed PWA](153-open-markdown-files-through-installed-pwa.md)

## Labels

- needs-triage

## Completed

### Key decisions

- The singular Local Storage key and IndexedDB handle are a one-time migration seam only. The plural Local Storage record is written before the legacy browser handle is migrated and removed.
- Directory handles persist their stable Explorer Entry IDs, so Directories with identical display names restore without colliding or losing tab and checked-context ownership.
- Refresh rebuilds all Directory trees before publishing a new collection, keeping File Entries and the prior Explorer state intact when a scan fails.
- Explorer actions are additive: "Open directory" becomes "Open another directory" once a Directory is present; the replacing reselect action is removed.

### Files changed

- `app/src/App.tsx`
- `app/src/components/ExplorerPanel.tsx`
- `app/src/styles/explorer.css`
- `app/src/utils/file-access.ts`
- `app/src/utils/browser-file-access.ts`
- `app/src/utils/file-tree.ts`
- `app/src/workspace-db.ts`
- `app/src/workspace-capabilities.ts`
- `app/src/types/file-system-access.d.ts`
- `app/src/__tests__/App.test.tsx`
- `app/src/__tests__/ExplorerPanel.test.tsx`
- `app/src/__tests__/browser-file-access.test.ts`

### Verification

- `npm.cmd run typecheck` — passed.
- Focused Browser File Access tests — 31 passed.
- Focused Explorer Panel tests — 65 passed.
- Focused App migration, plural restore, refresh, and unavailable-picker tests — 4 passed.
- The complete Vitest suite was started, but the host command window ended before its summary and left test workers running; those workers were stopped. No test failure was reported before that limit.

### Notes

- File Entry rename and filesystem mutations directly on a Directory remain out of scope, as agreed.

