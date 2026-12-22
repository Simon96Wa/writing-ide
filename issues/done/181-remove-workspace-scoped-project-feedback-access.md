# Remove workspace-scoped Project Feedback access

## Type

AFK

## What to build

Remove the obsolete Project Feedback read/write path from the `WorkspaceFileAccess` Interface. Project Feedback must continue to use the browser `ProjectFeedbackStore` and its TypeScript-server Adapter, as established by ADR 0008. Retain the shared Project Feedback parsing, ordering, and serialization Module; remove only its unused workspace-backed Adapter and tests.

Scope note: #243 removed the separate unreachable workspace-capability branch while preserving server-scoped Feedback availability. This issue retains ownership of removing the `WorkspaceFileAccess` operations, workspace-backed Adapter path, and their tests.

## Acceptance criteria

- [x] The production Project Feedback workflow continues to load and save through `browserProjectFeedbackStore` and the server-scoped Adapter, independently of open Explorer Entries.
- [x] `WorkspaceFileAccess`, its Browser and sample Adapters, and App test fakes no longer expose `readProjectFile` or `writeProjectFile`.
- [x] The unused `loadProjectFeedback` and `saveProjectFeedback` workspace functions and their dedicated tests are removed, while shared parsing, ordering, and serialization behavior remains covered.
- [x] Project Feedback remains available in the sample workspace when connectivity allows it, matching ADR 0008.
- [x] Automated tests prove that Project Feedback behavior is unchanged through its server-scoped Seam and that no workspace-backed path remains.

## Offline behavior

- [x] No local workspace access is introduced for Project Feedback.
- [x] Project Feedback continues to use the central `connectivity/capabilities` Module when the server is unavailable.
- [x] Offline mode triggers no Project Feedback request and does not cache workspace or user data without explicit control.
- [x] Local editor and Explorer work remain available while Project Feedback is unavailable.

## Existing capabilities

- Inspected libraries and project abstractions: `browserProjectFeedbackStore`, `ProjectFeedbackStore`, the TypeScript server feedback Adapter, and ADR 0008 already provide the live Project Feedback path.
- Reusable APIs, components, or utilities: `parseProjectFeedbackFile`, `buildProjectFeedbackFile`, and `serializeProjectFeedbackFile` remain the shared Project Feedback Module used by the server Adapter.
- Custom logic is not necessary because the workspace-backed path has no production caller; this is a deletion-test refactor.

## Blocked by

None - can start immediately.

## Labels

- needs-triage
- architecture
- feedback

## Implementation notes (2026-09-12)

- Kept Project Feedback server-scoped through `browserProjectFeedbackStore`; its focused load/save contract now verifies requests to `/api/project-feedback` without a `WorkspaceFileAccess` dependency.
- Removed `readProjectFile` and `writeProjectFile` from the workspace boundary, browser and sample adapters, app test fakes, and the obsolete browser-handle tests.
- Removed the unused workspace feedback load/save helpers and their dedicated tests. Shared parsing, ordering, serialization, path, and empty-file values remain because the TypeScript server Adapter uses them.
- Files changed: `app/src/utils/file-access.ts`, `app/src/utils/browser-file-access.ts`, `app/src/onboarding/sample-workspace.ts`, feedback modules/tests, and affected application test fakes.
- Focused node, integration, browser-access, and server-adapter checks pass; typecheck passes.
- #247 removed the obsolete broad Explorer interaction matrix that caused the unrelated feedback-loop blocker. The complete suite and typecheck now pass.
