# Jump to and flash source passages from Chat attachments

## Type

AFK

## What to build

Generalize #288 so writers can click a saved PDF Highlight or an “Add to chat” passage from a PDF, Markdown Document or Chat message to revisit its exact source. Centralize attachment activation in the Composer and message history. Let each view resolve its own location, scroll to it and briefly illuminate the passage using the existing Highlight flash treatment.

## Acceptance criteria

- [x] Capture the exact occurrence when adding a selection, including repeated phrases. Preserve the frozen text and source location through sending and local history reload. Keep navigation metadata out of the model prompt.
- [x] Both pending and sent cards support click and keyboard activation. Removing a card only removes it. Repeated activations replay the flash.
- [x] For every jump from Chat or the PDF Highlight List, position the first highlighted line about one third of the way down the destination view's visible reading area, measured below any fixed toolbar or header. Preserve the surrounding text above it. Near the start or end of the content, use the closest reachable position that keeps the first line visible.
- [x] Apply the same one-third placement to internal PDF links (including citations and table-of-contents links) and the return jump to the originating link. Align the destination point or returning link below the toolbar, clamping to the available scroll range at document boundaries.
- [x] Open or activate the source PDF, retain zoom and illuminate the selected text once its pages render, including selections spanning pages. Saved Highlights still work from Chat and the Highlight List.
- [x] Open or activate the Markdown Document and reveal the exact passage in the editor without editing content or adding undo steps.
- [x] For selected user or assistant text, reveal the original message and flash only the quoted passage in the existing Chat Thread. Preserve the draft, current conversation branch and message history.
- [x] Clear the temporary highlight automatically. A later click supersedes pending navigation and flash effects. Create no saved annotations or document formatting.
- [x] Missing, changed or ambiguous sources and older snapshots without reliable locations remain readable. Never flash an unrelated match. Preserve whole-document preview and locked-tab behavior.
- [x] Focused tests cover activation from both card locations, repeated text, restored history, delayed rendering, stale targets and removal. Retire duplicated activation logic and obsolete fixtures while keeping #288 coverage.

## Offline behavior

- [x] Source navigation and temporary highlighting work locally with the assistant offline, unavailable and after reconnect. Verify that clicks trigger no model request or extra content cache.

## Existing capabilities

- Reuse #280 and #288, ChatPanel attachment cards, App document opening, the Writingi attachment snapshot and validator, and existing Thread persistence.
- PDF.js 6.3.289 owns PDF navigation and rendering. Extend PdfViewerTab’s selection capture and saved Highlight navigation above that boundary. Reuse Tiptap’s selection and scroll APIs in EditorPanel and assistant-ui’s selection toolbar and message identity in ChatPanel.
- Current selection snapshots lack exact passage locations. Chat passes only text. Capture source-specific anchors at selection time and share the activation path across both card surfaces.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: high

## Blocked by

None. #280 and #288 are complete.

## Implementation notes

- Shared card activation dispatches to the source view. Optional offsets and text fingerprints identify occurrences while keeping older snapshots readable. PDF.js renders pages, Tiptap resolves editor positions and Chat uses the rendered message part. Temporary browser highlights leave the source intact.
- Changed App, ChatPanel, EditorPanel, PdfViewerTab, editor.css, chat-attachments and passage-navigation, with their focused tests.
- All 54 Vitest files passed. Typecheck passed. ESLint passed with 70 warnings. Manual browser review pending for positioning during PDF virtualization and at scroll boundaries.