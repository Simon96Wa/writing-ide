# Use native Tiptap keyboard handling for task lists

## Parent

- [Upgrade Tiptap Dependencies and Resolve UUID Audit Finding](../../done/198-upgrade-tiptap-dependencies-and-resolve-uuid-audit.md)

## Type

AFK

## What to build

Let Tiptap's configured `TaskItem` and list keymap own Tab and Shift+Tab in task-list items. A writer can continue to indent and outdent a GFM checklist with the keyboard, while the editor's application-level key handler retains only product-specific behavior such as paragraph-to-bullet-list conversion and table-cell navigation.

## Acceptance criteria

- [ ] Tab indents an eligible task-list item and Shift+Tab outdents a nested task-list item through Tiptap's native task-list behavior.
- [ ] The bespoke `taskItem` Tab/Shift+Tab interception in `EditorPanel` is removed; it no longer calls `sinkListItem` or `liftListItem` directly from `handleKeyDown`.
- [ ] The paragraph-specific Tab behavior does not consume keyboard events inside either ordinary list items or task-list items.
- [ ] Table-cell Tab navigation, bullet and ordered-list indentation, and paragraph-to-bullet-list conversion keep their current behavior.
- [ ] Editor behavior tests cover task-list indent/outdent and prove the resulting Markdown nesting survives the existing save/reload path.

## Offline behavior

- [ ] Task-list keyboard editing and Markdown serialization remain entirely local and usable without a server or network connection.
- [ ] The change introduces no request, cache, or persistence path beyond the existing explicit local document-save flow.
- [ ] Automated editor tests run without network access.

## Existing capabilities

- Inspected libraries and project abstractions: `@tiptap/extension-list` 3.31.3 provides `TaskItem` with nested-list keyboard support, and Tiptap's list keymap owns list hierarchy shortcuts. `EditorPanel` configures `TaskItem` and supplies the editor-level key handler.
- Reusable APIs, components, or utilities: the configured `TaskItem`, existing `sinkListItem`/`liftListItem` toolbar commands, `EditorPanel` Markdown load/save boundary, and task-list interaction tests.
- Custom logic is necessary because the product-specific paragraph-to-list shortcut and table exception are outside Tiptap's generic list behavior. Custom task-list hierarchy handling is not necessary.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: medium

## Blocked by

None - can start immediately.

## Labels

- needs-triage
- editor
- tiptap
- keyboard
