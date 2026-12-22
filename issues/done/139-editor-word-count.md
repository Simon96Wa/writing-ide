# Issue 139: Live word count in the editor footer

## Problem

Authors currently cannot see the length of the active document while writing. A compact, live word count at the bottom of the editor provides this feedback without interrupting the writing flow.

## What to build

Add Tiptap's `CharacterCount` extension to the editor and display the active document's word count and estimated reading time in a small footer at the bottom of the editor surface.

The initial scope is display-only: no maximum word or character limit is enforced.

## Acceptance criteria

- [ ] Add the compatible Tiptap CharacterCount package and register its extension in `EditorPanel`.
- [ ] The active editor displays a footer below the editable content with the English labels `Words: <count>` and `<minutes> min read`.
- [ ] The counter updates immediately after typing, deleting, pasting, undoing/redoing, and applying or rejecting an AI suggestion.
- [ ] An empty document displays `Words: 0` and `0 min read`.
- [ ] Words are calculated from the editor's text content, not the Markdown source syntax; headings, formatting marks, and list markers do not count as words.
- [ ] Whitespace-only content does not produce words.
- [ ] Reading time is derived from the word count using 200 words per minute and rounds up to the next whole minute when the document contains words.
- [ ] The footer stays at the bottom of the editor's content area, remains visible when the document is shorter than the viewport, and follows the content when it scrolls beyond the viewport.
- [ ] The footer belongs only to the currently active tab and updates correctly when switching tabs.
- [ ] The feature does not alter saved Markdown, unsaved-change detection, editor focus behavior, or suggestion interactions.
- [ ] Add focused tests for empty content, normal prose, multiline/whitespace handling, and updates after editor transactions.

## Implementation notes

- Use the official `@tiptap/extension-character-count` package (or the project-compatible Tiptap 3 equivalent) and `editor.storage.characterCount.words()` for the displayed value. The extension can count words without configuring a `limit`.
- Calculate reading time from the extension's word count (`Math.ceil(words / 200)`) so both values always use the same source text.
- Configure an explicit whitespace-aware word counter (`text.split(/\\s+/).filter(Boolean).length`) to avoid ambiguity around line breaks and repeated spaces.
- Subscribe the React view to editor transactions so the displayed value rerenders on every content change; do not derive it only from persisted tab content.
- Place the footer inside `editor-content-shell`, after `EditorContent`, and style it as a low-emphasis, non-editable status element that does not cover prose or suggestion controls.
- Keep the implementation display-only. Limits, character counts, and per-selection counts remain separate product decisions.

## Out of scope

- Enforcing a word or character limit
- Showing a character count or selected-text count
- Persisting count data in documents or app settings
- A user preference to hide or configure the counter

## Decisions confirmed by this issue

- Metrics: whole-document word count and derived reading time
- Labels: English (`Words`, `min read`)
- Update behavior: live, for every editor transaction
- Counting rule: whitespace-separated visible text tokens
- Reading-time rule: 200 words per minute, rounded up to whole minutes for non-empty documents
- Placement: at the bottom of the editor content, not in the top toolbar or global status bar

## Open follow-ups (only if desired)

- Should the reading speed later be configurable per user or document type?
- Should users be able to hide the counter or set a personal writing target?
- If a target is added, should it be a non-blocking progress indicator or a hard input limit?

## References

- [Tiptap CharacterCount extension](https://tiptap.dev/docs/editor/extensions/functionality/character-count)

## Implementation summary

- Added Tiptap's `@tiptap/extension-character-count` and configured its word counter for whitespace-separated visible text.
- Added a live, accessible editor footer showing `Words: <count> · <minutes> min read`.
- Derived reading time at 200 words per minute, rounding up for non-empty documents.
- Added tests for empty documents, Markdown text, and transaction-driven updates.

## Verification

- `npm.cmd run test -- src/__tests__/EditorPanel.test.tsx`
- `npm.cmd run typecheck`
- `npm.cmd run build`
