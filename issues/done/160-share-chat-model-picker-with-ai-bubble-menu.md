## Type

AFK

## What to build

Show the same Gemini model picker that is available in the chat composer in the AI Bubble Menu. Selecting a model there updates the central persisted assistant model setting, so the active model is shared across the Bubble Menu, chat composer, and every subsequent AI request.

The Bubble Menu must use the existing server-discovered, credential-scoped Gemini model catalog and preserve the chat picker's states for a missing API key, no available models, and the selected default model. It must not introduce a Bubble-Menu-local model preference or a second catalog request path.

## Acceptance criteria

- [x] An enabled AI Bubble Menu with an editable text selection shows the existing Gemini model picker to the left of its rewrite commands. The picker is vertically aligned with `Correct` and retains the small chevron used in the chat composer. `Correct` is visually emphasized as a distinct action button, including at rest.
- [x] The Bubble-Menu picker presents the same server-discovered, curated Gemini model options, labels, default indicator, and unavailable states as the chat-composer picker.
- [x] Selecting a model in the Bubble Menu immediately updates the central persisted assistant model setting.
- [x] A model selected in the Bubble Menu is immediately reflected in the chat-composer picker, including after changing chat threads or reloading the app.
- [x] A model selected in the chat composer is immediately reflected in the Bubble-Menu picker.
- [x] The currently active model is included in subsequent Bubble Rewrite Requests and chat requests; changing it does not modify requests that are already running.
- [x] The picker remains unavailable when the assistant itself is unavailable and does not trigger a separate model-catalog request from the Bubble Menu.
- [x] Automated tests cover bidirectional picker synchronisation, persistence, request propagation, and unavailable-model states.

## Offline behavior

- [x] The last credential-scoped cached model catalog and the persisted active model remain readable without network connectivity.
- [x] The Bubble-Menu picker makes no silent network request while offline.
- [x] Server-dependent model discovery continues to use the central `connectivity/capabilities` boundary.
- [x] Offline, reconnection, unavailable-server, and missing-API-key states are tested through the shared picker behavior.

## Existing capabilities

- Inspected libraries and project abstractions: `ChatPanel` already renders the accessible Gemini picker; `assistant/model-catalog.ts` loads and caches the credential-scoped server catalog; `assistantSettingsStore` owns the persisted active `modelId`.
- Reusable APIs, components, or utilities: the existing catalog options, `onSelectModel` update path, `requestBubbleRewrite`, and Bubble Rewrite Request settings already carry the central assistant model to the server.
- Custom logic is necessary because `EditorPanel` currently renders only Bubble-Menu commands and receives no model-picker state or selection handler. The picker should be extracted or composed from the existing chat implementation rather than duplicated.

## Blocked by

None - completed.

## Labels

- needs-triage
- enhancement
- editor
- ai

## Completion

Completed August 23, 2026.

Key decisions:

- Extracted one controlled `GeminiModelPicker` from the chat composer and composed it into the AI Bubble Menu, preserving the server-discovered catalog, default indicator, missing-key state, unavailable-model state, and offline-disabled behavior.
- Kept `assistantSettingsStore.modelId` as the only selection owner; the Bubble Menu has no local preference or catalog request path.
- Positioned the Bubble-Menu picker to the left of `Correct`, aligned both controls vertically, retained the chat chevron, and gave `Correct` a distinct resting button treatment.

Files changed:

- `app/src/components/GeminiModelPicker.tsx`
- `app/src/components/ChatPanel.tsx`
- `app/src/components/EditorPanel.tsx`
- `app/src/App.tsx`
- `app/src/styles/editor.css`
- `app/src/__tests__/EditorPanel.test.tsx`
- `app/src/__tests__/App.test.tsx`

Verification:

- `npm run test`
- `npm run typecheck`

Blockers or notes for next iteration: None.
