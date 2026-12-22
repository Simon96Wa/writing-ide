## What to build

Improve the empty-document editing experience so a newly created or newly opened empty file is immediately ready for typing and the editor surface always fills the available vertical space.

This issue covers two related UX problems in the editor:

- When an empty file is opened or created, the text cursor should already be active at the start of the document.
- The editor's visible height should no longer depend on content length. Even with little or no content, the editor should stretch to its full available height instead of collapsing.

## Acceptance criteria

- [ ] Opening an existing empty file places the caret at the beginning of the document automatically.
- [ ] Creating a new empty file places the caret at the beginning of the document automatically.
- [ ] The user can start typing immediately without needing an extra click when the active document is empty.
- [ ] Autofocus behavior is limited to the empty-document case and does not unexpectedly steal focus from non-empty documents or other UI flows.
- [ ] The editor content area stretches to the maximum available height inside the editor panel, regardless of whether the document is empty or short.
- [ ] Short documents do not cause the editable surface to collapse to content height.
- [ ] The full-height editor layout works both for newly created empty files and for existing documents with little content.
- [ ] Existing scrolling behavior for longer documents remains intact.

## Why this matters

- It removes an unnecessary extra click from one of the most common writing flows: creating a new note and starting to type.
- It makes the editor feel stable and intentional instead of visually shrinking based on content length.
- It aligns the editing experience more closely with note-taking tools where a blank page is immediately ready for input.

## Implementation Notes

- Investigate the editor mount / tab activation flow for both "new file" and "open file" paths to ensure the empty document receives focus only when appropriate.
- Place the caret at position `0` for empty documents rather than selecting content or moving focus unpredictably.
- Keep the fix scoped to the existing editor implementation; do not introduce a separate empty-state editor.
- Adjust the editor panel / content container layout so the editable surface uses the available vertical space independently from document length.
- Preserve current behavior for non-empty documents, including selection state, scroll position, and focus handling where possible.

## Dependencies

None - can start immediately.

## Related

- [issues/done/057-tiptap-editor-fixed-toolbar.md](../done/057-tiptap-editor-fixed-toolbar.md)
- [issues/done/057-header-chrome-obsidian-redesign.md](../done/057-header-chrome-obsidian-redesign.md)

