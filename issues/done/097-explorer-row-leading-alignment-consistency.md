## What to build

Align Explorer file rows and folder rows so their visible labels start on the same vertical axis within the same tree depth.

Today files appear slightly shifted to the right compared with sibling folders because file rows reserve extra leading space for the active-file pin while folder rows do not. The result feels visually uneven even though the tree hierarchy itself is correct.

## Acceptance criteria

- [x] File rows and folder rows at the same tree depth align to the same visible label start position.
- [x] The active-file pin does not introduce a horizontal jump when a file becomes active.
- [x] Checkbox, icon, and label alignment stays visually consistent across:
  - inactive files
  - active files
  - folders
- [x] Placeholder rows used by the Explorer create flow still align correctly with the rest of the tree.
- [x] Existing Explorer interactions remain unchanged, including selection, expand/collapse, checkbox toggling, inline rename, and context-menu behavior.
- [x] Existing Explorer tests remain green, and alignment-specific regression coverage is added where practical.

## Why this matters

- It makes the Explorer feel cleaner and more intentional.
- It reduces the impression that files and folders belong to different layout systems.
- It avoids subtle visual jitter when the active-file pin appears.

## Implementation Notes

- The current offset comes from the file-only leading pin reservation in the row layout.
- Prefer a shared leading-column layout for all Explorer rows over a one-off margin tweak.
- Keep the fix inside the Explorer row rendering and CSS alignment layer. This issue should not change tree semantics or selection logic.
- Verify the layout with:
  - normal folders
  - normal files
  - active pinned file
  - create placeholders
  - nested tree levels

## Out of scope

- New Explorer actions
- Delete flow
- Reworking the overall Explorer visual design

## Related

- [issues/done/056-explorer-folder-context-menu-create.md](done/056-explorer-folder-context-menu-create.md)
- [issues/095-explorer-context-menu-delete.md](095-explorer-context-menu-delete.md)
