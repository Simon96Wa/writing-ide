# Establish Tiered Vitest Topology and Stable Parallelism

## Type

AFK

## What to build

Implement the test-topology slice from the [Project Complexity and Test Suite Refactoring PRD](prd.md). Run pure and server Modules in Node, UI suites in a minimal DOM environment, and intentionally broad integrations with their own setup. Make bounded parallel execution the normal path without changing product behavior or hiding flakes through larger blanket timeouts.

## Acceptance criteria

- [x] Pure utility, Store, Adapter, PWA, and server suites run without jsdom, Testing Library, or browser-only global setup unless their actual contract requires it.
- [x] DOM suites receive only the DOM polyfills and cleanup they need; IndexedDB and SDK-specific setup are not global defaults.
- [x] Broad application and library integrations retain an explicit environment and setup policy.
- [x] The normal full-test command uses a bounded parallel worker count proven stable by three consecutive complete runs.
- [x] The normal suite completes below the PRD's 180-second phase-one target on the reference machine without retries or blanket timeout increases.
- [x] Test outcomes remain equivalent to the baseline apart from tests deliberately removed by approved deletion tickets.
- [x] The resulting topology and comparable timing are documented in the implementation record.

## Offline behavior

- [x] Local tests remain self-contained and make no live network request.
- [x] Server-contract suites continue to use controlled fakes rather than requiring a reachable server.
- [x] No test setup introduces workspace or user-data persistence outside its existing test fixture lifecycle.

## Existing capabilities

- Inspected libraries and project abstractions: Vitest provides per-project environments and file-level parallelism; the existing test setup, fake IndexedDB, and DOM polyfills can be scoped rather than recreated.
- Reusable APIs, components, or utilities: current pure utility suites, server suites, focused Panel tests, and application integrations provide the classification prior art.
- Custom logic is necessary only to express the project's test topology; no new test runner or persistence mechanism is required.

## Implementation record

- `app/vite.config.ts` defines three explicit Vitest projects. `node` runs pure, server, PWA-template, store, Adapter, and utility contracts in Node without setup files. `dom` runs focused browser contracts in jsdom with only Testing Library matchers and cleanup. `integration` runs broad application, PDF, IndexedDB, assistant-ui, and React Complex Tree coverage in jsdom with the existing specialized fixture setup.
- `app/src/test/setup-dom.ts` is the minimal DOM setup. The former global setup is now imported only by the integration project, so fake IndexedDB, React Complex Tree's test double, layout geometry polyfills, and SDK-specific behavior are not defaults for Node or focused DOM suites.
- The normal `npm.cmd test` command uses Vitest's bounded two-worker configuration and dot reporter. No test timeout was changed.
- On the reference machine, three complete normal runs without retries passed in 145.68 s, 154.03 s, and 146.35 s (mean: 148.69 s), all below the phase-one 180-second target. The current worktree's 44 discovered test files passed; the earlier PRD baseline had one additional file before approved deletion work.
- Focused verification also passed: Node project (21 files, 118 tests), DOM project (10 files), integration project (13 files, 563 tests), `npm.cmd run typecheck`, and `npm.cmd run lint`.

## Recommended LLM reasoning

- Model: gpt-5.6-terra
- Reasoning effort: high

## Blocked by

None - can start immediately.

## Labels

- needs-triage
- testing
- performance
- refactoring
