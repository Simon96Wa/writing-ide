# Open Prompt Builder and Auto-Save the Chat System Prompt

## Parent

- #294 - [App-Wide Prompt Builder PRD](PRD.md).

## Type

AFK

## What to build

Add a Prompt Builder entry to the left menu that opens or focuses a virtual Editor tab. Show a Markdown-styled configuration page with a fully editable Chat system prompt and the shipped default. Persist valid edits app-wide in IndexedDB after a short pause, display pending/saved/error status, and use the last successfully persisted prompt for each new Chat request. This slice establishes the versioned configuration contract and resolved active snapshot that later slices extend.

## Acceptance criteria

- [x] The left-menu entry opens or focuses one Prompt Builder tab; the page uses headings and explanatory text around real form controls.
- [x] The tab is independent of workspace Documents: it does not dirty or save a file, enter attachment capture, become active Document context, or alter PDF/editor content.
- [x] A single shared default configuration supplies the initial Chat system prompt; a full replacement is allowed and survives app reload through app-wide IndexedDB storage.
- [x] A valid draft auto-saves with visible pending, saved, and failed states. Invalid drafts and failed writes leave the last persisted active snapshot in force; a retry is possible and older writes cannot overwrite newer ones.
- [x] Each new Chat request captures one active configuration snapshot and sends its Chat system prompt through the existing app-owned request contract. The server validates and uses it; an in-flight request is unaffected by later edits.
- [x] Existing assistant-availability gates still prevent offline AI calls, while the Builder remains editable and persists offline.
- [x] An application integration test covers open, edit, auto-save, request use, and reload; a focused server-entry test covers the prompt contract. Retire the static startup Chat prompt path and obsolete tests made redundant by this change.

## Offline behavior

- [x] The Builder opens, validates, and auto-saves locally without network connectivity or a server.
- [x] Chat requests continue through `connectivity/capabilities`; unavailable states cause no silent request or extra workspace-data cache.
- [x] Existing offline and reconnection behavior remains covered at the app integration seam.

## Existing capabilities

- Inspected libraries and project abstractions: App tab orchestration and debounced Document auto-save, `OpenTab`, IndexedDB thread adapter and workspace DB patterns, app settings subscriptions, app-owned Chat request contract, AI SDK `streamText`, and `connectivity/capabilities`.
- Reusable APIs, components, or utilities: left `MenuBar`, `App` tab composition, existing Chat runtime request preparation, IndexedDB transaction patterns, and existing integration fixtures.
- Custom logic is necessary because the Builder is an app-wide virtual configuration tab and browser IndexedDB cannot be read by the server. Reuse the existing tab and request seams without routing configuration through workspace Document saving or creating a second Chat runtime.

## Recommended LLM reasoning

- Model: GPT-6 Sol
- Reasoning effort: high

## Blocked by

None - can start immediately.

## Labels

- needs-triage
- prompt-builder
- chat
- persistence


## Implementation

- Added a locked virtual Prompt Builder tab opened from the left menu. It renders a Markdown-style form and is excluded from workspace tab persistence, active Document context, attachment capture, and file saves.
- Moved the shipped Chat prompt into one versioned shared default configuration. A browser-wide IndexedDB record stores validated replacements; the active snapshot changes only after a successful transaction. Debounced writes are serialized, and the form shows pending, saved, invalid, and failed states with retry.
- Each new Chat request awaits configuration hydration and captures the persisted system prompt in its request body. The server validates supplied prompt text and passes it to the existing AI SDK Chat stream. Suggestions retain their server-owned technical instructions.
- Existing assistant capability gates remain in place. The Builder and IndexedDB store work offline.

## Key decisions

- Extended the existing `OpenTab` and `EditorPanel` tab flow with a `prompt-builder` kind, while filtering that kind from workspace persistence and Document context.
- Kept the editable draft and persisted active configuration in one small external store. Ordered IndexedDB transactions prevent an older write from replacing a newer one.
- Preserved the shared shipped default for requests from older clients that omit `systemPrompt`; a supplied empty or invalid prompt is rejected.

## Files changed

- `app/src/App.tsx`, `app/src/components/MenuBar.tsx`, `app/src/components/EditorPanel.tsx`, `app/src/components/PromptBuilder.tsx`, `app/src/types/editor.ts`, `app/src/styles/editor.css`
- `app/src/settings/prompt-config.ts`, `app/src/settings/prompt-config-store.ts`, `app/server/chat-request.ts`, `app/server/chat-server.ts`; retired `app/server/system_prompt.txt`
- `app/src/__tests__/App.test.tsx`, `app/src/__tests__/EditorPanel.test.tsx`, `app/src/settings/prompt-config-store.test.ts`, `app/server/chat-server.test.ts`

## Verification and next iteration

- `npm --prefix app run test`: 641 passed; `npm --prefix app run typecheck`: passed; `npm --prefix app run lint`: passed within the existing 68-warning budget.
- No blockers. Issue #296 can extend the versioned configuration with the built-in task prompts.
