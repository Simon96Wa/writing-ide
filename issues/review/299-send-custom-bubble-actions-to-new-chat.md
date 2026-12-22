# Send Custom Bubble Actions to a New Chat

## Parent

- #294 - [App-Wide Prompt Builder PRD](PRD.md).

## Type

AFK

## What to build

Add `Send to chat` as a custom Bubble action mode. From either an eligible Markdown-editor selection or selectable PDF text, invoking the action creates a new Chat Thread and sends the saved task prompt with an immutable selected-text snapshot through the existing Chat request path.

## Acceptance criteria

- [x] The Builder can create, edit, delete, validate, auto-save, and restore `Send to chat` actions alongside `Edit text` actions.
- [x] The Markdown Bubble Menu shows saved Chat actions on eligible text selection and starts a new Chat Thread with the selected text and configured prompt.
- [x] The PDF Selection Menu exposes the same Chat actions for selectable PDF text and starts a new Thread with the existing immutable PDF selection attachment.
- [x] The action honors the current attachment budget and assistant-availability gate; it does not create a Bubble Rewrite Request or Suggestion.
- [x] Existing PDF annotation, Document saving, and Chat history boundaries remain intact.
- [x] App integration coverage demonstrates a saved action sending PDF selected text to a new Thread and a Markdown selection using the same path. Remove obsolete hard-coded menu assumptions and dead tests.

## Offline behavior

- [x] Chat actions remain editable and visible offline.
- [x] Invocation honors `connectivity/capabilities` and performs no silent unavailable request.
- [x] No new local Chat history or selection cache is created on an unavailable send.

## Existing capabilities

- Inspected libraries and project abstractions: `EditorPanel` selection-to-Chat path, `ChatPanel` new-Thread callback, `PdfViewerTab` and `PdfSelectionMenuAction[]`, selected-text attachments, and ADR 0013 PDF.js boundary.
- Reusable APIs, components, or utilities: existing immutable selection capture, PDF selection menu extension point, Chat Thread orchestration, and configuration storage from #295/#298.
- Custom logic is necessary to map configured action prompt and selection snapshot into a new Thread; existing selection and Chat infrastructure owns the rest.

## Recommended LLM reasoning

- Model: GPT-6 Sol
- Reasoning effort: high

## Blocked by

- #298

## Labels

- needs-triage
- prompt-builder
- bubble-menu
- chat
- pdf

## Implementation

- Added `Send to chat` to the existing Bubble action configuration, Builder controls, validation, auto-save, and reload path.
- Saved Chat actions appear in the Markdown Bubble Menu and PDF Selection Menu. Each sends an immutable selected-text attachment with its saved task prompt through the existing immediate Chat handoff.
- A configured action starts a new Thread even when another Thread is open. Over-budget or unavailable invocations show a notice without creating a pending attachment, Chat message, Bubble Rewrite Request, or Suggestion.

## Key decisions

- Reused the current editor and PDF selection capture and the assistant-ui Thread append path. The action prompt travels with the immediate selection request; the attachment snapshot remains unchanged.
- Kept `Edit text` actions on the existing Bubble Rewrite Request path and filtered Chat actions out of its command list.
- Left PDF.js annotation, rendering, serialization, and Save PDF boundaries untouched.

## Files changed

- `app/src/settings/prompt-config.ts`, `app/src/settings/prompt-config-store.ts`, `app/src/settings/prompt-config-store.test.ts`
- `app/src/components/PromptBuilder.tsx`, `app/src/components/EditorPanel.tsx`, `app/src/components/PdfViewerTab.tsx`, `app/src/components/ChatPanel.tsx`
- `app/src/App.tsx`, `app/src/__tests__/App.test.tsx`, `app/src/__tests__/EditorPanel.test.tsx`, `app/src/__tests__/ChatPanel.test.tsx`, `app/src/components/PdfViewerTab.test.tsx`

## Verification and next iteration

- `npm --prefix app run test`: 660 passed; `npm --prefix app run typecheck`: passed; `npm --prefix app run lint`: passed with 68 existing warnings.
- No blockers. Issue #300 can add active-Document Context Scope to these actions.
