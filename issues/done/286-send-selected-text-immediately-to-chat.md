# Send Selected Text Immediately to Chat

## Type

AFK

## What to build

Add a session-only, initially off "Send selections immediately" toggle to the existing Chat Composer. It applies to the existing Markdown Bubble Menu and PDF Selection Menu `Add to chat` actions. With the toggle on, choosing either action captures the exact selected text as the existing immutable Writingi selection attachment, sends a separate user turn to the currently open Chat Thread, and starts a streamed response. The selection actions visibly say `Send to chat` while this mode is on and `Add to chat` while it is off.

In a new, empty Thread, the immediate turn contains the new selection attachment and a short, fixed analysis request to establish the conversation. In an existing Thread whose selected Branch already contains messages, send only the new selection attachment in the user turn, with no visible or hidden fixed analysis instruction. The existing conversation history supplies context as usual. Neither path submits, clears, or combines the Composer's text or other pending attachments. If Chat is showing the overview, create a new Thread and send the selection there. Reveal Chat when hidden.

A later immediate selection in the same active Thread stops any response currently streaming there, including a response to a manually entered question, then sends the new selection. Keep the prior user turn and its stopped response visible. Do not queue selections or change runs in other Threads. If sending is unavailable, keep the selection in the ordinary pending Composer attachment flow with a visible reason, and do not cancel a running response.

## Acceptance criteria

- [x] The Chat Composer has an accessible, visibly active toggle for immediate selection sends. It starts off, stays on until switched off during the current app session, and resets off on reload; no persisted preference is added. It remains usable at compact Chat widths.
- [x] The existing Markdown Bubble Menu and PDF Selection Menu reflect the mode in their action label and accessibility name. With the mode off, their current `Add to chat` behavior remains unchanged.
- [x] With the mode on and sending available, either action freezes the exact current text and source identity, reveals Chat, and starts one streamed Chat response in the selected Thread. In a new/empty Thread, the sent user message displays the immutable selection attachment and a short request for analysis. In a Thread whose selected Branch already contains messages, that user turn contains only the selection attachment: no `Briefly explain...` text or equivalent fixed instruction is displayed or sent. Neither path starts a rewrite or Bubble Rewrite Request.
- [x] From the Chat overview, an immediate action creates and opens one new Thread before sending. It sends only the new selection; the existing global pending attachment manifest, including a new Thread's default active-Document attachment, is not silently included.
- [x] Existing Composer text, pending attachments, model selection, and their removal/selection synchronization are preserved across the immediate send and response. A later normal Send still submits that draft normally.
- [x] If a response is running in the target Thread, a new immediate action stops that response before starting the next one. This applies whether the previous run was immediate or manually submitted. The prior turn and stopped answer stay visible and persisted; no send queue or duplicate response is created. Background runs in other Threads are unaffected.
- [x] Before stopping a run or submitting, apply the existing assistant capability, API-key, Thread-loading, attachment-budget, and request gates. If blocked, add only the captured selection to the pending Composer as the existing action does, show the reason, and leave any running answer alone. A request failure after handoff retains the sent turn and existing retry/error behavior.
- [x] Sent selection snapshots continue through the existing UI-message data part, IndexedDB history, selected-Branch context, server request mapping, and attachment budget. Markdown and PDF selections retain their existing distinctions; the PDF viewer/document, annotations, serialization, and save path are unchanged.
- [x] Focused Writingi tests cover both selection surfaces, toggle/reset and action labels, attachment-only sending in an existing Thread with history, the analysis request only in a new/empty Thread, direct send with a preserved draft, overview-to-new-Thread send, stop-and-replace of a running answer, and unavailable/budget fallback. Do not retest assistant-ui, Tiptap, or PDF.js internals.

## Offline behavior

- [x] Capturing either selection and staging it as a pending attachment continues to work without a server.
- [x] Offline or unavailable assistant capability causes no request and no cancellation of an existing run. The captured selection remains visible in the Composer with an explanation that immediate sending is unavailable.
- [x] Sent history remains readable offline through the existing IndexedDB path. The toggle itself is not persisted.

