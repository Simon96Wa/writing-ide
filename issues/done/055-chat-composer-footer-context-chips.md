## What to build

Redesign the chat composer context UX so project context no longer lives in a dedicated bar above the input. Instead, the chat input should grow into that space and expose its context through footer chips inside the composer, following the provided screenshot direction.

## Priority

Medium

## Type

AFK

## Acceptance criteria

- [ ] The dedicated project context box above the chat input is removed.
- [ ] The freed vertical space is given back to the chat input area so the composer becomes taller.
- [ ] A horizontal separator visually splits the main text area from the lower footer row that contains context chips and the send button.
- [ ] The lower-left footer area shows a `x Sources` chip inside the chat box.
- [ ] Hovering the `Sources` chip reveals the currently selected sources, including the active document when it contributes context.
- [ ] When editor text is selected, a second chip appears immediately to the right of the `Sources` chip.
- [ ] The selection chip label always shows the first 5 characters of the selection followed by `...` when the selection is longer than 5 characters, plus the selected character count in parentheses, for example `Diese... (6 Characters)`.
- [ ] The selection chip hover state reveals the full selected text or enough detail to clearly identify the selection.
- [ ] When no editor text is selected, the selection chip is not shown.
- [ ] Tests cover the new footer context presentation, including sources hover content and selection-chip truncation behavior.

## Blocked by

- [issues/done/048-assistant-ui-chat-shell-panel.md](048-assistant-ui-chat-shell-panel.md)
- [issues/done/049-chat-context-bar-selection-metadata.md](049-chat-context-bar-selection-metadata.md)

## Context

The current chat panel still exposes project context in a separate box above the composer. The target UX is denser and closer to the screenshot: context should feel attached to the input itself, with sources and selection metadata living in the composer footer instead of consuming a full extra row above it.

This slice should preserve the existing context semantics. The same active document, checked sources, and editor selection rules should still drive the payload sent to chat; only the visible presentation changes.

## Notes

- Treat the hover reveal as a lightweight tooltip or popover, not as a menu.
- Keep the source count aligned with the actual payload assembly rules from issue `044`.
- The selection chip format should use character count, not word count.


