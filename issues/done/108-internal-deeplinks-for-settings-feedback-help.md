## What to build

Add a small internal deeplink mechanism for the three existing global utility targets:

- `Settings`
- `Feedback`
- `Help`

For v1, the app should understand hash-based in-app links and map them onto the existing app actions without introducing a full routing system.

Recommended supported links:

- `#/open/settings`
- `#/open/feedback`
- `#/open/help`

This slice should stay intentionally narrow. It is about opening already-existing surfaces via URL-like intents, not about deep navigation across the entire app shell.

## Acceptance criteria

- [x] Opening the app with `#/open/settings` opens the existing assistant settings dialog.
- [x] Opening the app with `#/open/feedback` opens the existing project feedback dialog when the current workspace supports project feedback.
- [x] Opening the app with `#/open/help` opens the existing sample workspace / onboarding flow.
- [x] Changing the hash at runtime to one of the supported deeplinks triggers the same behavior without requiring a full reload.
- [x] Unsupported or unknown hashes do not break the app and are ignored safely.
- [x] The deeplink handling lives in one clear place instead of scattering hash parsing across components.
- [x] The implementation reuses the existing app-level handlers for opening settings, feedback, and help instead of duplicating that logic.
- [x] `#/open/feedback` behaves predictably in sample mode, where project feedback is intentionally unavailable.
- [x] Existing manual entry points in the menu continue to work unchanged after deeplink support is added.

## Why this matters

- It creates a lightweight in-app navigation primitive without paying the cost of a full router.
- It supports onboarding and guided flows where the app can point users directly to the next relevant surface.
- It establishes a clean intent-based seam that can later be extended to more targets such as API-key focus or folder-opening flows.

## Implementation Notes

- Keep this as a focused `v1` deeplink slice. Do not broaden scope into file navigation, panel routing, or arbitrary modal state.
- Prefer one tiny parser module, for example `app/src/deeplinks.ts`, that converts `location.hash` into a typed app intent.
- Recommended initial intent shape:
  - `open-settings`
  - `open-feedback`
  - `open-help`
- The app should react both on initial load and on later `hashchange` events.
- Reuse the existing app-level handlers in `App.tsx`:
  - settings -> existing assistant settings open flow
  - feedback -> existing feedback open flow
  - help -> existing sample-workspace / onboarding open flow
- Keep capability and guard behavior intact. Deeplinks should not bypass existing product rules such as feedback being unavailable in sample mode.
- Avoid introducing a full routing library for this slice.
- Decide explicitly whether the hash should remain visible after handling or be cleared; either is acceptable in v1 as long as the behavior is consistent and tested.

## Out of scope

- Deeplinks for opening the folder picker
- Deeplinks for specific files, tabs, or chat threads
- Query-parameter focus behavior such as `focus=api-key`
- A general-purpose router
- Browser history design beyond the minimal supported hash behavior

## Implementation summary

- Added a small dedicated deeplink parser in `app/src/deeplinks.ts` that maps supported hashes onto typed app intents.
- Wired `App.tsx` to consume those intents on initial load and on later `hashchange` events, while reusing the existing app-level open handlers for settings, feedback, and help.
- Split menu toggle behavior from deeplink open behavior so hash-based intents always mean "open" without regressing the existing manual menu interactions.
- Chose to clear supported hashes after handling so repeated deeplink actions remain consistent and reusable.

## Key decisions

- Kept the deeplink scope intentionally narrow to the three existing utility surfaces instead of introducing general app routing.
- Centralized hash parsing in one seam rather than spreading `location.hash` checks across UI components.
- Preserved existing capability guards, so deeplinks do not bypass product rules around workspace state and feedback availability.

## Files changed

- `app/src/App.tsx`
- `app/src/deeplinks.ts`
- `app/src/deeplinks.test.ts`
- `app/src/__tests__/App.test.tsx`
- `issues/108-internal-deeplinks-for-settings-feedback-help.md`

## Verification

- `npm.cmd run test -- src/deeplinks.test.ts src/__tests__/App.test.tsx`
- `npm.cmd run typecheck`

## Related

- [issues/107-unsupported-browser-and-mobile-overlay.md](107-unsupported-browser-and-mobile-overlay.md)
- [issues/done/100-feedback-entry-point-and-empty-board.md](100-feedback-entry-point-and-empty-board.md)
- [issues/done/105-help-menu-open-example-project.md](105-help-menu-open-example-project.md)
- [issues/done/106-sample-workspace-read-only-capabilities-and-gating.md](106-sample-workspace-read-only-capabilities-and-gating.md)
