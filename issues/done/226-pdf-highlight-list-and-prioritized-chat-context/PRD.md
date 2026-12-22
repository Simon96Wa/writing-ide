# PDF Highlight List and Prioritized Highlight Context

## Problem Statement

Writers can create, import, and save native Highlights in a PDF Document, but cannot review those Highlights in one place or deliberately use the most relevant passages in a chat request. Re-reading a long PDF to find an existing Highlight is slow, and sending the complete PDF can hide the writer's intentional selections in broad document context.

The existing PDF experience must remain a native PDF.js experience. In particular, the feature must not introduce a second annotation model, reconstruct a custom PDF viewer, or infer annotations from rendered DOM nodes.

## Solution

Every PDF viewer shows an always-available Highlight List icon in the upper-right corner, mirrored from the existing menu control. Activating it opens a panel anchored on the right side of the PDF view. The panel is an on-demand view of the saved, native text-anchored Highlights of that PDF, ordered by physical page and then reading position.

Each entry shows a preview of at most 140 characters, provides its complete extracted Highlight text on hover, and navigates to the Highlight when activated. Its independent checkbox controls a session-only Highlight Context Selection. A select-all checkbox selects or clears every selectable entry and represents partial selection. Selected full Highlight texts are supplied to chat before ordinary PDF context, with a dedicated 30,000-character reservation within the existing 150,000-character PDF context capacity. A selected inactive PDF contributes only those explicit Highlight passages; it does not make the whole PDF an implicit chat source.

Only successfully saved PDF bytes are indexed. Newly created or edited, unsaved Highlights therefore become visible in the list only after a successful Save, as agreed.

## User Stories

1. As a writer viewing a PDF, I want an always-visible Highlight List icon in the upper-right viewer corner, so that I can discover the feature even when the PDF has no Highlights.
2. As a writer, I want the icon to open and close a panel on the right side of the PDF view, so that it is spatially consistent with the icon that opened it.
3. As a writer viewing a PDF without saved Highlights, I want a clear empty state, so that I know the viewer checked the document rather than failing silently.
4. As a writer, I want the list to load only when I open its panel, so that ordinary PDF viewing does not pay unnecessary annotation-indexing work.
5. As a writer, I want locally created saved Highlights to appear in the list, so that the list reflects my work.
6. As a writer, I want imported native Highlights and native Comment Highlights to appear too, so that the list represents the PDF rather than only annotations created in Writingi.
7. As a writer, I want the list to include only text-anchored native Highlights, so that every selectable entry has a meaningful relationship to document text.
8. As a writer, I want freehand Ink and other non-text annotation types excluded, so that the feature does not pretend to have reliable text context where none exists.
9. As a writer, I want entries sorted by physical page number and then top-to-bottom reading position, so that the list follows the order in which I encounter the PDF.
10. As a writer, I want each row to show no more than 140 preview characters with an ellipsis when truncated, so that dense Highlight lists remain scannable.
11. As a writer, I want the full extracted Highlight text to be available on hover, so that preview truncation does not hide information from me.
12. As a keyboard user, I want an equivalently accessible full-text description for a truncated entry, so that hover is not the only way to inspect it.
13. As a writer, I want clicking an entry to navigate to its exact Highlight while retaining the current PDF zoom where possible, so that I can immediately regain surrounding document context.
14. As a writer, I want a Highlight without extracted text to remain visible and navigable, so that a malformed or unusual annotation is not invisible to me.
15. As a writer, I want the context checkbox disabled for a Highlight without extracted text, so that chat never receives an empty or invented passage.
16. As a writer, I want every selectable Highlight to start unchecked, so that no PDF passage is silently added to chat context.
17. As a writer, I want to select or clear individual Highlights, so that my chat context precisely reflects my intent.
18. As a writer, I want a select-all checkbox that also exposes its partially selected state, so that I can manage a large list quickly and accurately.
19. As a writer, I want selection changes to remain while I close the panel or switch among open editor tabs, so that I can gather passages without losing work-in-progress context choices.
20. As a writer, I want Highlight Context Selection cleared when I close its PDF tab or restart the app, so that an old session choice is never mistaken for a saved PDF property.
21. As a writer, I want selecting Highlights to leave the PDF bytes, annotation data, and dirty state untouched, so that choosing chat context is never a document mutation.
22. As a writer, I want a newly created or edited Highlight to appear after its PDF Save succeeds, so that the list is based on durable PDF content.
23. As a writer, I want a failed Save to leave the list based on the last successful PDF version, so that unsaved annotation state is not represented as durable context.
24. As a writer, I want the current page, zoom, and rotation retained through the successful post-save PDF refresh, so that refreshing the saved Highlight index does not disorient me.
25. As a writer of a Protected PDF, I want to browse, navigate, and select its existing Highlights when the PDF can be opened read-only, so that read-only status disables only mutation.
26. As a writer, I want selected Highlight text identified by its PDF Document and physical page in chat context, so that I and the model can trace a passage to its source.
27. As a writer, I want selected Highlight passages placed ahead of ordinary PDF text in a chat request, so that my deliberate evidence has higher priority.
28. As a writer, I want selected Highlight text to use a reserved 30,000-character share of the existing 150,000-character PDF context capacity, so that targeted passages cannot be crowded out by broad PDF extraction.
29. As a writer, I want ordinary full-PDF context reduced to 120,000 characters when that PDF has selected Highlight context, so that the combined PDF contribution remains bounded at 150,000 characters.
30. As a writer, I want a visible warning when selected Highlight text exceeds its reserved capacity and is truncated, so that I can refine my selection before relying on chat.
31. As a writer, I want selected Highlights from a PDF to stay available after I switch to a non-PDF editor tab, so that I can write or ask a question while retaining the passages I chose.
32. As a writer, I want an inactive PDF with selected Highlights to contribute only those Highlights, so that explicit passage selection does not silently include the whole inactive document.
33. As a writer, I want existing active-PDF and Explorer context behaviour to remain intact when I have made no Highlight Context Selection, so that this feature does not change my established chat workflow.
34. As a writer, I want the Highlight List to work with the viewer's virtualized pages rather than force every page to render, so that large PDFs remain responsive.

