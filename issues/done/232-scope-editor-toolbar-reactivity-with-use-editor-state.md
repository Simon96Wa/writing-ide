# Scope editor toolbar reactivity with useEditorState

## Parent

- [Upgrade Tiptap Dependencies and Resolve UUID Audit Finding](../../done/198-upgrade-tiptap-dependencies-and-resolve-uuid-audit.md)

## Type

AFK

## What to build

Move fixed-editor-toolbar state updates from the parent `EditorPanel`'s broad transaction event subscriptions to a selector-based Tiptap React subscription. Toolbar controls continue to update immediately for relevant selection, formatting, list, undo/redo, and read-only changes without forcing the whole editor panel to rerender on every transaction.

## Acceptance criteria

- [x] The manual `setToolbarVersion` state and its `selectionUpdate`, `transaction`, `focus`, and `blur` listener lifecycle are removed from the parent `EditorPanel`.
- [x] `EditorToolbar` uses Tiptap React's `useEditorState` (or an equally selective documented Tiptap React subscription) to derive exactly the state needed for its controls.
- [x] Active, disabled, focus-dependent, undo/redo, list-indent, task-list, and table toolbar feedback remains correct when the active editor or tab changes.
- [x] Typing ordinary document content does not trigger a parent `EditorPanel` rerender solely to refresh toolbar state; any render-boundary configuration is validated against the existing editor behavior.
- [x] Existing toolbar interaction coverage is retained and targeted regression tests cover the relevant state transitions.

## Offline behavior

- [x] Toolbar state derivation remains entirely client-local and works without server or network connectivity.
- [x] The refactor adds no request, cache, persistence, or connectivity dependency.
- [x] Automated editor interaction tests run offline.

## Existing capabilities

- Inspected libraries and project abstractions: `@tiptap/react` 3.31.3 provides `useEditorState` for selective subscriptions. `EditorPanel` currently stores a version counter and subscribes to several editor events to rerender the parent.
- Reusable APIs, components, or utilities: the existing `EditorToolbar` component, `Editor` commands and `can()` checks, tab/editor map lifecycle, and EditorPanel toolbar tests.
- Custom logic is necessary because the toolbar combines product-specific controls and availability rules, but its subscription boundary should compose the documented Tiptap React hook rather than maintain a manual parent refresh counter.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: high

## Blocked by

None - can start immediately.

## Implementation notes

- Replaced the parent-owned toolbar version counter and broad editor-event lifecycle with a `useEditorState` selector inside `EditorToolbar`. The selector returns only toolbar-visible active states, command availability, link/style values, and editor editability.
- Set `shouldRerenderOnTransaction: false` explicitly on tab editors, retaining the existing non-rerendering editor boundary while the toolbar updates through its own selector subscription.
- Added focused regression coverage for list-toolbar feedback while switching the active editor; existing interaction coverage continues to exercise undo/redo, formatting, list indentation, task-list, read-only, and table states.

## Files changed

- `app/src/components/EditorPanel.tsx`
- `app/src/__tests__/EditorPanel.test.tsx`

## Verification

- `npm.cmd test -- --run src/__tests__/EditorPanel.test.tsx -t "EditorPanel toolbar"`
- `npm.cmd run typecheck`

## Notes for review

- No blockers. The working tree contained unrelated in-progress Issue 229/230 changes in the same editor files; this ticket's changes were made around and leave those changes intact.

## Labels

- needs-triage
- editor
- tiptap
- performance
