# App-Wide Prompt Builder

## Problem Statement

Writers cannot currently inspect or change Writingi's Chat system prompt, the `/edit` instruction, or the `Correct` Bubble-Menu instruction from the application. The defaults live in separate frontend and server locations. The Bubble Menu has only a hard-coded rewrite command, and the Chat Composer recognizes only the hard-coded `/edit` suggestion command. Adding a writing workflow therefore requires code changes instead of a writer-owned configuration.

Writers want one place to adjust these instructions, create selection-based Quick Actions and Chat Composer slash commands, and take their configuration with them. The configuration should apply across the application rather than depend on which Directory or Document is open. It must preserve the established distinction between ephemeral Bubble Rewrite Requests and persistent Chat Threads, including the fixed structured-suggestion contract.

## Solution

Add a Prompt Builder entry to the left application menu. It opens or focuses a virtual tab in the Editor panel containing a Markdown-styled configuration page with real form controls. The page presents the Chat system prompt, the built-in `Correct` Bubble-Menu action, the built-in `/edit` Chat Composer command, custom Bubble-Menu actions, custom Chat Composer slash commands, and the global attachment-character budget. It shows auto-save progress and validation errors. It is not an editable workspace Markdown Document.

The Chat system prompt is fully replaceable. Only the prompt of each built-in `Correct` and `/edit` command is editable; their names, execution modes, and stable identities remain fixed. A writer can add, edit, and delete custom Bubble-Menu actions with a visible name, a prompt, an execution mode (`Edit text` or `Send to chat`), and an explicit selection-only or selection-plus-active-Document Context Scope. `Edit text` produces Suggestions for a Markdown-editor selection. `Send to chat` opens a new Chat Thread with the selected text and the action prompt; it is also available for PDF text selections. The active Document, when requested, is additional context and never expands an `Edit text` action's change target beyond the selected range.

A writer can also add, edit, and delete custom `/` commands for the Chat Composer. Each has a unique command name, a prompt, and a Chat-answer or Suggestions result mode. Commands are discoverable when entering `/` in the Composer. They use the existing Chat request and Suggestions paths rather than executing user-authored code. Slash commands typed directly into the Markdown editor are outside this release.

Writingi ships one versioned default configuration. Valid writer changes auto-save to IndexedDB as app-wide overrides and custom entries. The active configuration is the resolved, successfully persisted combination of defaults and changes; unfinished or invalid edits never affect a request. The whole configuration can be exported as a readable, versioned Markdown file with structured frontmatter, edited outside the app, and imported after validation. A single "Reset all" action removes every writer override and custom command and restores the shipped prompts and budget.

Remove the separate PDF text extraction character cap and any other per-Document context truncation. Keep one configurable total attachment-character budget per newly sent Chat message or Bubble Rewrite Request. Previously sent Chat attachments do not consume a later message's budget. A request over its budget is prevented with a clear explanation; no Document is silently shortened.

## User Stories

