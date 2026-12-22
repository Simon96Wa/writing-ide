# Tile Chat Attachments and Scroll New Items into View

## Type

AFK

## What to build

Present pending Composer attachments and persisted chat attachments as compact horizontal tiles, rather than a wrapping list. Keep existing source-specific tooltips and document click behavior. Composer tiles must be above the message input, with a removal control at the upper right. When the attachment strip overflows, it must scroll horizontally without a visible scrollbar; adding a visible item scrolls it to the newest tile.

## Acceptance criteria

- [x] Composer attachments render as compact tiles above the message input, with the removal `x` in the upper-right corner.
- [x] Composer and persisted-message attachments use a single horizontal, scrollbar-free strip and retain access to overflowed items by horizontal scrolling.
- [x] Persisted attachment data parts are grouped into the same tiled presentation without changing their read-only behavior.
- [x] Existing tooltips, accessible descriptions, document preview/locked-tab clicks, and Composer removal isolation remain intact.
- [x] Adding a visible Composer attachment scrolls the strip to its newest item; removal and status-only replacement do not trigger a scroll.
- [x] Focused Chat panel tests cover Composer ordering, grouped history attachments, and auto-scrolling after insertion.

## Offline behavior

- [x] The presentation uses existing in-memory Composer and persisted message attachment state only; it performs no network request or persistence write.
- [x] Historic attachment snapshots remain locally readable and keep their existing offline tooltips and document-opening behavior.

## Existing capabilities

- Inspected libraries and project abstractions: Assistant UI Composer attachment primitives, stable `MessagePrimitive.GroupedParts`, the existing immutable Writingi attachment data parts, and the Chat panel's existing attachment click/remove handlers.
- Reusable APIs, components, or utilities: `ComposerPrimitive.Attachments`, `MessagePrimitive.GroupedParts`, `AttachmentPrimitive.Remove`, and the existing `ChatWritingiAttachmentData` card renderer.
- Custom logic is limited to grouping Writingi attachment data parts for the history strip and scrolling the existing Composer strip when its visible item count grows.

## Recommended LLM reasoning

- Model: gpt-6-sol
- Reasoning effort: medium

## Blocked by

None.

## Labels

- needs-triage
- chat
- attachments
- ux

## Implementation summary

- Moved the Composer attachment strip above the input and restyled Composer and history cards as compact horizontal tiles with an upper-right remove control.
- Grouped adjacent immutable Writingi attachment data parts through Assistant UI's existing grouped-parts primitive, preserving the established tooltip and document interaction handlers.
- Hid native strip scrollbars while retaining horizontal overflow, and scroll the Composer strip to the newest item only after a new visible attachment is added.
- Added focused tests for Composer placement, history grouping, and automatic scrolling.

## Key decisions

- Reused Assistant UI's grouped-parts interface instead of introducing a parallel attachment-history model.
- Kept scroll tracking inside `ChatComposer`, where the visible Composer attachment state already lives, rather than adding App-level state.
- Used the existing CSS `scroll-behavior: smooth` with a native `scrollLeft` update, avoiding a new animation dependency.

## Files changed

- `app/src/components/ChatPanel.tsx`
- `app/src/styles/chat.css`
- `app/src/__tests__/ChatPanel.test.tsx`

## Verification

- `npm.cmd test -- --run src/__tests__/ChatPanel.test.tsx` - 1 file and 42 tests passed.
- `npm.cmd run typecheck` - remains blocked by pre-existing errors in `src/__tests__/App.test.tsx`, `src/__tests__/ExplorerPanel.test.tsx`, and `src/App.tsx`; no errors originate from this change.

## Blockers or next iteration

- None.
