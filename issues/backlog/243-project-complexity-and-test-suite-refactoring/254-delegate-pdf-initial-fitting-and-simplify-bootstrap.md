# Delegate PDF Initial Fitting and Simplify Bootstrap

## Type

AFK

## What to build

Implement the approved PDF initial-width contract using the public PDF.js viewer surface. Remove superseded page-one scale arithmetic and reduce duplicate core/viewer bootstrap responsibility while preserving explicit zoom, page navigation, Find, Outline, permissions, annotations, and Save behavior.

## Acceptance criteria

- [ ] The initial PDF width exactly follows the decision recorded by #253.
- [ ] When `page-width` is approved, the PDF viewer uses its documented public symbolic scale behavior instead of custom page-width arithmetic.
- [ ] Superseded first-page measurement, width-ratio arithmetic, and their implementation-detail tests are removed.
- [ ] Core and viewer loading have one clear bootstrap responsibility without changing the loaded PDF.js version or document-layer ownership.
- [ ] Explicit writer zoom stops automatic fitting according to the existing reader contract.
- [ ] Page navigation, Find, Outline, rotation, protected-PDF controls, native Highlights, Ink, dirty state, and explicit Save remain covered by focused tests.
- [ ] The PDF fixture integration runs without unexplained environment warnings or documents any version-pinned limitation that cannot be removed.

## Offline behavior

- [ ] PDF reading, fitting, navigation, and annotation behavior remain local and require no server.
- [ ] The refactor does not alter PDF byte persistence or create new caching behavior.

## Existing capabilities

- Inspected libraries and project abstractions: PDF.js PDFViewer, PDFLinkService, PDFFindController, EventBus, annotation APIs, and the existing PDF fixture are the established reader capabilities.
- Reusable APIs, components, or utilities: current reader controls, permission helpers, fixture integration, and PDF save workflow provide the behavior contracts.
- Custom logic is necessary only where the decision from #253 requires a visual contract unavailable through the public PDF.js surface.

## Recommended LLM reasoning

- Model: gpt-5.6-terra
- Reasoning effort: high

## Blocked by

- #253 - Decide the PDF Initial-Width Contract.

## Labels

- needs-triage
- pdf
- pdfjs
- testing
- refactoring
