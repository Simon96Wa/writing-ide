# Remove Verified Dead and Test-Only Surfaces

Status: completed

## Type

AFK

## What to build

Implement the verified deletion and internalization slice from the Project Complexity and Test Suite Refactoring PRD. Remove production symbols, test helpers, capability branches, mocks, and skipped tests that have no production caller or expose an Interface solely for direct testing. Preserve the product behavior that remains behind each surviving Interface.

This issue deliberately does not duplicate #181. The retired workspace-scoped Project Feedback path, its WorkspaceFileAccess operations, and its Adapter tests remain owned by #181. This issue removes the other verified candidates and keeps that existing deletion slice unblocked.

## Acceptance criteria

- [x] The unused standalone React Complex Tree mock is deleted; any remaining React Complex Tree test double is not made broader by this issue.
- [x] The identity `convertToRCTFormat` helper and its vacuous test are removed.
- [x] The unused `getMessageText` helper and its test are removed.
- [x] The test-only `projectAssistantMessageText` projection and its tests are removed, while the transcript status-label behavior used by the UI remains covered.
- [x] `PANEL_SIZES_KEY`, `saveFileEntries`, `collectNodeLookup`, `collapsedFromVisibilityState`, unused sample-workspace exported names, and other verified implementation-only exports are removed or made private without changing observable behavior.
- [x] The direct `loadAssistantSettings` loader and `getGeminiModelOption` are removed when their only callers are their own tests; static Gemini model fixtures are test-local rather than production APIs.
- [x] Unused `storeFileEntryHandles` and `storeFavoriteHandles` writers are removed while migration readers remain intact.
- [x] The unreachable Project Feedback workspace-capability branch and message are removed without changing server-scoped Feedback availability in real or sample workspaces.
- [x] The unused `rewriteSuggestionsAvailable` connectivity field is removed while the actual assistant and Project Feedback availability behavior remains unchanged.
- [x] The skipped full-application chat streaming test is removed without changing the assistant-ui runtime or the behavior covered by its focused integration tests.
- [x] The test-only `findAnchoredMatches` public Interface is removed; its distinct normalization and ambiguity behavior remains covered through `resolveSuggestionBatch`.
- [x] Each deletion follows the deletion test: no equivalent logic is recreated at a caller, and a surviving product test, Module test, or documented SDK contract protects retained behavior.
- [x] Focused affected tests, type checking, linting, and a complete test run pass. The issue records before-and-after full-suite timing and test count.

## Offline behavior

- [x] Local Workspace, Explorer, Editor, PDF, and Settings behavior remains available without a server.
- [x] Removing unreachable workspace-capability state does not introduce a network request or change existing sample-workspace behavior.
- [x] Server-dependent Project Feedback continues to use the central `connectivity/capabilities` Module and remains unavailable without a reachable server.
- [x] No removed helper caused workspace or user data to be cached, persisted, or requested outside the existing rules.

## Existing capabilities

- Inspected libraries and project abstractions: React Complex Tree remains the Explorer interaction Adapter; `resolveSuggestionBatch` is the production suggestion-resolution Interface; the assistant transcript status label remains the UI-facing behavior; the server-discovered Gemini catalog remains the model authority; `assistantSettingsStore` remains the Settings Store; and `connectivity/capabilities` remains the server-availability Interface.
- Reusable APIs, components, or utilities: existing focused utility, Store, Adapter, and Panel tests provide the surviving behavior contracts. Issue #181 owns the separate Project Feedback workspace-access deletion.
- Custom logic is not necessary because this is a deletion-test refactor: every candidate has been verified as uncalled in production or as a test-only public surface.

## Recommended LLM reasoning

- Model: gpt-5.6-terra
- Reasoning effort: medium

## Blocked by

None - can start immediately. Coordinate with #181 only to avoid duplicate removal of the workspace-scoped Project Feedback path.

## Labels

- needs-triage
- architecture
- testing
- refactoring

## Implementation record

- Removed the unused standalone React Complex Tree mock; retained the existing global test double unchanged.
- Deleted the verified dead helpers, writers, projections, exports, capability field and branch, and the abandoned skipped App chat-streaming test. Migration readers remain intact.
- Kept observable contracts at their product seams: ChatPanel covers transcript status rendering, `resolveSuggestionBatch` now covers normalized Markdown/whitespace/HTML anchors and ambiguity, and App coverage proves Feedback remains server-scoped and available in the sample workspace when the server is reachable.
- Moved static Gemini model data to the ChatPanel test fixture; production continues to use the server-discovered catalog and only retains the default model identifier needed for Settings migration.
- Changed files: `app/src/App.tsx`, connectivity/workspace capability modules, Settings/model modules, Explorer/layout/tree/persistence helpers, suggestion/transcript modules, sample workspace, and their focused tests; deleted the standalone RCT mock and obsolete chat-message helper/test.
- Verification: focused affected suites — 8 files, 211 tests passed (40.76 s); `npm run lint` passed with existing warnings; `npm run typecheck` passed; full `npm run test` passed.
- Full-suite measurement: before 45 files, 746 passed, 1 skipped / 747 total in 284.10 s; after 44 files, 728 passed, 0 skipped / 728 total in 289.98 s. The runtime increase is within normal serial-run variance; this deletion slice removed 19 obsolete direct tests, added one product-seam normalization test, and removed one skipped test while retaining the surviving behavior contracts.
- Notes for next iteration: existing Vite native-config, PDF fixture, and Editor `act` warnings remain outside this ticket's deletion scope.
