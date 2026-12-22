# Create Selection-Scoped Bubble Edit Actions

## Parent

- #294 - [App-Wide Prompt Builder PRD](PRD.md).

## Type

AFK

## What to build

Let writers create, edit, and delete custom Bubble-Menu actions with a visible name, task prompt, and `Edit text` mode. Persist them in the app-wide configuration and show them for eligible Markdown-editor selections. Invoking one sends only the selection through the existing ephemeral Bubble Rewrite Request and produces reviewable Suggestions; it never directly changes the Document.

## Acceptance criteria

- [x] The Builder manages custom `Edit text` actions with stable unique IDs, required names and prompts, validation errors, auto-save status, and reload persistence.
- [x] Saved actions appear in the Markdown Bubble Menu for the same eligible selections as `Correct`; changes and deletion update the menu without stale entries.
- [x] Invoking a custom action uses the selected range snapshot and existing locked/reserved range, open-Suggestion, assistant-availability, request-capacity, cancellation, and Suggestion review rules.
- [x] The server accepts an app-owned configured Bubble rewrite command while keeping the fixed `rewrite-suggestions-v1` output contract, target isolation, and server-side request validation.
- [x] `Edit text` actions do not appear as PDF rewrite controls and do not directly replace text.
- [x] An app integration test covers create, auto-save, invoke, and Suggestion review; a server-entry test checks configured command acceptance and invalid request rejection. Remove superseded hard-coded list assumptions and dead tests.

## Offline behavior

- [x] Custom actions can be edited and saved offline.
- [x] Action invocation uses the existing `connectivity/capabilities` gate and makes no silent offline request.
- [x] The menu remains usable for non-AI interactions when the server is unavailable.

## Existing capabilities

- Inspected libraries and project abstractions: Tiptap BubbleMenu, `EditorPanel` selection eligibility and locked ranges, `AI_BUBBLE_MENU_COMMANDS`, `bubble-rewrite-request.ts`, server Bubble request parsing, and ADR 0009.
- Reusable APIs, components, or utilities: the `Correct` Bubble Rewrite Request lifecycle and Suggestion review, plus the active configuration from #295-#296.
- Custom logic is necessary to render writer-defined command metadata and validate its prompt/ID; selection and rewrite behavior should remain in the established Bubble path.

## Recommended LLM reasoning

- Model: GPT-6 Sol
- Reasoning effort: high

## Blocked by

- #296

## Labels

- needs-triage
- prompt-builder
- bubble-menu
- suggestions

## Implementation

- Added custom `Edit text` actions to the existing version 1 app-wide prompt configuration and IndexedDB auto-save store. Incomplete or duplicate action drafts show validation errors and leave the last saved configuration active.
- The Prompt Builder creates, edits, and deletes actions. Saved actions flow into the Markdown Bubble Menu and invoke the existing Bubble Rewrite Request and Suggestion review lifecycle.
- The server accepts the app-owned `custom:<UUID>` command identity, validates the selected text and nonempty task prompt, and retains its fixed Suggestions schema and selected-text target.

## Key decisions

- Reused the built-in `Correct` menu eligibility, selection snapshot, locked/reserved range, request capacity, cancellation, and Suggestion review path. Custom actions only supply a stable ID, label, and task prompt.
- Reused the existing configuration write queue and active snapshot. The app resolves the current saved action at invocation so a removed or edited action cannot run from stale menu data.
- Kept custom actions in the Markdown editor; the PDF selection menu has no rewrite action.

## Files changed

- `app/src/settings/prompt-config.ts`, `app/src/settings/prompt-config-store.ts`, `app/src/settings/prompt-config-store.test.ts`
- `app/src/components/PromptBuilder.tsx`, `app/src/components/EditorPanel.tsx`, `app/src/styles/editor.css`
- `app/src/assistant-ui/ai-bubble-menu-commands.ts`, `app/src/App.tsx`, `app/src/__tests__/App.test.tsx`, `app/src/__tests__/EditorPanel.test.tsx`
- `app/server/chat-server.ts`, `app/server/chat-server.test.ts`

## Verification and next iteration

- `npm --prefix app run test`: 655 passed; `npm --prefix app run typecheck`: passed; `npm --prefix app run lint`: passed with the existing 68 warnings.
- No blockers. Issue #299 can extend the same action record with `Send to chat` mode.
