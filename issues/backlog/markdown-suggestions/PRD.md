# Inline Markdown Suggestions

## Problem Statement

Writers reviewing AI rewrite suggestions see deleted text in the editor, but the proposed replacement appears in a separate text field. Even a short replacement occupies extra horizontal space, wraps independently, and does not behave like the surrounding text. This interrupts reading and editing, especially when several suggestions occur close together.

Writingi also needs to keep the actual Markdown Document safe while suggestions are open: a preview must not accidentally become saved content or leak into context supplied to a subsequent request.

## Solution

Present inline rewrite suggestions as marked content integrated into the existing TipTap/ProseMirror editor. Writers can read and edit the original and proposed text in place, then accept or reject an individual suggestion or all suggestions. A single review flow handles supported suggestions; do not introduce a second interactive suggestion editor or parallel preview architecture.

The saved Document and other consumers of its content receive the valid Document without unaccepted insertions. The existing matcher, Suggestion Origin, review controls, Document ownership, and Markdown editing workflow remain authoritative. Unsupported structural suggestions must not be silently flattened or applied: show a clear indication when safe review and application are unavailable. Existing supported Markdown capabilities, including accepting task lists and tables, must be assessed and preserved; an inability to preserve them is a product decision to resolve before retiring the existing path, not implicit authorization for a regression.

## User Stories

1. As a writer, I want proposed text to flow naturally alongside surrounding text, so that I can read suggestions in context.
2. As a writer, I want short proposed replacements to occupy the space their text needs, so that nearby changes remain legible.
3. As a writer, I want long suggestions to wrap naturally with the paragraph, so that I can review them without a separate input box.
4. As a writer, I want deleted and inserted content to remain visually distinguishable, so that I can understand each proposed change.
5. As a writer, I want to edit the original side of a suggestion, so that rejecting it keeps my latest original text.
6. As a writer, I want to edit the proposed side in place, so that accepting it applies my latest replacement.
7. As a writer, I want accepting a replacement to remove the original side and keep the proposed side, so that the Document reflects my choice.
8. As a writer, I want rejecting a replacement to remove the proposed side and keep the original side, so that the Document preserves my choice.
9. As a writer, I want insertion-only and deletion-only suggestions to be reviewable, so that ordinary rewrite operations work consistently.
10. As a writer, I want adjacent suggestions to remain independently identifiable, so that I can review each one accurately.
11. As a writer, I want to select an Active Suggestion and see its author and reason, so that I can understand the proposed change.
12. As a writer, I want existing single-suggestion actions, navigation, and keyboard access, so that I can review without changing my workflow.
13. As a writer, I want Accept All and Reject All to apply only to the intended Document's suggestions, so that review actions do not affect another Document.
14. As a writer, I want suggestions to appear only at safely resolved locations, so that ambiguous matches cannot silently change the wrong text.
15. As a writer, I want an informative warning when a suggestion cannot be resolved or supported safely, so that I know it was not applied.
16. As a writer, I want unsupported structural changes to remain unapplied instead of losing Markdown structure, so that the Document stays intact.
17. As a writer, I want supported formatting in accepted suggestions to remain editable and serialize correctly, so that Markdown is not flattened.
18. As a writer, I want existing supported task-list and table suggestions preserved, so that the redesign does not silently remove current capabilities.
19. As a writer, I want open proposed insertions excluded from saved Markdown, so that previews do not become accepted edits accidentally.
20. As a writer, I want changes to original text and ordinary text saved normally while suggestions are open, so that my own work is not lost.
21. As a writer, I want showing or editing proposed text alone not to mark the Document dirty or trigger autosave, so that review does not modify the file.
22. As a writer, I want other Document consumers, including chat context, to receive the valid Document content, so that unaccepted text is not treated as fact.
23. As a writer, I want accepted changes to enter the normal dirty and save flow, so that they persist like other edits.
24. As a writer, I want Undo and Redo for accepted Document changes without reopening closed suggestions, so that review state and Document state do not diverge.
25. As a writer, I want Accept All to behave as a coherent Document change where supported, so that reversing a bulk decision is predictable.
26. As a writer, I want ordinary editing and history to remain usable around open suggestions, so that review does not disrupt my work.
27. As a writer, I want switching Documents or chat threads to preserve the established Suggestion Origin rules, so that suggestions cannot leak into an unrelated context.
28. As a writer, I want Bubble Rewrite Request suggestions to retain their existing ephemeral lifecycle, so that closing a Document does not create unintended persistence.
29. As a writer, I want pending and accepted content to behave correctly after save, reload, or tab reactivation, so that transient markup never corrupts the Document.
30. As a writer, I want selection, keyboard navigation, formatting, and Reserved Ranges to remain usable and safe, so that suggestions integrate with normal editor interactions.

