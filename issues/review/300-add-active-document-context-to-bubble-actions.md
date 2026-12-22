# Add Active Document Context to Bubble Actions

## Parent

- #294 - [App-Wide Prompt Builder PRD](PRD.md).

## Type

AFK

## What to build

Give every custom Bubble action an explicit Context Scope: selection only, or selection plus the complete active Document. Apply it to both `Edit text` and `Send to chat` actions. The active Document supplies additional context, while the selected range remains the sole rewrite target for `Edit text`.

## Acceptance criteria

- [x] The Builder exposes and validates the two Context Scopes for custom actions, with selection only as the initial mode; saved choices survive reload.
- [x] For Markdown selections, selection plus active Document sends a complete snapshot of that Document as context without broadening the Suggestions target beyond the selected range.
- [x] For PDF text selections, `Send to chat` can include the complete extractable active PDF Document text via the existing PDF extraction and attachment boundaries.
- [x] The total new-request attachment budget from #297 applies to the combined selection and Document snapshots; over-budget actions fail clearly without silent trimming.
- [x] A stale or unavailable active Document cannot silently substitute a different Document; request validation enforces context/target separation.
- [x] App integration coverage checks both action modes and target isolation; server-entry coverage checks invalid scope or target combinations. Remove dead context flags or duplicate collection paths superseded by the shared Context Scope.

## Offline behavior

- [x] Context Scope changes save locally while offline.
- [x] Server-dependent action invocation uses `connectivity/capabilities` and makes no silent request when unavailable.
- [x] No separate Document cache is introduced for context collection.

## Existing capabilities

- Inspected libraries and project abstractions: domain `Context Scope` in `CONTEXT.md`, the currently unused Bubble command `contextScope`, active Document snapshot and attachment capture, PDF.js text extraction, and server Suggestions target validation.
- Reusable APIs, components, or utilities: existing selection snapshots, active Document attachment capture, configured Bubble actions from #298-#299, and budget from #297.
- Custom logic is necessary to connect saved Context Scope to request assembly and ensure additional context cannot change the rewrite target.

## Recommended LLM reasoning

- Model: GPT-6 Sol
- Reasoning effort: high

## Blocked by

- #297
- #298
- #299

## Labels

- needs-triage
- prompt-builder
- context
- bubble-menu

## Implementation

- Added an explicit Context Scope to saved Bubble actions and the Prompt Builder. New actions default to selection only; previously saved actions without a scope resolve to that default.
- Reused active Document attachment capture for scoped Markdown and PDF actions. Scoped Chat actions append both immutable snapshots to the new Thread; scoped Edit text actions send the Document as context while keeping the selected passage as the sole Suggestions target.
- Client and server reject mismatched Document identities and count the selection plus Document text against the same attachment budget. Invalid server scope and target combinations are rejected before model execution.

## Key decisions

- The selected-text attachment stays the rewrite target even when a complete active Document attachment follows it. The server validates that both refer to the same Document.
- PDF text comes through the existing PDF.js extraction boundary. The PDF load, render, annotation, serialization, and save paths remain unchanged.
- Removed the unused `workspace-context` Bubble command type; no additional attachment cache or request path was added.

## Files changed

- `app/src/settings/prompt-config.ts`, `prompt-config-store.ts`, `prompt-config-store.test.ts`, `app/src/components/PromptBuilder.tsx`
- `app/src/App.tsx`, `app/src/components/ChatPanel.tsx`, `app/src/assistant-ui/ai-bubble-menu-commands.ts`, `bubble-rewrite-request.ts`
- `app/server/chat-server.ts` and focused tests in `app/server/chat-server.test.ts`, `app/src/assistant-ui/bubble-rewrite-request.test.ts`, `app/src/__tests__/App.test.tsx`, `ChatPanel.test.tsx`, `EditorPanel.test.tsx`, and `app/src/components/PdfViewerTab.test.tsx`

## Verification and next iteration

- `npm --prefix app run test`: 666 passed; `npm --prefix app run typecheck`: passed; `npm --prefix app run lint`: passed with 68 existing warnings.
- No blockers. Issue #302 can include Context Scope in configuration exchange.
