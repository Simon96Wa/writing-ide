## Parent

- `issues/done/107-unsupported-browser-and-mobile-overlay.md`

## What to build

Restrict the blocking support overlay to unsupported browsers only. A supported
browser must remain usable at every browser-window width, including when a
desktop window is made narrow. Mobile and smartphone support is deliberately
not being addressed by this change; no device-specific mobile behavior should
be introduced yet.

## Acceptance criteria

- [x] Chrome and Edge never show the blocking support overlay merely because the viewport or browser window is narrow.
- [x] Firefox, Safari, and other unsupported browsers continue to show the blocking overlay at all viewport widths.
- [x] Resizing a Chrome or Edge window across the former desktop-width threshold does not change support-gate state or block the app.
- [x] The overlay copy describes unsupported-browser status without claiming that the current viewport is unsupported or that the app is desktop-only.
- [x] The support-gate tests cover supported browsers at narrow widths and unsupported browsers at both narrow and wide widths.
- [x] App-level regression tests verify that runtime resize does not show the overlay in Chrome or Edge.

## Offline behavior

- [x] This UI-only support check remains locally usable without network connectivity or a server.
- [x] No server-dependent action is introduced.
- [x] No network request, workspace-data cache, or user-data cache is introduced.
- [x] The changed support behavior is covered by local tests.

## Existing capabilities

- Inspected libraries and project abstractions: the existing pure `getAppSupportState` support-gate utility and its unit tests, plus the `App` resize listener and app-level tests.
- Reusable APIs, components, or utilities: `detectAppBrowser`, `getAppSupportState`, and the existing full-screen overlay flow in `App.tsx`.
- Custom logic is necessary because the existing gate currently combines browser allowlisting with `MIN_DESKTOP_VIEWPORT_WIDTH`; the viewport branch must be removed or made irrelevant while preserving the browser classification API where useful.

## Blocked by

None - can start immediately.

## Out of scope

- Creating, optimizing, or supporting a mobile/smartphone layout.
- Device detection or a replacement mobile-specific warning.
- Adding Firefox or Safari support.
- Changing unrelated responsive layout behavior.

## Implementation summary

- Simplified `getAppSupportState` to decide support exclusively from the browser allowlist; viewport width and the `viewport` block reason were removed.
- Removed the app-level resize listener because resizing can no longer affect browser support.
- Changed the blocking overlay’s eyebrow, heading, and description to browser-only wording.
- Added regression coverage for Chrome at a narrow width, Chrome across runtime resizes, and Safari at a narrow width while retaining the Firefox wide-width case.

## Key decisions

- Kept the existing Chrome/Edge allowlist and browser detection utility instead of adding device detection, so smartphones are neither newly handled nor specially blocked by this change.
- Removed viewport state entirely rather than retaining an unused desktop threshold, making the support gate’s public state match its single responsibility.

## Files changed

- `app/src/utils/support-gate.ts`
- `app/src/utils/support-gate.test.ts`
- `app/src/App.tsx`
- `app/src/__tests__/App.test.tsx`
- `issues/done/129-browser-only-support-gate.md`

## Verification

- Passed: `npm.cmd run test -- --run src/utils/support-gate.test.ts src/__tests__/App.test.tsx` (112 passed, 1 skipped, 5 todo).
- Passed: `npm.cmd run typecheck`.
- The full `npm.cmd run test` completes with 421 passing tests, 1 skipped test, and 9 todo tests, but fails in unrelated `server/model-catalog.test.ts` because its `./model-catalog.ts` import is absent.

## Notes for next iteration

- The unrelated model-catalog test/import failure should be resolved in its corresponding Gemini model-catalog work before the repository-wide test suite can be fully green.
