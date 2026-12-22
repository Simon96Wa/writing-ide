# Deepen the Project Feedback Workflow

## Type

AFK

## What to build

Concentrate Project Feedback load, create, merge, vote, edit, delete, status, and failure behavior behind a deep workflow Module that consumes the server-scoped ProjectFeedbackStore. The application shell keeps only dialog launch and composition behavior; the dialog keeps presentation and input behavior.

## Acceptance criteria

- [ ] Project Feedback continues to load and save only through the server-scoped Store and Adapter established by ADR 0008.
- [ ] Creating, merging, voting, editing, deleting, and handling failures are owned by one workflow Interface rather than repeated in the application shell.
- [ ] The feedback dialog preserves current visibility, validation, disabled, error, and accessibility behavior.
- [ ] Workflow tests cover successful and failed transitions without mounting the complete application.
- [ ] Application tests retain only launch, close, availability, and representative wiring tracers.
- [ ] The existing sample-workspace behavior remains server-scoped and does not regain workspace-backed persistence.

## Offline behavior

- [ ] Project Feedback uses the central connectivity capability before a server request.
- [ ] Offline or server-unavailable feedback remains visibly unavailable while local Workspace, Explorer, and Editor behavior continues.
- [ ] No feedback data is silently persisted in a workspace or browser cache outside the established server path.

## Existing capabilities

- Inspected libraries and project abstractions: ProjectFeedbackStore, the server feedback Adapter, shared feedback parsing/serialization, and the existing dialog already provide the live behavior.
- Reusable APIs, components, or utilities: existing feedback domain transitions and dialog controls can be concentrated behind the workflow Module.
- Custom logic is necessary because the workflow is currently distributed across the application shell; no new persistence Adapter is necessary.

## Recommended LLM reasoning

- Model: gpt-5.6-terra
- Reasoning effort: high

## Blocked by

- #181 - Remove workspace-scoped Project Feedback access.

## Labels

- needs-triage
- feedback
- architecture
- testing
- refactoring

## Implementation notes

- Added a store-backed Project Feedback workflow with an external-store subscription interface. It owns server loading, latest-board merges, create, vote, edit, delete, availability checks, optimistic-vote rollback, and load cancellation.
- The App now owns only dialog launch, close protection, and composition; it subscribes to the workflow and passes its public operations directly to the dialog.
- The existing Project Feedback domain operations and server-scoped Store remain the single persistence path, preserving sample-workspace and offline behavior.

## Files changed

- `app/src/feedback/project-feedback-workflow.ts`
- `app/src/feedback/project-feedback-workflow.test.ts`
- `app/src/App.tsx`

## Validation

- Focused workflow tests, representative App composition test, and type checking pass.

## Blockers or notes for next iteration

- None.
