## What to build

Add an optional AI Bubble Menu to the TipTap editor. When the locally persisted AI Features toolbar toggle is enabled, selecting editable text shows a contextual menu. Its first centrally configured command, `Correct`, submits the selection through the existing structured rewrite-suggestion flow.

`Correct` must instruct the model to correct grammar, spelling, and punctuation while preserving meaning and style. The prompt requests exactly one replacement suggestion for the complete selection, or no suggestion when no correction is required. `/edit` remains a document-wide chat command and is not reworked as part of this slice.

## Acceptance criteria

- [ ] A toolbar toggle located between the list controls and Save enables or disables AI Features; it defaults to disabled and persists locally.
- [ ] When AI Features are enabled, a non-empty editable text selection displays an accessible TipTap Bubble Menu; it is absent when disabled, the selection is empty, the editor is read-only, or an assistant request is running.
- [ ] Bubble-menu commands are declared in one extendable command catalog. The initial `Correct` command is the only rendered command.
- [ ] Choosing `Correct` preserves the selected target while the button is clicked and sends it through the existing suggestion request and open-batch confirmation flow.
- [ ] The Correct prompt is scoped to the selected text, preserves meaning and style, corrects grammar/spelling/punctuation, and requests exactly one full-selection replacement suggestion or an empty result.
- [ ] The returned result uses the existing structured suggestion data, anchoring, preview, accept, reject, undo, and chat-thread persistence behavior.
- [ ] `/edit` retains its current document-wide behavior.
- [ ] Automated tests cover toggle persistence and visibility, the selection-only Correct request/prompt, and the existing no-network/request-in-progress guards.

## Offline behavior

- [ ] The locally persisted toggle remains readable and changeable without network connectivity.
- [ ] `Correct` uses the existing central assistant-availability capability; when the assistant is unavailable, it sends no request and exposes the established unavailable behavior.
- [ ] Offline mode triggers no silent requests and does not cache selected workspace content or user data beyond the existing explicit local settings behavior.
- [ ] Offline, reconnection, and server-unavailable states are tested through the existing assistant availability and request guards.

## Existing capabilities

- Inspected libraries and project abstractions: `@tiptap/react` v3 is already installed and provides the React Bubble Menu API; `EditorPanel` owns TipTap selection changes and toolbar controls.
- Reusable APIs, components, or utilities: `assembleChatContext` and `buildChatRequestBody` already send `selectedText`; the server scopes structured suggestion anchoring to that selection; `suggestionStore`, the existing confirmation flow, and the structured suggestion stream provide the request-to-preview lifecycle.
- Custom logic is necessary because no Bubble Menu command catalog or AI Features preference currently exists. The prompt-only single-suggestion request deliberately adds no new server output contract or hard result limit in this slice.

## Blocked by

- None - can start immediately

## Labels

- enhancement
- editor
- suggestions
- ai

## Archived

- Status: Archived — not implemented.
- Reason: Archived at the user's request; the AI Bubble Menu implementation was removed and no code from this issue remains.
- Archived on: 2026-08-20
