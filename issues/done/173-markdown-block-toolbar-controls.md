# Markdown-Blöcke über die Toolbar bearbeiten

## Parent

- [Markdown Editor Formatting](PRD.md)

## Type

AFK

## What to build

Expose the existing Markdown block and inline-code capabilities through the fixed toolbar. Writers can toggle blockquotes, inline code, and fenced code blocks, and insert horizontal rules; each action renders correctly, serializes to Markdown, and restores after reload without changing existing formatting behavior.

## Acceptance criteria

- [x] The toolbar has accessible icon actions for blockquote, inline code, code block, and horizontal rule, grouped with the established formatting controls.
- [x] Blockquote and inline-code actions show an active state when the selection is in their respective format and can remove that format where applicable.
- [x] Code-block action creates and removes fenced code blocks, preserving multi-line content and rendering it distinctly from prose.
- [x] Horizontal-rule action inserts one Markdown horizontal rule at the current valid insertion point.
- [x] Each supported construct parses from Markdown, emits equivalent Markdown after editing, and restores after reload.
- [x] Accepted AI suggestions containing these supported constructs use the same editor schema and remain editable.
- [x] New actions preserve editor focus and obey the established disabled-state behavior in read-only or incompatible contexts.

## Offline behavior

- [x] Locally usable parts work without network connectivity or a server.
- [x] Server-dependent actions use the central `connectivity/capabilities` boundary.
- [x] Offline mode triggers no silent requests and does not cache workspace or user data without explicit control.
- [x] Offline, reconnection, and server-unavailable states are tested where existing AI-suggestion behavior is exercised; block formatting itself requires none.

## Existing capabilities

- Inspected libraries and project abstractions: the installed Tiptap StarterKit already supplies `Blockquote`, `CodeBlock`, `Code`, and `HorizontalRule`, including `toggleBlockquote`, `toggleCodeBlock`, and `setHorizontalRule` commands.
- Reusable APIs, components, or utilities: EditorPanel's editor extension stack, Markdown manager, `ToolbarButton`, icon and tooltip conventions, toolbar focus guard, and Markdown reload/suggestion tests.
- Custom logic is unnecessary for document semantics; this slice wires existing StarterKit commands into the established toolbar experience and adds behavior-focused coverage.

## Blocked by

None - can start immediately.

## Labels

- needs-triage

## Implementation notes

- Reused StarterKit and the existing Markdown extension; toolbar actions call the supported Tiptap commands rather than introducing document-specific formatting logic.
- Added accessible block-format toolbar controls with active and disabled states matching the established button convention.
- Added behavior coverage for toggling and serializing blockquotes, inline code, fenced code blocks, and horizontal rules; saved-Markdown restoration; and accepted AI suggestions containing these constructs.
- Follow-up: a selected horizontal rule no longer opens the AI Bubble Menu while being removed with Backspace; quotes, inline code, and fenced code blocks now have distinct editor styling.
- Changed files: `app/src/components/EditorPanel.tsx`, `app/src/styles/editor.css`, `app/src/__tests__/EditorPanel.test.tsx`.
- Verification: targeted Markdown/block-format and horizontal-rule regression tests (5 passed) and `npm run typecheck` completed successfully. Manual browser review confirmed the final presentation and behavior.
