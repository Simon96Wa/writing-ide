# Snapshot Chat Attachments

## Problem Statement

Writingi currently exposes active Documents, checked Explorer Documents, editor text selection, and selected PDF Highlights as a transient composer-context summary. The source content is assembled again at send time and passed separately from the conversation messages. It cannot be inspected as the source of a past answer, is not reliably available for a later turn after a reload, and has no individual removal interaction in the Composer.

Writers need a clear, durable record of exactly which Writingi source material was sent with each chat request. They need to deliberately add and remove individual sources before sending, while historical sources remain available to the model and visible in the conversation. This must work for text Documents, PDFs, selected editor text, and saved PDF Highlights without changing the established PDF.js document, rendering, annotation, serialization, or save boundaries.

## Solution

Replace the transient chat-context summary with Writingi-owned, immutable attachment snapshots carried by user messages.

An attachment is created from a Writingi source at the moment it is added to the unsent Composer. It preserves its source identity and complete text snapshot. The Composer shows removable attachment cards; the same cards appear read-only above the text of a sent user message. Every later request in the same selected message Branch sends the preserved attachment parts along with the ordinary conversation history, so the model receives the source material in the turn where it was sent and in later turns.

The active Document becomes the initial attachment when a writer begins a new Thread. Its snapshot stays bound to that initial Document until it is removed or sent, even if the writer changes the active tab beforehand. Explorer checking, editor selection, and PDF Highlight selection add explicit attachments. A successful send clears all unsubmitted attachments and synchronized source selections. Unsubmitted attachment drafts intentionally do not survive a browser reload.

## User Stories

1. As a writer starting a new chat Thread, I want my active Document to appear as an attachment by default, so that the first question has an explicit working-document source.
2. As a writer, I want to remove the default active-Document attachment before sending, so that I can intentionally ask without that Document.
3. As a writer, I want the initial active-Document attachment to stay on its original Document while I compose, so that changing tabs does not silently alter the pending source.
4. As a writer, I want checking an Explorer Document to add a Composer attachment, so that Explorer selection has a direct and visible chat consequence.
5. As a writer, I want removing an unsent Explorer-derived attachment with its close button to uncheck the same Explorer Document, so that both views describe one selection.
6. As a writer, I want unchecking an Explorer Document to remove its pending attachment, so that the Explorer remains an equally valid control surface.
7. As a writer, I want checked Documents to be captured when I attach them, so that later edits to the Document do not alter the context I intended to send.
8. As a writer, I want to add a selected Markdown passage through an "Add to chat" Bubble Menu action, so that I can discuss a precise passage without manually copying it.
9. As a writer, I want the Bubble Menu action to open the Chat panel and focus the Composer, so that I can continue directly with a prompt.
10. As a writer, I want to remove an unsent selected-text attachment independently of other sources, so that I can correct my context before sending.
11. As a writer, I want selected saved PDF Highlights to appear as individual attachments, so that I can distinguish evidence passages from a whole PDF Document.
12. As a writer, I want removing a pending PDF-Highlight attachment to clear exactly that Highlight's selection checkbox, so that the Highlight List and Composer remain synchronized.
13. As a writer, I want each PDF-Highlight attachment to identify its PDF Document and physical page, so that I can recognize its evidence source.
14. As a writer, I want hover and keyboard-focus text for selected-text and PDF-Highlight attachments to show the complete snapshot, so that abbreviated cards never hide the actual submitted evidence.
15. As a writer, I want sent attachments to remain visible above their user message without a removal control, so that the conversation is auditable.
16. As a writer, I want attachment content in a sent message to remain unchanged after the underlying Document changes, moves, is removed from the Explorer, or is closed.
17. As a writer, I want historical attachment snapshots to be available to later messages in the same Thread Branch, so that I do not have to attach the same source again merely to ask a follow-up.
18. As a writer, I want attachments to remain attached to their specific Branch after editing or regenerating a message, so that alternate conversation paths retain correct source provenance.
19. As a writer, I want unsubmitted global attachments to follow me when I switch Threads, so that a deliberate unfinished source selection is not lost.
20. As a writer, I want unsubmitted attachments and their Explorer/Highlight selection to clear after a successful send, so that the next message starts with an intentional fresh selection.
21. As a writer, I want attachments to return to the Composer if preparation fails before a message is handed to the runtime, so that no source selection is lost.
22. As a writer, I want attachment drafts to disappear on browser reload, so that only intentionally sent conversation data is persisted.
23. As a writer, I want sending to be blocked with an understandable message when attachment snapshots exceed the context budget, so that no source content is silently omitted.
24. As a writer, I want sending to be blocked when a selected Document or PDF cannot provide its required snapshot text, so that the model never receives a misleading partial attachment.
25. As a writer, I want the Explorer's active-file pin to disappear, so that active-document context is represented only by the explicit Composer attachment.
26. As a writer, I want the existing active-row indication and normal Explorer keyboard behavior to remain intact, so that removing the pin does not regress navigation.
27. As a writer, I want only Writingi sources in this release, so that there is no generic file upload, paste, or drag-and-drop attachment path to manage.
28. As a writer without assistant connectivity, I want persisted sent attachment history to remain readable, so that past conversation provenance remains available offline.

