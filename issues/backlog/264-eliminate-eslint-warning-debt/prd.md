# Eliminate ESLint Warning Debt

## Problem Statement

The project currently passes lint with 76 warnings. The enforced warning budget prevents that number from growing, but the warnings still obscure new lifecycle mistakes and identify real maintenance risks in central application, Explorer, Editor, Chat, PDF, Settings, Feedback, and file-access paths.

The warning set contains missing Hook dependencies, synchronous state transitions inside Effects, render-time Ref access, mixed component/helper exports that weaken Fast Refresh, and one obsolete assignment. Some warnings sit at third-party Adapter boundaries where careless cleanup could change writer-visible behavior. Treating them as one bulk cleanup would make regressions difficult to localize and review.

## Solution

Remove the warning debt through independently verifiable domain slices. Each slice resolves warnings at the highest existing product or Adapter Seam, preserves the relevant writer-visible contracts, and leaves no local suppression or disabled lint rule behind. Generic interaction remains owned by the installed libraries: React Complex Tree owns tree interaction, Tiptap owns editor commands, PDF.js owns the PDF Document layer, and assistant-ui retains the transitional Thread runtime boundary established by ADR 0014.

After all domain slices pass, remove the final file-access warning, set the standard lint command to a zero-warning budget, and run the complete verification surface. The budget may only move downward during implementation and must end at zero.

## User Stories

1. As a contributor, I want lint output to contain no inherited warnings, so that a new warning is immediately visible.
2. As a reviewer, I want the standard lint command to fail on any warning, so that warning-free status cannot silently regress.
3. As a maintainer, I want Hook dependency lists to represent actual reactive inputs, so that callbacks and Effects do not retain stale values.
4. As a maintainer, I want state transitions to originate from events, derived state, or external-store subscriptions where appropriate, so that Effects do not create avoidable render cascades.
5. As a maintainer, I want Refs read and written outside render-sensitive paths, so that React rendering remains predictable.
6. As a contributor, I want component modules to expose Fast Refresh-compatible boundaries, so that local development refreshes reliably.
7. As a writer, I want Explorer focus, expansion, rename, move, checked-context, Favorite, and read-only behavior unchanged during cleanup.
8. As a writer, I want Editor formatting, selection, Bubble Rewrite Request locks, and suggestion review behavior unchanged during cleanup.
9. As a returning writer, I want workspace restoration, Document identity, tabs, saving, and Panel behavior unchanged during application orchestration cleanup.
10. As a writer, I want Chat Threads, background runs, cancellation, persistence, and offline history unchanged during runtime cleanup.
11. As a writer, I want Settings, model selection, Project Feedback, menus, and popovers to reset and reopen consistently.
12. As a writer, I want PDF rendering, navigation, selection, annotations, dirty state, and explicit Save behavior unchanged during Ref cleanup.
13. As an offline writer, I want local Documents and persisted Thread history to remain usable without silent server requests.
14. As a reviewer, I want each warning-removal slice protected by existing high-level behavior contracts, so that lint compliance does not replace product verification.
15. As a maintainer, I want obsolete helpers, exports, and state synchronization removed when a warning exposes them, so that warning cleanup also reduces complexity.
16. As a contributor, I want warning removal to avoid rule suppression, artificial asynchronous deferral, or weakened assertions, so that the result improves the implementation rather than hiding diagnostics.
17. As a maintainer, I want the final warning counts recorded by rule and domain, so that the reduction from 76 to zero is auditable.
18. As a reviewer, I want typecheck, production build, focused suites, and repeated complete-suite runs to remain green, so that the cleanup is safe to merge.

## Implementation Decisions

- Work is divided by product and Adapter boundary rather than by lint rule, allowing each slice to preserve a coherent behavior surface.
- The starting baseline is 76 warnings: 24 Fast Refresh boundary warnings, 20 Hook dependency warnings, 17 Effect state-transition warnings, 14 Ref warnings, and one obsolete assignment.
- The implementation must correct the cause of each warning. Inline disables, configuration exceptions, blanket rule downgrades, and warning-output filtering are not accepted.
- Artificial timer, microtask, or Promise deferral added solely to evade Effect diagnostics is not accepted.
- Existing semantic Modules, Controllers, Stores, and Adapters are preferred over new component-local synchronization logic.
- Non-component exports move to cohesive domain or presentation Modules when this improves Fast Refresh boundaries. Public Interfaces must not be widened only for tests.
- React Complex Tree continues to own generic Explorer interaction according to ADR 0004.
- Bubble Rewrite Requests remain ephemeral and independent of Chat Threads according to ADR 0009.
- PDF.js remains the sole PDF Document layer according to ADR 0013.
- The current assistant-ui compatibility bridge remains functionally frozen according to ADR 0014; warning cleanup must not redesign or prematurely remove it.
- The global lint budget may be ratcheted down as slices land, but parallel implementation must not create package-script conflicts. The final verification slice owns the mandatory zero-warning gate.
- No persistence schema, network contract, workspace cache, or user-data model changes are required.

## Testing Decisions

- A good test asserts writer-visible behavior or an established Module/Adapter contract, not a Hook implementation detail or the absence of a particular internal function.
- Each slice runs ESLint on its owned modules and must leave those modules at zero warnings.
- Explorer cleanup is protected by semantic Explorer tests and the real React Complex Tree Adapter contract suite.
- Editor cleanup is protected by Tiptap Markdown, selection-lock, Bubble Rewrite Request, and suggestion-review contracts.
- Application cleanup is protected by application composition, workspace restoration, Document persistence, and responsive Panel tests.
- Assistant runtime cleanup is protected by Thread repository, provider-backed background-run, cancellation, branch, and offline-history contracts.
- Supporting UI cleanup is protected by focused Chat, Settings, Project Feedback, Context Menu, Popover, and model-picker tests.
- PDF cleanup is protected by local PDF.js fixtures and focused PdfViewerTab contracts.
- Existing test seams are preferred. New tests are added only where current behavior is not observable at a stable Seam.
- Every slice runs typecheck and its focused suites. The final slice runs lint with a zero-warning budget, typecheck, production build, and three consecutive complete-suite runs.
- No test is skipped, weakened, globally serialized, or given a blanket timeout increase to make the cleanup pass.

## Out of Scope

- Adding new writer-visible features or redesigning existing workflows.
- Replacing React Complex Tree, Tiptap, PDF.js, assistant-ui, React Testing Library, or ESLint.
- Removing the transitional assistant-ui runtime before the public upstream boundary required by ADR 0014 exists.
- Broad performance optimization, bundle splitting, or unrelated formatting changes.
- Changing offline persistence, server capabilities, API contracts, or workspace caching policy.
- Enabling React Compiler as part of the warning cleanup.

## Further Notes

- The initial domain distribution is: application shell 17, Explorer 17, Editor 17, assistant runtime and IndexedDB Thread Adapter 9, supporting UI 10, PDF Viewer 5, and browser file access 1.
- The current `--max-warnings 76` setting is a temporary ratchet, not an accepted steady state.
- Domain slices are intentionally independent. The final verification slice is blocked by all domain slices and is the only mandatory convergence point.
