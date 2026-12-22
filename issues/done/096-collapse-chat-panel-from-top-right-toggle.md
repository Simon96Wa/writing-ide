## What to build

Add a top-right toggle control that lets users collapse and re-expand the chat side panel.

The control should live in the same top-right corner area as the existing `+` action for starting a new chat. When the panel is expanded, a collapse icon should be shown above the `+` button. When the panel is collapsed, an expand icon should remain visible in that same top-right corner position so the user can restore the chat panel at any time.

## Acceptance criteria

- [ ] When the chat side panel is expanded, a visible collapse control is rendered in the top-right corner above the existing `+` new-chat action.
- [ ] Activating that control collapses the chat side panel without navigating away from the current editor or document context.
- [ ] When the chat side panel is collapsed, an expand control remains visible in the same top-right corner position where the collapse control previously appeared.
- [ ] Activating the expand control restores the chat side panel.
- [ ] The `+` new-chat action remains available and correctly positioned when the panel is expanded.
- [ ] The collapse and expand controls use the app's `SidePanel` icon set / visual language so the affordance matches the rest of the UI.
- [ ] Toggling the panel does not destroy the active chat state unnecessarily; the current conversation should still be available after re-expanding unless a separate reset action was triggered.
- [ ] Layout remains stable and usable on the supported window sizes, including narrower widths where the right-side UI chrome is more constrained.
- [ ] Keyboard and pointer interaction both remain reliable, with no dead area or overlapping click targets near the top-right controls.

## Why this matters

- It gives users more horizontal space for writing when they do not need the chat panel temporarily.
- It keeps the chat UI quickly reachable without forcing a full mode switch or hidden navigation path.
- It matches the expectation that a docked side panel can be collapsed and restored from a consistent location.

## Implementation notes

- Reuse the existing top-right chat-panel action area if possible instead of introducing a second unrelated toggle location.
- Keep the expand affordance anchored to the same visual corner after collapse so the control does not feel lost.
- Prefer explicit collapsed/expanded panel state in UI state rather than deriving it indirectly from width alone.
- Ensure the collapsed state cooperates cleanly with any existing resize, drag handle, or responsive panel behavior.
- If the panel has entry/exit animation, keep it short and avoid shifting unrelated controls unexpectedly.

## Out of scope

- Resizable-width redesign of the chat panel
- Moving the new-chat `+` action to a different area
- Persisting collapsed state across app restarts unless that behavior already exists elsewhere in the panel system

## Related

- [issues/assistant_ui/089-optional-intent-inference-for-chat-vs-suggestions.md](089-optional-intent-inference-for-chat-vs-suggestions.md)
