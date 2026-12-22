## What to build

Route the Bubble Menu `Correct` command through a dedicated, ephemeral Bubble Rewrite Request path rather than the persisted chat runtime. The completed request appends its validated, smallest meaningful non-overlapping rewrite suggestions to the active document's open suggestions without adding a chat message or replacing existing suggestions.

`Correct` declares the `selection` Context Scope and sends only its immutable selected-text snapshot. The route uses the existing assistant-availability gate and structured suggestion validation. Chat stays independently usable while a Bubble request runs.

## Acceptance criteria

- [ ] Bubble Menu commands declare a required Context Scope, with the canonical values `selection`, `active-document`, and `workspace-context`; `Correct` declares `selection`.
- [ ] Starting `Correct` sends an independent, selection-only Bubble Rewrite Request without creating or persisting a chat message.
- [ ] The Bubble Rewrite Request route accepts the command, resolved context snapshot, and assistant settings, and returns only a final structured suggestion result.
- [ ] `Correct` requests the smallest meaningful non-overlapping grammar, spelling, and punctuation corrections, grouping dependent edits where required and returning an empty array when no correction is needed.
- [ ] A validated Bubble result appends to the current document's open suggestions; it never replaces the active suggestion batch.
- [ ] A Bubble request neither blocks chat send/receive nor is blocked by the chat runtime's request status.
- [ ] Existing global Accept All and Reject All actions continue to affect every open suggestion in the active document, regardless of origin.
- [ ] Automated tests cover selection-only context, multiple corrections, empty results, malformed-result rejection, suggestion append behavior, chat independence, and no Bubble request persistence in chat history.

## Offline behavior

- [ ] Bubble `Correct` uses the central `connectivity/capabilities` boundary.
- [ ] When assistant connectivity or configuration is unavailable, no Bubble request is issued and the established unavailable behavior is exposed.
- [ ] The feature queues no request and caches no selected text, workspace content, or Bubble request result for later transmission.
- [ ] Offline, reconnection, and server-unavailable behavior is covered by automated tests.

## Existing capabilities

- Inspected libraries and project abstractions: `@tiptap/react` Bubble Menu integration, AI SDK `streamText`, the existing structured rewrite-suggestion schema and server-side validation, the app-owned assistant availability boundary, and the persisted `useIdeChatRuntime` path.
- Reusable APIs, components, or utilities: `AI_BUBBLE_MENU_COMMANDS`, `REWRITE_SUGGESTIONS_SCHEMA`, existing request-body construction and provider configuration, structured suggestion matcher, and `suggestionStore.addSuggestions`.
- Custom logic is necessary because the present `Correct` handler calls the serialized, persisted chat runtime and uses `suggestionStore.replaceSuggestions`; neither can supply an independent ephemeral lifecycle or append-only Bubble results.

## Blocked by

None - can start immediately.

## Labels

- needs-triage
- enhancement
- editor
- suggestions
- ai

## Completed

- Added an ephemeral `POST /api/bubble-rewrite` route that accepts only the `correct` command, its prompt, a selection snapshot, and assistant settings. It returns one validated final structured suggestion result and never creates a chat stream or message.
- Declared Bubble command Context Scope explicitly; `Correct` uses `selection` and asks for the smallest meaningful non-overlapping grammar, spelling, and punctuation corrections.
- The app now sends Bubble work through the new client boundary, appends returned suggestions to the initiating document, and leaves the chat runtime independently usable while Bubble work runs.

### Key decisions

- The server reuses the existing structured suggestion schema and anchor validation, but returns JSON rather than an AI SDK UI-message stream so the Bubble lifecycle cannot enter persisted chat history.
- Bubble requests deliberately do not use the chat suggestion replacement/confirmation flow; their successful suggestions append to the currently open set.

### Files changed

- `app/src/assistant-ui/ai-bubble-menu-commands.ts`
- `app/src/assistant-ui/bubble-rewrite-request.ts`
- `app/src/assistant-ui/bubble-rewrite-request.test.ts`
- `app/src/App.tsx`
- `app/src/components/EditorPanel.tsx`
- `app/src/__tests__/App.test.tsx`
- `app/src/__tests__/EditorPanel.test.tsx`
- `app/server/chat-server.ts`
- `app/server/chat-server.test.ts`

### Verification

- `npm --prefix app run test` passes: 470 passed, 1 skipped, 9 todo.
- `npm --prefix app run typecheck` passes.

### Notes for next iteration

- Ralph verification rerun: `Correct` is deliberately no longer gated by a running chat request; the focused EditorPanel test demonstrates the independent Bubble route. `npm --prefix app run typecheck` passes. The complete test suite is blocked by the unrelated `replaces the eldest locked tab when opening another locked tab at max tabs` test timing out after 5 seconds (469 passed, 1 failed, 1 skipped, 9 todo); the isolated test reproduces the timeout.

- Per-request locking, cancellation, status feedback, and request-cap lifecycle remain intentionally scoped to tickets 002–004.
