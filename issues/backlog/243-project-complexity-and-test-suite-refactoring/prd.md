# Project Complexity and Test Suite Refactoring

## Problem Statement

The project has accumulated a test and orchestration surface that is now as large as the product implementation itself. A normal full test run takes several minutes, focused changes are frequently verified through large application renders, and parts of the test harness reproduce third-party SDK behavior instead of verifying the project's own behavior.

The review baseline found 45 test files and 747 tests. Test, setup, and mock code totals approximately 22,500 lines, compared with approximately 21,800 lines of product code. A serial run took between 350 and 392 seconds in the measured environment, while only about 155 to 159 seconds were spent in test bodies. The remaining time was dominated by environment creation, global setup, imports, and runner overhead.

The largest concentration is the application shell: it owns multiple state machines for Explorer Entries, Documents, tabs, persistence, saves, responsive Panels, connectivity, PWA behavior, Settings, and Project Feedback. Its 161-test suite repeatedly mounts broad UI integrations and overlaps tests already present at Panel, Adapter, Store, and utility seams.

There are also verified obsolete production paths, test-only exports, an unused React Complex Tree mock, unreachable capability branches, and custom implementations for behavior already supplied by installed libraries. The most consequential examples are a retired workspace-scoped Project Feedback path, custom PDF initial-width arithmetic despite PDF.js `page-width`, duplicate panel-layout persistence callbacks despite react-resizable-panels' documented persistence API, and a global React Complex Tree interaction mock.

The refactoring must materially reduce runtime and maintenance cost without reopening established architectural decisions, weakening important regression coverage, or redesigning the recently changed chat runtime.

## Solution

Refactor the project in measured, independently verifiable phases. First, make the test topology reflect the actual runtime needs of each suite: pure and server tests run in Node, UI tests run with a minimal DOM setup, SDK-specific test doubles are local, and only intentionally broad integration tests mount the application shell. Use bounded parallelism that is proven stable before attempting higher worker counts.

Next, remove verified dead code and obsolete tests using the deletion test: if the code disappears and no equivalent logic has to reappear at a caller, it is removed rather than moved. Existing load-bearing Interfaces and Adapters remain intact, but obsolete operations are removed from them.

Then deepen the modules that currently expose too many implementation details through the application shell. Workspace Session and save transitions, Project Feedback workflow, and responsive Panel behavior should each gain sufficient Depth to hide their state transitions behind a small product-facing Interface. Tests should target those Interfaces, with the application shell retaining only a small set of composition and wiring tracers.

Finally, assess each Panel against its installed SDK. React Complex Tree continues to own generic tree interaction, Tiptap continues to own editor commands and extension behavior, PDF.js continues to own PDF rendering/navigation/scale/annotations, and react-resizable-panels continues to own resizing and layout persistence where its API satisfies the product requirement. Project-specific behavior remains application-owned and directly tested.

The recently changed chat implementation is excluded except for obsolete or flaky tests at its integration seams.

## User Stories

