# Enforce the Zero-Warning Verification Gate

## Parent

- #264 - Eliminate ESLint Warning Debt.

## Type

AFK

## What to build

Close the final warning debt after every domain slice lands. Remove the obsolete browser file-access assignment, verify that the complete repository emits no ESLint warning, replace the temporary 76-warning allowance with a zero-warning gate, and record the final behavior and runtime proof without suppressing diagnostics or weakening tests.

## Acceptance criteria

- [ ] The obsolete browser file-access assignment is removed without changing permission or handle behavior.
- [ ] The standard lint command enforces `--max-warnings 0` and the complete repository passes with zero errors and zero warnings.
- [ ] No lint rule, file, diagnostic category, or generated warning output is disabled, ignored, filtered, or downgraded to satisfy the gate.
- [ ] Typecheck and the production build pass without a new warning attributable to this PRD.
- [ ] Three consecutive complete-suite runs pass with the bounded worker configuration, no unexplained skip, no blanket timeout increase, and comparable durations recorded.
- [ ] The final record maps every removed warning category to its surviving product or Adapter contracts and records the reduction from 76 to zero.
- [ ] Obsolete warning-budget commentary, fixtures, helpers, or tests are removed or updated with the final proof.

## Offline behavior

- [ ] Local Workspace, Document, Thread, Editor, Explorer, and PDF behavior remains usable without network connectivity.
- [ ] Every server-dependent path continues to use the central `connectivity/capabilities` boundary.
- [ ] Offline mode triggers no silent request and creates no workspace or user-data cache.
- [ ] Offline, reconnection, server-unavailable, permission, and unavailable-handle suites pass in the final complete run.

## Existing capabilities

- Inspected libraries and project abstractions: ESLint `--max-warnings`, the existing bounded Vitest topology, typecheck/build scripts, Browser WorkspaceFileAccess permission flow, and the focused contracts owned by issues #265 through #270.
- Reusable APIs, components, or utilities: the standard verification scripts, existing warning classification, complete-suite reporter, and local/offline test matrices.
- Custom logic is necessary because the repository needs one enforced convergence gate and an auditable final proof after independently implemented warning-removal slices.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: medium

## Blocked by

- #265 - Stabilize Explorer React Boundaries.
- #266 - Stabilize Editor React Lifecycles.
- #267 - Stabilize Application Workspace Orchestration.
- #268 - Stabilize Assistant Runtime React Boundaries.
- #269 - Remove Supporting UI Lifecycle Warnings.
- #270 - Stabilize PDF Viewer Refs and Effects.

## Labels

- needs-triage
- lint
- testing
- reliability
- refactoring
