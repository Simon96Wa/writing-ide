# PDF Source Citations in Chat

## Problem Statement

Writers can attach a complete PDF Document to a Chat and ask questions about its frozen text snapshot. The answer does not identify which passage supports a statement, so writers must search the PDF themselves and cannot readily distinguish a source-based explanation from general knowledge. Follow-up questions face the same problem, including when several PDFs appear in a Thread Branch.

Writers need a way to inspect the actual excerpt used for a Chat answer and navigate to it without changing their existing document, PDF, or Chat workflow.

## Solution

Add PDF Source Citations to ordinary Chat answers when complete PDF attachment snapshots are available in the request. The assistant may attach citations to source-based statements, including in follow-up answers and comparisons across several PDFs. A citation shows the Document name and supporting excerpt, optionally with its physical page number, and opens the source PDF when activated.

Writingi checks the cited excerpt against the exact attachment snapshot sent to the model before presenting it as verified. A found excerpt verifies that the source text exists, not that the assistant interpreted it correctly. Answers continue to stream and render as Markdown; completed, verified citations remain available in the saved conversation.

## User Stories

1. As a writer, I want to ask a question about an attached PDF and see citations for source-based statements, so that I can inspect their basis.
2. As a writer, I want related sentences to share a citation when the same excerpt supports them, so that answers remain readable.
3. As a writer, I want distinct claims and sources to have appropriate separate citations, so that each reference is meaningful.
4. As a writer, I want a citation preview to show the Document name and original excerpt, so that I can assess the evidence without leaving Chat.
5. As a keyboard user, I want to reveal the preview with focus and activate the citation from the keyboard, so that the feature is accessible without a mouse.
6. As a writer, I want an available physical page number in the preview, so that I can orient myself in the PDF.
7. As a writer, I want citations without a known page number to remain usable, so that older attachment snapshots can still provide evidence.
8. As a writer, I want to open a citation's PDF at its passage when possible, so that I can read it in context.
9. As a writer, I want a page-level fallback when the excerpt cannot be located but its page is known, so that I can still find the source nearby.
10. As a writer, I want to retain the excerpt in Chat when navigation cannot locate it, so that I can still inspect the historical evidence.
11. As a writer, I want to ask follow-up questions about a previously attached PDF, so that I do not have to attach it again.
12. As a writer, I want to compare multiple attached PDFs and see which snapshot supports each statement, so that I can distinguish their evidence.
13. As a writer, I want a claim supported by multiple PDFs to reference each relevant source, so that I can check the comparison.
14. As a writer, I want citations tied to the attachment snapshots in the selected Branch, so that regenerated or edited conversation paths preserve their provenance.
15. As a writer, I want a notice when a proposed excerpt cannot be verified against its snapshot, so that it is not presented as a verified citation.
16. As a writer, I want the answer to say when the PDF does not provide a suitable basis, so that missing evidence is visible.
17. As a writer, I want general knowledge clearly distinguished from an answer based on my PDF, so that I do not mistake it for a source claim.
18. As a writer, I want ordinary questions and creative requests to work without unnecessary citations, so that source availability does not force irrelevant references.
19. As a writer, I want Markdown formatting and streaming responses to continue working, so that sourced answers feel like the existing Chat.
20. As a writer, I want a citation to become interactive only after its excerpt is complete and verified, so that a partial stream does not appear to be a validated source.
21. As a writer, I want the existing cancellation and error behavior, so that sourced responses behave consistently with other Chat requests.
22. As a writer, I want saved answers and citations to remain readable after reopening a Thread, so that I can revisit their provenance.
23. As a writer, I want Copy answer to copy readable answer text without internal citation markers, so that copied text contains no implementation syntax.
24. As a writer, I want existing PDF selection and Highlight attachments to retain their current behavior, so that this feature does not alter my established context workflow.
25. As a writer, I want structured editor Suggestions to retain their current workflow, so that adding citations to Chat does not change editing actions.
26. As a writer, I want Chat and the source Document to follow existing workspace navigation behavior, so that the source opens in the intended place.

## Implementation Decisions

