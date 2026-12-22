## What to build

Improve the empty-document experience so a newly opened empty file is immediately ready for typing and visibly communicates that state with a placeholder.

This issue covers two related UX improvements in the editor:

- When an empty document is opened, the text cursor should already be active at the start of the document.
- Empty documents should show the placeholder text `Write something...` using Tiptap's Placeholder extension: https://tiptap.dev/docs/editor/extensions/functionality/placeholder

## Priority

Medium

## Type

AFK

## Acceptance criteria

- [ ] Opening an existing empty document places the caret at the beginning of the document automatically.
- [ ] The user can start typing immediately without needing an extra click when the opened document is empty.
- [ ] Empty documents render the placeholder text `Write something...`.
- [ ] The placeholder is visible only when the document is empty.
- [ ] The placeholder disappears as soon as the user starts typing.
- [ ] Autofocus behavior is limited to the empty-document case and does not unexpectedly steal focus from non-empty documents or other UI flows.
- [ ] Existing behavior for non-empty documents remains unchanged.

## Context

The current empty-editor state requires extra effort before the user can begin writing and provides little visual guidance when no content is present. Autofocus removes that friction, while a placeholder makes the empty state feel intentional and invites immediate input.

## Notes

- Use Tiptap's Placeholder extension rather than a custom overlay or separate empty-state component.
- Scope the focus behavior to the "open empty document" flow so existing selection and focus handling for non-empty documents is preserved.
- Place the caret at the start of the document instead of selecting content.

## Blocked by

None - can start immediately
