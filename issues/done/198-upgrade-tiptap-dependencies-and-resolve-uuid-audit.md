# Upgrade Tiptap Dependencies and Resolve UUID Audit Finding

## Type

AFK

## What to build

Upgrade the application's Tiptap dependency set coherently to a compatible release that removes the transitive vulnerable `uuid` dependency reported by `npm audit`. Preserve the existing editor, Markdown, table, chapter-navigation, suggestion, and chat-context behaviour while making the installed dependency tree audit-clean for this finding.

## Acceptance criteria

- [x] All direct `@tiptap/*` dependencies in `app/package.json` are upgraded together to one compatible release line; the package lock resolves the corresponding compatible packages without mixed Tiptap versions.
- [x] `@tiptap/extension-table-of-contents` no longer resolves a vulnerable `uuid` version; `npm audit` reports no remaining finding for GHSA-w5hq-g745-h8pq / `uuid < 11.1.1`.
- [x] The editor retains Markdown editing, GFM task lists and tables, character count, placeholders, suggestions, and chapter navigation.
- [ ] `npm.cmd run test`, `npm.cmd run typecheck`, and `npm.cmd run build` pass after the upgrade.

## Offline behavior

- [ ] The dependency upgrade adds no runtime server request, CDN dependency, or remote editor asset.
- [x] Existing local-only editor and PWA workflows remain usable without network connectivity after installation.
- [x] Offline test runs cover the existing editor behaviours affected by the upgraded Tiptap packages.

## Existing capabilities

- Inspected libraries and project abstractions: `app/package.json` currently pins the direct Tiptap packages to the `^3.22.5` release line. The lockfile resolves `@tiptap/extension-table-of-contents` 3.22.5 with `uuid` 10.0.0, which `npm audit` reports as vulnerable.
- Reusable APIs, components, or utilities: `EditorPanel` owns the Tiptap editor configuration and already has editor tests; the existing npm test, typecheck, build, and audit commands verify the upgrade.
- Custom logic is necessary because: none expected. Prefer the upstream Tiptap release and its declared dependency resolution over a local `uuid` override; add a narrowly scoped override only if a compatible upstream release cannot resolve the advisory.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: medium

## Blocked by

None - can start immediately.

## Labels

- needs-triage
- dependencies
- security

## Implementation notes

- Upgraded the complete Tiptap family to `3.31.3`. Added the directly imported `@tiptap/core` and `@tiptap/pm`, plus `@tiptap/extensions`, because this release line declares exact peers for those packages; `npm ls` confirms one deduplicated `3.31.3` tree.
- The upstream Table of Contents extension now declares `uuid ^14.0.0`; the lockfile resolves `uuid@14.0.2`. `npm audit --json` contains no `uuid` entry and no GHSA-w5hq-g745-h8pq finding. It still reports six unrelated existing Vite/Babel dependency findings.
- Tiptap's current Markdown serializer writes a nested ordered-list item with three leading spaces. Updated the two editor behaviour expectations accordingly; the focused regression run reports `121 passed`.
- No runtime requests, CDNs, or remote editor assets were added. Installation was the only registry interaction; editor execution remains local.

## Files changed

- `app/package.json`
- `app/package-lock.json`
- `app/src/__tests__/EditorPanel.test.tsx`

## Notes for next iteration

- `npm run typecheck` and `npm run build` pass. The full `npm run test` remains blocked by the independently reproducible App test `App > starts the chat panel with no messages` at `src/__tests__/App.test.tsx:2359`: App does not render the expected empty-chat copy despite that copy remaining in `ChatPanel.tsx`. It reproduces in isolation with `npx vitest run src/__tests__/App.test.tsx --maxWorkers=1 --reporter=dot --testNamePattern="starts the chat panel with no messages"` (1 failed, 162 skipped). This ticket did not change App or chat code; reviewers should treat the chat-initial-state failure as a known unrelated verification caveat.
