# Configure the Built-In /edit and Correct Prompts

## Parent

- #294 - [App-Wide Prompt Builder PRD](PRD.md).

## Type

AFK

## What to build

Add separate prompt fields for the built-in `/edit` Chat Composer command and `Correct` Bubble-Menu action. Both use the resolved configuration from #295. Only their task prompts are editable: their stable IDs, names, execution modes, and existing Suggestions paths stay fixed. Changing either prompt must affect the next invocation, including `Correct` invoked through Issue 292's keyboard shortcut.

## Acceptance criteria

- [x] The Builder shows and auto-saves independent `/edit` and `Correct` task prompts and their shipped defaults; saved values return after reload.
- [x] `/edit` continues to produce Suggestions through the existing Chat Composer request path with `rewrite-suggestions-v1` and a server-owned output schema.
- [x] `Correct` continues to use the existing ephemeral Bubble Rewrite Request and Suggestion review path, with its current label and eligibility rules.
- [x] The current saved `Correct` prompt is used by both the Bubble Menu and the Issue 292 shortcut when that shortcut is present; no second shortcut path is added.
- [x] Writer text fully replaces each task instruction, while server-owned target selection, anchoring, response validation, and provider mapping remain authoritative.
- [x] App integration coverage demonstrates saved prompt use for `/edit` and `Correct`; server-entry coverage checks the fixed Suggestions contract. Remove obsolete hard-coded prompt copies and their dead tests.

## Offline behavior

- [x] Both prompts remain editable and persist locally while offline.
- [x] `/edit` and `Correct` honor `connectivity/capabilities` and do not issue silent unavailable requests.
- [x] Reconnection resumes the normal existing command paths with the saved prompts.

## Existing capabilities

- Inspected libraries and project abstractions: `suggestion-slash-commands.ts`, `chat-runtime.tsx`, `ai-bubble-menu-commands.ts`, `bubble-rewrite-request.ts`, `EditorPanel`, server Suggestions schema, ADR 0009, and Issue 292.
- Reusable APIs, components, or utilities: built-in command dispatch, selection snapshots, fixed `responseMode`/`outputSchema`, locked ranges, and Suggestion review.
- Custom logic is necessary only to resolve task prompts from the active configuration at invocation time; command identity and Suggestions mechanics already exist.

## Recommended LLM reasoning

- Model: GPT-6 Sol
- Reasoning effort: medium

## Blocked by

- #295

## Labels

- needs-triage
- prompt-builder
- suggestions
- bubble-menu

## Implementation

- Added separate `/edit` and `Correct` fields to the Prompt Builder's existing debounced IndexedDB configuration store. Existing Chat-only records resolve the new fields to shipped defaults without losing their saved Chat prompt.
- `/edit` uses the saved task prompt with any one-time Composer text appended, then follows the existing fixed Suggestions request contract. `Correct` resolves the saved prompt at request time through the existing Bubble callback shared by its menu button and keyboard shortcut.
- Invalid drafts leave the last persisted configuration active. The app hydrates configuration before a Bubble request, including when the Builder has not been opened since reload.

## Key decisions

- Kept built-in command IDs, names, modes, eligibility, target selection, Suggestion validation, and server-owned output schema unchanged. The shared default configuration is the only source for the shipped task prompt text.
- Extended the version 1 configuration compatibly: older saved records gain the new default fields when read, and the next save writes the complete snapshot.
- Reused existing server-entry tests for the fixed Suggestions schema and Bubble request contract; added focused store, request-preparation, and app integration coverage for the new prompt behavior.

## Files changed

- `app/src/settings/prompt-config.ts`, `app/src/settings/prompt-config-store.ts`, `app/src/settings/prompt-config-store.test.ts`
- `app/src/components/PromptBuilder.tsx`, `app/src/assistant-ui/ai-bubble-menu-commands.ts`, `app/src/assistant-ui/suggestion-slash-commands.ts`, `app/src/assistant-ui/suggestion-slash-commands.test.ts`
- `app/src/assistant-ui/chat-runtime.tsx`, `app/src/assistant-ui/chat-runtime.test.ts`, `app/src/App.tsx`, `app/src/__tests__/App.test.tsx`

## Verification and next iteration

- `npm --prefix app run test`: 644 passed; `npm --prefix app run typecheck`: passed; `npm --prefix app run lint`: passed with the existing 68 warnings.
- No blockers. Issues #298 and #301 can consume the configured built-in prompts and existing command paths.