1. As a writer, I want a Prompt Builder entry in the left application menu, so that I can find my AI configuration from anywhere in Writingi.
2. As a writer, I want the entry to open or focus a Prompt Builder tab in the Editor panel, so that the configuration uses the familiar tab workspace.
3. As a writer, I want the Builder to remain separate from my workspace Documents, so that opening it cannot replace, dirty, save, or become chat context for a writing file.
4. As a writer, I want the Builder to read like a Markdown document with headings and explanatory text, so that its sections are easy to scan.
5. As a writer, I want actual text fields and selectors for editable values, so that I do not have to maintain a fragile Markdown syntax while using the Builder.
6. As a writer, I want to see the shipped values on first use, so that I understand what the assistant currently does before changing anything.
7. As a writer, I want to fully replace the Chat system prompt, so that I control the assistant's general Chat behavior.
8. As a writer, I want `/edit` to have its own editable task prompt, so that changing Chat behavior does not inadvertently change the edit instruction.
9. As a writer, I want to edit the built-in `Correct` prompt while keeping the `Correct` action available, so that I can tune corrections without losing the command or its keyboard shortcut.
10. As a writer, I want technical Suggestions formatting and anchoring requirements to remain intact when I change a task prompt, so that my changes can still produce reviewable Suggestions.
11. As a writer, I want to add a Bubble-Menu Quick Action with a visible name and prompt, so that a frequent task is available on a selected passage.
12. As a writer, I want to choose `Edit text` for a Quick Action, so that its output enters the existing Suggestion review flow rather than directly changing my Document.
13. As a writer, I want `Edit text` actions to appear only for eligible Markdown-editor selections, so that they never imply that PDF text can be rewritten in place.
14. As a writer, I want to choose `Send to chat` for a Quick Action, so that a selected passage and my configured prompt start a new Chat Thread.
15. As a writer, I want `Send to chat` Quick Actions for selected PDF text too, so that I can discuss PDF passages using the same saved workflows.
16. As a writer, I want each Quick Action to declare whether it receives only my selection or also the complete active Document, so that context is deliberate.
17. As a writer, I want a Document added for context to remain distinct from the selected `Edit text` target, so that Suggestions cannot edit other parts of that Document.
18. As a writer, I want my custom Quick Actions to observe the existing selection, locked-range, open-Suggestion, assistant-availability, and request-capacity rules, so that their behavior is consistent with `Correct`.
19. As a writer, I want to change or remove a custom Quick Action, so that the Bubble Menu reflects my current workflows.
20. As a writer, I want to create a `/` command with a unique name and prompt, so that I can invoke a frequent task from the Chat Composer without copying instructions.
21. As a writer, I want to choose whether a custom `/` command returns a Chat answer or Suggestions, so that the command uses the appropriate existing result workflow.
22. As a writer, I want to discover configured commands when I type `/`, so that I do not have to remember every command name.
23. As a writer, I want additional text following a `/` command to supplement its configured prompt, so that I can provide a one-time detail such as a target language.
24. As a writer, I want invalid or duplicate command names identified in the Builder, so that saved commands are unambiguous.
25. As a writer, I want to edit or remove my custom `/` commands, so that the Composer command list stays useful.
26. As a writer, I want changes to auto-save after I pause editing, so that I do not have to manage a separate Save button.
27. As a writer, I want a visible pending, saved, or failed status, so that I know whether a change is active and durable.
28. As a writer, I want an invalid Builder draft to keep the last valid configuration active, so that a partly entered action cannot break Chat or an editor command.
29. As a writer, I want an AI request to use one snapshot of the active configuration, so that editing a prompt during generation cannot change a running request.
30. As a writer, I want my saved configuration to return after an application reload, so that I do not have to recreate it.
31. As a writer, I want to configure the global attachment-character budget per new message, so that I can choose how much source text to send at once.
32. As a writer, I want complete Document text to be eligible as context without a hidden per-Document cap, so that a requested Document is never silently shortened.
33. As a writer, I want an over-budget request stopped with an understandable explanation, so that I can change the attachments or budget knowingly.
34. As a writer, I want earlier Chat messages' attachments excluded from the budget for my new message, so that prior conversation does not consume its allowance.
35. As a writer, I want to export all effective prompts, commands, actions, and the budget in one Markdown file, so that I can back up or move my setup.
36. As a writer, I want to edit that Markdown file outside the app and import it again, so that my setup remains portable.
37. As a writer, I want an invalid import rejected as a whole with useful errors, so that a partial configuration never becomes active.
38. As a writer, I want one Reset all action to restore every shipped prompt and setting and remove every custom action and command, so that I can reliably return to the original behavior.
39. As a writer, I want the Builder and saved configuration to remain available offline, so that I can prepare prompts even when AI requests are unavailable.
40. As a writer using the `Correct` keyboard shortcut, I want it to continue invoking the same built-in action and current prompt as the `Correct` button, so that the shortcut and menu cannot diverge.

## Implementation Decisions

- The configuration is app-wide, independent of Directory, Document, Explorer Entry, Chat Thread, and sample or real workspace mode.
- A shared app-owned default configuration is the sole shipped default source. It replaces the currently scattered Chat system prompt, `/edit` default instruction, `Correct` prompt, and attachment budget. Stable built-in IDs distinguish `Correct` and `/edit` from custom entries.
- The Builder is a virtual Editor tab and Markdown-styled form, not a workspace Document, Tiptap instance, or file-backed Markdown editor. It must not enter the Document save, attachment capture, or PDF paths.
- One typed, versioned configuration contract describes Chat prompt, built-in prompt overrides, custom Bubble actions, custom Chat Composer commands, and the per-message attachment budget. Runtime callers read one resolved active configuration rather than maintaining their own prompt copies or command registries.
- IndexedDB stores app-wide overrides and custom entries. The UI keeps an editable draft; after validation and a delayed save, a successful transaction promotes a complete snapshot to the active configuration. Writes are ordered so an older save cannot replace a newer one. A failed or invalid save leaves the previous active snapshot in force and exposes status and retry.
- The Chat request carries the active Chat system prompt because the server cannot read browser IndexedDB. The server validates the request and passes this prompt as the model's Chat system instruction; the static server startup prompt no longer governs writer-configured requests. A request captures its configuration at start and is unaffected by later edits.
- `/edit` and custom Suggestions commands use app-owned `responseMode` and the fixed `rewrite-suggestions-v1` output schema. Writer prompts supply task instructions; target selection, anchor rules, output validation, and provider-specific mapping remain server-owned. The Chat system prompt does not silently replace these technical Suggestions instructions.
- The existing Chat Composer slash-command parser and send preparation read the configured command registry. `/edit` retains its fixed name and Suggestions behavior; custom command names are unique, use the existing leading-slash syntax, and may yield Chat or Suggestions output. Command discovery is provided in the Composer. Unknown names do not silently execute a configured command.
- The existing Markdown Bubble Menu reads a configured action list. The built-in `Correct` keeps its label, mode, stable ID, eligibility, request path, and Issue 292 shortcut; only its task prompt changes. Custom `Edit text` actions enter the same Bubble Rewrite Request lifecycle, selection snapshot, locked range, cancellation, capacity, and Suggestion review flow.
- Custom `Send to chat` actions use the existing immutable selected-text attachment and Chat Thread orchestration to create a new Thread with the configured prompt. The PDF Selection Menu exposes these actions for selectable PDF text through its existing selection and attachment boundaries. PDF annotations and document saving remain unchanged.
- A configured Context Scope is selection only or selection plus the complete active Document. The selected range remains the sole rewrite target even when the active Document supplies additional context. No implicit workspace-context selection is introduced.
- Remove the PDF extraction character cap and any single-Document truncation path. Preserve the existing PDF text-extraction boundary. The configurable attachment budget counts only snapshots accompanying the newly sent message or Bubble Rewrite Request, not snapshots in prior Chat messages. Client and server apply the same per-request rule; no content is silently truncated to fit.
- The Markdown exchange format is versioned and has structured frontmatter for machine-readable properties and multiline prompts. Export serializes the effective configuration; import cancels pending auto-saves, parses and validates the whole file, then atomically replaces the saved writer configuration. Runtime requests do not parse the Markdown file. No prompt content is treated as executable code.
- Reset all cancels pending saves, removes the entire saved override/custom-entry record, and re-resolves the shipped defaults. It resets the Chat, `/edit`, and `Correct` prompts, custom Bubble and slash entries, and attachment budget together.
- Validation covers the exchange version, supported modes and Context Scopes, stable and unique IDs, unique slash names, required labels and action prompts, valid typed properties, and a finite positive integer attachment budget. It does not impose an arbitrary per-Document or prompt-text character cap. The server independently validates request shape, editable target, response mode, output schema, and budget before model execution.
- The feature remains usable offline for editing, persistence, export, import, and reset. Existing assistant capability gates continue to block AI requests when unavailable.

