## What to build

Add cancel support for long-running chats and a polling fallback when SSE is unavailable. Cancels should stop server work and discard partial responses.

## Acceptance criteria

- [ ] User can cancel an in-flight response and server stops streaming.
- [ ] Partial responses are discarded on cancel.
- [ ] If SSE is unsupported, polling delivers the same unified message format.

## Blocked by

- [issues/done/003-chat-gemini-sse-unified-stream.md](done/003-chat-gemini-sse-unified-stream.md)

