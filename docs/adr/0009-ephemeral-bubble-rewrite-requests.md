# Bubble rewrite requests are ephemeral and independent of chat threads

Bubble-Menu rewrite commands use a dedicated app-owned request path instead of the persisted chat runtime. Each selected-text snapshot has its own abortable lifecycle and in-memory editor state, which permits parallel requests, per-request cancellation, and range-local editor protection without blocking chat.

The resulting suggestions remain volatile and belong only to their editor document; closing that tab aborts its pending requests, and reloads do not restore them. Reusing the chat-thread path would preserve request history, but its single stream and replacement-style suggestion batch cannot provide the required independent behavior.
