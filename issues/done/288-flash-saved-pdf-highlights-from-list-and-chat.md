# Flash Saved PDF Highlights from List and Chat

## Type

AFK

## What to build

When a writer activates a saved PDF Highlight in the Highlight List or clicks its attachment in the chat Composer or message history, navigate to that Highlight and briefly illuminate its rendered annotation. Keep PDF.js responsible for PDF navigation and rendering. PDF text-selection attachments are outside this issue.

## Acceptance criteria

- [x] Activating a Highlight List row retains the current zoom and briefly illuminates that exact saved Highlight, including after a virtualized page renders.
- [x] Clicking a PDF Highlight attachment in the Composer or message history opens or activates its source PDF, navigates to the saved Highlight, and briefly illuminates it. Repeated clicks work.
- [x] Other attachment kinds keep their existing behavior; removing a pending attachment does not trigger navigation.
- [x] Missing documents or changed/deleted Highlights fail gracefully without illuminating an unrelated annotation or mutating the PDF.
- [x] Closing a PDF tab retains its pending Highlight attachments and context choices; manually reopening it does not replay the last attachment click.
- [x] Focused PDF viewer, chat, and App tests cover the navigation handoff and the transient effect.

## Offline behavior

- [x] Navigation and illumination use the local workspace and bundled PDF.js without assistant connectivity.
- [x] No PDF content is uploaded or persisted by this interaction.

## Existing capabilities

- Inspected libraries and project abstractions: `pdfjs-dist` 6.3.289, [`PDFLinkService.goToDestination`](https://github.com/mozilla/pdf.js/blob/v6.3.289/web/pdf_link_service.js), [`PDFPageProxy.getAnnotations`](https://mozilla.github.io/pdf.js/api/draft/module-pdfjsLib-PDFPageProxy.html), PDF.js [annotation-layer rendering and `data-annotation-id`](https://github.com/mozilla/pdf.js/blob/v6.3.289/src/display/annotation_layer.js), the existing saved Highlight index and link-return flash, and the existing chat document-opening path.
- Reusable APIs, components, or utilities: Highlight List coordinates, Highlight attachment document/annotation/page identity, App tab opening, PDF viewer's event bus, and the current flash animation.
- Custom logic is necessary because PDF.js has no product-level command to illuminate a particular saved annotation after navigation or after opening a document from a chat attachment.

## Recommended LLM reasoning

- Model: gpt-6-astra
- Reasoning effort: high

## Blocked by

None - can start immediately.

## Labels

- needs-triage
- pdf
- chat
- interaction

## Implementation notes

- Reused the PDF reader's `PDFLinkService` destination route and temporary link-flash animation. A Highlight flashes once its PDF.js annotation layer contains the matching ID; delayed virtualized rendering is handled by the existing `annotationlayerrendered` event bus.
- Chat Highlight cards send their already stored document, annotation, and page identity through the existing tab-opening flow. The viewer reads the one relevant page through PDF.js and navigates to its coordinates; the attachment snapshot and PDF save flow stay unchanged.
- A closed PDF leaves pending Highlight attachments and session choices intact. Closing clears the one-shot navigation request so manual reopening starts at the normal reader position. A later attachment click makes a fresh request.
- If a saved Highlight is no longer found, the viewer opens its known page without flashing another annotation.

## Verification

- Focused PDF viewer, ChatPanel, and App suites: 153 tests passed.
- `npm.cmd --prefix app run typecheck`: passed.
- `npm.cmd --prefix app run lint`: passed with 0 errors and 73 existing warnings.
- `git diff --check`: passed.
