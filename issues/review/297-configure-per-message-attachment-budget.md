# Configure the Per-Message Attachment Budget

## Parent

- #294 - [App-Wide Prompt Builder PRD](PRD.md).

## Type

AFK

## What to build

Expose one app-wide attachment-character budget in the Prompt Builder and apply it to the snapshots accompanying each newly sent Chat message or Bubble Rewrite Request. Remove the PDF extraction character cap and any other per-Document truncation so requested source text is complete. Prevent over-budget requests with a clear error; do not silently trim content.

## Acceptance criteria

- [x] The Builder validates and auto-saves a finite positive integer budget, displays its shipped default, and restores the saved value after reload.
- [x] A new Chat message counts only its own attachment snapshots against the active budget, including newly attached Documents and selected text. Attachments on earlier Chat messages do not consume this new message's allowance.
- [x] A Bubble Rewrite Request applies the same active budget to its own context snapshots.
- [x] PDF extraction supplies all extractable text through the existing PDF.js boundary; no PDF-specific or single-Document character cap truncates a requested Document.
- [x] Client and server validate the same per-request budget rule. An oversized request is blocked before model execution with an understandable error and no silent truncation.
- [x] App integration coverage checks budget edits and a representative over-budget request; server-entry tests check the revised per-message rule. Retire old cap constants, truncation branches, and obsolete tests while preserving immutable attachment snapshots.

## Offline behavior

- [x] The budget can be edited and persisted offline.
- [x] AI requests still use `connectivity/capabilities`; offline mode triggers no silent request.
- [x] Existing offline and server-unavailable attachment behavior remains covered without adding a new cache.

## Implementation notes

- Key decisions: Extended the existing Prompt Builder configuration and ordered IndexedDB auto-save rather than introducing budget state. The Chat client checks only attachments pending for the next message; the server checks snapshots on the latest user message while retaining older immutable snapshots in model history. Bubble Rewrite uses the same budget validation before fetch and at the server entry. PDF text still comes from the existing PDF.js extraction boundary, now without a character cap.
- Files changed: `app/src/settings/prompt-config.ts`, `prompt-config-store.ts`, `app/src/components/PromptBuilder.tsx`, `app/src/styles/editor.css`, `app/src/App.tsx`, `app/src/assistant-ui/chat-runtime.tsx`, `bubble-rewrite-request.ts`, `app/src/utils/chat-attachments.ts`, `pdf-text.ts`, `app/server/chat-request.ts`, `chat-server.ts`, and focused tests beside these modules plus `app/src/__tests__/App.test.tsx`.
- Verification: `npm --prefix app run test` (651 passed), `npm --prefix app run typecheck` (passed), and `npm --prefix app run lint` (passed with 68 existing warnings).
- Blockers/next iteration: None for this issue. The application continues to send historical attachments as conversation context; only the new message's attachments consume its budget.

## Existing capabilities

- Inspected libraries and project abstractions: `chat-attachments.ts`, `pdf-text.ts`, `chat-request.ts`, immutable attachment snapshots, PDF.js text extraction boundary, and completed attachment PRD.
- Reusable APIs, components, or utilities: existing attachment capture, request validation, PDF text extraction, and Builder configuration snapshot from #295.
- Custom logic is necessary because current hard-coded limits count historical snapshots and truncate PDF text, while this feature requires one user-configured budget per newly submitted request.

## Recommended LLM reasoning

- Model: GPT-6 Sol
- Reasoning effort: high

## Blocked by

- #295

## Labels

- needs-triage
- prompt-builder
- attachments
- pdf