1. As a maintainer, I want the normal full test run to complete in under three minutes, so that I can verify changes without a long feedback delay.
2. As a maintainer, I want the final refactored suite to target approximately two minutes or less on the same reference machine, so that the complexity reduction is measurable.
3. As a contributor, I want pure modules and server code tested without a browser environment, so that focused tests start quickly.
4. As a contributor, I want DOM setup loaded only for tests that render UI, so that unrelated tests do not pay the jsdom cost.
5. As a contributor, I want IndexedDB setup loaded only for persistence tests, so that pure and server tests remain isolated.
6. As a contributor, I want bounded test parallelism that passes repeatedly, so that speed does not introduce timing flakes.
7. As a reviewer, I want timing-sensitive failures exposed and corrected rather than hidden by global serial execution, so that green test runs remain trustworthy.
8. As a reviewer, I want every skipped test to have an active purpose or be removed, so that the suite contains no abandoned expectations.
9. As a maintainer, I want application tests to verify composition and wiring rather than repeat every child Module's matrix, so that changes remain local.
10. As a maintainer, I want Project Feedback domain behavior tested at its workflow Interface, so that create, vote, update, delete, and conflict handling do not require a full application render.
11. As a maintainer, I want Workspace and Document transitions concentrated in deep Modules, so that tab, save, rename, move, and close behavior are not distributed across many React states and refs.
12. As a writer, I want all existing Workspace, Document, Favorite, checked-context, and tab behavior preserved, so that the refactoring does not change my work.
13. As a writer, I want dirty Documents protected consistently when tabs, Explorer Entries, workspaces, or PWA updates would make them unavailable, so that content is not lost.
14. As a maintainer, I want only one authoritative Explorer Entry working set, so that Directory, File Entry, and derived tree state cannot diverge.
15. As a contributor, I want Explorer product rules tested independently of React Complex Tree rendering, so that failures identify the correct owner.
16. As a contributor, I want React Complex Tree tests to exercise the real library for a small number of interaction contracts, so that a local fake cannot provide false confidence.
17. As a writer, I want Explorer keyboard, rename, create, move, delete, checked-context, Favorite, and read-only behavior preserved, so that test reduction does not remove product guarantees.
18. As a maintainer, I want repeated tree traversal and create-target logic localized, so that fixes do not have to be repeated in multiple components.
19. As a contributor, I want Tiptap command tests to verify project wiring and Markdown compatibility rather than re-prove upstream commands, so that editor tests are smaller and faster.
20. As a writer, I want Markdown round-trips for every configured editor feature to remain correct, so that SDK delegation does not compromise document portability.
21. As a writer, I want Bubble Rewrite Request locks and suggestion review behavior preserved, so that editor-specific state remains safe during refactoring.
22. As a reviewer, I want editor tests free of unawaited `act` and Suspense updates, so that assertions do not finish before state transitions settle.
23. As a maintainer, I want PDF.js to own initial width fitting when its public API meets the requirement, so that custom scale arithmetic and its tests can be removed.
24. As a writer, I want a PDF's initial zoom to match the agreed product meaning of “fit page width”, so that opening a PDF is predictable.
25. As a writer, I want explicit PDF zoom, navigation, Find, Outline, permissions, Highlights, Ink, dirty state, and Save behavior preserved, so that the reader remains fully functional.
26. As a contributor, I want PDF color mappings tested as pure data and only representative tool interactions mounted, so that palette variants do not repeatedly initialize the viewer.
27. As a maintainer, I want one clear PDF.js bootstrap Seam, so that core and viewer loading responsibilities are not duplicated.
28. As a maintainer, I want Project Feedback to use only its server-scoped Store and Adapter, so that a retired workspace-backed path no longer widens WorkspaceFileAccess.
29. As a writer, I want Project Feedback available in both real and sample workspaces whenever the server is reachable, so that obsolete workspace capability checks do not block it.
30. As a contributor, I want connectivity state to describe actual independent capabilities only, so that unreachable branches and duplicate fields disappear.
31. As a maintainer, I want Settings consumed through React's external-store mechanism, so that the application does not maintain a second synchronization implementation.
32. As a writer, I want model discovery and selection to continue using the server-discovered Gemini catalog, so that retired static test catalogs do not affect production.
33. As a maintainer, I want PWA and connectivity Modules to retain their existing Depth, so that a broad cleanup does not replace good, small abstractions.
34. As a contributor, I want PWA behavior tested primarily at its existing Module Interfaces, so that application tests contain only integration tracers.
35. As a maintainer, I want legacy migrations governed by an explicit compatibility and sunset policy, so that required migrations are not mistaken for dead code.
36. As a returning writer, I want supported legacy Documents, Favorites, Settings, and workspace metadata to continue migrating correctly until that policy retires them.
37. As a reviewer, I want touched Panels free of React Hook, Ref, and Effect warnings, so that lifecycle risks are resolved with the refactoring that exposes them.
38. As a maintainer, I want each refactoring slice to record its before-and-after runtime and deleted test surface, so that complexity reduction is demonstrated rather than assumed.
39. As a reviewer, I want installed library documentation checked before custom logic is added or retained, so that SDK capabilities are preferred over duplicate implementations.
40. As a contributor, I want every resulting ticket independently implementable and verifiable, so that the refactoring can progress without one long-lived rewrite branch.

## Baseline and Success Measures

