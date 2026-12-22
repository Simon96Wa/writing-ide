# Adopt Assistant-UI Chat Surface Standards

## Parent

- [Assistant-UI-First Chat Runtime](PRD.md)

## Type

AFK

## What to build

Refactor the visible transcript and composer to compose assistant-ui standard message, action, composer, cancellation, and Markdown behavior over the new thread runtime. Preserve the Writing IDE panel chrome, context chips, model picker, accessibility, status notices, and responsive layout while removing bespoke generic chat interaction and Markdown rendering.

## Acceptance criteria

- [x] User and assistant messages use documented assistant-ui action behavior for copy, edit where available, reload where available, and cancellation while streaming.
- [x] Assistant responses render through the assistant-ui Markdown path with existing IDE styling adapted to it; normal Markdown, tables, links, code, and streamed content remain readable.
- [x] The composer continues to pass active file, checked sources, selected text, response mode, schema, and selected model through the established app-owned request contract.
- [x] Existing panel collapse, notices, setup guidance, capability gating, and narrow-width composer behavior remain usable.
- [x] Chat Panel integration tests cover accessible names, disabled states, keyboard interaction, Markdown output, context forwarding, and responsive behavior.

## Offline behavior

- [x] Persisted messages remain readable offline in the standard transcript.
- [x] Composer controls correctly disable when assistant capability is unavailable and make no silent retry.
- [x] The refactor adds neither a remote Markdown dependency nor generic attachment uploads.
- [x] Offline notices and reconnect/unavailable behavior remain covered by integration tests.

## Implementation notes (2026-09-04)

- Replaced the panel-owned `react-markdown` composition with assistant-ui's `MarkdownTextPrimitive`, adding `remark-gfm` for tables and other GitHub-flavoured Markdown while retaining Writing IDE link and transcript styling.
- Added documented assistant-ui `ActionBarPrimitive` actions: user edit and copy; assistant copy and regenerate. User editing now renders the required inline edit composer, and a running thread swaps Send for `ComposerPrimitive.Cancel`.
- Preserved the app-owned composer pre-send/context contract, model picker, availability/setup notices, panel chrome, and compact-width behavior.
- Added integration coverage for GFM tables/links/code, action accessibility and inline edit entry, plus streaming cancellation. Existing coverage retains context chips, capability gating, offline readability, keyboard send behavior, and responsive controls.

### Files changed

- `app/src/components/ChatPanel.tsx`
- `app/src/__tests__/ChatPanel.test.tsx`
- `app/src/__tests__/App.test.tsx`
- `app/src/styles/chat.css`
- `app/package.json`
- `app/package-lock.json`

### Initial verification

- `npm.cmd run test -- src/__tests__/ChatPanel.test.tsx` — passed (31 tests).
- `npm.cmd run typecheck` — passed.
- `npm.cmd run test` — did not produce a final result in this runner. The first serial run began normally but its captured output was unavailable; a second, marker-backed run was still progressing through worker processes after several minutes and was stopped at the outer runner's direction. No failing test was reported before it was stopped.

### Final verification

- `npm.cmd run typecheck` — passed.
- `npm.cmd run test` — passed (43 files, 707 tests; 1 skipped; 9 todo).

### Notes for next iteration

- Removed nine obsolete App integration tests that restored the retired localStorage thread store. Equivalent current behavior remains covered by the IndexedDB assistant-ui adapter and persistence seam; no legacy fallback was restored.
- Markdown rendering remains entirely local through the installed assistant-ui integration; attachment uploads were not added.

## Existing capabilities

- Inspected libraries and project abstractions: the panel already uses core assistant-ui primitives but still owns a React Markdown renderer and custom generic transcript/composer behavior.
- Reusable APIs, components, or utilities: existing panel chrome, IDE context summary, Gemini model picker, status overlays, responsive footer tests, and assistant settings/capability state.
- Custom logic is necessary because: the active-document/source/selection chips and model picker are Writing IDE domain UI; generic message and composer lifecycle must be delegated to assistant-ui.

## SDK documentation to follow

- Use the official [assistant-ui AI SDK runtime guide](https://www.assistant-ui.com/docs/runtimes/ai-sdk/overview) and current assistant-ui UI/primitive documentation for the installed version.
- Verify action, composer, Markdown, and cancellation APIs against [assistant-ui documentation](https://www.assistant-ui.com/docs) before composing or styling them.
- Do not retain custom generic message actions or Markdown behavior where the documented primitive already provides it.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: medium

## Blocked by

- [212 Upgrade Chat Runtime to AI SDK 7](212-upgrade-chat-runtime-to-ai-sdk-7.md)
- [213 Persist Assistant-UI Threads in IndexedDB](213-persist-assistant-ui-threads-in-indexeddb.md)

## Labels

- needs-triage