## Implementation Decisions

- PDF.js remains the sole PDF document layer, in accordance with the existing architecture decision. The installed, pinned `pdfjs-dist` 6.3.289 API is the compatibility baseline; implementation and future upgrades must be checked against the official PDF.js documentation and that installed version.
- The feature surrounds the existing PDF.js viewer rather than replacing its page virtualization, rendering, selection, editor layers, annotation storage, or save flow. It uses documented viewer navigation behavior to reach an entry instead of calculating or manipulating page DOM positions itself.
- The Highlight List is a right-anchored viewer control independent of PDF Outline navigation. It is always rendered; its panel contents are lazily resolved when opened.
- The source is the PDF.js annotation model for the currently loaded, successfully saved PDF bytes. Candidate annotation records are obtained document-wide as native Highlight annotations; display annotations on their physical pages provide the text-overlaid content needed for list text. Entries are accepted only when they are text-anchored Highlight annotations with quadrilateral geometry.
- The implementation must not enumerate private annotation-editor instances, scrape annotation-layer DOM, maintain an application-side annotation database, or treat annotation-editor transient state as a list contract. This deliberately means unsaved edits are absent from the list.
- The list index is valid only for the current loaded saved PDF source. It is invalidated after a successful PDF save and rebuilt from the newly saved bytes through the established PDF load lifecycle. A failed save does not invalidate the existing list.
- After successful serialization and workspace persistence, the PDF tab receives a new file object for those persisted bytes. The viewer reload preserves page number, zoom scale, and rotation for this refresh, while PDF.js continues to own rendering and page virtualization.
- Each Highlight List entry carries a stable annotation identity for the currently loaded PDF version, physical one-based page number, source geometry, complete extracted text when available, and a 140-character display preview. The complete text is never truncated before chat-context budgeting.
- Navigation uses the viewer's public scroll/navigation surface and the annotation's saved geometry. It preserves the current zoom; for an entry without usable text, navigation falls back to the annotation page and remains available.
- Highlight Context Selection is application session state keyed by Document and current Highlight identity. It is owned above the PDF tab, flows through the existing editor-panel boundary, survives tab switches and panel closure, and is removed when its PDF tab closes or application state starts fresh. It is excluded from persisted open-tab state and from PDF annotation storage.
- The select-all control applies only to entries with extracted text. It is unchecked when none are selected, checked when all selectable entries are selected, and indeterminate otherwise. Rows with unavailable text stay navigable and visibly disabled for context selection.
- Chat context gains an explicit Prioritized PDF Highlight Context collection containing document identity/name, physical page, annotation identity, and full selected text. Request formatting places this collection after any explicit text selection and before ordinary active-file or checked-file context.
- A PDF's selected Highlight content is ordered in the same deterministic reading order as its list and uses a 30,000-character reserved budget. If ordinary full-document text for that PDF is included, its extraction limit becomes 120,000 characters, maintaining the existing 150,000-character maximum for the combined contribution. The UI exposes the resulting truncation state.
- A selected Highlight from an inactive PDF is an explicit context source only; it must not automatically enable broad extracted text for that PDF. Existing active-file and Explorer checked-file source semantics otherwise remain unchanged.
- Read-only and modification-restricted PDFs support list indexing, navigation, and Highlight Context Selection. Only annotation mutation stays disabled according to existing Protected PDF behavior.

