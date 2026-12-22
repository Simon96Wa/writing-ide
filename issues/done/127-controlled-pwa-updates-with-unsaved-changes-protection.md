# Kontrollierte PWA-Updates mit Unsaved-Changes-Schutz

Labels: needs-triage

## Type

AFK

## What to build

Add a controlled update lifecycle for the installed Writingi PWA. A newly available application-shell version is downloaded in the background but is activated only after the user explicitly selects "Aktualisieren".

Before activation reloads the app, reuse the existing unsaved-changes protection used for risky transitions such as opening onboarding. If the user cancels that warning, the current application version remains active and the update stays available. If the user proceeds, activate the prepared update and reload into the new version.

## Acceptance criteria

- [x] The PWA orchestration boundary detects when a newer Service Worker/application-shell version is ready without forcing an immediate reload.
- [x] A visible, accessible "Aktualisieren" action is offered only when an update is ready.
- [x] Selecting "Aktualisieren" with no unsaved changes activates the ready update and reloads the application.
- [x] Selecting "Aktualisieren" with unsaved editor changes reuses the established unsaved-changes warning behavior before any reload.
- [x] Cancelling the unsaved-changes warning keeps the current version active and leaves the update available for a later attempt.
- [x] Confirming the warning activates the prepared update and reloads the application.
- [x] Tests verify update-ready UI, normal activation, the unsaved-changes guard, cancellation, and confirmed activation without depending on Service Worker internals.
- [x] Manual Chrome and Edge validation confirms that a deployed update does not silently reload a document with unsaved edits.

## Blocked by

- [Installierbare PWA-App-Shell und Header-Installationsbanner](124-installable-pwa-app-shell-and-header-install-banner.md)

## Context

- [ADR 0006: Offline PWA is an app shell, not a workspace cache](../../docs/adr/0006-offline-pwa-is-an-app-shell-not-workspace-cache.md)

## Implementation notes

- The `offline-app` orchestration boundary now observes a waiting Service Worker and `updatefound`/worker-state transitions. A ready update remains inactive until `activateUpdate()` is explicitly called.
- The generated Service Worker accepts only the explicit `SKIP_WAITING` message. After a requested activation, the app waits for `controllerchange` before reloading; newly discovered updates therefore never reload an active editor on their own.
- Added an accessible header update banner with an `Aktualisieren` action that renders only when the orchestrator reports an update ready.
- Update activation reuses the existing unsaved-changes dialog presentation and dirty-tab data. Users can save and update, update without saving, or cancel. Cancellation does not activate the waiting worker, so the update stays available.

## Files changed

- `app/src/pwa/offline-app.ts`
- `app/src/pwa/offline-app.test.ts`
- `app/pwa/service-worker-template.ts`
- `app/pwa/service-worker-template.test.ts`
- `app/src/components/OfflineAppUpdateBanner.tsx`
- `app/src/App.tsx`
- `app/src/__tests__/App.test.tsx`
- `app/src/styles/app.css`

## Verification

- `npm.cmd run test`: 425 passed, 1 skipped, 9 todo.
- `npm.cmd run typecheck`: passed.
- `npm.cmd run build`: passed. Vite reports the existing large-chunk advisory only.
- `git diff --check`: passed.

## Completion

- Manual validation in current desktop Chrome and Edge succeeded: a deployed update did not reload an editor with unsaved changes; cancellation kept the update available; deliberate update reloaded only after the user selected an update action.
- During implementation, one `npm.cmd run typecheck` was temporarily blocked by an unrelated in-progress `ExplorerPanel.tsx` change (`type: string` versus button attribute typing). This agent did not modify that file. A later typecheck and the complete suite passed after that independent change was corrected.
