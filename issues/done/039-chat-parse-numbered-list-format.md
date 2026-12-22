# Chat: Parse numbered list format with bold headers

## Problem

The chat currently only interprets simple markdown bullet lists. When users write structured content with numbered items and bold headers like:

```
4.  **Evaluation**:
    *   Wöchentliche Assignments (Video-Prototypen).
    *   Iterative Verbesserung des Roboters/Systems.
    *   Betonung des "Social Part first": Soziale Aspekte sind entscheidend für das Design.
```

The parser fails to properly extract the structure, losing the numbered item context ("4.") and the bold header ("**Evaluation**").

## Solution

Extend the markdown list parser in the chat system to handle:

1. Numbered list items (e.g., `1.`, `4.`) with their numbers preserved
2. Bold headers within list items (e.g., `**Evaluation**:`)
3. Nested bullet lists under numbered items
4. Mixed lists (numbered → bullet sub-items)

## Acceptance criteria

- [x] `react-markdown` installed and configured
- [x] Chat messages render with proper markdown formatting
- [x] Numbered list items preserve their order numbers
- [x] Bold text within list items is highlighted
- [x] Code blocks and links render correctly
- [x] Chat UI remains functional with streaming and error states

## Technical approach

1. Install `react-markdown` for basic markdown support
2. Replace the plain text rendering in ChatPanel with the `<ReactMarkdown>` component
3. The `getMessageText` function already joins all text parts, so pass that to `<ReactMarkdown>`
4. Apply custom CSS for chat-specific styling (numbered list numbers, bold headers)
5. Verify standard markdown formats work:
   - Numbered lists (`1.`, `4.`)
   - Bullet lists (`-` or `*`)
   - Bold/italic text (`**bold**`, `*italic*`)
   - Code blocks (```)
   - Links (`[text](url)`)

## Blocked by

- None

## Dependencies

- `react-markdown` (to be installed)