## Parent

- [issues/done/021-menu-panel-toggle.md](../done/021-menu-panel-toggle.md)
- [issues/done/023-collapsible-editor-sidebar-panel.md](../done/023-collapsible-editor-sidebar-panel.md)
- [issues/done/093-chat-panel-toggle-icon.md](../done/093-chat-panel-toggle-icon.md)
- [issues/done/096-collapse-chat-panel-from-top-right-toggle.md](../done/096-collapse-chat-panel-from-top-right-toggle.md)

## What to build

Define and enforce one shared panel-visibility rule set for explorer, editor, and chat.

In the normal UI flow, at least two panels must remain open at all times. The only allowed single-panel state is `editor` alone.

This rule must be enforced consistently across both control surfaces:

- the left sidebar / menu bar panel toggles
- the top-right chat collapse / expand control

## Priority

High

## Type

Bug

## Acceptance criteria

- [x] The app allows exactly these visible panel combinations:
- [x] `explorer + editor + chat`
- [x] `explorer + editor`
- [x] `explorer + chat`
- [x] `editor + chat`
- [x] `editor` only
- [x] The app does not allow `explorer` only or `chat` only as a stable visible layout state.
- [x] The app does not allow a state where all three panels are collapsed or hidden.
- [x] The left sidebar / menu bar toggles enforce the same rules and never offer a click path into an invalid panel combination.
- [x] The top-right chat collapse control is disabled when collapsing chat would leave an invalid single-panel state, especially from `explorer + chat` where collapsing chat would otherwise leave `explorer` only.
- [x] The top-right chat collapse control remains usable in the valid case `editor + chat`, so collapsing chat there correctly leads to `editor` only.
- [x] The top-right chat collapse control also remains usable when all three panels are open, so collapsing chat there correctly leads to `explorer + editor`.
- [x] Visual active / inactive states in the sidebar remain synchronized with the actual visible panels after each toggle.
- [x] Tests cover all allowed transitions and explicitly reject invalid combinations from both sidebar-driven and top-right-toggle-driven interactions.

## Context

The current panel system has multiple entry points that can change visibility:

- the left sidebar menu
- the top-right chat toggle

Without one shared state model, those controls can drift into contradictory behavior. The desired product rule is:

- in most cases, exactly or at least two panels stay open
- only the editor may stand alone

That produces these intended layout states:

- `explorer + editor + chat`
- `explorer + editor`
- `explorer + chat`
- `editor + chat`
- `editor` only

And it explicitly excludes:

- `explorer` only
- `chat` only
- no visible panels

One especially important UX detail is the top-right chat toggle:

The intended behavior for this issue is:

- when the visible state is `explorer + editor + chat`, the top-right chat collapse control is enabled
- when the visible state is `explorer + chat`, the top-right chat collapse control is disabled
- when the visible state is `editor + chat`, the top-right chat collapse control is enabled

This means the chat-header control is not just a generic mirror of the sidebar action. It must respect the allowed visibility graph for the whole layout.

## Notes

- Implement the allowed combinations as one central visibility-state rule instead of duplicating guard logic per button.
- Prefer deriving button enabled / disabled states from the same shared panel-state transition logic.
- If a user action would create an invalid combination, block the action rather than allowing the layout and repairing it later.
- Keep persistence logic compatible with the allowed-state rules so invalid combinations are not restored from saved layout state.
- Be explicit in tests about transition direction, for example from `explorer + editor + chat` via sidebar click versus via top-right chat toggle.

## Implementation Summary

### Files changed

- `app/src/App.tsx`
- `app/src/components/MenuBar.tsx`
- `app/src/components/ChatPanel.tsx`
- `app/src/types/layout.ts`
- `app/src/styles/menu-bar.css`
- `app/src/utils/panel-visibility.ts`
- `app/src/utils/panel-visibility.test.ts`
- `app/src/__tests__/App.test.tsx`

### Key decisions

- Centralized the allowed visibility graph in one pure helper module instead of scattering guard clauses across the menu bar and chat header.
- Derived all sidebar and chat-collapse disabled states from the same `getNextPanelVisibilityState()` transition rule.
- Sanitized restored panel layouts on app load so invalid persisted states like `explorer` only are corrected before the UI renders.
- Allowed persisted editor-collapse state by updating layout normalization to accept `editor: 0` as a valid collapsed value.

### Verification

- `npm.cmd run test`
- `npm.cmd run typecheck`

### Notes for next iteration

- While closing this issue, two small unrelated suite-alignment fixes were included so verification stays green:
- assistant settings now consistently use the flat `apiKey` shape
- suggestion matching now consumes `&nbsp;` entities correctly and returns only the best-ranked anchored matches