## Existing capabilities

- Inspected libraries and project abstractions: installed `@assistant-ui/react` 0.15.17 / `@assistant-ui/ai-sdk` 0.0.4 and AI SDK 7.0.92; the installed assistant-ui client exposes `aui.thread.append`, `aui.thread.cancelRun`, `aui.thread.getState`, and `aui.threads.switchToNewThread`. The installed `useSuggestionTrigger` is the closest direct-send precedent: it appends a new turn without clearing a draft and checks run/queue capability. This runtime does not offer a usable same-Thread send queue. See the [assistant-ui Context API](https://www.assistant-ui.com/docs/guides/context-api), [ThreadRuntime reference](https://www.assistant-ui.com/docs/api-reference/runtimes/thread-runtime), and installed package types/source; verify the current installed signatures before coding because the online docs may describe a newer release.
- Reusable APIs, components, or utilities: `EditorPanel` and `PdfViewerTab` already capture eligible exact selections; `createEditorSelectionAttachment` and `createPdfSelectionAttachment` create immutable snapshots; `App` already owns the pending attachment manifest, Chat reveal, and `handleBeforeSend` gates; `ChatPanel` already owns the Composer UI; `toTimestampedCreateMessage` maps attachment data into persisted AI SDK UI messages; existing Thread controls and `ComposerPrimitive.Cancel` supply cancellation behavior. Reuse these boundaries and the central connectivity/capability state.
- Custom Writingi logic is necessary only to own the session mode, choose direct send versus existing pending-attachment handoff, coordinate a safe cancel-then-send in the selected Thread, and handle the overview/new-Thread transition. Do not add a second chat transport, PDF model, message repository, selection store, send queue, or new dependency on the transitional private runtime bridge in ADR 0014. Keep ADR 0002's request contract and ADR 0013's PDF boundary.

## Recommended LLM reasoning

- Model: GPT-6 Sol
- Reasoning effort: high

## Blocked by

None - can start immediately.

## Labels

- needs-triage
- chat
- attachments
- editor
- pdf
- ux

## Implementation summary

- Added one session-local switch in the Chat Composer and updated the existing Markdown and PDF selection action labels to show whether a click adds an attachment or sends immediately.
- Reused the existing immutable editor/PDF selection snapshots. Direct sends use assistant-ui's public Thread append and cancel actions; the Composer text and pending attachment manifest are left intact.
- An empty Thread receives a short analysis request with its first selected passage. A Thread with selected-Branch history receives an attachment-only user turn. The existing server mapper supplies the passage as model content without adding a prompt.
- A new selection stops an active response in the target Thread, waits for the run to settle, and then sends. A Thread switch during that wait stages the snapshot in the Composer instead of sending it to another Thread.
- Existing availability and historical attachment-budget gates run before cancellation. Unavailable sends stage the selection as a normal pending attachment with a visible explanation. No PDF.js document, render, annotation, serialization, or save flow changed.
- Follow-up: moved the Auto send switch to the left edge of the Composer footer and reused the existing AI toggle track/thumb styling. The compact layout retains an `Auto` label beside the switch while the model and Send controls stay on the right.

## Verification

- Focused Chat, App, editor, PDF, provider-backed runtime, and server request tests: 288 passed.
- Full `npm.cmd test -- --run`: 51 files and 617 tests passed.
- `npm.cmd run typecheck`: passed.
- `npm.cmd run lint`: passed with 0 errors and 73 existing warnings, within the configured allowance.
- `npm.cmd run build`: passed; Vite reported its existing chunk-size advisory.
- `git diff --check`: passed.
- Follow-up: 47 focused Chat panel tests, typecheck, lint (0 errors, 74 warnings within the configured allowance), and production build passed. A direct browser visual check was unavailable because no browser was connected.
