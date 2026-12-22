# Stabilize PDF Viewer Refs and Effects

## Parent

- #264 - Eliminate ESLint Warning Debt.

## Type

AFK

## What to build

Remove all five ESLint warnings from the PDF Viewer boundary while keeping PDF.js as the sole PDF Document layer. Replace render-time callback Ref updates and cascading tool-state Effects with stable event or lifecycle ownership so rendering, selection, navigation, annotations, dirty state, and explicit saving retain their current behavior.

## Acceptance criteria

- [ ] The PDF Viewer boundary emits zero ESLint warnings, including all Ref and Effect state-transition diagnostics.
- [ ] PDF.js remains responsible for rendering, text selection, outlines, annotations, serialization, and viewer scale behavior according to ADR 0013.
- [ ] Current callbacks always reach the PDF Viewer without mutable Ref access during render.
- [ ] Highlight and Ink tools, color menus, active-tab transitions, permissions, dirty state, and explicit Save behavior remain unchanged.
- [ ] Obsolete Ref plumbing, state, fixtures, helpers, or tests exposed by the cleanup are removed.
- [ ] No lint suppression, artificial async state reset, PDF model duplication, or weakened fixture assertion is introduced.
- [ ] Focused PdfViewerTab tests, local PDF.js fixtures, typecheck, and scoped lint pass.

## Offline behavior

- [ ] Local PDF viewing, navigation, selection, annotation, and explicit saving remain available without a server.
- [ ] Any server-backed chat-context action continues to use the central capability boundary.
- [ ] Offline mode triggers no silent request and introduces no PDF or workspace cache.
- [ ] Local fixture, permission, save, and unavailable-capability paths remain covered.

## Existing capabilities

- Inspected libraries and project abstractions: PDF.js viewer and annotation APIs, ADR 0013, the local version-pinned PDF fixture, permission helpers, and PDF mutation serialization.
- Reusable APIs, components, or utilities: PDF.js callbacks, existing stable event handlers, viewport helpers, annotation utilities, and focused PdfViewerTab contracts.
- Custom logic is necessary because active tool state, native annotation editing, Document dirty state, and explicit Save integration are Writingi-owned behavior around PDF.js.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: high

## Blocked by

None - can start immediately.

## Labels

- needs-triage
- pdf
- react
- lint
- pdfjs

