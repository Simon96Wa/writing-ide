# Chat: Disable auto-scroll after user scrolls up

## Problem

When the chat is generating a response, it always auto-scrolls to the bottom. This is annoying when the user wants to read previous content while the response is still generating.

## Solution

1. **Auto-scroll stops** when the user scrolls up manually (e.g., to read previous content)
2. **Auto-scroll resumes** only when the user actively scrolls back to the bottom

For each message, auto-scroll is either enabled or disabled based on user scroll behavior.

## Acceptance criteria

- [ ] While generating a response, chat auto-scrolls to bottom (current behavior)
- [ ] If user scrolls up manually, auto-scroll stops for that message
- [ ] Auto-scroll is re-enabled only when user actively scrolls back to the bottom

## Technical approach

1. Track scroll position to detect when user scrolls up vs. down
2. Use a flag `autoScrollEnabled` per message
3. On new assistant message start → set `autoScrollEnabled = true`
4. On user scroll up (while message is generating) → set `autoScrollEnabled = false`
5. On user scroll to bottom → set `autoScrollEnabled = true`

## Dependencies

- Chat component with streaming response handling