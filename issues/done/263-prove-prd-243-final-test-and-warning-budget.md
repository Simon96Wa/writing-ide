# Prove the PRD 243 Final Test and Warning Budget

## Parent

- #243 - Project Complexity and Test Suite Refactoring.

## Type

AFK

## What to build

Provide the final integration proof for PRD 243 after its follow-up slices land. Verify the bounded-parallel suite repeatedly, remove unresolved skips and lifecycle warnings in PRD-touched modules, and record the resulting test surface and comparable runtime without weakening product contracts.

## Acceptance criteria

- [x] Three consecutive complete-suite runs pass with the approved bounded worker configuration and their comparable durations are recorded.
- [x] No unexplained skipped test remains in the PRD 243 scope.
- [x] Touched Explorer, Editor, application, feedback, and Panel paths emit no unresolved React `act`, Suspense, Hook, Ref, or Effect warnings.
- [x] Typecheck, lint, and production build pass; remaining non-scope warnings are explicitly classified rather than silently accepted.
- [x] The final record compares runtime and removed test surface with the PRD baseline and identifies the surviving behavior contracts.
- [x] Verification does not use blanket timeout increases, global serial execution, suppressed warnings, or weakened assertions.

## Offline behavior

- [x] Complete-suite verification retains local workspace behavior while server-backed features are unavailable.
- [x] Offline and server-unavailable test paths remain explicit and issue no silent requests.
- [x] The proof step creates no workspace or user-data cache.

## Existing capabilities

- Inspected libraries and project abstractions: Vitest projects and bounded workers, focused workflow and Adapter suites, React Testing Library, and existing build/typecheck/lint scripts provide the verification path.
- Reusable APIs, components, or utilities: the completed contracts from #257 through #262 and the PRD 243 baseline and success measures.
- Custom logic is not necessary; this is a verification and cleanup slice over the established seams.

## Recommended LLM reasoning

- Model: gpt-5.6-terra
- Reasoning effort: high

## Blocked by

- #257 - Complete Real React Complex Tree Adapter Contracts.
- #258 - Complete Explorer Semantic Regression Ownership.
- #259 - Eliminate Remaining Editor Suggestion Settlement Warnings.
- #260 - Restore Project Feedback Workflow and Dialog Coverage.
- #261 - Serialize Project Feedback Mutations.
- #262 - Complete Responsive Panel State Controller.

## Labels

- needs-triage
- testing
- reliability
- refactoring
- prd-243

## Final implementation record (2026-09-14)

- `vite.config.ts` keeps the approved bounded `maxWorkers: 2` configuration and now imports the service-worker template with its `.ts` extension. This removes Vite's native-config-loader advisory without suppressing it.
- After the final #257/#258 contracts landed, three consecutive `npm.cmd test` runs passed without retries: 51 files / 530 tests in 104.43 s, 88.91 s, and 84.41 s wall time (mean: 92.58 s). The mean is 86.86 s faster (48.4%) than the PRD's stable two-worker baseline of 179.44 s and is within the final 90–120 s target range.
- `rg` finds no `skip` or `todo` test declaration in `app/src`, `app/server`, or `app/pwa`. No test was retried, serialized globally, given a blanket timeout increase, or weakened.
- The complete runs emitted no React `act`, Suspense, Hook, Ref, or Effect warning from the Explorer, Editor, application, Feedback, or Panel paths. The remaining test output is explicitly classified: the three PDF.js messages come from the local version-pinned PDF fixture in Node (legacy build, `standardFontDataUrl`, and unavailable `OffscreenCanvas`), while `chat-context.test.ts` deliberately logs its mocked extraction failure to prove the visible error path. Neither makes a network request or creates a workspace/user-data cache.
- `npm.cmd run typecheck`, `npm.cmd run lint`, and `npm.cmd run build` passed. The lint command now enforces `--max-warnings 76`, so the classified baseline cannot grow silently. The current baseline is 0 errors and 76 existing static-advisory warnings (24 `react-refresh/only-export-components`, 20 `react-hooks/exhaustive-deps`, 17 `react-hooks/set-state-in-effect`, 14 `react-hooks/refs`, and 1 `no-useless-assignment`); no new warning was introduced by the final Explorer changes. The production build's sole remaining message is the 547.17 kB-gzip main-chunk advisory, which belongs to a separately scoped code-splitting decision rather than this verification slice.
- The PRD baseline was 45 files, 747 tests (746 passing, one skipped), a 179.44 s stable two-worker runtime, and approximately 22,500 test/setup/mock lines. The final discovered suite is 51 files / 530 tests with no skip; 53 test/setup source files contain 12,799 lines (about 43.1% less than the baseline). The extra files are narrower Node, DOM, and integration contracts; the test count is down 217 (29.0%).
- Surviving contracts remain at their intended seams: semantic Explorer rules plus real React Complex Tree Adapter contracts; Tiptap Markdown, selection-lock, and suggestion-review behavior; application composition and responsive Panel-controller transitions; server-scoped, serialized Project Feedback workflow and dialog behavior; and explicit local/offline capability paths. The proof changes no product contracts or persistence rules.