- Cite complete PDF Document attachments only in the first version. PDF Text Selection Attachments and PDF Highlight attachments retain their current behavior and are not citation sources for this feature. Ordinary text Documents are outside this initial citation scope.
- Preserve the provider-neutral Chat request boundary, selected-Branch history and immutable attachment snapshots. Citation source IDs must resolve only to complete PDF snapshots actually included in the request, including historical attachments used for follow-up questions.
- Extend the existing PDF.js text extraction during its current page-by-page traversal to retain physical page-to-text association for newly captured PDF snapshots. Page information is optional in citation processing and persisted data; historical snapshots without page information remain usable without migration. Keep existing snapshot text and character budget behavior compatible; do not silently truncate source material.
- Use one source-aware structured response path for ordinary Chat requests with eligible PDF context, including follow-ups. A citation list may be empty when none is appropriate. Without eligible PDF context retain the ordinary Chat path. Existing structured editor Suggestion requests keep their own contract and behavior.
- Have the model associate source-based answer passages with a source snapshot and a short verbatim excerpt. Ask it to distinguish general knowledge and indicate when the supplied source does not provide an answer. Do not equate absence of a citation with verified absence of evidence.
- Validate source identity and excerpt against the exact frozen snapshot before presenting a citation as verified. Represent a supplied but unverified citation visibly at the relevant answer location. Page numbers come from Writingi's source data when reliably available, never from an unchecked model assertion.
- Preserve Markdown and streaming; do not expose internal citation syntax or make incomplete or unvalidated citations interactive. Use existing AI SDK and assistant-ui streaming, message-part, and persistence interfaces where they support this behavior. The concrete answer-to-citation mapping and rendering integration must be verified against installed versions; do not assume an example component supplies this mapping.
- Persist the final answer and its validated citation data through the existing Thread and Branch history boundary. Preserve readable answer text and existing copy behavior, with no internal markers or source bibliography in Copy answer. Keep current cancellation and error semantics; do not introduce a separate cancellation flow, automatic retry, silent fallback request, or second model call.
- Use existing Chat source navigation and PDF.js viewer search to open and locate the excerpt. Where the search cannot locate a passage, navigate to the physical page if reliably known and indicate the limitation. An unknown page is valid; retain the excerpt for inspection. Do not invent a precise location when it cannot be resolved.
- Preserve PDF.js as the sole PDF document layer and the existing PDF load, rendering, annotation, serialization and save boundaries. A citation is not a PDF Annotation and must not modify the PDF or create a parallel model or save path.
- Use existing workspace source-navigation behavior for opening and focusing the Document, including split-view routing as it becomes available. Do not depend on unimplemented workspace behavior being present today.
- Reuse existing tooltip, keyboard interaction, Markdown and message action patterns where appropriate. Evaluate assistant-ui's inline citation element against the installed dependencies and current styling; the feature does not require installing an example component or upgrading assistant-ui.

## Testing Decisions

- Good tests assert observable writer behavior and Writingi-owned contracts, not dependency internals. Reuse existing test infrastructure and keep coverage proportional to the feature.
- Prefer the existing Chat/application integration seam to exercise a sourced response, a follow-up, citation rendering and source activation together. Use the existing persisted Thread/Branch integration seam for reload and source provenance.
- Extend the existing request-mapping and server seams for eligible current and historical snapshots, multiple PDFs, structured response validation, invalid citations, optional page metadata, and the unchanged non-citation and Suggestion paths.
- Extend existing PDF extraction and viewer seams only for Writingi-owned page association, citation navigation and the page fallback. Exercise representative text PDFs with line breaks and layout differences to establish what the installed PDF.js search can resolve; avoid retesting PDF.js itself.
- Verify streaming and final message behavior, Markdown, copy output, keyboard interaction, and existing abort/error behavior using current runtime and Chat test seams. Verify older snapshots without page metadata remain usable.

## Out of Scope

- Confidence scores, calibrated probabilities, and a separate confidence marker.
- RAG, embedding indexes, a vector database, external file-search services, and a new PDF model.
- Citations from PDF selections, saved Highlights or non-PDF Documents in this initial release.
- Disambiguating repeated identical excerpts, changed or missing source PDFs, and OCR or citations from image-only PDFs.
- Automatically retrying a failed structured response, modifying the current cancellation workflow, or adding a separate citation export or bibliography.
- A dependency upgrade solely to use a sample UI component, and changes to PDF annotation or save behavior.

## Further Notes

- A citation validates source provenance and excerpt presence, not semantic entailment or truth.
- The saved snapshot is the record of material supplied to the model. Optional page metadata must not be required for validation or basic citation display.
- Page numbers are physical, one-based PDF pages, consistent with the existing PDF Page Navigation terminology.
- The current attachment budget and user-visible safeguards remain authoritative; this feature does not add retrieval or hidden truncation to fit large documents.
