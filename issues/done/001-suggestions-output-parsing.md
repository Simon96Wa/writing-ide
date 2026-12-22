## Parent

[ADR 0003: Safe anchored rewrite suggestions](../../docs/adr/0003-safe-anchored-rewrite-suggestions.md)

## What to build

Add the suggestion output pipeline: detect rewrite intent, prompt the LLM to return a `<suggestions>` block, parse it client-side, and store the results while showing a short chat status.

## Acceptance criteria

- [x] Rewrite-intent prompts return a response with a `<suggestions>` block and short reasoning text
- [x] Client extracts the JSON array from `<suggestions>` and ignores the reasoning text for parsing
- [x] Parsed suggestions are stored in the suggestion store and the chat shows a short "X Vorschlaege generiert" status
- [x] The response still appears as a normal assistant message in the chat panel

## Implementation notes

- Added rewrite-intent detection on the server with configurable keyword mapping via `AI_WRITING_IDE_REWRITE_KEYWORDS` and umlaut normalization.
- Appended a rewrite instruction prompt when intent is detected so the model returns reasoning plus `<suggestions>` JSON.
- Client parses `<suggestions>` blocks, stores parsed suggestions in an in-memory store, and hides the block in chat while appending a short status line.

## Files changed

- server/app/main.py
- app/src/suggestions/types.ts
- app/src/suggestions/parser.ts
- app/src/suggestions/store.ts
- app/src/utils/chat-messages.ts
- app/src/components/ChatPanel.tsx
- app/src/App.tsx
- app/src/__tests__/suggestions.test.ts
- app/src/__tests__/ChatPanel.test.tsx

## Tests

- `npm run test`
- `npm run typecheck`

## Blockers

None

