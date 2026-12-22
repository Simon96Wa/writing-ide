# Trigger Correct Suggestions for Editor Selection with Keyboard

## Type

AFK

## What to build

Let a writer select text in the Markdown editor with the keyboard and start the existing `Correct` AI suggestion command with `Ctrl+Shift+Enter` on Windows/Linux or `Cmd+Shift+Enter` on macOS. The shortcut only triggers the same Bubble Rewrite Request as the Bubble Menu button; suggestion generation, review, and application keep their current behavior.

## Acceptance criteria

- [x] With a nonempty eligible text selection in the focused, active, editable Markdown editor, the shortcut starts exactly one `Correct` request for the selected text through the existing command and request flow. A selection made with `Shift` and the arrow keys works without using the mouse.
- [x] The shortcut observes the same gates as the `Correct` button, including AI feature and assistant availability, request capacity, and selections overlapping locked or suggestion ranges. It does nothing when there is no eligible text selection; no request is started and no suggestion is applied automatically.
- [x] The shortcut is scoped to the Markdown editor. It does not run from chat, PDF, other inputs, inactive or read-only editor tabs, or suggestion review controls. `Ctrl+Enter` / `Cmd+Enter` continues to insert Tiptap's hard break, including inside a list item.
- [x] Add one focused editor interaction regression for shortcut activation and the most important guard, while retaining existing coverage for the `Correct` button and hard-break behavior. No separate command or request path is introduced.

## Offline behavior

- [x] With the assistant unavailable offline, the shortcut starts no request and leaves the selected text unchanged. It uses the existing assistant capability state and introduces no new network or persistence behavior.

## Implementation notes

- Key decisions: Bind `Ctrl+Shift+Enter` / `Cmd+Shift+Enter` in the existing Markdown editor key handler and invoke the existing `Correct` command. The Bubble Menu button and shortcut share selection eligibility, AI availability, and capacity checks in `handleAiBubbleCommand`. The shortcut consumes the key only in the focused editor; plain `Ctrl+Enter` / `Cmd+Enter` remains Tiptap's hard-break binding. The integration test uses `Ctrl+A` for a keyboard-created selection because jsdom does not advance a contenteditable selection with `Shift+Arrow`.
- Files changed: `app/src/components/EditorPanel.tsx`, `app/src/__tests__/EditorPanel.test.tsx`, and this issue file.
- Verification: `npm --prefix app run test` (636 passed), `npm --prefix app run typecheck` (passed), and `npm --prefix app run lint` (0 errors, 68 existing warnings).
- Blockers or notes for next iteration: None.

## Existing capabilities

- Inspected libraries and project abstractions: installed Tiptap 3.31.3 uses `StarterKit`, whose `HardBreak` owns `Ctrl+Enter` / `Cmd+Enter`; its [keyboard shortcut API](https://tiptap.dev/docs/editor/core-concepts/keyboard-shortcuts) supports editor-scoped bindings. `EditorPanel` already owns the Bubble Menu selection eligibility and `handleAiBubbleCommand`; `App` owns the existing Bubble Rewrite Request callback.
- Reusable APIs, components, or utilities: `AI_BUBBLE_MENU_COMMANDS` contains `Correct`; the existing selection eligibility, `Correct` button gates, and `handleAiBubbleCommand` supply the current request lifecycle. Route the keyboard gesture into that behavior rather than duplicating selection snapshots, locks, status, or network calls.
- Custom WritingIDE logic is limited to recognizing the new shortcut in the active editor and invoking the existing eligible `Correct` action. Preserve Tiptap's hard-break binding and the current Bubble Menu behavior.

## Recommended LLM reasoning

- Model: gpt-6-sol
- Reasoning effort: medium

## Blocked by

None - can start immediately.

## Labels

- needs-triage
- editor
- ai
- interaction
