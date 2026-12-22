# Decide and Prove the Full-Document PDF Printing Route

## Parent

- #186 - PDF Reader and Native Annotations

## Type

HITL

## What to build

Produce a short, evidence-backed technical decision for printing a complete virtualized PDF reader Document, including current unsaved native annotations, without writing the Document to disk. The decision must validate the selected PDF.js-compatible route with a local browser fixture before the Print control is implemented.

## Acceptance criteria

- [ ] The investigation evaluates the installed `pdfjs-dist` 6.3.289 public APIs and the stock PDF.js viewer integration before considering custom rendering.
- [ ] A local browser fixture proves that the proposed route prints every page of a virtualized multi-page PDF, not merely currently rendered page DOM, and includes an unsaved native Highlight and Ink annotation.
- [ ] The route invokes no workspace write and leaves Document dirty state, serialized bytes, and scheduled Auto-save state unchanged.
- [ ] The decision records the selected route, browser support, accessibility implications, test strategy, and any necessary change to this backlog; it explicitly rejects use of `AnnotationStorage.serializable` or `AnnotationStorage.print`, which PDF.js marks internal.
- [ ] If no public, compatible route is demonstrably available in 6.3.289, the issue is marked blocked with evidence and #206 is revised rather than implementing a partial `window.print()` path.

## Offline behavior

- [ ] Validation runs against local fixtures and bundled PDF.js assets without network dependencies.
- [ ] Printing must not upload PDF or annotation content and must not create an annotation sidecar cache.
- [ ] Offline browser behavior and blocked/unsupported print states are documented and tested.

## Existing capabilities

- Inspected libraries and project abstractions: `PDFViewer` virtualizes page surfaces, exposes `printingallowed` through its EventBus when permissions are enabled, and does not expose a public printing method in the installed component bundle. [PDFViewer composition](https://github.com/mozilla/pdf.js/blob/v6.3.289/web/pdf_viewer.js#L2584-L2782), [permission-driven print availability](https://github.com/mozilla/pdf.js/blob/v6.3.289/web/pdf_viewer.js#L3401-L3467).
- Reusable APIs, components, or utilities: local PDF fixtures, PdfViewerTab's EventBus, permission gate from #200, and the existing native Highlight serializer.
- Custom logic is not authorised until the fixture establishes that it is necessary and preserves full-document/native-annotation output. The app must not print only the current virtual DOM.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: xhigh

## Blocked by

- #200 - Honor PDF Permissions in Reader Controls

## Labels

- needs-triage
- pdf
- printing
- spike
- architecture
