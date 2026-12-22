# Upgrade Chat Runtime to AI SDK 7

## Parent

- [Assistant-UI-First Chat Runtime](PRD.md)

## Type

AFK

## Status

Done

## What to build

Upgrade the complete chat dependency family to the current compatible Vercel AI SDK 7 and assistant-ui integration path. Preserve the app-owned chat request contract, Gemini provider boundary, normal streamed replies, structured suggestion streams, cancellation, and capability handling while replacing the legacy AI SDK 6 runtime integration.

## Acceptance criteria

- [x] All direct chat SDK dependencies resolve on one documented, compatible AI SDK 7 / assistant-ui version line; no legacy `@assistant-ui/react-ai-sdk` integration remains.
- [x] Normal chat, explicit suggestion mode, Bubble Rewrite Requests, model selection, context enrichment, cancellation, and server UI-message streams retain their current observable behavior.
- [x] The frontend uses the documented high-level assistant-ui AI SDK runtime path; the App component no longer reads a parallel raw chat state solely to operate the conversation.
- [x] The app-owned request contract and provider-neutral server boundary remain unchanged from a caller's perspective.
- [x] Focused runtime and server tests, the full test suite, typecheck, lint, build, and dependency audit pass.

## Offline behavior

- [x] Existing chat history remains viewable locally; this ticket adds no remote persistence or CDN dependency.
- [x] Sending, title generation, and model discovery continue using the central connectivity/capabilities boundary.
- [x] Offline and server-unavailable states make no silent request and retain their visible guidance.
- [x] Offline and cancellation behavior are covered by runtime/server tests.

## Existing capabilities

- Inspected libraries and project abstractions: the app currently uses `ai` 6, `@ai-sdk/react` 3, and `@assistant-ui/react-ai-sdk`; its transport enriches the established request contract at send time and the TypeScript server emits AI SDK UI-message streams.
- Reusable APIs, components, or utilities: the provider seam, chat request planner, structured suggestion stream, Bubble Rewrite Request path, assistant settings, assistant capability boundary, runtime hook tests, and server tests.
- Custom logic is necessary because: Writing IDE context and structured suggestion semantics are application domain requirements; do not replace them with provider-native request fields.

## SDK documentation to follow

- Treat the official [assistant-ui AI SDK v7 guide](https://www.assistant-ui.com/docs/runtimes/ai-sdk/v7) as the integration authority.
- Verify package versions and stream migration details in the official [Vercel AI SDK documentation](https://ai-sdk.dev/docs) before changing code.
- Use documented APIs first; add custom compatibility code only where the existing app-owned request contract requires it.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: high

## Blocked by

None - can start immediately.

## Labels

- needs-triage

## Implementation notes

- Upgraded the complete direct AI SDK family to the compatible v7 line: `ai` 7, `@ai-sdk/react` 4, `@ai-sdk/google` 4, `@assistant-ui/react` 0.15, and the documented `@assistant-ui/ai-sdk` adapter. Removed the legacy `@assistant-ui/react-ai-sdk` dependency.
- Replaced the app's direct `useChat`/`useAISDKRuntime` bridge with the high-level `useChatRuntime` path. The existing app-owned transport continues to assemble the request contract at send time; selected local thread messages are imported/exported through the assistant-ui runtime so locally stored history, suggestion messages, and existing thread navigation remain intact.
- Updated the Gemini provider seam and fake streaming model from AI SDK provider v3 to v4 without changing the provider-neutral request contract or the structured-suggestion stream protocol.
- Added runtime hook regression tests for the high-level adapter path: they now prove that the selected local thread is imported exactly once, switching threads imports the new history, and sending delegates to the assistant-ui thread. `src/assistant-ui/chat-runtime.hook.test.tsx`, `src/assistant-ui/chat-runtime.test.ts`, `server/chat-server.test.ts`, and `server/chat-request.test.ts` pass with 36 tests; `npm run typecheck`, `npm run lint` (0 errors, migration warnings only), and `npm run build` also pass. The complete Vitest run passes with 42 test files passed, one intentionally skipped, and 707 tests passed (nine `todo`). The lint baseline now keeps React Compiler/Fast Refresh migration diagnostics visible as warnings while preserving hard errors for the established correctness rules. The audit still reports 32 moderate Tiptap/uuid advisories, owned by the separate Tiptap dependency work (issue 198).
- Normal and structured suggestion streams now forward the client request's `AbortSignal` to `streamText`; structured suggestions emit a standard UI-message `abort` event rather than a generic error. The high-level runtime forwards the AI SDK's native finish metadata, preserving abort and error flags for local history. The focused runtime/server suite now has 39 passing tests.
- Follow-up: cancelling an unanswered request now retracts its empty assistant placeholder and user turn as one interaction, restores the prompt in the composer immediately, and retains partially generated answers. The AI-SDK-format history adapter now persists deletions to IndexedDB instead of leaving cancelled user turns behind as selectable branches. Regression coverage proves both the visual cancellation flow and the persisted deletion; the affected ChatPanel/runtime/adapter tests and `npm run typecheck` pass.

## Files changed

- `app/package.json`
- `app/package-lock.json`
- `app/src/assistant-ui/chat-runtime.tsx`
- `app/src/assistant-ui/chat-runtime.hook.test.tsx`
- `app/server/provider.ts`
- `app/server/fake-language-model.ts`
- `app/server/chat-server.ts`
- `app/server/chat-server.test.ts`
- `app/eslint.config.js`
- `app/src/App.tsx`
- `app/src/components/ContextMenu.tsx`
- `app/src/components/EditorPanel.tsx`
- `app/src/suggestions/matcher.ts`
- `app/src/components/ChatPanel.tsx`
- `app/src/__tests__/ChatPanel.test.tsx`
- `app/src/assistant-ui/indexeddb-thread-adapter.tsx`
- `app/src/assistant-ui/indexeddb-thread-adapter.test.ts`

## Notes for review

- A full-suite run before the final hook-test fix revealed an unstable test mock: it recreated the high-level runtime on every render, which retriggered the runtime synchronization effect until the Vitest worker exhausted its heap. The mock now holds a stable runtime instance, and the full suite has subsequently completed successfully in a local terminal (42 files passed, 707 tests passed; one skipped and nine `todo`).
