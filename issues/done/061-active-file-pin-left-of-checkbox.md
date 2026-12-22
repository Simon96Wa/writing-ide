## What to build

Adjust the Explorer row layout for the active document so the pin indicator is shown to the left of the checkbox instead of replacing it.

This keeps the active-file state visible while still allowing users to inspect and change the checkbox state for the same document even when it is currently open in the editor.

## Acceptance criteria

- [x] The active document row shows a pin indicator to the left of the checkbox.
- [x] The checkbox remains visible for the active document.
- [x] Users can still toggle the checkbox state of the active document while it is open.
- [x] The active document remains visually identifiable as the editor's current file.
- [x] Row alignment stays consistent for active and non-active file rows.

## Why this matters

- The current pinned-state UI hides whether the active file is checked.
- Users cannot directly verify or change the checkbox state of the active document.
- Showing both controls makes the Explorer state easier to understand without removing the active-file affordance.

## Implementation Notes

- Treat this as a layout and interaction update to the existing active-file pinning behavior, not a replacement of the active-file concept.
- Reuse the existing pin indicator styling if possible, but move it into its own left-side slot before the checkbox.
- Preserve current folder-row behavior.
- Make sure the checkbox behavior for the active file matches normal file rows unless there is already separate checked-state logic that intentionally differs.

## Related

- [issues/done/034-active-file-pinned-in-tree.md](034-active-file-pinned-in-tree.md)
- [issues/done/042-explorer-checked-tree-state-module.md](042-explorer-checked-tree-state-module.md)

