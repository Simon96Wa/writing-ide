# Add Standard Session Lifecycle and Titles

## Parent

- [Assistant-UI-First Chat Runtime](PRD.md)

## Type

AFK

## What to build

Add assistant-ui-standard session management to the IndexedDB-backed chat: generated titles, rename, archive, restore, and intentionally confirmed permanent deletion. The visible overview must separate active and archived sessions while retaining the current Writing IDE panel presentation.

## Acceptance criteria

- [x] The first real user prompt initializes a session and receives an assistant-ui-compatible generated title without blocking normal conversation if generation fails.
- [x] Users can rename, archive, restore, and permanently delete sessions through documented thread-list actions.
- [x] Active and archived session views are distinguishable, persist over reload, and preserve the correct thread identity.
- [x] Permanent deletion requires the established deliberate confirmation interaction and removes only the targeted IndexedDB records.
- [x] Session lifecycle, title failure, archive/restore, deletion confirmation, reload, accessibility, and offline-read tests pass.

## Offline behavior

- [x] Existing regular and archived sessions remain available offline.
- [x] Title generation uses the central assistant capability gate and does not create a hidden request when unavailable.
- [x] Rename, archive, restore, and delete are local IndexedDB operations and require no server.
- [x] Offline title-generation failure leaves a usable fallback title and is covered by tests.

## Existing capabilities

- Inspected libraries and project abstractions: the current overview can create/select/delete local sessions and the server already owns selected-model/provider behavior.
- Reusable APIs, components, or utilities: the IndexedDB thread adapter from Issue 213, the existing delete confirmation presentation, assistant settings/model catalog, capability gate, and server stream boundary.
- Custom logic is necessary because: the Writing IDE keeps its existing confirmation presentation, but title generation and thread lifecycle must use assistant-ui adapter/action contracts.

## SDK documentation to follow

- Follow the [assistant-ui threads guide](https://www.assistant-ui.com/docs/runtimes/concepts/threads) for thread lifecycle and title generation.
- Follow the [assistant-ui persistence adapter reference](https://www.assistant-ui.com/docs/api-reference/adapters/persistence) for rename/archive/delete metadata behavior.
- Verify the current AI SDK server stream/title-generation APIs in the [Vercel AI SDK documentation](https://ai-sdk.dev/docs) before extending the server.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: high

## Blocked by

- [212 Upgrade Chat Runtime to AI SDK 7](212-upgrade-chat-runtime-to-ai-sdk-7.md)
- [213 Persist Assistant-UI Threads in IndexedDB](213-persist-assistant-ui-threads-in-indexeddb.md)

## Labels

- needs-triage

## Implementation review — 2026-09-04

### Key decisions

- Use the stable assistant-ui `RemoteThreadListAdapter` reference and its documented lifecycle actions; session metadata and message history remain in IndexedDB.
- Keep title generation capability-gated before issuing a request. Any unavailable, rejected, or failed title request retains the local `New chat` fallback without blocking the conversation.
- Preserve the existing deliberate delete-confirmation presentation while routing the confirmed action through the adapter's permanent-delete contract.

### Files changed

- `app/src/assistant-ui/indexeddb-thread-adapter.tsx`
- `app/src/assistant-ui/indexeddb-thread-adapter.test.ts`
- `app/src/App.tsx`
- `app/src/components/ChatPanel.tsx`
- `app/src/__tests__/ChatPanel.test.tsx`
- `app/src/styles/chat.css`
- `app/server/chat-request.ts`
- `app/server/chat-server.ts`
- `app/server/chat-server.test.ts`

### Verification

- Added regression coverage for a rejected title HTTP request retaining its fallback title.
- Extended reload coverage to preserve an archived session's status and identity.
- `npm.cmd test` and `npm.cmd run typecheck` pass.

### Notes

- No blockers. Ready for review.

### Follow-up correction — 2026-09-05

- Corrected the archived-session overview path. The IndexedDB `RemoteThreadListAdapter` already persisted and restored `status: 'archived'` through its documented `archive` and `unarchive` methods, but App-derived panel summaries only iterated Assistant UI's regular `threadIds` list. Assistant UI exposes archived items separately as `archivedThreadIds`; the synchronization now includes both lists and preserves the SDK-provided item status.
- Updated the overview to label regular sessions as `THREADS` and to show `ARCHIVED` only when archived items exist. The archived group is collapsed initially and uses the Explorer-style disclosure icon.
- Added regression coverage proving archived SDK thread IDs reach the chat panel with the archived status, and that the collapsed archive group expands to reveal its sessions.
- Verification: `npm.cmd test -- --run src/__tests__/App.chat-persistence.test.tsx src/__tests__/ChatPanel.test.tsx` (44 passed) and `npm.cmd run typecheck` passed.
