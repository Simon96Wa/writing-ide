## What to build

Implement chat scroll behavior through a dedicated scroll state module that owns when auto-scroll should stay on, pause after user scrolling, and resume when the user returns to the bottom.

This slice should deliver the behavior from issue 038 through a more focused interface instead of expanding `App`-level effects.

## Priority

Medium

## Type

AFK

## Acceptance criteria

- [ ] Chat auto-scroll still follows new assistant output by default.
- [ ] If the user scrolls up while a response is streaming, auto-scroll pauses for that response.
- [ ] Auto-scroll resumes only when the user returns to the bottom.
- [ ] Scroll state is owned near the chat scroll container instead of by a global `App` effect.
- [ ] Tests cover the scroll state transitions without relying only on fragile `scrollIntoView` timing.

## Blocked by

None - can start immediately

## Context

This is the architectural follow-up to [issues/038-chat-auto-scroll-user-scroll.md](038-chat-auto-scroll-user-scroll.md). The current auto-scroll logic sits in `App`, while the scrollable DOM lives in `ChatPanel`, so adding the new behavior in place would spread scroll rules even further.

## Notes

- Keep DOM event wiring in the chat UI layer.
- Move the scroll decision rules behind a small interface centered on user intent and stream state.