- Baseline: 45 test files, 747 tests, 746 passing and one skipped.
- Serial baseline: 350 to 392 seconds depending on reporter and cache state.
- Stable bounded-parallel baseline: 179.44 seconds with two workers and all tests passing.
- Unstable parallel probes: approximately 145 seconds with four workers and an application timing failure; approximately 163 seconds with unrestricted workers and two chat-integration timeouts.
- Test/setup/mock source baseline: approximately 22,500 lines.
- Product source baseline: approximately 21,800 lines.
- The application test suite is the critical path, followed by the editor suite. Explorer and PDF suites are secondary; most pure suites complete in milliseconds.
- Phase-one success: a normal full run consistently completes below 180 seconds in three consecutive runs without retries or increased blanket timeouts.
- Final success target: a normal full run approaches 90 to 120 seconds on the same reference machine, subject to remeasurement after each phase.
- All tests pass with no unexplained skip.
- Type checking and production build remain successful.
- React Hook, Ref, and Effect warnings in every touched Module are resolved rather than suppressed.
- Performance improvements must come from better test topology, deeper Modules, fewer redundant renders, and deletion; acceptance does not rely on weakening assertions or globally increasing timeouts.

## Review Findings

### High Priority

1. Global jsdom and the large global setup are applied to every suite, including pure and server tests.
2. The test script forces a single worker even though file-level parallelism is Vitest's primary performance mechanism.
3. The global React Complex Tree mock is a second implementation of keyboard, focus, rename, and drag-and-drop behavior; an additional standalone mock is completely unused.
4. The application component is a shallow orchestration surface for multiple state machines, and its tests repeat lower-level behavior through full renders.
5. The same panel-layout handler is registered for continuous and completed layout changes, causing persistence and React-state updates during every pointer movement.
6. Workspace-scoped Project Feedback load/save behavior has no production caller and contradicts the server-scoped design established by ADR 0008.

### Medium Priority

1. Editor tests repeatedly mount Tiptap to prove commands already owned by Tiptap rather than the project's configured behavior.
2. One editor suggestion test completes with React `act` and Suspense warnings.
3. PDF initial-fit arithmetic recreates the documented PDF.js `page-width` capability and hard-codes an eighty-percent width ratio.
4. The PDF bootstrap path separately requests core and viewer loading even though the viewer path already establishes the core dependency.
5. Explorer traversal and create-target decisions are duplicated across UI and Adapter code.
6. Feedback create, merge, vote, edit, and delete orchestration is located in the application component and tested through approximately fourteen full application renders.
7. Panel state is represented simultaneously as layout percentages, collapsed flags, and responsive visibility.
8. Settings are manually mirrored from an external Store into React state.
9. Three connectivity feature fields always have the same value, and one has no production consumer.
10. Workspace Project Feedback support is represented as a capability even though it is always enabled for both workspace modes.
11. Numerous production exports exist only to support direct tests rather than an actual product Interface.
12. One-time migrations have significant code and test cost but no documented support cutoff.

### Lower Priority

1. Dialog and Panel state-reset Effects create extra render phases and React lint warnings.
2. The PDF fixture integration emits Node-build, standard-font, and OffscreenCanvas warnings.
3. The build configuration imports the service-worker template without an extension, which Vite warns will not work with a future native config loader.
4. The production build warns about a main JavaScript chunk above 500 KB gzip. Panel-level lazy loading may be considered later, but it must not take priority over complexity reduction or introduce unnecessary loading state.

### Verified Deletion or Internalization Candidates

- The unused standalone React Complex Tree mock.
- Workspace-scoped Project Feedback load and save functions, their dedicated tests, and the obsolete WorkspaceFileAccess operations and Adapter implementations they require.
- The identity conversion helper that returns React Complex Tree items unchanged, and its matching test.
- The unused chat-message text helper and its test.
- The assistant transcript text projection used only by its own tests, while retaining the status-label behavior consumed by the UI.
- The unused panel-size storage constant.
- The unused File Entry writer helper.
- The unused tree-node lookup collector.
- The unused collapsed-state conversion helper; related implementation-only exports should become private.
- The direct Settings loader used only by its own test.
- The unused Gemini model lookup helper and production-hosted static model options used only as test fixtures.
- The unused legacy IndexedDB writer functions, while retaining migration readers until their support policy changes.
- Unused sample-workspace exported names.
- The unreachable workspace Project Feedback capability and message.
- The unused rewrite-suggestion availability field.
- The skipped full-application chat streaming test.
- The test-only anchored-match public Interface; unique behavior should remain covered through the production suggestion-resolution Interface.

## Implementation Decisions