## Implementation Decisions

- A Writingi attachment is an application-owned immutable snapshot with an ID, a source kind, a display name, complete snapshot text, and enough source identity to synchronize a pending attachment to an Explorer Document or PDF Highlight.
- The source kinds in this release are complete text/PDF Documents, selected editor text, and saved PDF Highlights. A PDF Highlight includes its native Highlight ID and physical page number.
- The only persisted attachment representation is an application-defined UI-message data part on the user message. It is stored through the existing AI SDK message-format and IndexedDB history adapter. Attachment bodies must not be placed in message metadata, localStorage, a second message repository, or a server-side chat store.
- The existing assistant-ui Composer attachment state, `ComposerPrimitive.Attachments`, `AttachmentPrimitive`, external `CreateAttachment` descriptors, and standard submission/in-transit/error behavior provide attachment interaction. Writingi supplies complete external-source descriptors and composes those primitives; it must not recreate attachment lifecycle, removal, upload, or message-transfer behavior. No File upload adapter, base64 conversion, upload service, or generic attachment picker is introduced.
- Writingi owns one global, in-memory pending attachment manifest because the agreed product behavior moves unsent sources across Thread selection while assistant-ui Composer instances are Thread-scoped. The visible Composer attachment collection is a projection of that manifest, not a second persisted conversation model.
- The manifest is cleared after the user message has been handed to the runtime and its attachment snapshot belongs to the message. A preparation failure retains it. A normal stop after the user message has entered history does not restore it, because that snapshot was sent.
- A new-Thread draft receives exactly one default active-Document snapshot. The default is not an Explorer checkbox selection and removing it does not change any Explorer checkbox.
- Explorer checkbox changes create or remove their associated pending attachments. Closing an Explorer-derived Composer attachment makes the equivalent checkbox change through the existing application-owned Explorer selection boundary.
- PDF Highlight checkbox changes create or remove their associated pending attachments through the existing session-only Highlight Context Selection boundary. The feature must not mutate a PDF Annotation, make a PDF dirty, invoke PDF.js save, or add a parallel PDF model.
- The existing PDF text extraction and saved-Highlight extraction functions remain the sole PDF text source. Native PDF.js rendering, viewer lifecycle, annotations, serialization, persistence, and saving are unchanged.
- The existing editor Bubble Menu is extended with one Writingi action for adding selected text to chat. It must reuse the selection and Bubble Menu lifecycle already owned by Tiptap rather than introducing another editor selection store.
- The Chat panel replaces the old aggregate source and selection chips with accessible attachment cards. Composer cards include a remove action; historic message cards are read-only. Selection and Highlight cards expose their full text through the existing global tooltip semantics and accessible names/descriptions.
- Historical message rendering reads the persisted attachment data parts and renders Writingi cards. It does not infer source content from the current workspace.
- The chat-server request mapper converts attachment parts from every user message in chronological selected-Branch history into model context adjacent to that message's prompt. It replaces the current separate request-level active-file, checked-file, selection, and Highlight context assembly for regular chat.
- Structured rewrite behavior remains application-owned. Its target resolution reads the appropriate immutable attachment source rather than relying on transient selection or active-file request fields. Existing output-mode and schema contracts remain provider-neutral.
- The attachment character budget is a strict 180,000 characters across historical attachment snapshots in the selected Branch plus unsent attachments for the pending request. Normal prompt text is not counted as attachment content.
- The Send control is disabled when that budget would be exceeded and identifies the blocking attachments. The server independently validates the same request budget. No attachment is silently truncated to make a request fit.
- Existing single-PDF extraction limits remain the per-source guardrail; a source that cannot produce the complete permitted snapshot is an errored pending attachment and blocks sending until removal.
- Sent UI messages, including attachment data parts, continue to use the existing `withFormat` persistence path and Branch-head behavior. Editing or regenerating must preserve source parts on the resulting Branch message.
- Remove the old transient chat-context request shape, context assembly/summaries, Composer context-chip UI, active-file pin behavior, and now-dead persistence or tests only after their replacement attachment behavior is covered. Retain any utility that still serves PDF extraction, source identity, suggestion targeting, or generic Explorer selection.
- Do not upgrade assistant-ui solely for this feature. The installed package line provides the needed Composer and Attachment primitives, while the current Thread runtime has a separately tracked compatibility boundary. Before implementation, verify the planned external-source calls against the installed public type declarations; any future runtime upgrade remains governed by the existing assistant-ui runtime migration decision.

