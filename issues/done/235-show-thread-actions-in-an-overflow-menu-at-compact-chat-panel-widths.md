# Show Thread Actions in an Overflow Menu at Compact Chat Panel Widths

## Type

AFK

## What to build

When the chat panel enters the same compact layout in which the Send control is icon-only, replace each session tile's directly displayed Rename, Archive/Restore, and Delete controls with one accessible three-dot overflow trigger. Opening that trigger exposes the unchanged session actions without squeezing or obscuring the session title and date. At wider chat-panel widths, keep the current inline action presentation.

## Acceptance criteria

- [x] In the compact chat-panel layout used for the icon-only Send control, every regular and archived session tile shows a single accessible three-dot overflow trigger instead of separate Rename, Archive/Restore, and Delete controls.
- [x] Opening a tile's overflow menu exposes Rename, Archive or Restore according to the session status, and Delete for that session; selecting an action invokes the existing behavior for the correct session.
- [x] Rename still enters the existing inline rename flow, and Delete still requires the existing explicit inline confirmation before the session is removed.
- [x] At non-compact chat-panel widths, Rename, Archive/Restore, and Delete retain their current inline presentation and behavior.
- [x] The overflow trigger communicates its menu relationship and open state to assistive technology; the menu supports keyboard navigation, returns focus appropriately, and closes after selection, on Escape, and on outside interaction.
- [x] Resizing across the compact-layout boundary closes any open session overflow menu and never leaves duplicate or unreachable action controls. Existing generation-stop behavior remains functional at both widths.
- [x] Chat panel tests cover regular and archived sessions at compact and non-compact widths, all three menu actions, resize transitions, deletion confirmation, and keyboard/focus behavior.

## Offline behavior

- [x] Session action discovery and interaction remain fully usable without network connectivity or a server.
- [x] The change introduces no request, cache, or persistence path; Rename, Archive/Restore, and Delete continue through their existing callbacks and persistence boundaries.
- [x] Compact-layout, menu, and action regression tests run without network access.

## Existing capabilities

- Inspected libraries and project abstractions: `ChatPanel` already derives its compact composer layout at the 350 px boundary with element-width measurement and `ResizeObserver`; `ContextMenu` already supplies a portalled, viewport-clamped menu with keyboard navigation, outside dismissal, Escape handling, and focus restoration.
- Reusable APIs, components, or utilities: `CHAT_COMPOSER_COMPACT_WIDTH`, the existing session action callbacks and inline rename/delete-confirmation state, `ContextMenu`, `getContextMenuPosition`, and the compact composer resize test helper.
- Custom logic is necessary because the compact layout state currently belongs only to the composer and session tiles have no overflow trigger or per-session menu state. The implementation should share the existing compact-layout decision and compose the existing menu primitive rather than introduce another menu system.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: medium

## Blocked by

None - can start immediately.

## Labels

- needs-triage
- chat
- responsive
- accessibility

## Implementation notes

- Lifted the existing composer width decision to `ChatPanel`, so session actions switch at exactly the same 350 px boundary as the icon-only Send control.
- Compact tiles compose the existing accessible `ContextMenu`; Rename, Archive/Restore, and Delete retain their callback and inline-confirmation flows, while generating-session Stop remains directly available.
- Delayed outside-dismissal focus restoration until after the shared menu unmounts, preventing focus from falling to the document body.
- Added regular and archived-session coverage for compact and default layouts, all menu actions, keyboard navigation, Escape/outside dismissal focus restoration, and width-transition closing.

## Files changed

- `app/src/components/ChatPanel.tsx`
- `app/src/components/ContextMenu.tsx`
- `app/src/styles/chat.css`
- `app/src/__tests__/ChatPanel.test.tsx`

## Verification

- `npm.cmd test -- --run src/__tests__/ChatPanel.test.tsx`
- `npm.cmd run typecheck`
- `npm.cmd test`

## Notes for review

- No blocker. The feature is entirely local and does not add network, cache, or persistence paths.
