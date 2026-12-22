## Parent

- [issues/done/108-internal-deeplinks-for-settings-feedback-help.md](108-internal-deeplinks-for-settings-feedback-help.md)

## What to build

Adjust editor link handling so the existing internal app deeplinks introduced in [issues/done/108-internal-deeplinks-for-settings-feedback-help.md](108-internal-deeplinks-for-settings-feedback-help.md) open in the same browser tab when they are clicked from inside the editor.

This behavior change should apply only to the supported internal deeplink targets:

- `#/open/settings`
- `#/open/feedback`
- `#/open/help`

All other links should keep their current behavior and continue opening in a new tab. This issue is specifically about distinguishing internal app deeplinks from normal external or document links at the editor link-handling boundary.

## Priority

Medium

## Type

AFK

## Acceptance criteria

- [x] Clicking `#/open/settings` inside the editor opens the existing settings surface in the same browser tab.
- [x] Clicking `#/open/feedback` inside the editor opens the existing feedback surface in the same browser tab.
- [x] Clicking `#/open/help` inside the editor opens the existing help surface in the same browser tab.
- [x] The same-tab behavior only applies to the supported internal deeplink patterns handled by the app.
- [x] External links such as `https://...` continue to open in a new tab exactly as before.
- [x] Non-deeplink links that are not part of the supported internal app-link set do not accidentally switch to same-tab navigation.
- [x] Existing deeplink capability guards remain intact, so same-tab opening does not bypass rules such as feedback availability.
- [x] The implementation keeps the internal-link decision in one clear place rather than scattering special cases across editor components.
- [x] Existing non-editor entry points for deeplinks and external links continue to behave unchanged.

## Blocked by

None.

## Context

Issue `108` introduced a narrow internal deeplink mechanism for opening `Settings`, `Feedback`, and `Help` via hash-based app intents.

That deeplink support exists, but when such links are clicked from editor content they currently follow the editor's general link-opening behavior, which also applies to ordinary links. For internal app deeplinks this is the wrong UX: they should behave like in-app navigation and stay in the current tab.

At the same time, the current new-tab behavior is still correct for normal links. So this slice is not a general link-policy rewrite. It is a targeted exception for the app's own supported internal deeplinks.

## Notes

- Reuse the deeplink definitions and parsing seam from `108` instead of re-encoding supported link patterns in multiple places.
- Prefer one explicit helper or decision boundary that answers whether a clicked editor link is an internal app deeplink.
- Keep the distinction narrow: "supported internal deeplink" vs "everything else".
- Avoid broad same-tab navigation for arbitrary hash links unless they are already part of the supported deeplink contract.
- Preserve current security and UX expectations for external links by keeping them on the existing new-tab path.

## Implementation summary

- Added `getAppDeeplinkHash` in `app/src/deeplinks.ts` so supported in-app deeplinks can be detected from editor link targets in one shared place.
- Updated the editor click handler in `app/src/components/EditorPanel.tsx` so supported internal deeplinks set `window.location.hash` in the current tab, while external links still use the existing new-tab behavior.
- Added focused coverage for both the shared deeplink helper and the editor interaction path.

## Files changed

- `app/src/deeplinks.ts`
- `app/src/deeplinks.test.ts`
- `app/src/components/EditorPanel.tsx`
- `app/src/__tests__/EditorPanel.test.tsx`
- `issues/done/112-editor-internal-deeplink-same-tab-handling.md`

## Verification

- `npm.cmd run test -- src/deeplinks.test.ts src/__tests__/EditorPanel.test.tsx`
- `npm.cmd run typecheck`

## Related

- [issues/done/108-internal-deeplinks-for-settings-feedback-help.md](108-internal-deeplinks-for-settings-feedback-help.md)
