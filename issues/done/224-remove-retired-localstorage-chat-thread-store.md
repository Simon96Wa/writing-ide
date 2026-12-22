# Remove Retired LocalStorage Chat Thread Store

## Parent

- [Assistant-UI-First Chat Runtime](PRD.md)

## Type

AFK

## What to build

Remove the obsolete localStorage-backed chat thread store and its staging tests now that the IndexedDB-backed assistant-ui adapter is the only production chat persistence path. Remove the old store implementation, its unit tests, App-test imports/reset calls, and the outdated Issue-066 chat-thread TODOs.

Preserve the explicit regression that confirms legacy localStorage chat records are never read, migrated, rewritten, or deleted. This cleanup changes application code only; it must not remove users' pre-existing browser storage keys or introduce a migration.

## Acceptance criteria

- [ ] `src/assistant-ui/thread-store.ts` and its dedicated test file are removed.
- [ ] `App.test.tsx` no longer imports, resets, or asserts against `chatThreadStore`, and obsolete Issue-066 localStorage-thread TODOs are removed.
- [ ] The retired `ai-writing-ide:chat-threads` and `ai-writing-ide:active-chat-thread-id` keys have no production reader or writer.
- [ ] The current IndexedDB adapter, Chat Panel, and persistence-seam tests remain the authority for creating, selecting, restoring, branching, and deleting sessions.
- [ ] The regression that seeds legacy localStorage records proves that the active chat path neither migrates nor modifies them.
- [ ] Focused test suites, typecheck, lint, build, and the full test suite pass after removal.

## Offline behavior

- [ ] IndexedDB-backed chats continue to be readable offline after the cleanup.
- [ ] Legacy localStorage records remain untouched whether the app is online or offline.
- [ ] The cleanup creates no server request, cache migration, or storage deletion.
- [ ] Offline startup and unavailable IndexedDB behavior remain covered by existing chat-persistence tests.

## Existing capabilities

- Inspected libraries and project abstractions: `IndexedDbThreadRepository`, `createIndexedDbThreadAdapter`, and `useIdeChatRuntime` are the active local-first chat persistence path; the former `ChatThreadStore` is imported only by legacy tests.
- Reusable APIs, components, or utilities: `App.chat-persistence.test.tsx` already verifies non-migration of legacy keys, while the IndexedDB adapter and Chat Panel tests cover current behavior.
- Custom logic is not necessary: this ticket removes an unused alternate persistence model rather than replacing it.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: high

## Blocked by

None - can start immediately.

## Labels

- needs-triage

## Implementation update (2026-09-07)

### Completed work

- Removed the retired localStorage-backed `thread-store` implementation, its unit suite, and its Issue-066 contract-staging suite.
- Removed `chatThreadStore` imports, resets, assertions, and the obsolete Issue-066 TODO group from `App.test.tsx`.
- Strengthened the existing application persistence seam: seeded legacy thread records are asserted to receive no `getItem`, `setItem`, or `removeItem` access while the active chat runtime renders, and their values remain intact.

### Key decisions

- Kept the legacy storage-key regression at the application boundary rather than replacing it with a structural source-code assertion.
- Did not migrate, delete, or otherwise touch existing browser localStorage values; the IndexedDB adapter remains the sole chat persistence path.

### Files changed

- Deleted `app/src/assistant-ui/thread-store.ts`
- Deleted `app/src/assistant-ui/thread-store.test.ts`
- Deleted `app/src/__tests__/threadStore.contract.test.ts`
- Updated `app/src/__tests__/App.test.tsx`
- Updated `app/src/__tests__/App.chat-persistence.test.tsx`

### Verification and known suite failure

- Passed: focused legacy-storage regression (`npm.cmd exec vitest -- run src/__tests__/App.chat-persistence.test.tsx --maxWorkers=1 --reporter=verbose --testNamePattern="does not read or rewrite legacy localStorage thread records"`), `npm.cmd run typecheck`, `npm.cmd run lint`, and `npm.cmd run build`.
- The required full `npm.cmd run test` remains failing outside this ticket. Reproduction: `npm.cmd exec vitest -- run src/__tests__/App.test.tsx --maxWorkers=1 --reporter=verbose --testNamePattern="persists and displays the workspace root name after folder selection"`; it fails at `App.test.tsx:1357` because the `Open directory` control is absent. This failure is unrelated to the Issue-224 diff, which removes only the retired store and legacy tests; the active worktree also contains independent `App.tsx`, ChatPanel, chat-runtime, and styling changes. The issue was moved to review with explicit authorization; re-run the full suite after those changes are resolved.
