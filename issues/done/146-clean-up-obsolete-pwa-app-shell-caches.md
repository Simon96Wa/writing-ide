# Obsolete PWA-App-Shell-Caches nach Updates bereinigen

## Type

AFK

## What to build

When a deliberately activated Writingi PWA update takes control, retain its current versioned application-shell cache and remove all older `writingi-app-shell-*` caches. This keeps the installed app usable offline while preventing static assets from prior deployments from accumulating in browser Cache Storage.

The cleanup is limited to the application's own versioned app-shell cache namespace. It must not remove workspace files, browser-granted workspace permissions, local settings, chat data, API responses, or caches owned by another application.

## Acceptance criteria

- [x] Activating a newer Service Worker retains the cache for its own `writingi-app-shell-*` version.
- [x] Activating a newer Service Worker deletes every older cache whose name belongs to the `writingi-app-shell-*` namespace.
- [x] Caches outside that namespace are never deleted.
- [x] The update remains explicitly user-controlled: a waiting version does not clean up or reload the active editor before the user selects `Aktualisieren`.
- [x] After cleanup, the current app shell still serves its precached static assets offline.
- [x] Workspace files, browser-granted workspace permissions, local settings, chat data, and `/api` responses remain outside Cache Storage and are unaffected.
- [x] Automated Service Worker tests cover retaining the current cache, removing obsolete app-shell caches, preserving unrelated caches, and offline serving after activation.

## Offline behavior

- [x] The app-shell cleanup and cached static application shell work without network connectivity or a server.
- [x] No server request or `connectivity/capabilities` interaction is introduced by cache cleanup.
- [x] No workspace or user-authored data is cached, read, or deleted.
- [x] Offline update activation and cleanup behavior are covered by automated tests.

## Existing capabilities

- Inspected libraries and project abstractions: the browser Cache API, the generated app-shell Service Worker in `app/pwa/service-worker-template.ts`, and the controlled update lifecycle in `src/pwa/offline-app.ts`.
- Reusable APIs, components, or utilities: `APP_SHELL_CACHE`, the existing `SKIP_WAITING` message flow, and the Service Worker template test harness.
- Custom cleanup logic is necessary because the current Service Worker creates a versioned cache per changed build but has no activation-time expiry rule for prior app-shell caches.

## Blocked by

None - can start immediately.

## Labels

- needs-triage

## Context

- [ADR 0006: Offline PWA is an app shell, not a workspace cache](../docs/adr/0006-offline-pwa-is-an-app-shell-not-workspace-cache.md)
- [124 Installierbare PWA-App-Shell und Header-Installationsbanner](done/124-installable-pwa-app-shell-and-header-install-banner.md)
- [127 Kontrollierte PWA-Updates mit Unsaved-Changes-Schutz](done/127-controlled-pwa-updates-with-unsaved-changes-protection.md)

## Work in this run

- Added an activation-time cleanup in the generated Service Worker. It retains `APP_SHELL_CACHE` and deletes only other cache names prefixed with `writingi-app-shell-`; no install, message, fetch, workspace, settings, or API behavior changed.
- Added Service Worker coverage for deleting an obsolete app-shell cache while retaining the active app-shell cache and an unrelated cache. The offline asset-serving test now verifies the asset is still served after activation.
- Changed files: `app/pwa/service-worker-template.ts`, `app/pwa/service-worker-template.test.ts`.
- Verification: `npm.cmd run test -- pwa/service-worker-template.test.ts` (3 passed) and `npm.cmd run typecheck` pass. The complete suite was also run; its only reported failure is the unrelated, pre-existing `src/__tests__/App.test.tsx` case `opens a locked tab on double click and keeps the preview as the last tab` (line 3150: expected two tabs, received one). This issue's 36 other suites, including Service Worker coverage, are green.
- Notes: the unrelated `App.test.tsx` failure is not in the PWA cache path and was left unchanged; current uncommitted Explorer Panel work was also preserved.