- ADRs 0001, 0004, 0006, 0007, 0008, 0010, 0011, 0012, 0013, and 0014 remain authoritative.
- WorkspaceFileAccess remains the I/O Interface for workspace operations, with real and sample Adapters. The refactoring narrows the Interface by deleting obsolete Project Feedback operations; it does not replace the Interface.
- React Complex Tree remains the Adapter and owner for generic Explorer hierarchy rendering, keyboard interaction, controlled focus and expansion, inline rename, and drag-and-drop.
- Explorer product semantics remain application-owned: Explorer Entry collections, mutation eligibility, validation, checked context, Favorites, sample restrictions, and workspace mutations.
- Tiptap remains the editor SDK. Native command chains, extension behavior, task-list operations, and editor-state subscriptions are preferred over custom equivalents.
- Existing custom editor behavior is retained when it expresses a real product rule, including Markdown compatibility, Bullet-to-Task conversion, selection locking, Suggestions, Bubble Rewrite Requests, and deeplink handling.
- PDF.js remains the sole PDF document layer and owner of rendering, navigation, search, scaling, permissions, annotations, and serialization.
- The initial PDF width behavior should use PDF.js `page-width` if the product decision confirms that “fit page width” is the intended behavior. The current eighty-percent behavior requires an explicit human decision before removal.
- react-resizable-panels remains the resizing SDK. Completed-layout callbacks are used for persistence; its default-layout persistence hook should be preferred if it can retain or migrate the existing layout contract.
- Responsive product rules remain custom behavior but are localized in a deep Panel controller rather than spread across the application component.
- React's external-store subscription API is preferred for Settings Store consumption instead of a manual subscription-to-state mirror.
- The server-discovered Gemini model catalog remains the production authority. Static model lists used only as fixtures are moved into tests or removed.
- Project Feedback remains server-scoped and independent of Explorer Entries. The existing ProjectFeedbackStore and server Adapter are retained.
- Connectivity exposes only distinctions that exist in current behavior. New per-feature fields are introduced only when the features actually gain different availability rules.
- PWA shell caching, file launch, and connectivity Modules retain their existing implementations because they already provide useful Depth and focused tests.
- No legacy migration is removed solely because it appears old. Migration deletion requires a documented compatibility cutoff and an ADR update or superseding decision where applicable.
- No new pass-through Module is introduced. A new Module is justified only when it hides meaningful decisions and reduces the Interface presented to callers.
- The application component becomes composition and high-level orchestration. It should not expose helpers solely to make them directly testable; those helpers belong in a meaningful Module or remain private.
- Changes proceed as small vertical slices. Each slice preserves observable behavior, removes superseded tests in the same change, and records before-and-after timing.

## Testing Decisions

- Good tests verify observable product behavior through the highest practical existing Seam. They do not assert React state shape, private SDK objects, or the implementation of third-party commands.
- The default test topology has at least three groups: Node tests for pure/server Modules, DOM tests with a minimal shared setup, and intentionally broad integration tests with isolated setup and worker policy.
- The normal suite uses two workers initially because that configuration completed successfully. Worker count may increase only after three consecutive clean runs show that timing-dependent tests have been removed or stabilized.
- Blanket timeout increases are not accepted as a fix. A larger timeout is allowed only for a documented external integration whose expected duration is itself part of the contract.
- Global setup is limited to universally required behavior. SDK mocks, IndexedDB, layout measurements, and specialized DOM polyfills are suite-local.
- React Complex Tree product-rule tests target semantic Explorer Modules. A small number of real-library interaction tests cover the Adapter contract.
- Explorer prior art includes the existing pure checked-tree-state and create-flow behavior, Browser WorkspaceFileAccess Adapter tests, and a small set of ExplorerPanel interaction tests.
- Editor tests retain one representative tracer per configured command family plus project-owned Markdown and selection behavior. Similar command variants should use table-driven assertions only when each row represents a distinct product contract.
- Editor prior art includes the suggestion matcher and placement Modules, Tiptap Markdown round-trip tests, and locked-range/Bubble Rewrite Request workflows.
- PDF viewer tests target public PDF.js delegation and observable controls. Color conversion, permission interpretation, and other pure mappings are tested without mounting the viewer.
- The local PDF fixture remains the version-pinned integration guard, but it must run in an environment appropriate for PDF.js and without unexplained warnings.
- Feedback domain transitions are tested against the deep Feedback Board Module and ProjectFeedbackStore. Dialog tests cover visual state and input behavior; application tests cover only opening, closing, availability, and wiring.
- PWA and connectivity matrices remain at their existing Module Interfaces. Application tests retain representative installation, update, offline, and reconnection tracers only.
- Migration tests are organized by supported source version. Each supported migration needs one end-to-end proof and focused parser/normalization coverage, not repeated assertions at every UI layer.
- Test deletions must identify which surviving test or library contract protects the behavior. Tests are not removed based on runtime alone.
- Each implementation ticket runs its affected focused suites, type checking, and linting. Milestone tickets additionally run the complete suite three times and record comparable timing.

