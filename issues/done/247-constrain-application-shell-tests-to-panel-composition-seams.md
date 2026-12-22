# Constrain Application-Shell Tests to Panel Composition Seams

## Type

AFK

## What to build

Reduce the application-shell test surface to composition, wiring, and a small set of end-to-end tracers. Child Panel, Adapter, Store, PWA, and connectivity matrices remain tested at their existing deeper Interfaces. The application continues to own integration among those Interfaces without mounting heavy real Panels for every unrelated assertion.

## Acceptance criteria

- [ ] Application tests retain representative flows for workspace restoration, panel composition, dirty-save protection, responsive transitions, PWA availability, connectivity gating, and Project Feedback opening.
- [ ] Application tests no longer repeat detailed Explorer mutation, PDF viewer, Project Feedback workflow, Settings Store, PWA state-machine, or Tiptap command matrices already covered below the application Seam.
- [ ] Heavy child Panels are replaced by narrow contracts where their internal behavior is irrelevant to the application assertion.
- [ ] At least one tracer continues to prove each Panel's application wiring and accessibility-relevant launch path.
- [ ] The application suite becomes materially smaller and its comparable runtime is recorded without weakening surviving behavior assertions.
- [ ] Chat runtime internals and ADR 0014 remain outside this ticket's scope.

## Offline behavior

- [ ] Application tracers retain local Workspace operation while server-dependent features are unavailable.
- [ ] PWA and connectivity behavior remains represented through the existing central capability Seam.
- [ ] No test double starts a live assistant or Project Feedback request.

## Existing capabilities

- Inspected libraries and project abstractions: Panel contracts, WorkspaceFileAccess, ProjectFeedbackStore, offline-app, connectivity capabilities, and the existing focused Panel suites already define deeper test seams.
- Reusable APIs, components, or utilities: current application render helpers and focused Explorer, Editor, PDF, PWA, feedback, and settings tests provide the behavioral coverage to retain.
- Custom logic is not necessary; this slice changes test placement and composition seams rather than adding an application test framework.

## Recommended LLM reasoning

- Model: gpt-5.6-terra
- Reasoning effort: high

## Blocked by

- #244 - Establish Tiered Vitest Topology and Stable Parallelism.

## Labels

- needs-triage
- testing
- application-shell
- performance
- refactoring

## Implementation notes

- Replaced the broad `App.test.tsx` matrix with six application-composition tracers. The application suite now proves workspace restoration and the Explorer-to-Editor launch path, dirty-document PWA-update protection, the PWA install capability, responsive panel transitions, connectivity gating, and the Project Feedback launch/close path.
- The Explorer, Editor, Chat, and Project Feedback implementations are narrow test contracts in this suite. Their mutation, editor, PDF, feedback-workflow, settings, PWA-state-machine, and chat-runtime behaviors remain covered at their dedicated seams.
- Kept the real accessible menu bar and the central application wiring. No double starts a live assistant or Project Feedback request.
- Comparable focused integration run: 6 tests, 1.38 s test execution (7.56 s Vitest duration). The recorded pre-refactor `App.test.tsx` baseline was 101.96 s in the Vitest results cache; environment/bootstrap differences mean this is indicative rather than a strictly controlled benchmark.

## Files changed

- `app/src/__tests__/App.test.tsx`

## Verification and next iteration

- Passed: `npm.cmd exec vitest -- run --project=integration src/__tests__/App.test.tsx` (6 passed).
- Passed: `npm.cmd run typecheck`.
- Passed: `npm.cmd run test` in a normal terminal (47 test files passed; 566 tests passed, 7 skipped; 90.35 s duration).
