## What to build

Make the two existing "go home" entry points reset the panel layout to the default three-panel state:

- clicking the app icon in the top-left corner
- clicking the onboarding entry point

Today, those actions should behave like a lightweight workspace-home reset for panel visibility. When triggered, the app should restore the default shell layout so all three panels are visible again.

## Acceptance criteria

- [ ] Clicking the app icon in the top-left corner resets panel visibility to the default layout.
- [ ] Clicking the onboarding entry point resets panel visibility to the default layout.
- [ ] After either action, Explorer, editor, and chat are all visible.
- [ ] The reset affects panel visibility only and does not unexpectedly discard unrelated app state.
- [ ] Existing onboarding behavior still works after the panel reset is applied.
- [ ] Existing app-icon navigation behavior still works after the panel reset is applied.
- [ ] Repeatedly triggering either entry point remains safe and idempotent.

## Why this matters

- It gives users a reliable way to recover the default app shell layout.
- It makes the top-left app icon and onboarding entry feel like true "return to home" actions.
- It reduces confusion after users hide panels and then expect the main app entry points to restore the full workspace view.

## Implementation Notes

- Reuse one shared app-level reset action instead of duplicating panel-reset logic in two click handlers.
- Keep the scope narrow: this issue is about restoring default panel visibility, not resetting the whole workspace or navigation state.
- Prefer expressing the behavior in terms of the existing panel state model so the default layout lives in one canonical place.
- If onboarding already routes through an existing app-level "home" or "open sample workspace" handler, attach the panel reset there rather than layering on a second special case in the UI.
- Make sure the reset happens for both entry points even if the current layout has only one visible panel.

## Out of scope

- Changing default panel proportions or widths
- Resetting open tabs, chat history, or selected files
- Introducing a general-purpose "Reset layout" command
- Broader navigation or routing changes

## Related

- [issues/108-internal-deeplinks-for-settings-feedback-help.md](108-internal-deeplinks-for-settings-feedback-help.md)
- [issues/done/105-help-menu-open-example-project.md](done/105-help-menu-open-example-project.md)
