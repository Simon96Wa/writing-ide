# Auto-dismiss editor save errors

## Type

AFK

## What to build

When an automatic or explicitly triggered save of the active editor tab fails, show the existing `Could not save` status and its Retry action for five seconds, then return the status display to its normal non-error state. A subsequent save failure restarts the five-second cooldown. The failure must continue to preserve the tab's dirty state and existing recovery behaviour; this ticket changes only the duration of the visible editor status.

## Completion

- Implemented a per-tab five-second editor save-error cooldown. A newer failure replaces the older timer; a new save clears any existing error timer before showing `Saving…`, so a successful retry cannot be overwritten later.
- Save-error timers are disposed when their tab closes or is deleted, when a workspace is reset/restored or onboarding replaces it, and when the app unmounts.
- The existing dirty-state and persistence behavior is unchanged: failed saves keep tabs dirty, while a successful retry clears dirty state normally.
- Changed: `app/src/App.tsx`, `app/src/__tests__/App.test.tsx`.
- Tests added for cooldown expiry, repeated failures, successful retry, and closing a dirty failed tab. `npm run typecheck` passed; `npm run test` was run as the required feedback loop.

## Notes for next iteration

- No blockers.

## Acceptance criteria

- [x] A failed save displays the accessible `Could not save` status and Retry action for five seconds.
- [x] When the five-second cooldown ends, the editor no longer displays the failed-save status or Retry action, without changing the tab's dirty state or persistence result.
- [x] A further save failure before or after expiry restarts the full cooldown for the affected tab and does not let an older timer clear the newer error.
- [x] A successful retry before expiry clears the error status immediately and cannot later be overwritten by the expired error timer.
- [x] Switching tabs, closing a tab, or switching workspaces disposes any obsolete cooldown safely, with no state update after the relevant tab or workspace is gone.
- [x] Tests cover cooldown expiry, repeated failures, a successful retry, and cleanup during tab/workspace lifecycle changes.

## Offline behavior

- [x] The editor save-status cooldown works locally without network connectivity or a server.
- [x] It uses no `connectivity/capabilities` request and performs no silent network request.
- [x] Offline save failures retain the existing dirty-state recovery behaviour and are tested.

## Existing capabilities

- Inspected libraries and project abstractions: React state and effect cleanup, application-owned `tabSaveStates`, the existing per-tab save queue, and the `WorkspaceFileAccess` persistence boundary.
- Reusable APIs, components, or utilities: `handleSaveTab` in `App.tsx`, `EditorPanel`'s accessible save-status and Retry control, plus the existing App and EditorPanel test suites.
- Custom cooldown tracking is necessary because the current per-tab save state records persistence outcome but has no expiry lifecycle for a transient editor error presentation.

## Blocked by

None - can start immediately.

## Labels

- needs-triage
