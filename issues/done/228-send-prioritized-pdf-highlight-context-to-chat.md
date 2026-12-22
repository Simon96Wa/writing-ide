# Send Prioritized PDF Highlight Context to Chat

## Type

AFK

## What to build

Turn a writer's Highlight Context Selection into explicit, prioritized chat evidence. The client sends the selected full Highlight texts with their PDF Document and physical page; the server formats them after explicit text selection but before ordinary active-file and checked-file content.

The slice reserves 30,000 characters for selected Highlights from a PDF and limits ordinary full-PDF extraction for that same PDF to 120,000 characters, maintaining the established 150,000-character PDF context capacity. It tells the writer when the Highlight reservation truncates content. An inactive PDF contributes only its explicitly selected Highlights unless it is independently an existing active or Explorer-selected document source.

## Acceptance criteria

- [ ] Submitting chat with selected Highlights sends a typed Prioritized PDF Highlight Context collection containing the Document identity/name, physical page, Highlight identity, and complete selected text; preview truncation never truncates the sent source text before budgeting.
- [ ] Chat request formatting emits explicit selected text first, then selected PDF Highlights in deterministic list reading order with document/page labels, then the established active-file and checked-file context. Existing requests without Highlight Context Selection retain their current format and behavior.
- [ ] Selected Highlight content from a PDF uses a 30,000-character reserved budget. When ordinary full-PDF content from that same PDF is otherwise included, extraction is limited to 120,000 characters so the combined PDF contribution remains within 150,000 characters.
- [ ] The Highlight List visibly reports selected-Highlight truncation before submission, allowing the writer to refine the selection. Status messaging is deterministic and identifies the affected PDF source.
- [ ] Selected Highlights remain eligible when their PDF is inactive, but they do not implicitly add complete extracted context for that inactive PDF. Existing active-PDF and Explorer checked-source semantics remain unchanged.
- [ ] Client context assembly, request types, server formatting, and observable chat workflow tests cover ordering, full text, labels, 30,000/120,000 budgets, truncation status, inactive-PDF behavior, and regression behavior when nothing is selected.
- [ ] The implementation does not reread rendered PDF DOM, add a server-side PDF parser, or retain Highlight Context Selection beyond its session lifetime; it consumes only the selection state established by #227 and the saved Highlight records from #226.

## Offline behavior

- [ ] Selecting and inspecting context remains local; the feature makes no hidden network request or remote cache write.
- [ ] The existing central connectivity/capabilities boundary continues to determine whether a chat request can be sent. Offline mode neither sends selected Highlight text nor persists it as a substitute queue.
- [ ] Offline, reconnection, and server-unavailable states retain the selection without claiming that a request was sent, and are covered by the established chat workflow tests.

## Existing capabilities

- Inspected libraries and project abstractions: the existing chat-context assembler extracts active and checked PDF text with a 150,000-character maximum, while the shared client/server request contract and server context formatter define prompt order. The PDF source continues to be the saved PDF.js data established by #226; no second PDF layer is introduced. [`PDFDocumentProxy.saveDocument`](https://mozilla.github.io/pdf.js/api/draft/module-pdfjsLib-PDFDocumentProxy.html) is the durable-byte boundary used by the preceding slice.
- Reusable APIs, components, or utilities: existing chat-context summary/status messages, PDF text extractor with a caller-supplied character limit, typed chat request payload, server context formatter, Assistant UI submission workflow, and client/server context tests.
- Custom logic is necessary because the existing context contract has only active and checked files. It has no representation for deliberately selected page-level PDF evidence, source priority, or a reserved per-PDF context budget.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: high

## Blocked by

- #227 - Manage Session Highlight Context Selection

## Labels

- needs-triage
- pdf
- chat-context
- server

## Implementation notes

- Added a typed, session-only prioritized PDF Highlight payload that carries document identity/name plus saved Highlight identity, physical page, and complete source text from the PDF viewer through the chat-context assembler.
- Selected Highlight text is ordered by PDF and physical page, receives a 30,000-character per-PDF budget, and produces a deterministic pre-send warning when that reservation truncates it. Full PDF context for the same active or checked source is limited to 120,000 characters; selected Highlights from inactive PDFs do not cause full PDF extraction.
- Server prompt formatting preserves the intended order: explicit editor selection, labeled selected PDF Highlights, then active and checked source context. Requests without selected Highlights retain their existing shape.

## Files changed

- `app/src/types/chat.ts`
- `app/src/utils/chat-context.ts`
- `app/src/utils/chat-context.test.ts`
- `app/src/components/PdfViewerTab.tsx`
- `app/src/components/PdfViewerTab.test.tsx`
- `app/src/components/EditorPanel.tsx`
- `app/src/App.tsx`
- `app/server/chat-request.ts`
- `app/server/chat-request.test.ts`

## Verification

- Passed `npm.cmd run test`.
- Passed `npm.cmd run typecheck`.
- Passed `git diff --check`.
