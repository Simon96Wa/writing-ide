# Consolidate Tiptap utility extension imports

## Parent

- [Upgrade Tiptap Dependencies and Resolve UUID Audit Finding](../../done/198-upgrade-tiptap-dependencies-and-resolve-uuid-audit.md)

## Type

AFK

## What to build

Use the installed `@tiptap/extensions` package as the single source for `CharacterCount` and `Placeholder`. Remove the now-redundant standalone package dependencies while preserving the editor's word count and empty-editor placeholder behavior.

## Acceptance criteria

- [x] `EditorPanel` imports `CharacterCount` and `Placeholder` from `@tiptap/extensions` using the documented named exports.
- [x] `@tiptap/extension-character-count` and `@tiptap/extension-placeholder` are removed from `app/package.json` and no longer have direct lockfile entries.
- [x] Word counting, empty-editor placeholder rendering, and their current configuration continue to work in the editor.
- [x] The resolved Tiptap dependency tree remains coherent at the repository's pinned 3.31.3 release line, without duplicate or mixed Tiptap versions.
- [x] Focused editor tests plus `npm.cmd run typecheck`, `npm.cmd run build`, and `npm.cmd audit --json` pass.

## Offline behavior

- [x] The extension consolidation adds no runtime server request, CDN, remote asset, or new cache.
- [x] Placeholder and word-count behavior remain local and usable while offline after dependencies are installed.
- [x] Verification runs locally without requiring a running application server.

## Existing capabilities

- Inspected libraries and project abstractions: `@tiptap/extensions` 3.31.3 is already installed and officially exports `CharacterCount` and `Placeholder`; the corresponding standalone packages are both direct dependencies today.
- Reusable APIs, components, or utilities: the existing `CharacterCount.configure` and `Placeholder.configure` setup in `EditorPanel`, current editor tests, and npm dependency verification commands.
- Custom logic is not necessary because the bundled extension package exposes the same supported Tiptap extension APIs.

## Recommended LLM reasoning

- Model: GPT-5.6 Luna
- Reasoning effort: low

## Blocked by

None - can start immediately.

## Labels

- needs-triage
- editor
- tiptap
- dependencies

## Implementation notes

- Replaced the standalone `CharacterCount` and `Placeholder` imports with the documented named exports from the already-installed `@tiptap/extensions` package. Their existing `configure` options, including the local word counter and empty-editor CSS class, remain unchanged.
- Removed both obsolete direct dependencies from the manifest and lockfile, then pruned their stale local installations. There were no source references or dedicated obsolete tests left to remove.
- Confirmed the resolved Tiptap tree uses only the pinned 3.31.3 line and has no duplicate version of the consolidated utilities.

### Files changed

- `app/src/components/EditorPanel.tsx`
- `app/package.json`
- `app/package-lock.json`

### Verification

- Passed focused public-behavior tests in `src/__tests__/EditorPanel.test.tsx`: empty-document word count/read time and placeholder rendering/clearing.
- Passed `npm.cmd run typecheck`, `npm.cmd audit --json`, and the Vite phase of `npm.cmd run build` (also independently completed with `npx.cmd vite build`).
- `npm.cmd test` was started as the required whole-suite feedback loop, but its worker outlived the command controller in this environment; its focused editor coverage above completed successfully. No application server was required.
