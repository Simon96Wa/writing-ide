# Markdown Editor Formatting

## Problem Statement

Writers can currently use headings, basic inline formatting, links, bullet lists, ordered lists, and nested list indentation in the Editor. Common Markdown structures such as tables, task lists, blockquotes, fenced code blocks, inline code, and horizontal rules either cannot be created through the toolbar or do not survive the app's Markdown editing workflow. The sample workspace even converts tables to lists before showing them.

This forces writers to leave the Editor or manually type Markdown syntax, prevents a faithful visual editing experience for ordinary GitHub-Flavored Markdown (GFM) documents, and makes AI-generated Markdown harder to review safely in the Editor.

## Solution

Extend the Editor and its fixed formatting toolbar to support a portable Markdown subset: CommonMark-style block and inline formatting plus GFM tables and task lists. Every supported construct must parse from an opened Markdown document, remain editable through the visual Editor and toolbar, serialize back to equivalent Markdown on save, and restore after reload.

The toolbar retains its existing history, style, AI, save-status, and suggestion controls. It gains distinct groups for inline formatting, block formatting, lists, and tables. Table editing is intentionally limited to portable pipe-syntax tables: users can insert and edit a table, add or remove rows and columns, toggle one header row, and remove the table. Merged cells, resizing, and non-Markdown layout data are excluded.

## User Stories

1. As a writer, I want existing Markdown tables to render as editable tables when I open a document, so that I can work on tabular information visually.
2. As a writer, I want to insert a basic table from the toolbar, so that I do not need to type pipe syntax manually.
3. As a writer, I want a newly inserted table to contain a predictable header row and editable cells, so that I can enter structured information immediately.
4. As a writer, I want to add or remove rows from the table containing my cursor, so that I can adjust the amount of information without recreating the table.
5. As a writer, I want to add or remove columns from the table containing my cursor, so that I can adjust its structure while editing.
6. As a writer, I want to toggle the table's header row, so that the first row can carry column labels when appropriate.
7. As a writer, I want to delete the table containing my cursor, so that I can remove a structure in one deliberate action.
8. As a writer, I want table actions to be unavailable when my cursor is outside a table, so that the toolbar communicates what can safely be changed.
9. As a writer, I want saved tables to use portable GFM pipe syntax, so that the file remains useful in ordinary Markdown tools.
10. As a writer, I want a `- [ ]` or `- [x]` task list to render as an interactive checklist, so that I can track writing work directly in a Markdown document.
11. As a writer, I want to create or toggle an Aufgabenliste from the toolbar, so that task lists do not require manual syntax.
12. As a writer, I want checking or unchecking a task to update its saved Markdown state, so that the checklist remains accurate after reload.
13. As a writer, I want ordinary bullet and ordered lists to remain distinct from task lists, so that each list type preserves its intended Markdown meaning.
14. As a writer, I want to indent and outdent a list item from the toolbar as well as with Tab and Shift+Tab, so that pointer and keyboard workflows have equivalent list hierarchy controls.
15. As a writer, I want indent and outdent actions to be disabled when the current list position cannot perform them, so that I cannot create invalid list structure.
16. As a writer, I want to create and remove a blockquote from the toolbar, so that quoted passages are visually distinct and saved using Markdown quote syntax.
17. As a writer, I want to create and remove a fenced code block from the toolbar, so that multi-line code and preformatted text remain intact.
18. As a writer, I want code blocks readably styled as code in the Editor, so that they are visually distinguishable from prose.
19. As a writer, I want to apply or remove inline code from selected text, so that short identifiers and commands can be marked without using a block.
20. As a writer, I want to insert a horizontal rule from the toolbar, so that I can separate sections without remembering its Markdown syntax.
21. As a writer, I want Markdown typed or pasted using the supported syntax to render as the matching editor structure, so that manual Markdown entry remains a first-class workflow.
22. As a writer, I want every formatting control to show an active state where that state is meaningful, so that I can see the current block or inline format.
23. As a writer, I want controls that cannot apply at the current selection to be disabled, so that toolbar actions are predictable.
24. As a keyboard user, I want every new toolbar action to have an accessible name and tooltip, so that the icon-only toolbar remains understandable.
25. As a writer, I want AI suggestions containing supported Markdown structures to be parsed into the same visual structures, so that accepting a suggestion does not flatten my formatting.
26. As a writer, I want editing supported Markdown to continue using the existing save and reload workflow, so that this feature does not change how documents are stored.
27. As a writer in the sample workspace, I want sample Markdown tables to remain tables, so that the example environment represents the Editor's actual capabilities.
28. As a writer, I want existing bold, italic, strikethrough, links, headings, bullet lists, ordered lists, undo/redo, AI controls, save feedback, and suggestion actions to continue working, so that richer Markdown support is additive.