## Testing Decisions

- Good tests assert writer-visible results and app-owned request contracts through existing boundaries. They do not assert React state layout, IndexedDB internals, Tiptap behavior, assistant-ui internals, AI SDK output generation, or PDF.js rendering and serialization.
- Use the existing application integration seam as the primary proof: opening the virtual tab, editing and auto-saving a prompt, using the saved prompt through Chat or a Bubble action, restoring after reload, rejecting an invalid draft, importing and exporting Markdown, and resetting all settings. Keep representative tracers rather than repeating every action variant at every layer.
- At that same application seam, cover a custom Markdown `Edit text` action entering Suggestions, a custom `Send to chat` action from a PDF selection entering a new Thread, a custom Chat Composer slash command, and the unchanged `Correct` shortcut relationship from Issue 292.
- Extend the existing server request-entry seam only for Writingi-owned validation and dispatch: active Chat system prompt, fixed Suggestions output contract and target isolation, configured Bubble rewrite command acceptance, and the revised per-message attachment budget. Test server outcomes rather than model-library internals.
- Exercise malformed and unsupported Markdown imports, duplicate names, and failed auto-save through observable Builder errors while confirming that the last valid active configuration is still used. Verify reset cannot be undone by an older pending auto-save.
- Reuse the existing fake IndexedDB, mocked HTTP, Chat Thread, selection, and PDF text fixtures. New test infrastructure is not warranted solely for this feature.

## Out of Scope

- Project-, Directory-, Document-, or Chat Thread-specific prompt profiles and cross-device synchronization.
- Slash commands typed directly into the Markdown editor; custom slash commands in this release belong to the Chat Composer.
- User-authored executable scripts, provider-native schemas, arbitrary AI tools, or custom Suggestions response formats.
- Direct text replacement without Suggestion review, PDF text rewriting, or changes to PDF.js document, annotation, render, serialization, or save infrastructure.
- A second Chat history or Bubble Rewrite Request persistence path.
- Treating an imported Markdown file as a live workspace Document or writing auto-saves back to an exported file.
- Automatic trimming, summarization, or retrieval to make oversized context fit the configured budget.
- New keyboard shortcuts for custom commands, and changing the built-in `Correct` shortcut behavior defined by Issue 292.

## Further Notes

- The Prompt Builder is a configuration surface, not a second AI runtime. The existing app-owned Chat request contract and ephemeral Bubble Rewrite Request boundary remain authoritative.
- The current Chat attachment budget counts historical snapshots as well as pending ones; this PRD deliberately changes the rule to count the newly sent message only. Earlier snapshots can still be present in the conversation sent to the model. The budget controls each new message's attached content, not total conversation length.
- The budget and PDF extraction decisions supersede the fixed character limits recorded in the completed Chat attachment PRD; its immutable attachment and history contracts otherwise remain in force.
- The original PDF extraction cap must be retired rather than hidden behind a larger configurable value. A PDF contributes its complete extractable text when selected as Document context; image-only content does not gain OCR through this feature.
- Markdown export and import make browser-local configuration portable. They do not automatically synchronize changes among browsers or write to a writer's project Directory.
- Issue 292's keyboard binding continues to call the built-in `Correct` command and therefore uses its currently saved prompt without creating a separate request path.
