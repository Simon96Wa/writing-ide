# Open Markdown files through the installed PWA

## Type

AFK

## What to build

Register the installed Writingi PWA as a Markdown-file handler in supporting desktop Chromium browsers. When the operating system launches Writingi with a Markdown file, add its File Entry to the current Explorer session or focus the existing representation, then open it in the editor. Browsers without the capability must keep the normal app-start behaviour.

## Acceptance criteria

- [x] The PWA manifest declares Markdown file handling for the installed app.
- [x] In a browser that exposes the launch queue, an incoming Markdown file becomes a File Entry and opens in the editor.
- [x] An incoming file augments an existing Explorer session instead of replacing open Entries.
- [x] An incoming file already represented directly or under a Directory focuses its existing document rather than duplicating it.
- [x] The app starts and remains usable when the launch queue is unavailable.
- [x] File-handler behaviour preserves the existing offline app-shell boundary and does not require a server.

## Offline behavior

- [x] Handling a local Markdown launch works without network access after the PWA is installed.
- [x] This slice introduces no server request outside the existing connectivity/capabilities boundary.
- [x] Offline mode triggers no silent request and does not cache file contents outside the explicit local-file workflow.
- [x] Launch-queue availability and unavailability are both covered by automated tests.

## Existing capabilities

- Inspected libraries and project abstractions: the installable PWA manifest and app-shell service worker, browser File System Access support, File Entry workflow, and capability-gated browser support.
- Reusable APIs, components, or utilities: manifest generation, browser file-handle operations, Entry deduplication from the File Entry flow, and App integration-test setup.
- Custom logic is necessary because the current PWA manifest does not declare file handlers and the app does not consume operating-system launch parameters.

## Blocked by

- [151 Open individual Markdown and text files as File Entries](151-open-individual-file-entries.md)

## Labels

- needs-triage

## Completed

Implemented the installed-PWA file-handler slice.

- Key decisions: the launch queue is capability-gated and feeds `FileSystemFileHandle`s into the existing File Entry workflow; launches are serialized so each one augments the current Explorer state. The manifest uses `launch_handler.client_mode: focus-existing` to route launches to the most recently used app window. The browser file-access boundary performs shared editable-file validation and deduplication against both File Entries and Directory contents.
- Files changed: `app/public/manifest.webmanifest`, `app/src/pwa/file-launch.ts`, `app/src/pwa/file-launch.test.ts`, `app/src/App.tsx`, `app/src/utils/file-access.ts`, `app/src/utils/browser-file-access.ts`, `app/src/__tests__/App.test.tsx`, and `app/src/__tests__/browser-file-access.test.ts`.
- Validation: `npm run test` (507 passed, 1 skipped, 9 todo), the focused launch-queue, file-access, and App regression tests, and `npm run typecheck` passed. The full-suite failure reported by Ralph did not include a failing test name and could not be reproduced.
- Notes: browsers without `window.launchQueue` retain normal startup behavior; no server boundary or offline file-content cache was added.
