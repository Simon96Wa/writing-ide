# Create Chat Composer Slash Commands

## Parent

- #294 - [App-Wide Prompt Builder PRD](PRD.md).

## Type

AFK

## What to build

Let writers create, edit, and delete custom `/` commands for the Chat Composer. Each command has a unique name, task prompt, and result mode: Chat answer or Suggestions. Show configured commands when the writer types `/`; dispatch them through the existing Composer request preparation and Chat/Suggestions paths, allowing text after the command to supplement its saved prompt.

## Acceptance criteria

- [x] The Builder validates and auto-saves command names, prompts, modes, and stable IDs; duplicates, invalid names, and collisions with built-in `/edit` remain inactive with clear errors.
- [x] A Composer discovery list presents the built-in and saved commands when `/` is entered and supports choosing one without introducing a second text input or Chat state model.
- [x] A custom Chat-mode command sends its saved prompt plus following text as a normal Chat request; a Suggestions-mode command uses the fixed `rewrite-suggestions-v1` result path and server-owned target rules.
- [x] `/edit` retains its built-in name and Suggestions behavior. Unknown commands do not silently execute a configured command; custom commands do not run from the Markdown editor.
- [x] A message containing a selected slash command cannot be sent while no editable Document is active. Selecting the command immediately shows a corresponding warning in the Composer rather than waiting for a send attempt; ordinary Chat messages remain available.
- [x] Editing or deleting a saved command updates discovery and execution after auto-save and reload.
- [x] App integration coverage traces one saved command through discovery and execution in each mode; server-entry coverage checks response-mode/schema validation. Remove obsolete fixed-registry assumptions and dead tests.

## Offline behavior

- [x] Commands can be managed and discovered in the Builder/Composer offline.
- [x] Execution remains guarded by `connectivity/capabilities` and makes no silent request when unavailable.
- [x] No new Chat history cache is introduced for command discovery.

## Key decisions

- Extend the existing version 1 IndexedDB prompt configuration with stable custom command IDs and one draft-to-active auto-save path. Invalid drafts leave the last saved configuration active; existing records without commands resolve to an empty list.
- Keep `/edit` as the sole built-in parser case. Resolve custom commands only from the active configuration at Chat send time; the request preparation maps them onto the existing Chat or fixed Suggestions contract.
- Use the installed assistant-ui Composer TriggerPopover and Composer text store for discovery and selection. The list reads the same active configuration passed to the Chat request. No Markdown editor command path or Chat history cache was added.
- Reject unsupported response modes and Chat output schemas at the server entry. The server still owns Suggestions target validation.

## Files changed

- `app/src/settings/prompt-config.ts`, `app/src/settings/prompt-config-store.ts`, `app/src/components/PromptBuilder.tsx`: command model, validation, persistence, and Builder fields.
- `app/src/assistant-ui/suggestion-slash-commands.ts`, `app/src/assistant-ui/chat-runtime.tsx`, `app/src/App.tsx`: command resolution and request routing.
- `app/src/components/ChatPanel.tsx`, `app/src/styles/chat.css`: Composer discovery and selection.
- `app/server/chat-server.ts`: response contract validation.
- Focused tests in matching `*.test.ts` and `*.test.tsx` files for these owners.

## Verification and notes

- `npm.cmd --prefix app test -- --run src/__tests__/ChatPanel.test.tsx`: 52 tests passed; focused App wiring checks: 2 tests passed.
- `npm.cmd --prefix app run typecheck`: passed.
- `npm.cmd --prefix app run lint`: passed with 68 existing warnings and 0 errors.
- Slash-command selection now surfaces an immediate missing-document warning and keeps both button and keyboard submission disabled until an editable Document is active. Ordinary Chat messages remain available.
- No blockers. Offline management uses the existing local store, and the existing connectivity gate blocks execution.

## Existing capabilities

- Inspected libraries and project abstractions: `suggestion-slash-commands.ts`, `ChatPanel` Composer, `chat-runtime.tsx`, installed `@assistant-ui/react` 0.15.17 Composer/TriggerPopover APIs, and server `responseMode`/`outputSchema` validation.
- Reusable APIs, components, or utilities: current leading-slash parsing and send preparation, existing Chat and Suggestions modes, and active configuration from #295-#296. Inspect the installed public Composer API before implementing discovery; the available `unstable_useSlashCommandAdapter` is marked deprecated.
- Custom logic is necessary for writer-defined command registry validation and mapping to existing request modes, not for a parallel Composer or AI execution engine.

## Recommended LLM reasoning

- Model: GPT-6 Sol
- Reasoning effort: high

## Blocked by

- #296

## Labels

- needs-triage
- prompt-builder
- chat
- suggestions
