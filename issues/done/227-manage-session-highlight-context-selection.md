# Manage Session Highlight Context Selection

## Type

AFK

## What to build

Add session-only Highlight Context Selection to the saved PDF Highlight List. A writer can select individual text-bearing Highlights or all selectable rows, retain those choices while moving between open tabs, and have them cleared when the relevant PDF tab closes or the application starts fresh.

This slice makes selection a visible, local source-choice interaction only. It does not yet send Highlight text to chat; that end-to-end chat behavior is delivered by #228.

## Acceptance criteria

- [ ] Every text-bearing Highlight List row starts unchecked and has an independently operable, accessible context checkbox. A Highlight without extracted text remains navigable but has a visibly disabled context checkbox and is excluded from aggregate counts.
- [ ] The list provides an accessible select-all control: it selects or clears every selectable row, is unchecked when none are selected, checked when all are selected, and exposes an indeterminate state for partial selection.
- [ ] Highlight Context Selection is session-only application state keyed to the Document and the currently loaded Highlight identity. It changes neither PDF bytes nor annotations nor tab dirty state and triggers no PDF save.
- [ ] Selected entries remain selected when the panel closes/reopens and when the writer moves among open editor tabs, including a non-PDF editor tab.
- [ ] Selection for a PDF is removed when that PDF tab closes and is absent after a fresh application start or workspace restoration. It is not added to persisted tab/workspace state or PDF.js annotation storage.
- [ ] A readable but Protected PDF permits selection of eligible existing Highlights under the same rules; its mutation restriction does not disable browsing or source selection.
- [ ] Observable application and PDF-viewer tests cover default, individual, all, partial, textless, read-only, tab-switch, panel-close, tab-close, restart, and no-dirty/no-save behavior.

## Offline behavior

- [ ] Selection is fully usable in the local browser without a server or network connection.
- [ ] Selection does not create an offline cache, workspace record, sidecar file, or hidden PDF mutation.
- [ ] Offline tab switching, closing, and application restart follow the same explicit session-lifetime rules and are tested.

## Existing capabilities

- Inspected libraries and project abstractions: the existing editor tab lifecycle owns tab switching, tab closing, dirty state, and workspace restoration; the PDF reader already receives callbacks through the editor-panel boundary. The list and saved Highlight identities are supplied by #226, while PDF.js remains responsible only for the PDF document and annotations under ADR 0013.
- Reusable APIs, components, or utilities: existing application-owned editor selection state, controlled tab collection and close actions, panel-to-PDF-viewer callback boundary, and established accessible checkbox interaction patterns.
- Custom logic is necessary because PDF.js annotation storage represents PDF mutations, whereas Highlight Context Selection is deliberately a non-persistent application session choice. Reusing annotation storage would falsely dirty or modify the PDF.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: high

## Blocked by

- #226 - List and Navigate Saved PDF Highlights

## Labels

- needs-triage
- pdf
- chat-context
- interaction

## Implementation notes

- Added accessible per-Highlight context checkboxes and a select-all checkbox with native indeterminate state. Textless Highlights remain navigable but their context controls are disabled.
- Kept choices in application memory as a Document-id-to-saved-Highlight-id map. The map is deliberately excluded from PDF.js annotation storage, tab dirty state, saves, and workspace restoration; closing a tab removes its entry.
- The reader prunes selected identities that no longer exist in the currently loaded saved Highlight index. Read-only PDFs retain source-selection controls because browsing and context choice do not mutate the PDF.

## Files changed

- `app/src/App.tsx`
- `app/src/components/EditorPanel.tsx`
- `app/src/components/PdfViewerTab.tsx`
- `app/src/styles/editor.css`
- `app/src/components/PdfViewerTab.test.tsx`
- `app/src/__tests__/App.test.tsx`

## Verification

- Passed focused PDF reader and application lifecycle tests.
- Full `npm.cmd test` and `npm.cmd run typecheck` are run before handoff.