## Testing Decisions

- The primary seam is the observable application workflow: open a PDF with saved native Highlights, open the right-side list, select entries, switch tabs as needed, submit chat context, and observe the resulting context/prompt ordering and source labels. This is the highest existing seam and avoids coupling tests to PDF.js private objects or React implementation details.
- Existing application-level PDF save and context tests are the prior art for retaining the latest persisted bytes, dirty-state behavior, chat-context assembly, and request formatting. New tests extend those workflows rather than create a separate test harness for state management.
- Dedicated viewer-component tests verify observable control behavior: always-visible icon, right-side panel and empty state, lazy request, reading-order list, 140-character preview/full-text accessible description, disabled textless selection, individual/select-all/indeterminate selection, and public viewer navigation after an entry activation.
- A version-pinned PDF.js fixture integration test uses native saved Highlights, including an imported Highlight and a Comment Highlight. It verifies that document-wide annotation discovery, page-level display data, extracted overlay text, physical page ordering, and re-opening successfully serialized output produce the expected list. This test is the upgrade guard for PDF.js behavior that is available in the installed runtime but not represented by a richer stable application annotation API.
- Save-flow tests verify that a successful save replaces the loaded PDF source and preserves page, zoom, and rotation while rebuilding the list; a failed persistence attempt leaves the previous saved list intact and does not expose unsaved entries.
- Chat-context and server-request contract tests verify full Highlight text, document/page labels, deterministic reading order, priority ahead of ordinary PDF text, 30,000/120,000 character budgeting, user-visible truncation status, and the rule that an inactive PDF contributes only selected Highlights.
- Regression coverage retains current PDF viewer virtual-page behavior, native annotation creation/editing, explicit Save behavior, Explorer checked-context behavior, and Protected PDF read-only rules.
- Accessibility tests cover keyboard reachability, checkbox labels and state, panel semantics, focus movement, and a non-hover method to obtain full preview text.

## Out of Scope

- Listing unsaved Highlights or synchronizing the panel with transient annotation-editor changes before Save.
- Ink, freehand drawing, stamps, shapes, links, and other non-text annotation types as Highlight List rows or chat sources.
- A second PDF or annotation persistence model, DOM-derived annotation indexing, custom PDF rendering, or a non-PDF.js annotation library.
- Persisting Highlight Context Selection into the PDF, workspace state, or a later application session.
- Automatically selecting any Highlight, automatically including the complete PDF of an inactive selected source, or increasing the existing 150,000-character PDF context capacity.
- A cross-document/global Highlight List, search/filtering, tagging, bulk annotation editing, OCR, or repair of PDFs without extractable Highlight text.
- Changes to native annotation authoring, color choice, Comment Highlight editing, or Protected PDF mutation policy.

## Further Notes

- This PRD uses the canonical terms PDF Highlight List, Highlight Context Selection, and Prioritized PDF Highlight Context.
- The documented PDF.js surface to validate during implementation includes `PDFDocumentProxy` annotation discovery and save behavior, `PDFPageProxy` display annotations, and the viewer's public page-navigation methods. The relevant references are the [PDF.js getting-started guide](https://mozilla.github.io/pdf.js/getting_started/?lang=en), [PDFDocumentProxy API](https://mozilla.github.io/pdf.js/api/draft/module-pdfjsLib-PDFDocumentProxy.html), and [PDFPageProxy API](https://mozilla.github.io/pdf.js/api/draft/module-pdfjsLib-PDFPageProxy.html).
- The list deliberately has a saved-content boundary. This is the lowest-custom-logic approach compatible with the current PDF.js integration and prevents a parallel, potentially divergent annotation index.
