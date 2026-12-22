## What to build

Enable TipTap tabs, bind the active document to context, and add explicit file selection via tree checkboxes. Default context should be the active file plus checked files, with a hard cap of 5 open tabs.

## Acceptance criteria

- [ ] Opening files creates TipTap tabs with per-tab cursor/undo state preserved.
- [ ] Active tab is the default context; checked files are included explicitly.
- [ ] Opening more than 5 tabs is prevented with a clear user-facing warning.

## Blocked by

- [issues/done/001-local-workspace-3-panel-layout.md](001-local-workspace-3-panel-layout.md)