## Delivery Phases

### Phase A: Test Topology and Stable Parallelism

- Separate Node, DOM, and broad integration test projects.
- Reduce the global setup to universal concerns.
- Scope React Complex Tree and IndexedDB setup.
- Remove the unused React Complex Tree mock.
- Stabilize timing-sensitive application/editor tests.
- Adopt the fastest worker count that passes three consecutive complete runs.

### Phase B: Verified Deletion

- Implement existing issue 181 for the obsolete workspace-scoped Project Feedback path instead of creating a duplicate ticket.
- Delete or internalize the verified unused symbols and tests.
- Remove unreachable capability fields and branches.
- Remove the abandoned skipped chat seam test without changing the chat runtime.

### Phase C: Deep Application Modules

- Reuse issue 182 for unified unsaved Document departure.
- Reuse issue 184 for the Explorer Entry working set.
- Reuse issue 185 for semantic Explorer mutations after issue 184.
- Introduce a deep Feedback Board workflow Module.
- Introduce a deep responsive Panel controller.
- Concentrate remaining Workspace Session and save transitions only where existing issues do not already cover them.
- Reduce application tests as each Module becomes authoritative.

### Phase D: Panel-by-Panel SDK Alignment

- Explorer: replace mock-owned interaction matrices with semantic tests and a small real-RCT contract suite.
- Editor: remove upstream Tiptap command matrices, retain project-owned contracts, and resolve asynchronous React warnings.
- PDF: resolve the initial-width decision, delegate to PDF.js when approved, simplify bootstrap, and reduce repeated viewer mounts.
- Settings: use the external-store subscription mechanism and remove test-only model APIs.
- Feedback and PWA: move matrices to their deepest existing Module Interfaces and retain only application wiring tracers.

### Phase E: Migration and Final Proof

- Make an explicit human decision about supported legacy data versions.
- Create deletion slices for migrations only when the decision permits them.
- Run the complete suite repeatedly, compare timing with the baseline, inspect remaining warnings, and document the resulting test topology.

## Existing Backlog Coverage

- Issue 181 already covers removal of workspace-scoped Project Feedback access. It should be implemented and referenced by this PRD, not recreated.
- Issue 182 already covers unifying unsaved Document departure across tabs, Explorer Entries, workspace replacement, and PWA updates.
- Issue 184 already covers deriving Explorer Entries from one working set.
- Issue 185 already covers concentrating Explorer item semantics and mutations and is correctly blocked by issue 184.
- Issue 183 concerns Suggestion Origin and Document ownership. It is relevant to future Editor depth but is not created by this review and must not be silently expanded under this refactoring.
- Issues 229 through 233 record completed Tiptap-alignment decisions. The refactoring must preserve those decisions and reduce redundant tests rather than reimplement editor commands.
- Issue 241 and ADR 0014 concern the recently changed assistant-ui runtime Seam. This PRD does not reopen that implementation.

## Preliminary Ticket Slices

The following is a planning inventory, not an approved or published issue list. The final issue breakdown must be reviewed for granularity and dependencies before files are created.