## Implementation Decisions

- Treat the saved `.md` document as the durable source of truth. The Editor must use the existing Markdown parse/serialize boundary, configured for GFM where required.
- Extend the current Editor schema with table and task-list support. Keep the existing StarterKit-provided blockquote, code-block, horizontal-rule, and inline-code capabilities enabled rather than introducing competing implementations.
- Provide table support as a cohesive editor feature, including table, row, header-cell, and cell schema elements. Configure Markdown conversion to preserve basic GFM tables.
- Add task-list and task-item extensions and configure Markdown conversion for GFM task syntax.
- Retain the current list keyboard contract. Expose the same structural sink/lift behavior through toolbar controls; arbitrary non-list indentation remains unsupported.
- Organize new icon controls in four visual groups: inline formatting (including inline code and link), block formatting (blockquote, code block, horizontal rule), lists (bullet, ordered, task, indent, outdent), and table. Preserve the current horizontal scrolling behavior for narrow editor panels.
- Use a table menu rather than permanently exposing every table mutation. The primary action inserts a standard table; table-context actions are only enabled when the selection is in a table.
- Use the established active/disabled toolbar feedback patterns and preserve focus with the existing toolbar mouse-down behavior.
- Keep table functionality limited to a single header row, ordinary cells, rows, and columns that serialize to portable GFM. Do not persist presentation-only table attributes.
- Remove the sample-workspace table-to-list conversion once tables round-trip through the Editor.
- Maintain the existing suggestion parsing path so supported Markdown in accepted suggestions is parsed by the configured editor schema.

## Testing Decisions

- The primary seam is the observable `EditorPanel` document workflow: load Markdown, interact through the editor or toolbar, observe the rendered structure and enabled controls, and assert the emitted Markdown after the change.
- Add EditorPanel integration coverage for parsing, toolbar creation/toggling, active and disabled states, and Markdown round-trips for tables, task lists, blockquotes, inline code, code blocks, horizontal rules, and nested lists.
- Table tests cover insertion, text entry, header-row toggle, adding/removing rows and columns, deletion, disabled table actions outside a table, and GFM serialization after reload.
- List tests extend the existing Tab/Shift+Tab coverage with toolbar indent/outdent and task-list creation, toggling, nesting where supported, save, and reload.
- Suggestion workflow tests cover accepting a replacement containing every newly supported Markdown construct, ensuring the resulting document uses the same visual schema and serializes correctly.
- Accessibility tests cover the role, accessible name, tooltip label, keyboard invocation where applicable, pressed state, and disabled state of each new toolbar control and menu action.
- Sample-workspace tests cover retaining source tables rather than converting them to lists.
- Existing EditorPanel tests for toolbar state, Markdown reload, suggestion parsing, and list indentation are the prior art. Assertions must describe rendered content, available user actions, and emitted Markdown rather than extension internals.

## Out of Scope

- Footnotes or endnotes.
- Paragraph, heading, or table-cell text alignment; left, right, centered, and justified layout.
- Merged table cells, column resizing, drag-to-resize, cell background colors, custom widths, or other non-portable table presentation.
- Images, uploads, embeds, mathematical notation, citations, comments, track changes, or a document pagination model.
- Arbitrary indentation of paragraphs, tabs outside list and code-block contexts, or a general rich-text format that cannot be represented in Markdown.
- Replacing the current Markdown file format with stored Tiptap JSON or HTML.
- Changing AI request behavior or adding new AI commands beyond parsing and displaying supported Markdown inside existing suggestion flows.

## Further Notes

- The feature intentionally targets portable CommonMark-style Markdown plus the GFM additions needed for tables and task lists. It is not a promise to implement every dialect-specific Markdown extension.
- Markdown does not represent text alignment or complex table layout reliably; excluding those features protects round-trip fidelity across Markdown tools.
- The existing fixed toolbar already supports horizontal scrolling, which avoids a separate responsive toolbar design for the added controls.
- Footnotes were explicitly deferred because the current Tiptap editor stack has no free built-in footnote extension; they require a separate product and storage decision.
