# Chat uses an app-owned, provider-neutral request contract

The frontend calls `POST /api/chat` with `messages`, contextual documents, assistant settings, `responseMode`, and an optional app-owned `outputSchema`. Provider-specific APIs, prompt mapping, model construction, and stream details remain inside the TypeScript chat server.

This keeps the UI stable while preserving a narrow provider seam in `app/server/provider.ts`. It costs a small mapping layer, but avoids leaking Gemini or AI-SDK request formats into persisted frontend behavior. The request boundary is exercised by [server tests](../../app/server/chat-server.test.ts) and [transport tests](../../app/src/assistant-ui/chat-runtime.test.ts).
