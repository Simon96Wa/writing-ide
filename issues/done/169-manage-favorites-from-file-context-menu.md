# Manage file Favorites from the context menu

## Type

AFK

## What to build

Extend the existing file context menu with “Add to Favorites” or “Remove from Favorites”, according to the file's current Favorite state. The action manages the same Favorite and Favorite Tile as the star control, including for a File Entry and a file nested in an open Directory.

## Acceptance criteria

- [x] An eligible, non-favorited file shows “Add to Favorites” in its context menu; an eligible Favorite shows “Remove from Favorites”.
- [x] Selecting either action updates the star state and Favorites section immediately, without changing file opening, selection, or existing context-menu actions.
- [x] Folders, Directories, synthetic section rows, placeholders, PDFs, and other ineligible rows never expose Favorite context-menu actions.
- [x] Automated Explorer tests cover pointer and keyboard context-menu invocation, both state transitions, and ineligible rows.

## Offline behavior

- [x] Locally usable parts work without network connectivity or a server.
- [x] Server-dependent actions use the central `connectivity/capabilities` boundary.
- [x] Offline mode triggers no silent requests and does not cache workspace or user data without explicit control.
- [x] Offline behavior is covered by the local Explorer interaction tests.

## Existing capabilities

- Inspected libraries and project abstractions: ExplorerPanel already owns contextual action selection and delegates rendering to the shared accessible ContextMenu.
- Reusable APIs, components, or utilities: the Favorite add/remove operations, star state, and eligibility policy introduced by Issue 168; existing keyboard context-menu support.
- Custom logic is necessary because: the current context-menu action set has no conditional Favorite action.

## Blocked by

- Issue 168 is implemented but still in review. This ticket is technically unblocked once its App workflow coverage is accepted; no context-menu Favorite action exists in the current codebase.

## Implementation status (2026-08-26)

Complete. The Explorer context menu now conditionally offers `Add to Favorites` or `Remove from Favorites` for eligible files, using the established Favorite lifecycle and test coverage for both pointer and keyboard workflows.

## Labels

- needs-triage
- enhancement
- explorer

## Implementation notes (2026-08-26)

- The Explorer context menu derives its conditional Favorite action from the same real-workspace, editable-file eligibility policy as the star control and delegates to the existing `onToggleFavorite` workflow. This supports both nested Directory files and File Entries without introducing persistence or network logic.
- Favorite actions are appended after existing context-menu actions so pointer and keyboard workflows retain their established actions and initial focus behavior.
- Files changed: `app/src/components/ExplorerPanel.tsx` and `app/src/__tests__/ExplorerPanel.test.tsx`.
- Tests cover pointer add, keyboard removal from a File Entry, immediate tile/star updates, and ineligible folder, Directory, synthetic-section, placeholder, PDF, and non-editable-file rows.
- Verification: `npm.cmd run test` passed; `npm.cmd run typecheck` passed. Focused Explorer coverage: 82 tests passed.
- Blockers or next iteration: none for this ticket. Issues 170 and 171 remain separate follow-up work.
