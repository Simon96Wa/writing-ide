## Parent

- [PDF Source Citations in Chat PRD](../backlog/pdf-chat-citations/PRD.md), especially stories 1–10, 15–21 and 23–26.

## Type

AFK

## What to build

Deliver an end-to-end PDF Source Citation for an ordinary Chat request with one newly attached complete, text-based PDF Document. A writer can read a streaming Markdown answer, inspect a verified excerpt and open its source in the PDF viewer. Preserve existing Chat, attachment, Suggestion and PDF behavior while adding this narrow path; follow-up and multiple-PDF coverage are completed in #316.

## Acceptance criteria

- [x] During the existing PDF.js page-by-page text extraction, retain the association between snapshot text and physical one-based pages for newly captured complete PDF attachments. Page information remains optional in attachment/citation processing; preserve full snapshot text and the existing attachment budget and validation behavior.
- [x] For an eligible ordinary Chat request, the provider-neutral response contract associates source-based answer passages with the supplied PDF snapshot and short original excerpts. General knowledge is distinguishable, lack of a suitable source is acknowledged, and a response can contain no citations when none are appropriate. Normal requests without an eligible PDF and structured editor Suggestions retain their existing paths.
- [x] Verify source identity and excerpt against the exact submitted snapshot before presenting a citation as verified. Show an unverified-source indication at the relevant answer location when an attempted excerpt cannot be validated; never infer that a verified excerpt proves the assistant's interpretation.
- [ ] Stream and render Markdown using existing Chat/runtime interfaces. A citation marker becomes interactive only when its data is complete and verified; no partial or internal marker syntax is exposed. Related statements can share a citation and distinct claims can have separate citations. Persist the final answer and citation data through the existing Thread history boundary.
- [x] Hover and keyboard focus reveal the Document name and excerpt, with the physical page when reliably known; keyboard and pointer activation open the Document through existing source navigation and use PDF.js search to locate the passage. If search cannot locate it, open the known page when available and indicate the limitation; retain the excerpt in Chat. A missing page does not invalidate a citation.
- [x] Copy answer returns readable answer text without internal citation markers or a bibliography. Keep current cancellation and error behavior; do not add automatic retries, a second model call or a silent fallback. Preserve normal Chat responses, PDF Text Selection and Highlight attachments, and Suggestion behavior.
- [ ] Cover the end-to-end current-attachment path with existing Chat/application integration seams, plus focused Writingi-owned checks for snapshot page association, invalid evidence, Markdown/streaming, copy and navigation fallback. Exercise representative text PDFs with line breaks/layout differences. Remove obsolete paths and tests only where replaced.

## Offline behavior

- [x] Reading previously saved citations, previews and locally available source navigation remain usable offline without silent requests or extra workspace-data caching.
- [x] New server-dependent Chat requests use the existing connectivity/capabilities boundary. Verify offline, reconnection and server-unavailable behavior at the relevant existing seams.

## Implementation notes

- Complete PDF snapshots retain optional page ranges into the unchanged extracted text. The server uses ordered Markdown passages with their own source IDs and excerpts; citation offsets are computed from the passages rather than asking the model to duplicate exact answer claims. Excerpt verification tolerates whitespace differences only and returns the original matched snapshot text. Ambiguous excerpt occurrences do not receive a page.
- Citation display is inserted into the existing Markdown tree without changing the saved or copied answer text. The existing source-navigation path opens the PDF and delegates searching to PDF.js; an unsuccessful search falls back to a known physical page.
- Changed files: `app/server/chat-server.ts` and its test; `app/src/App.tsx`; `app/src/components/ChatPanel.tsx`, `EditorPanel.tsx`, `PdfViewerTab.tsx` and their focused tests; `app/src/styles/chat.css`; `app/src/utils/chat-attachments.ts`, `pdf-text.ts` and their tests; `app/src/components/fixtures/pdf-fixtures.ts` and its test; and `app/src/assistant-ui/chat-runtime.background.integration.test.tsx`.
- **Not complete:** the installed `@assistant-ui/ai-sdk` `useExternalHistory` subscription writes after observing a running-to-settled transition. When a response completes synchronously in a test fetch that transition can be missed, leaving both messages unsaved. The same test behavior occurs in the pre-existing ordinary Chat path. The current-attachment citation test passes with an asynchronous response and confirms restoration without a network request, but the persistence criterion cannot be guaranteed in the synchronous case. The test uses a short delay to model a network response; it does not resolve that race. The installed public runtime adapter exposes no history flush or completion hook; adding an independent writer would duplicate the SDK's branch/history persistence. No retry or second persistence path was added.
- Invalid citations are indicated at their passage; an empty answer produces a standalone notice. Regression coverage includes late citation data in Markdown lists, repeated statement text, whitespace differences against an actual PDF snapshot, copy, source activation, and offline history restoration. The unchecked streaming/persistence and coverage criteria remain open for review.

## Existing capabilities

- Inspected libraries and project abstractions: PDF.js 6.3.289 page text extraction, viewer search and navigation; assistant-ui Chat/Markdown and attachment runtime; AI SDK structured-output and custom message-stream interfaces; existing structured Suggestion stream and persisted UI-message history. ADR 0013 keeps PDF.js as the sole PDF document layer; ADR 0002 keeps the Chat request provider-neutral.
- Reusable APIs, components, or utilities: immutable complete-PDF snapshots, existing page-by-page extraction, `PDFFindController` and `PDFLinkService`, source navigation, Chat Markdown/tooltip and message actions, Thread history, and the existing connectivity boundary. Evaluate assistant-ui's inline citation component against the installed packages rather than assuming it provides source placement or requiring an upgrade.
- Custom logic is necessary because neither the PDF viewer nor the Chat UI determines which excerpt supports a model statement, maps a citation to Writingi's snapshot identity, validates it or places a verified marker in the streamed answer. Extend these existing boundaries without a second PDF model, annotation, render or save path.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: xhigh

## Blocked by

- [#317 Reliably persist completed Chat turns](../317-reliably-persist-completed-chat-turns.md) addresses the existing assistant-ui history race blocking the persistence acceptance criterion.

## Labels

- needs-triage
- chat
- pdf
