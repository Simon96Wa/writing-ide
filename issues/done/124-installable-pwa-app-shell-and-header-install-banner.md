# Installierbare PWA-App-Shell und Header-Installationsbanner

Labels: needs-triage

## Type

AFK

## What to build

Make Writingi at `writingi.de` installable as a Progressive Web App and able to start and reload from its cached application shell without network connectivity or a local Node process.

Add a full-width header installation banner for users whose Offline-App setup is not active. The banner must use the browser-native installation flow, can be dismissed for the current browser session, and returns in a later session until installation succeeds. Browser-specific installation and service-worker concerns should be owned by one small, testable offline/PWA orchestration boundary.

The cache contains only versioned application-shell assets. Workspace documents, PDFs, API responses, and any other user-authored project content must not be cached.

## Acceptance criteria

- [x] The production build provides a valid web-app manifest, suitable install icons, and a Service Worker that precaches only static application-shell assets.
- [x] After successful browser-native installation, the app can be freshly opened and reloaded without network connectivity and without a local Node server process.
- [x] Explorer, Editor, and direct browser File System Access operations continue to read, edit, save, create, rename, move, and delete content in a previously permitted real workspace while offline.
- [x] The Service Worker does not cache workspace files, PDFs, `/api` responses, or other user-authored project content.
- [x] Before Offline-App setup is active, a banner spans the available header width and offers native browser installation.
- [x] Closing the banner hides it only for the current browser session; it reappears in a later session until installation succeeds.
- [x] Successful installation is represented by the owned Offline-App setup state; a cancelled or unavailable native install prompt does not report success.
- [x] The offline/PWA orchestration boundary has isolated tests for installation outcomes, session dismissal, and browser capability fallback.
- [x] Manual validation succeeds in current desktop Chrome and Edge for installation, offline fresh launch, offline reload, and local workspace operations.

## Blocked by

None - can start immediately.

## Context

- [ADR 0006: Offline PWA is an app shell, not a workspace cache](../../docs/adr/0006-offline-pwa-is-an-app-shell-not-workspace-cache.md)

## Implementation notes

- Added a manifest, standalone/maskable local SVG install icons, and a Vite build plugin that writes `dist/service-worker.js` from the actual production bundle. The cache name derives from the generated shell URL set, so a changed bundle creates a new versioned app-shell cache.
- The Service Worker precaches only `/`, hashed build assets, the manifest, and PWA/icon assets. It handles same-origin navigation and listed shell assets cache-first. It never caches at runtime; `/api/*`, workspace files, PDFs, and other user-authored content stay outside the Cache API.
- Added the small `pwa/offline-app` orchestration boundary. It owns Service Worker registration, the browser-native `beforeinstallprompt` and `appinstalled` events, local Offline-App setup persistence, and session-only banner dismissal. The setup state is written only after `appinstalled`; accepted, dismissed, unavailable, and registration-failure cases do not falsely report setup.
- The app now renders an accessible, available-header-width install banner only while a native prompt is available and Offline-App setup is inactive. It remains hidden after a session dismissal and disappears after installation succeeds.
- No dependency was added; the implementation uses Vite's built-in plugin API rather than introducing a PWA/Workbox package.

## Files changed

- `app/vite.config.ts`
- `app/pwa/service-worker-template.ts`
- `app/pwa/service-worker-template.test.ts`
- `app/index.html`
- `app/public/manifest.webmanifest`
- `app/public/pwa-icon.svg`
- `app/public/pwa-icon-maskable.svg`
- `app/src/pwa/offline-app.ts`
- `app/src/pwa/offline-app.test.ts`
- `app/src/components/OfflineAppInstallBanner.tsx`
- `app/src/App.tsx`
- `app/src/styles/app.css`
- `app/src/__tests__/App.test.tsx`

## Verification

- `npm.cmd run test` — 405 passed, 1 skipped, 9 todo.
- `npm.cmd run typecheck` — passed.
- `npm.cmd run build` — passed; inspected the emitted manifest and Service Worker cache list.

## Regression fix: canonical app-shell cache keys

- Offline testing of the Vite preview exposed cache misses for precached hashed JavaScript and CSS assets: the precache used pathname strings while the fetch handler looked them up with complete `Request` objects.
- The Service Worker template now looks up listed application-shell assets with `requestUrl.pathname`, the same canonical key used by `cache.addAll`. It still falls back to the network only on a true miss and performs no runtime caching.
- Added `app/pwa/service-worker-template.ts` and `app/pwa/service-worker-template.test.ts`. The test executes the generated Service Worker with a fake Cache API and proves that a precached asset is served while offline without calling `fetch`.

## Completion

- Manual offline acceptance was completed successfully after the cache-lookup regression fix. The app starts from the installed app-shell cache and serves precached JavaScript and CSS without network fallback failures.
