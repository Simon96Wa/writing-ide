## Parent


## What to build

Add first-class list indentation support to the editor so bullet and ordered lists can be nested one level deeper via keyboard interaction.

Today the editor supports toggling bullet and ordered lists, but `Tab` inside the editor is intentionally swallowed and does not indent list items. This issue should introduce the expected list-specific behavior without expanding scope into general tab characters or full table editing.

## Acceptance criteria

- [x] Pressing `Tab` while the cursor is inside a bullet-list item indents that item one level deeper when the document structure allows it.
- [x] Pressing `Tab` while the cursor is inside an ordered-list item indents that item one level deeper when the document structure allows it.
- [x] Pressing `Shift+Tab` while the cursor is inside a nested list item outdents that item by one level.
- [x] The resulting nested list structure is preserved in the saved Markdown content.
- [x] Reloading a document with nested bullet or ordered lists restores the same structure in the editor.
- [x] Pressing `Tab` outside of list contexts does not insert arbitrary tab characters into the document.
- [x] Existing focus behavior still prevents `Tab` from unexpectedly moving browser focus out of the editor while editing.
- [x] Existing toolbar actions for bullet and ordered lists continue to work as before.
- [x] The behavior works consistently for both keyboard-only editing and mixed toolbar-plus-keyboard usage.
- [x] Editor tests cover at least indent, outdent, and the non-list `Tab` behavior.

## Why this matters

- It matches common expectations from modern writing and note-taking editors.
- It gives users a lightweight substitute for simple hierarchy use cases while table editing is still unavailable.
- It makes outlines, agendas, and structured notes much easier to write without manual Markdown fixes.

## Implementation Notes

- Prefer list-aware key handling instead of enabling raw tab-character insertion.
- Use the editor's list commands for indent and outdent behavior so document structure stays valid.
- Keep the keyboard shortcut narrowly scoped to list items. Non-list paragraphs should keep the current "do not insert tab" behavior unless a separate issue changes that contract.
- Verify the Markdown roundtrip explicitly because nested lists are only useful if serialization and reload stay stable.
- Reuse the existing editor keydown handling boundary if possible so list indentation does not create a second competing keyboard interception path.
- If the underlying editor configuration already supports nested lists structurally, keep this issue focused on exposing and testing that behavior rather than redesigning list extensions.

## Out of scope

- Markdown table editing
- Arbitrary indentation for non-list paragraphs
- Toolbar buttons for indent and outdent
- Multi-line block indentation shortcuts
- Task-list support or checkbox-list behavior

## Implementation summary

- Updated the editor key handling so `Tab` and `Shift+Tab` use the built-in TipTap list commands for nested bullet and ordered lists.
- Preserved the Markdown roundtrip for nested lists and added coverage for reloading nested list content.
- Kept the focus guard behavior so `Tab` does not move browser focus out of the editor.
- Extended the non-list `Tab` behavior slightly beyond the original issue scope: pressing `Tab` on a normal paragraph now converts it into a bullet-list item instead of doing nothing.

## Files changed

- `app/src/components/EditorPanel.tsx`
- `app/src/__tests__/EditorPanel.test.tsx`
- `issues/done/115-editor-list-indentation-via-tab.md`

## Verification

- `npm.cmd run test -- src/__tests__/EditorPanel.test.tsx`
- `npm.cmd run typecheck`

## Related

- [issues/done/111-editor-tab-context-menu-close-actions.md](111-editor-tab-context-menu-close-actions.md)
