# Limit editor paragraph spacing to adjacent paragraphs

## Parent

- [Upgrade Tiptap Dependencies and Resolve UUID Audit Finding](../done/198-upgrade-tiptap-dependencies-and-resolve-uuid-audit.md)

## Type

AFK

## What to build

Give consecutive ordinary editor paragraphs a small, predictable vertical separation without adding leading or trailing space to every paragraph block. Lists, including task lists, stay compact; headings, tables, quotes, and other block boundaries retain their own established spacing.

## Acceptance criteria

- [x] A paragraph directly following another ordinary paragraph receives a `0.5em` vertical separation; a lone first or final paragraph does not receive a generic paragraph margin.
- [x] Paragraphs inside bullet, ordered, and task-list items remain compact, including nested task-list text aligned with its checkbox.
- [x] Existing heading, table, blockquote, code-block, and placeholder layout rules are not overridden by a broad paragraph margin.
- [x] The stylesheet no longer describes the rule as a Tiptap baseline, because Tiptap is headless and does not prescribe that spacing.
- [x] Component or browser-level coverage verifies adjacent paragraphs are separated while list-item paragraphs remain compact.

## Offline behavior

- [x] Editor layout is local CSS and remains available without a server or network connection.
- [x] The styling change introduces no request, cache, or persisted document data.
- [x] Relevant visual/component tests run with local fixtures only.

## Existing capabilities

- Inspected libraries and project abstractions: Tiptap supplies document structure but is headless and leaves presentation to `app/src/styles/editor.css`. The current editor stylesheet already has dedicated selectors for lists, task-list node views, headings, tables, quotes, code, and the empty-editor placeholder.
- Reusable APIs, components, or utilities: the existing editor CSS scope, `EditorPanel` rendering tests, and the local dev/build workflow for visual verification.
- Custom logic is necessary because the product's desired paragraph rhythm is a presentation decision; it should be expressed as a narrow adjacent-sibling CSS rule rather than generic margins on every Tiptap paragraph.

## Recommended LLM reasoning

- Model: GPT-5.6 Luna
- Reasoning effort: low

## Blocked by

None - can start immediately.

## Labels

- needs-triage
- editor
- styling

## Implementation record

### Key decisions

- Replaced the broad paragraph margin with a direct-child adjacent-sibling rule: only `.ProseMirror > p + p` receives `margin-top: 0.5em`.
- Kept the neutral `margin: 0` reset scoped to direct document paragraphs, so list-item paragraphs continue to use their compact existing layout and block-specific rules remain authoritative.
- Removed the obsolete Tiptap-baseline comment and the now-unneeded list-item paragraph override.

### Files changed

- `app/src/styles/editor.css`
- `app/src/styles/editor.test.tsx`

### Verification and notes

- Added local rendered-CSS coverage for adjacent paragraphs plus bullet, ordered, and task-list paragraph compactness.
- No network, persistence, or request behavior was added.
