## What to build

Add a full-screen overlay empty state that blocks interaction with the app when it is opened on unsupported browsers or on mobile-sized viewports.

For the first version, treat `Firefox` and `Safari` as unsupported browsers, and treat mobile layouts as unsupported regardless of browser. The overlay should clearly tell users that the app is currently available only on desktop and only in `Chrome` and `Edge`.

## Acceptance criteria

- [x] Opening the app on `Firefox` shows a full-screen overlay above the entire application.
- [x] Opening the app on `Safari` shows a full-screen overlay above the entire application.
- [x] Opening the app on a mobile viewport shows a full-screen overlay above the entire application, even if the browser is otherwise supported.
- [x] The overlay prevents interaction with the underlying app UI while it is visible.
- [x] The overlay messaging states in clear English that the app is currently supported only on desktop and only in `Chrome` and `Edge`.
- [x] The overlay visually reads as an intentional empty state rather than as a crash or loading screen.
- [x] Resizing from an unsupported mobile viewport to a supported desktop viewport removes the overlay without requiring a reload.
- [x] Resizing from a supported desktop viewport to an unsupported mobile viewport shows the overlay immediately.
- [x] Supported desktop sessions in `Chrome` and `Edge` do not show the overlay.
- [x] Detection logic is implemented in one clear place so browser and viewport support rules can be changed later without touching unrelated UI code.

## Why this matters

- It prevents users from entering broken or degraded experiences on platforms the app does not support yet.
- It sets expectations early and reduces confusion during testing or demos.
- It gives us a clean temporary fallback until broader browser support or a mobile layout is implemented.

## Implementation Notes

- Keep the overlay copy short, direct, and user-facing.
- Prefer one support-checking utility or gate instead of scattering browser checks across components.
- Use both browser detection and viewport detection because mobile Chrome should still be blocked for now.
- Make sure the overlay covers the entire shell, including header, editor, explorer, and chat areas.
- The state should react to viewport changes at runtime.

## Out of scope

- Building a real mobile layout
- Partial support for Safari or Firefox
- Browser-specific workaround styling
- Dismissible warnings that still allow unsupported usage

## Implementation summary

- Added a dedicated support gate utility that centralizes browser detection and the desktop viewport threshold so support rules live in one place.
- Wrapped the full app shell in a blocking overlay flow that marks the underlying UI inert while the unsupported-state empty screen is visible.
- Styled the overlay as an intentional product empty state with direct desktop-only messaging instead of a modal or crash-looking screen.
- Added regression coverage for Firefox, Safari, mobile Chrome, runtime resize transitions, and the desktop Chrome/Edge happy path.

## Key decisions

- Treated support as an allowlist of desktop `Chrome` and `Edge`, which cleanly satisfies the current product message and still blocks Firefox, Safari, and any mobile-sized session.
- Reused the existing `960px` shell width expectation as the desktop threshold so the support gate aligns with the app's existing minimum layout width.
- Used a single `resize` listener in `App` plus a pure utility for detection, keeping the runtime behavior reactive without scattering support checks through child components.

## Files changed

- `app/src/App.tsx`
- `app/src/styles/app.css`
- `app/src/utils/support-gate.ts`
- `app/src/utils/support-gate.test.ts`
- `app/src/__tests__/App.test.tsx`
- `issues/107-unsupported-browser-and-mobile-overlay.md`

## Verification

- `npm.cmd run test -- --run src/utils/support-gate.test.ts src/__tests__/App.test.tsx`
- `npm.cmd run test`
- `npm.cmd run typecheck`

## Notes for next iteration

- If partial Firefox or Safari support is introduced later, only `app/src/utils/support-gate.ts` should need rule changes before the overlay behavior can be relaxed.
