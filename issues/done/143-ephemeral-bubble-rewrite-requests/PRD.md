# Ephemeral, Parallel Bubble Rewrite Requests

## Problem Statement

The editor's `Correct` Bubble Menu command currently shares the persisted chat request lifecycle. Only one assistant request can run at a time, a Bubble Menu request blocks chat, and a completed response replaces the active suggestion batch. The selected text is not visibly protected while generation is in progress, and there is no local request status or per-request cancellation.

Writers need direct, low-friction corrections in several separate parts of a document without losing access to the editor or chat. They need to see which ranges are being processed, prevent edits that would invalidate an in-flight request, cancel one request without affecting the others, and review multiple fine-grained corrections together.

## Solution

Introduce **Bubble Rewrite Requests**: ephemeral, independently abortable editor requests created from Bubble Menu commands. A request owns one selected-text snapshot and a range-local lifecycle, but never creates or persists a chat message.

For the initial `Correct` command, the editor sends only the selected text. The model returns the smallest meaningful, non-overlapping grammar, spelling, and punctuation corrections as structured suggestions. While a request is running, its range is a selectable but non-editable **Locked Range**. The editor displays an individual gutter status control beside the start of that range. Multiple non-overlapping requests may run in parallel, up to three per document, while chat remains fully available.

## User Stories

1. As a writer, I want to run `Correct` from the Bubble Menu for selected text, so that I can request a direct correction without moving to the chat panel.
2. As a writer, I want `Correct` to inspect only my selected text, so that a simple correction is fast, focused, and does not send unnecessary document context.
3. As a writer, I want one suggestion per smallest meaningful correction, so that I can review individual errors instead of accepting a replacement for the entire selection.
4. As a writer, I want related words to remain one suggestion when they must change together, so that a grammatically dependent correction is understandable and safe to accept.
5. As a writer, I want the selected range to become visibly muted while its correction is generated, so that I know it is being processed.
6. As a writer, I want to continue selecting text in a Locked Range, so that I can read, copy, and compare it while the request runs.
7. As a writer, I want edits that touch a Locked Range to be rejected as one operation, so that I do not accidentally invalidate the request snapshot or receive a surprising partial edit.
8. As a writer, I want to continue editing all non-locked text in the same document, so that a local correction does not turn the full editor read-only.
9. As a writer, I want an in-progress icon aligned with the start of each selected range, so that I can associate every running request with its text.
10. As a writer, I want the loading icon to become a stop control on hover or keyboard focus, so that I can cancel a specific request directly from the editor.
11. As a keyboard or touch user, I want the cancellation control to remain an accessible button, so that cancellation is not limited to mouse hover.
12. As a writer, I want cancelling one request to immediately unlock only its range and show no error, so that cancellation feels deliberate and does not interrupt other work.
13. As a writer, I want a green completion check to appear briefly after a successful request, so that I receive confirmation without persistent editor clutter.
14. As a writer, I want the same completion feedback when no correction is necessary, so that an empty suggestion result is distinguishable from a failure.
15. As a writer, I want a failed request to show a red X and a short, anchored error message, so that I can understand what happened without opening the chat panel.
16. As a writer, I want failed-request feedback to disappear automatically, so that transient failures do not accumulate in my document.
17. As a writer, I want to submit up to three independent corrections in one document, so that I can keep working through separate passages in parallel.
18. As a writer, I want the Bubble Menu to explain why `Correct` is disabled once three requests are running, so that the concurrency limit is understandable at the point of action.
19. As a writer, I want a selection that overlaps a running request to have no Bubble Menu command, so that I cannot create overlapping in-flight corrections.
20. As a writer, I want a selection that overlaps any open suggestion to have no Bubble Menu command, so that I do not create competing rewrite proposals for the same text.
21. As a writer, I want the existing global Accept All and Reject All actions to continue applying to all open suggestions in the active document, regardless of their source, so that existing document-wide review behavior remains intact.
22. As a chat user, I want to keep sending and receiving chat messages while Bubble Rewrite Requests run, so that editor corrections never block a deeper conversation.
23. As a writer, I want Bubble Rewrite Requests to remain invisible in chat history, so that temporary editor actions do not clutter persisted conversations.
24. As a writer, I want requests to continue when I switch to another tab, so that I can work elsewhere without losing progress.
25. As a writer, I want closing a tab to cancel only its own running Bubble Rewrite Requests, so that no result is delivered into a closed document.
26. As a writer, I want Bubble-originated requests and suggestions to disappear after reload, so that the editor does not restore stale temporary work.
27. As a future Bubble Menu command author, I want each command to declare its Context Scope explicitly, so that users and developers can tell exactly what information the model may receive.
28. As a future command author, I want to choose selection-only, active-document, or workspace-context input, so that a command can use more context only when its purpose warrants it.
29. As an offline writer, I want Bubble commands to follow the existing assistant-availability gate, so that no silent request is attempted while AI is unavailable.

## Implementation Decisions

