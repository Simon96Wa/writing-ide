---
name: tdd
description: Test-driven development with red-green-refactor loop. Use when user wants to build features or fix bugs using TDD, mentions "red-green-refactor", wants integration tests, or asks for test-first development.
---

# Test-Driven Development

## Philosophy

**Core principle**: Tests should verify behavior through public interfaces, not implementation details. Code can change entirely; tests shouldn't.

**Good tests** exercise real code paths through the narrowest public boundary that owns the behavior. They describe _what_ the system does, not _how_ it does it. A good test reads like a specification - "user can checkout with valid cart" tells you exactly what capability exists. These tests survive refactors because they don't care about internal structure.

**Bad tests** are coupled to implementation. They mock internal collaborators, test private methods, or verify through external means (like querying a database directly instead of using the interface). The warning sign: your test breaks when you refactor, but behavior hasn't changed. If you rename an internal function and tests fail, those tests were testing implementation, not behavior.

See [tests.md](tests.md) for examples and [mocking.md](mocking.md) for mocking guidelines.

## Anti-Pattern: Horizontal Slices

**DO NOT write all tests first, then all implementation.** This is "horizontal slicing" - treating RED as "write all tests" and GREEN as "write all code."

This produces **crap tests**:

- Tests written in bulk test _imagined_ behavior, not _actual_ behavior
- You end up testing the _shape_ of things (data structures, function signatures) rather than user-facing behavior
- Tests become insensitive to real changes - they pass when behavior breaks, fail when behavior is fine
- You outrun your headlights, committing to test structure before understanding the implementation

**Correct approach**: Vertical slices via tracer bullets. One test → one implementation → repeat. Each test responds to what you learned from the previous cycle. Because you just wrote the code, you know exactly what behavior matters and how to verify it.

```
WRONG (horizontal):
  RED:   test1, test2, test3, test4, test5
  GREEN: impl1, impl2, impl3, impl4, impl5

RIGHT (vertical):
  RED→GREEN: test1→impl1
  RED→GREEN: test2→impl2
  RED→GREEN: test3→impl3
  ...
```

## Workflow

### 1. Planning

When exploring the codebase, use the project's domain glossary so that test names and interface vocabulary match the project's language, and respect ADRs in the area you're touching.

Before writing any code:

- [ ] Confirm with user what interface changes are needed
- [ ] Confirm with user which behaviors to test (prioritize)
- [ ] Identify opportunities for [deep modules](deep-modules.md) (small interface, deep implementation)
- [ ] Design interfaces for [testability](interface-design.md)
- [ ] List the behaviors to test (not implementation steps)
- [ ] Get user approval on the plan

Ask: "What should the public interface look like? Which behaviors are most important to test?"

**You can't test everything.** Confirm with the user exactly which behaviors matter most. Focus testing effort on critical paths and complex logic, not every possible edge case.

### Test Ownership Gate

Before writing a test, name the one primary owner of its behavior:

- **Semantic module:** product rules, validation, eligibility, and state derivation.
- **I/O Adapter:** persistence, handles, external-boundary failures, and cleanup.
- **Third-party library:** generic focus, keyboard, inline rename, or drag-and-drop behavior.
- **UI Adapter/component:** visible rendering, accessibility, and a representative writer-visible interaction.

Search the focused tests at that owner before adding coverage. Write a new test only for an observable gap at its primary owner. Do not repeat the same rule in a broader layer merely to increase confidence.

A broader integration test is justified only when it covers a distinct composition risk that the owner-level test cannot detect; state that risk in the test name or adjacent comment. For library-owned interaction, keep one small real-library contract test. Do not recreate library behavior with mocks, custom fixtures, or hand-simulated events.

When refactoring without changing behavior, move or remove tests that no longer sit at the correct owner instead of adding another safety-net test.

### Test Environment

Choose the smallest test environment that matches the behavior's public contract:

- `node`: Pure utilities, server contracts, Adapters, and Stores that do not require browser APIs. Do not import Testing Library or rely on `window`, `document`, `localStorage`, or IndexedDB.
- `dom`: Focused browser behavior that genuinely requires DOM or browser storage. This project provides Testing Library matchers and cleanup only.
- `integration`: Broad application, SDK, IndexedDB, PDF, layout, or React Complex Tree behavior. This is the only project with specialized browser setup and test doubles.

Before writing a new test file, confirm that its path is included by the matching Vitest project in `app/vite.config.ts`. The projects use explicit `include` rules; a test outside those rules does not run as part of `npm.cmd test`.

### 2. Tracer Bullet

Write ONE test that confirms ONE thing about the system:

```
RED:   Write test for first behavior → test fails
GREEN: Write minimal code to pass → test passes
```

This is your tracer bullet - proves the path works end-to-end.

Run the tracer bullet in its selected project:

```powershell
npm.cmd exec vitest -- run --project=<node|dom|integration> <test-file>
```

### 3. Incremental Loop

For each remaining behavior:

```
RED:   Write next test → fails
GREEN: Minimal code to pass → passes
```

Rules:

- One test at a time
- Only enough code to pass current test
- Don't anticipate future tests
- Keep tests focused on observable behavior

### 4. Refactor

After all tests pass, look for [refactor candidates](refactoring.md):

- [ ] Extract duplication
- [ ] Deepen modules (move complexity behind simple interfaces)
- [ ] Apply SOLID principles where natural
- [ ] Consider what new code reveals about existing code
- [ ] Run tests after each refactor step

**Never refactor while RED.** Get to GREEN first.

## Checklist Per Cycle

```
[ ] Test describes behavior, not implementation
[ ] Test uses public interface only
[ ] Test would survive internal refactor
[ ] One primary owner is named for this behavior
[ ] No focused test already covers the behavior at that owner
[ ] This is the smallest boundary that can observe the behavior
[ ] A broader test documents its distinct composition risk
[ ] Library behavior uses a real-library contract rather than a reimplementation
[ ] Code is minimal for this test
[ ] No speculative features added
[ ] Test is included by its matching Vitest project
```