## Implementation Decisions

- Replace the textarea-based insertion widget with ProseMirror-integrated suggestion content and marks using the existing TipTap editor schema and transaction flow. Keep suggestion identity and review metadata connected to the existing Suggestion Origin and store; do not add an independent second source of review state.
- Preserve the existing safe anchored matcher and its ambiguity and overlap policy when placing suggestions. Maintain Document and origin scoping for chat and Bubble Rewrite Request suggestions.
- Treat the editor's visible review representation as transient. Provide a consistent valid-Document projection through the existing Markdown content seam: exclude unaccepted insertions, retain original content including user edits, and preserve supported formatting and structure. Use it for synchronization, dirty/save decisions and other Document-content consumers. Do not mutate the visible editor to obtain this projection.
- Apply and reject changes through the existing review flow. The current content of the chosen side is authoritative. Remove obsolete widget sizing, DOM value reads, event handlers, and corresponding dead tests once replaced.
- Showing, editing, dismissing, or restoring suggestions need not be undoable. Undo/Redo of an accepted Document change must not restore a closed suggestion or leave unowned marked content. Design transaction and history handling around this contract; do not assume excluding a transaction from history alone is sufficient.
- Use one review interaction model. Clearly indicate unsupported structural cases and do not silently flatten, save, or apply them. Define and verify the supported structural cases during implementation, including existing task-list and table acceptance; resolve any necessary reduction in capability with the user before shipping it.
- Inspect the documented APIs, license, maintenance status, compatibility, and relevant behavior of the ProseMirror suggestion reference before choosing a dependency. Reuse an existing library interface when it satisfies Writingi's contracts; otherwise implement only the missing project-specific integration. Do not assume the reference is a drop-in solution.
- Preserve the existing transient Bubble Rewrite Request lifecycle and existing chat-derived suggestion restoration semantics; persistence of user edits to pending suggestions is not added by this feature.
- Keep the existing Markdown file format and editor/save architecture. Do not introduce a second Document model, separate save path, or general-purpose track-changes mode.

## Testing Decisions

- The primary seam is the observable editor Document workflow: load Markdown, review and edit suggestions, invoke review actions, observe Document content and save/dirty behavior, and reload. Test Writingi-owned outcomes rather than ProseMirror internals.
- Extend existing editor suggestion integration coverage for editable original and replacement text, insertions, deletions, neighboring suggestions, review controls, and safe matching. Replace tests tied to the retired textarea.
- Cover a representative sequence of pending suggestions, normal edits, acceptance, Undo/Redo, save, and reload. Assert that no unaccepted insertion or orphaned review markup enters durable Markdown or the Document content used by other consumers.
- Cover Document and chat switching, Bubble Rewrite Request lifecycle, selection and Reserved Range interaction, and unsupported or ambiguous suggestions at existing integration seams as needed.
- Retain focused task-list and table suggestion acceptance and Markdown round-trip coverage. Use existing editor integration tests as prior art and keep new tests proportional to behavior changed.
- Check actual line wrapping, cursor movement, selection, editing, and review controls in a browser; DOM-only tests do not establish native editing behavior.

## Out of Scope

- Restoring pending or completed suggestions through Undo/Redo, or persisting locally edited pending suggestion text across reload.
- A separate interactive fallback editor or a second persistent Document model.
- General collaborative track changes, new AI commands, changes to suggestion generation, or changes to the Markdown file format.
- Automatically dropping existing supported structural suggestion behavior without an explicit product decision.

## Further Notes

- [ProseMirror Suggestion Mode](https://github.com/davefowler/prosemirror-suggestion-mode/) and its [text suggestion demo](https://prosemirror-suggestion-mode.netlify.app/applysuggestion/) illustrate marks integrated into the text flow. They are references, not an already selected dependency.
- Existing decisions on [safe anchored rewrite suggestions](../../../docs/adr/0003-safe-anchored-rewrite-suggestions.md) and [ephemeral Bubble Rewrite Requests](../../../docs/adr/0009-ephemeral-bubble-rewrite-requests.md) remain applicable.