1. **AFK — Split Vitest into Node, DOM, and integration projects.** Establish minimal setup and a stable two-worker default; record comparable timings.
2. **AFK — Replace the global React Complex Tree implementation mock.** Delete the unused mock, scope any small Adapter double, and retain a representative real-library contract.
3. **AFK — Stabilize asynchronous application and editor tests.** Remove unawaited updates and prove repeatability without blanket timeout increases.
4. **AFK — Remove verified test-only and unreachable APIs.** Delete low-risk dead exports, capability branches, and the skipped chat seam test while preserving production behavior.
5. **Existing AFK issue 181 — Remove workspace-scoped Project Feedback access.** Do not create a duplicate.
6. **AFK — Deepen the Project Feedback workflow.** Move workflow state behind its Store-facing Module and replace full-application matrices with workflow, dialog, and wiring tests; blocked by issue 181 where their changes overlap.
7. **AFK — Stop continuous panel-layout persistence.** Use the completed-layout SDK callback and preserve the current stored layout contract.
8. **AFK — Deepen responsive Panel state.** Consolidate layout, collapse, visibility, focus, and persistence transitions; follows the callback correction.
9. **Existing AFK issue 182 — Unify unsaved Document departure.** Reuse the current ticket.
10. **Existing AFK issues 184 and 185 — Establish the Explorer Entry working set and semantic mutation Module.** Preserve their existing dependency order.
11. **AFK — Align Explorer tests with the React Complex Tree Seam.** Remove generic interaction tests that only prove the mock and directly test product rules.
12. **AFK — Reduce the Tiptap command regression matrix.** Keep configured Markdown and project behavior while deleting repeated upstream-command proofs.
13. **AFK — Reduce test-only suggestion and transcript Interfaces.** Test suggestion resolution at its production Interface and remove unused chat-adjacent projections without changing runtime behavior.
14. **HITL — Decide PDF initial-width semantics.** Choose exact `page-width` or retain a documented visual margin; this decision blocks the implementation slice.
15. **AFK — Delegate PDF initial fit and simplify PDF.js bootstrap.** Implement the approved width behavior, remove custom arithmetic, and reduce repeated viewer mounts.
16. **AFK — Simplify Settings and connectivity state.** Use the React Store Seam and remove availability distinctions that do not exist.
17. **HITL — Decide the legacy migration support window.** Record which persisted source versions remain supported and which ADRs require superseding.
18. **Conditional AFK slices — Delete retired migrations by source version.** Create only for versions retired by the approved policy.
19. **AFK — Prove the final runtime and warning budget.** Run the full suite repeatedly, document the final topology and timings, and close any refactor-introduced warnings.

## Out of Scope

- Redesigning the assistant-ui chat runtime, thread persistence, background orchestration, or provider ownership established by ADR 0014.
- Replacing WorkspaceFileAccess, React Complex Tree, Tiptap, PDF.js, react-resizable-panels, or the existing ProjectFeedbackStore with new frameworks.
- Changing writer-visible Workspace, Explorer, Editor, PDF, Feedback, Settings, PWA, or offline behavior except where an explicit HITL decision approves a clarified requirement.
- Removing legacy migrations without an approved compatibility cutoff.
- Adding broad new product features while performing the refactoring.
- Treating bundle-size optimization as the primary objective. Lazy loading is optional follow-up work after complexity and test runtime have been reduced.
- Maximizing test count or line deletion as an end in itself. The objective is a smaller, more reliable test surface at meaningful Interfaces.

## Further Notes

- The review found no Critical severity defect. The dominant risks are slow feedback, false confidence from SDK mocks, shallow orchestration, obsolete code paths, and React lifecycle warnings.
- Existing strong architecture should be preserved: WorkspaceFileAccess has real Adapters; React Complex Tree owns generic Explorer interaction; Tiptap commands are used natively; PDF.js owns the reader; the Gemini catalog is server-discovered; Project Feedback is server-scoped; and PWA/connectivity behavior already lives in relatively deep Modules.
- The recommended order is test topology, verified deletion, deep application Modules, Panel-specific SDK alignment, then migration decisions and final proof.
- The deletion test applies throughout: if removal requires equivalent logic to be recreated in a caller, the original Module may have useful Depth and should be retained or improved instead of deleted.
- Tests form part of an Interface's cost. A broad Interface that requires many mocks and repeated full renders is evidence that the Module is too shallow or the test Seam is too low.
- Relevant library references include [Vitest parallelism](https://vitest.dev/guide/parallelism.html), [Vitest performance guidance](https://vitest.dev/guide/improving-performance), [React Complex Tree controlled environments](https://rct.lukasbach.com/docs/guides/controlled-environment/), [react-resizable-panels](https://github.com/bvaughn/react-resizable-panels), [Tiptap commands](https://tiptap.dev/docs/editor/api/commands), [Tiptap Task List](https://tiptap.dev/docs/editor/extensions/nodes/task-list), [PDF.js viewer options](https://github.com/mozilla/pdf.js/wiki/Viewer-options), and [React external stores](https://react.dev/reference/react/useSyncExternalStore).
- When this PRD is converted into issues, the issue workflow must first obtain explicit model and reasoning-effort recommendations, then present the proposed slices, dependencies, AFK/HITL classifications, and covered user stories for approval. Only the approved slices are published and committed.
