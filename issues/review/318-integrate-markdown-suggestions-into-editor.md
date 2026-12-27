# Integrate Markdown Suggestions into the Editor

## Parent

[Inline Markdown Suggestions PRD](../backlog/markdown-suggestions/PRD.md)

## Type

AFK

## What to build

Replace the separate replacement-text widget with a complete inline suggestion review experience integrated into the existing TipTap/ProseMirror editor. Writers can read and edit the original and proposed text in context and accept or reject individual or multiple Suggestions. Preserve the existing safe matcher, Document ownership, Suggestion Origin, review controls, and Markdown workflow.

Keep a single review interaction model and exclude unaccepted insertions from the valid Document content used for saving and other consumers. Existing supported structural Markdown suggestion behavior, including task lists and tables, must be assessed and preserved. If that cannot be done safely without reducing current capability, stop and obtain a product decision before removing the existing path; do not silently flatten or apply unsupported structural content.

## Acceptance criteria

- [x] Original and replacement text are visually distinguishable and integrated into the editor text flow. Short replacements do not reserve a fixed field width; longer replacements wrap naturally. No separate interactive replacement textarea remains after the complete replacement.
- [x] Writers can edit both sides of an open Suggestion. Accepting uses the latest proposed content and removes the current original; rejecting removes the proposed content and keeps the current original. Insertion-only, deletion-only and adjacent Suggestions work independently.
- [x] Existing Active Suggestion selection, author and reason, review card, keyboard navigation, single and bulk review actions, and Document-scoped Suggestion Origins remain usable. Existing Reserved Range and selection behavior remains safe.
- [x] The existing safe matcher and overlap/ambiguity policy continue to prevent a Suggestion from being applied to the wrong text. Unsupported or unresolvable Suggestions are not silently flattened or applied and produce a clear indication.
- [x] Open proposed insertions never enter the valid Markdown emitted for synchronization, autosave or other Document consumers, including chat context. Showing or editing proposed content alone does not mark the Document dirty or trigger a save. Direct edits to the original side and ordinary Document content continue to save normally.
- [x] Accepting a Suggestion enters the usual dirty/save flow. Undo and Redo of accepted Document changes do not reopen closed Suggestions, restore unowned marks, or leak unaccepted content into saved Markdown. Accept All is a coherent Document history action where supported; ordinary editing around Suggestions remains usable.
- [x] Suggestions themselves do not need to be restored by Undo/Redo. Keep history and the existing Suggestion store consistent across accept, reject, dismissal, Document and chat switches, reactivation, close, save and reload; preserve existing chat-derived restoration and ephemeral Bubble Rewrite Request behavior.
- [x] Supported Markdown formatting remains editable and round-trips after acceptance. Existing acceptance of task-list and table Suggestions is preserved. If the unified approach cannot preserve an existing structural case, obtain a product decision before retiring the old path; do not introduce a permanent second interactive preview.
- [x] Review the documented API, license, maintenance and compatibility of the ProseMirror reference and the installed TipTap APIs before selecting an implementation or dependency. Record the decision and use existing editor and library capabilities wherever they satisfy the contracts.
- [x] Remove retired textarea widget sizing, DOM value reads, event handlers, styles, and tests that only cover the obsolete implementation. Preserve coverage for surviving behavior.
- [x] Add focused integration coverage at the existing editor Document seam for editing both sides, review actions, pending-content exclusion, ordinary edits, history, save/reload and relevant lifecycle isolation. Retain structural Markdown coverage. Verify wrapping, cursor/selection and review interactions in a browser.

## Offline behavior

- [x] Locally available Suggestion review, Document editing, Undo/Redo and saving continue to work without a server or network when workspace access is available.
- [x] AI request availability continues to use the existing `connectivity/capabilities` boundary; this change adds no silent requests or workspace/user-data cache.
- [x] Existing offline and unavailable-service coverage remains valid; add focused coverage only if this change alters an offline-owned behavior.

## Existing capabilities

- Inspected libraries and project abstractions: installed TipTap core, Markdown, ProseMirror and StarterKit 3.31.3; TipTap Markdown's parse/serialize interface; the current ProseMirror decoration and transaction flow; the existing suggestion matcher, store, Markdown update flow, and history controls.
- Reusable APIs, components, or utilities: existing editor schema and Markdown manager, safe anchored matcher, Document-scoped Suggestion store and origins, review card and navigation, editor content change/save seam, and existing EditorPanel integration tests.
- Custom logic is necessary only for Writingi-specific suggestion identity, safe placement, transient valid-Document projection, review lifecycle and history integration that the selected library interfaces do not already provide. Establish the exact gap before implementing it; do not add a parallel Document or review model.
- References: [ProseMirror Suggestion Mode](https://github.com/davefowler/prosemirror-suggestion-mode/) and its [text suggestion demo](https://prosemirror-suggestion-mode.netlify.app/applysuggestion/); [safe anchored rewrite suggestions](../../docs/adr/0003-safe-anchored-rewrite-suggestions.md); [ephemeral Bubble Rewrite Requests](../../docs/adr/0009-ephemeral-bubble-rewrite-requests.md).
- Related but separate: [stream partial Suggestions into editor preview](../backlog/090-stream-partial-suggestions-into-editor-preview.md). Reassess that issue's proposed preview path against this architecture if it is later selected.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: xhigh

## Blocked by

None - can start immediately.

## Labels

- needs-triage
- editor
- suggestions

## Implementation notes

- The MIT ProseMirror Suggestion Mode reference documents WIP status and known issues. Its schema marks, applySuggestion matching and tracked edits would duplicate the anchored matcher and conflict with Writingi's ephemeral review lifecycle. Use the existing TipTap ProseMirror extension, editable inline content and mapped inline decorations for both sides. One range per Suggestion identifies original and proposed text across formatting boundaries. The Suggestion store retains identity, metadata and edited Markdown for tab reactivation.
- Pending Markdown uses inline text and hard breaks, preserving the existing Markdown parser for acceptance. Whole-textblock replacements accept task lists and tables. Incompatible partial-block proposals trigger a warning and stay open. Preview edits and removal use history-excluded transactions. Acceptance removes pending content first and groups the actual replacements with closeHistory, so Undo restores Document content without review state.
- The existing Markdown manager serializes a transaction projection excluding pending insertions. The same projection supplies chat selection text, passage positions, fingerprints, word count and matching. Ordinary edits and original-side edits remain Document edits. No AI or connectivity changes were necessary.
- Changed the suggestion plugin, EditorPanel, editor CSS and EditorPanel integration tests. Retired the textarea widget, sizing, DOM value reads and field-specific assertions.
- Browser check in headless Chrome with the real EditorPanel in a 480 px container: long proposal wrapped across three lines. Caret typing inside the green range and at both green edges emitted no Document changes. Typing at the end of the red original emitted only the edited original Document.

## Verification

- Full Vitest suite passed with 717 tests in 50 files. Subsequently verified focused assertions for one-step bulk Undo, original edits, and a separate insertion/deletion Undo regression.
- Typecheck passed. ESLint passed with 72 warnings and no errors. Browser observations are recorded above.
- Ready for review. Upcoming review should include keyboard and IME behavior at shared text boundaries in the writer's preferred browser.