## Testing Decisions

- Tests assert observable Writingi behavior and persisted request/message contracts, not assistant-ui, AI SDK, Tiptap, PDF.js, or React Complex Tree internals.
- Extend the existing application integration seam for source selection, Chat panel rendering, Thread switching, send success/failure, and reload behavior. It is the highest seam where Explorer, editor, PDF, Composer, and persistence coordination can be observed together.
- Extend the existing chat-runtime unit seam to prove conversion of Composer attachments into persisted UI-message data parts, preservation through message edits/Branches, and correct handling of send preparation failure.
- Extend the existing IndexedDB history integration seam to prove complete attachment data parts round-trip after reload without network access.
- Extend the existing server request-mapping seam to prove chronological model-message construction from current and historical attachment snapshots, source labels/page data, target resolution for structured rewrite requests, and independent 180,000-character validation.
- Extend existing Chat panel tests to prove Composer cards are removable, sent cards are read-only, full selection/Highlight tooltip content is exposed, and budget failures disable Send with an accessible explanation.
- Extend existing Explorer integration tests to prove checkbox-to-attachment and attachment-to-checkbox synchronization, removal of the active-file pin, and preservation of generic tree keyboard/navigation behavior.
- Extend existing Editor panel tests to prove the additional Bubble Menu action uses a text selection, requests Chat focus, and adds the correct frozen text attachment without exercising Tiptap internals.
- Extend existing PDF viewer tests to prove Highlight checkbox-to-attachment synchronization and removal behavior without testing PDF.js rendering, native annotation behavior, or serialization internals.
- Include focused regressions for a changed/closed source Document, unavailable text extraction, Thread-switch carry-over for drafts, reload disposal of drafts, selected-Branch isolation, and attachments beyond the total budget.

## Out of Scope

- Generic local file upload, drag-and-drop, clipboard file paste, camera input, image attachments, and remote/cloud attachment URLs.
- Server-side file storage, upload progress, attachment sharing, or cross-device draft synchronization.
- Persistence or restoration of unsubmitted attachment drafts across reload.
- OCR for image-only PDFs, PDF viewer/rendering changes, a second PDF model, and changes to native PDF Annotation storage or saving.
- Automatic summarization, hidden trimming, or automatic re-selection of historical attachments when the context budget is exceeded.
- New project-wide knowledge-base, retrieval, citation, or document-indexing capabilities.
- An assistant-ui package upgrade or replacement of the separately tracked transitional Thread runtime boundary.

## Further Notes

- The feature deliberately treats a sent attachment as evidence of what was actually supplied at that moment, not as a live reference to a Workspace Document.
- Full source snapshots increase local IndexedDB usage by design. Repeated snapshots remain self-contained per message; hash deduplication and its lifecycle are intentionally excluded.
- The existing assistant-ui AI SDK history mechanism is the appropriate persistence seam because it stores UIMessage data and re-sends message history on follow-up turns. The application retains its provider-neutral server mapping rather than assuming a provider can consume arbitrary file parts.
- Most model providers do not uniformly accept PDF file parts. Reusing Writingi's text extraction keeps PDF attachments provider-neutral and conforms to the project PDF boundary.
- The implementation follows the [assistant-ui Attachment guide](https://www.assistant-ui.com/docs/guides/attachments) specifically for external-source attachments and standard Composer lifecycle. Its generic upload, cloud-storage, drag-and-drop, and raw PDF-file examples are deliberately out of scope for Writingi.
- Draft disposal on reload is intentional. A future persistence request must first define whether restored snapshots represent the pre-reload bytes or the then-current workspace contents; it must not silently reconstruct a live context.
