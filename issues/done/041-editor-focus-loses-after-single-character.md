# Editor loses focus after single character

## Problem

Typing in the editor only allows a single character before focus is lost, requiring a click to continue.

## Resolution

Avoid recreating the Tiptap editor on every content update. Initialize the editor by `tab.id` only and sync external content changes via `setContent` when needed.
Use `contentType: 'markdown'` during sync so Markdown is parsed correctly.

## Key decisions

- Keep the editor instance stable by removing `tab.content` from `useEditor` dependencies.
- Sync content with a guarded `setContent` effect to avoid unnecessary resets.

## Files changed

- app/src/components/EditorPanel.tsx

## Notes

- No automated test added; manual verification required.
