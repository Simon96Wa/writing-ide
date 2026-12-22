## What to build

Redesign the workspace panel chrome to feel closer to Obsidian while preserving the app's existing color tokens and typography.

This issue only covers the header / chrome layer of the three-panel workspace in `app/src/App.tsx` and the existing panel components. Do not rebuild the app from scratch and do not replace existing editor, explorer, or chat functionality. Instead, refactor the current Explorer, Editor, and Chat panels so their top chrome becomes denser, flatter, and more visually aligned.

Target structure:

- Explorer panel: a single compact header row with only the create-file, create-folder, and reselect-folder actions, visually flowing directly into the tree without a bottom border or header/background break.
- Editor panel: a compact tab bar on top and a compact toolbar directly below it, both using the same shared chrome height and preserving current editor behavior, including preview vs. locked tab state.
- Chat panel: a compact header row with only the `Chat` label while keeping the existing chat content area, including the raw-output checkbox for testing.
- Panel separators: keep resizing support technically intact, but reduce the visible resize handle to a plain `1px` divider in the existing border color.

## Acceptance criteria

- [x] The redesign is implemented by updating the existing workspace and panel components under `app/src/` rather than introducing a second parallel workspace implementation.
- [x] A shared chrome height token is introduced for the panel header rows and used consistently for Explorer header, Editor tab bar, Editor toolbar, and Chat header.
- [x] Existing colors and text styles are preserved; only spacing, density, borders, and layout treatment are changed.
- [x] The Explorer header no longer shows an `Explorer` title or any extra header labeling.
- [x] The Explorer header contains only compact icon-style actions for new file and new folder plus a compact reselect-folder control shown in the header itself.
- [x] The Explorer header flows directly into the tree content with no bottom border and no header-specific background break.
- [x] The Editor panel has no extra title/header label above the tabs.
- [x] The Editor tab bar is visually compact, uses the shared chrome height, and only lightly emphasizes the active tab.
- [x] Preview and locked tab states remain visually distinguishable after the redesign without introducing stronger or unrelated color changes.
- [x] The Editor toolbar keeps its current functionality and actions; this issue only changes layout density and chrome styling.
- [x] The `+` action in the editor tab bar is not introduced as part of this issue.
- [x] The Chat panel header is reduced to a compact row with only the `Chat` label, aligned to the same chrome height as the other panels.
- [x] The existing chat content area remains intact, including the raw-output checkbox used for testing.
- [x] Visible separators between Explorer, Editor, and Chat are reduced to unobtrusive `1px` dividers using the existing border token.
- [x] Panel resizing remains functional after the visual simplification of the resize handle.
- [x] Existing panel behavior outside the header/chrome scope remains unchanged.

## Why this matters

- It brings the workspace closer to the desired Obsidian-style UX without forcing a broader product or architecture rewrite.
- It reduces visual noise in the highest-frequency parts of the interface.
- It improves alignment between Explorer, Editor, and Chat so the workspace feels more intentional and less segmented.

## Implementation Notes

- Work within the existing app structure in `app/src/App.tsx`, `app/src/components/ExplorerPanel.tsx`, `app/src/components/EditorPanel.tsx`, `app/src/components/ChatPanel.tsx`, and the current style files under `app/src/styles/`.
- Introduce a shared chrome-height token in the existing stylesheet structure, for example in a shared base or panel stylesheet, instead of referencing a non-existent `src/styles.css`.
- Keep the redesign scoped to the panel chrome. Do not include file I/O changes, new chat backend work, toolbar feature changes, or a new tab-creation flow.
- Preserve current editor interaction behavior, especially active tab handling, preview tabs, locked tabs, close behavior, save behavior, and toolbar commands.
- Preserve current chat rendering and testing affordances. Only the header/chrome treatment should be simplified.
- Preserve current explorer behavior and actions. The reselect-folder affordance should move into the compact header treatment, not a footer area.
- If any now-redundant wrapper/header markup becomes unnecessary after the redesign, remove it as part of this issue.
- Keep the result visually close to Obsidian in density and restraint, but do not introduce new colors or a separate visual theme.

## Dependencies

None - can start immediately.

## Related

- [issues/019-explorer-panel-refactoring.md](../archive/019-explorer-panel-refactoring.md)
- [issues/012-auto-save-editor-changes.md](../012-auto-save-editor-changes.md)

## What was done

- Reworked the existing Explorer, Editor, and Chat panel markup so the chrome is compact and panel-specific without introducing a second workspace implementation.
- Added a shared chrome-height token and flattened the panel shell styling so panel separators are reduced to unobtrusive `1px` dividers and the heavy boxed header treatment is removed.
- Replaced the Explorer header text treatment with compact icon actions for new file, new folder, and folder reselect while keeping the existing creation and workspace-picking behavior.
- Split the Editor chrome into a compact tab bar plus toolbar row, preserved toolbar functionality, and kept preview vs. locked tab states visually distinct.
- Reduced the Chat header to a compact `Chat` label while keeping the rest of the chat content intact, including the raw suggestions checkbox used for testing.
- Updated panel tests to match the new header structure and added regression coverage for the compact chrome expectations.

## Key decisions

- Introduced `--chrome-h` at the app token level and mapped panel chrome sizing through a shared panel variable so all header rows stay aligned without duplicating hard-coded heights.
- Kept the redesign scoped to markup and styling only; no editor, explorer, or chat workflow logic was changed beyond where controls are rendered in the chrome.
- Preserved preview and locked tab semantics in the DOM with explicit tab-state classes/data attributes so the lighter Obsidian-style styling can still communicate those states clearly.

## Files changed

- `app/src/index.css`
- `app/src/components/ExplorerPanel.tsx`
- `app/src/components/EditorPanel.tsx`
- `app/src/components/ChatPanel.tsx`
- `app/src/styles/panel.css`
- `app/src/styles/explorer.css`
- `app/src/styles/editor.css`
- `app/src/styles/chat.css`
- `app/src/__tests__/App.test.tsx`
- `app/src/__tests__/ExplorerPanel.test.tsx`
- `app/src/__tests__/EditorPanel.test.tsx`
- `app/src/__tests__/ChatPanel.test.tsx`
- `issues/done/057-header-chrome-obsidian-redesign.md`

## Verification

- `npm.cmd run test`
- `npm.cmd run typecheck`

## Notes

- No known blockers.