- Implement Bubble Rewrite Requests as a dedicated, in-memory request lifecycle independent of persisted chat threads, as recorded in ADR 0009.
- Treat a request as document-owned state with a unique identity, command identity, immutable selection snapshot, mapped editor range, lifecycle status, completion timer, and individual abort capability.
- Limit concurrent running requests to three per document. The chat runtime is not counted against this limit.
- Define a Reserved Range as either a Locked Range or a range covered by an open suggestion. Bubble commands are unavailable whenever the current selection overlaps a Reserved Range.
- Keep Locked Ranges selectable but reject any editor document-change transaction that intersects one. Do not attempt to apply only the unlocked part of a mixed edit.
- Render request status as an editor-gutter overlay aligned with the upper edge of the range's selection, not as a permanent global indicator. The in-progress control is a semantic button with an accessible cancellation label.
- On manual cancellation, release the lock and remove the status control immediately. Do not create a suggestion, chat message, warning, or failure notice.
- On success, show a green check for approximately one second. This applies both to a non-empty final suggestion batch and an empty batch.
- On failure, release the lock and show a red X with an anchored, automatically dismissed error callout for approximately five seconds. Position the callout on the left where possible and on the right when gutter space is insufficient.
- Extend the Bubble Menu command catalog with a required Context Scope. The canonical scopes are `selection`, `active-document`, and `workspace-context`.
- Configure `Correct` with the `selection` Context Scope. It must preserve meaning and style, review grammar, spelling, and punctuation, and return the smallest meaningful non-overlapping suggestions rather than one full-selection replacement.
- Use a dedicated app-owned rewrite request transport and server path or equivalent boundary. It must accept the command, resolved context snapshot, and assistant settings without adding messages to the chat thread.
- Retain the existing structured rewrite-suggestion schema, server-side validation, and safe anchored matcher. Treat only a final validated response as authoritative; partial suggestions are not displayed in this feature.
- Propagate client cancellation to the server and provider through an abort signal, and ensure aborted streams never emit a final success batch.
- Append Bubble-originated final suggestions to the live document suggestion state instead of replacing the current batch. Preserve existing global Accept All and Reject All behavior for every open suggestion in the active document.
- Keep chat-generated suggestions on their existing persistence and thread-derivation path. Bubble-originated requests, states, and suggestions must never enter that path.
- Continue Bubble requests across tab switches. Abort and discard only the relevant document's requests on tab close, editor destruction, or reload.
- Reuse the existing central assistant-availability capability for online, server, and missing-configuration gating.

## Testing Decisions

- Test behavior at the Bubble Rewrite Request lifecycle seam: starting, running, cancelling, succeeding, failing, tab-switching, and tab-closing a request. Tests should assert observable editor and request behavior rather than private state layout.
- Extend existing editor interaction tests for Bubble Menu visibility, reserved-range behavior, status controls, keyboard and touch-accessible cancellation, blocked mixed edits, and global suggestion actions.
- Extend existing application-level tests for the independence of chat and Bubble Rewrite Requests, the per-document limit of three, tab lifecycle behavior, availability gating, and non-persistence after reload.
- Extend existing structured-suggestion tests to verify multiple valid, non-overlapping corrections from `Correct`, safe rejection of malformed or ambiguous output, and append rather than replacement behavior for Bubble results.
- Extend server request tests to verify the dedicated rewrite contract, selection-only context for `Correct`, final structured output validation, abort propagation, and no final result after cancellation.
- Use the established suggestion matcher and editor decoration tests as prior art for range resolution, transaction mapping, and safe application of suggestions.
- Include accessibility assertions for the cancellation control's button semantics, name, focus behavior, and status/error announcements.
- Include responsive and manual visual verification for multiple request markers, wrapped and multiline selections, scrolling, narrow editor widths, and error-callout placement.

## Out of Scope

- Implementing additional Bubble Menu commands beyond the `Correct` command; this PRD only provides their Context Scope extension point.
- Persisting Bubble Rewrite Requests, their status feedback, or Bubble-originated suggestions across reloads or in chat history.
- Changing the behavior of the `/edit` chat command, chat thread persistence, or existing chat-originated suggestion restoration.
- Replacing the existing document-wide Accept All and Reject All actions with request-scoped batch controls.
- Displaying partial model suggestions before final structured validation.
- A persistent editor-wide request counter or a new toolbar status display.
- Automatic retries, retry buttons, analytics, rate-limit configuration, or provider-specific quota management.
- Document-wide grammar checking without an explicit Bubble Menu selection.

## Further Notes

- The domain vocabulary for Bubble Rewrite Request, Locked Range, Reserved Range, and Context Scope is defined in the project glossary.
- The dedicated request boundary is intentionally separate from chat because the current single chat stream serializes requests and owns persisted thread messages.
- TipTap's editor and decoration APIs are sufficient for range-local presentation and interaction enforcement; the status marker requires an editor-relative positioned overlay rather than a second persistent Bubble Menu.
- AI SDK cancellation must be wired end-to-end: client cancellation, server request signal, and provider stream abort.
- Estimated delivery effort is medium to high: approximately five to eight engineering days including automated tests, with additional time for extensive accessibility and responsive visual polish.
