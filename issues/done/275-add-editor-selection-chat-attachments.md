# Add Editor Selection Chat Attachments

## Type

AFK

## What to build

Extend the existing Tiptap AI Bubble Menu with one Writingi action that adds the current selected text as an immutable pending chat attachment. The action opens the Chat panel and focuses its Composer. The attachment can be removed before sending and exposes its complete text through existing accessible tooltip behavior; it does not initiate a Bubble Rewrite Request or alter editor content.

## Acceptance criteria

- [x] A non-empty eligible editor selection exposes an “Add to chat” action in the existing AI Bubble Menu alongside the established rewrite actions.
- [x] Choosing the action captures the exact selection text immediately, creates one pending selected-text attachment, opens the Chat panel, and focuses the Composer.
- [x] The selection attachment has a compact visible preview while hover, keyboard focus, and accessible description expose its complete frozen text.
- [x] Removing the Composer attachment removes only that pending selected-text source and leaves editor text, selection-lock behavior, Bubble Rewrite Requests, and Suggestions unchanged.
- [x] The selected-text snapshot is persisted and rendered read-only with the user message after sending, is included in later selected-Branch requests, and remains independent of later editor edits or selection changes.
- [x] No second editor selection state, Bubble Menu instance, generic upload control, or parallel AI request path is introduced.
- [x] Focused Editor panel, Chat panel, and App integration tests cover action visibility, exact snapshot capture, panel focus, removal, tooltip accessibility, persistence, and ordinary Bubble Rewrite regression behavior.

## Offline behavior

- [x] Selecting text and adding/removing its pending attachment is local and sends no request.
- [x] Assistant availability continues to gate sending and existing Bubble Rewrite controls; offline selection attachment interaction does not claim an AI request occurred.
- [x] Tests cover offline Composer availability without weakening existing editor interaction tests.

## Existing capabilities

- Inspected libraries and project abstractions: Tiptap React `BubbleMenu`, existing AI Bubble Menu selection guards and commands, Chat-panel focus token, global tooltip layer, and the core attachment path from #273.
- Reusable APIs, components, or utilities: existing editor selection extraction, Bubble Menu placement/dismissal, Chat panel opening/focus handling, and Composer attachment rendering.
- Custom logic is necessary only for the Writingi “Add to chat” command and its source descriptor; Tiptap continues to own selection and Bubble Menu lifecycle, while assistant-ui continues to own Composer attachment lifecycle and removal.

## Recommended LLM reasoning

- Model: gpt-6-sol
- Reasoning effort: high

## Blocked by

- #273 - Establish Snapshotted Active-Document Chat Attachments

## Labels

- needs-triage
- editor
- chat
- attachments

## Implementation summary

- Added an offline-capable `Add to chat` action to the existing Tiptap AI Bubble Menu. It reads the current ProseMirror selection synchronously and does not enter the Bubble Rewrite Request or Locked Range flow.
- Added a typed `editor-selection` source to the existing immutable Writingi attachment snapshot path and app-owned pending manifest.
- Reused the workspace panel controller and Composer focus token to reveal Chat and focus the existing assistant-ui Composer after capture.
- Rendered selected-text attachments as compact pending and historic previews with the complete frozen text available through the global tooltip behavior and an accessible description.
- Kept send persistence, IndexedDB history, edited-Branch inheritance, attachment budgets, server request formatting, and removal on the existing generic attachment seams.

## Key decisions

- `EditorPanel` owns exact current-selection extraction because it already owns the Tiptap Bubble Menu and selection eligibility; no App-level duplicate selection state was added for attachment capture.
- `App` adds one already-ready snapshot to the established global pending manifest. assistant-ui continues to own Composer add/remove/send behavior through its external attachment primitives.
- Selected text is identified by its originating Document but remains an immutable text snapshot. Later editor edits or selection changes cannot alter the attachment body.
- The local action stays enabled when assistant services are unavailable; existing connectivity gates continue to control Correct and Composer sending.

## Files changed

- `app/src/components/EditorPanel.tsx` and `app/src/App.tsx` for Bubble Menu capture, manifest composition, Chat reveal, and Composer focus.
- `app/src/utils/chat-attachments.ts` for the typed selected-text source and immutable snapshot factory.
- `app/src/components/ChatPanel.tsx` and `app/src/styles/chat.css` for compact pending/history previews and accessible full-text descriptions.
- Focused tests in `app/src/__tests__/EditorPanel.test.tsx`, `app/src/__tests__/ChatPanel.test.tsx`, `app/src/__tests__/App.test.tsx`, `app/src/utils/chat-attachments.test.ts`, `app/src/assistant-ui/chat-runtime.test.ts`, `app/src/assistant-ui/indexeddb-thread-adapter.test.ts`, and `app/server/chat-request.test.ts`.

## Verification

- `npm.cmd --prefix app run test` - 52 files and 592 tests passed.
- `npm.cmd --prefix app run typecheck` - passed.
- `npm.cmd --prefix app run lint` - passed with 0 errors and the repository's configured 75-warning allowance.

## Blockers or next iteration

- None.
