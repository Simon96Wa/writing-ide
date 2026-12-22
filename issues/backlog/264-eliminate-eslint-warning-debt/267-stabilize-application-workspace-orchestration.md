# Stabilize Application Workspace Orchestration

## Parent

- #264 - Eliminate ESLint Warning Debt.

## Type

AFK

## What to build

Remove all 17 ESLint warnings from the application shell while preserving its composition role. Make Workspace Session, Explorer working-set, Document, tab, save, suggestion-thread, and Panel callbacks depend on stable authoritative inputs so no callback or Effect can retain stale orchestration state. Move non-component exports to cohesive Modules where required for Fast Refresh.

## Acceptance criteria

- [ ] The application shell emits zero ESLint warnings, including all Hook dependency and Fast Refresh diagnostics.
- [ ] Every corrected dependency either references a stable callback or intentionally moves ownership into an existing Controller, Store, or semantic Module.
- [ ] Workspace restoration, sample/real mode transitions, Explorer Entry mutations, Document identity, tabs, saves, checked context, Favorites, suggestion Threads, and Panel composition remain unchanged.
- [ ] Application tests remain composition and wiring tracers rather than regaining child-Module behavior matrices.
- [ ] Obsolete callbacks, exports, fixtures, or tests uncovered by the cleanup are removed.
- [ ] No dependency warning is silenced with an inline disable, unstable identity workaround, or intentionally incomplete array.
- [ ] Focused application, persistence, departure, and Panel suites, typecheck, and scoped lint pass.

## Offline behavior

- [ ] Restored local Documents, Explorer Entries, tabs, and saves continue to work without a server.
- [ ] Server-backed features continue to consult the central `connectivity/capabilities` boundary independently.
- [ ] Offline mode issues no silent request and introduces no new workspace or user-data cache.
- [ ] Existing startup, restoration, PWA, and unavailable-capability tests remain green.

## Existing capabilities

- Inspected libraries and project abstractions: Explorer working-set state, WorkspaceFileAccess, Document departure controller, suggestion Store, responsive Panel controller, and React stable callback semantics.
- Reusable APIs, components, or utilities: existing deep Modules and Controllers established under PRD 243, application composition tests, and persistence integration tests.
- Custom logic is necessary because the application shell still coordinates transitions across otherwise independent product Modules and must pass current authoritative values between them.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: xhigh

## Blocked by

None - can start immediately.

## Labels

- needs-triage
- application
- workspace
- react
- lint
