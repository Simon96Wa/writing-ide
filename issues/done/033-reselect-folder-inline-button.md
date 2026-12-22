## Problem Statement

Der "Reselect folder" Button wird aktuell zusammen mit dem Workspace-Namen im Header angezeigt. Stattdessen soll der Reselect-Button als Inline-Button erscheinen, ohne dass eine Path-Information im Header liegt.

## Acceptance Criteria

- [x] Initiales "Open Folder" bleibt unverÃ¤ndert im Header
- [x] Reselect folder wird als Inline-Button dargestellt (selbe position)
- [x] Keine Pfad-Information im Header-Bereich
- [x] FunktionalitÃ¤t bleibt gleich: beim Klick wird der Folder-Picker geÃ¶ffnet und der Tree neu geladen

## Notes

Siehe auch: [issues/done/009-persist-workspace-root-selection.md](009-persist-workspace-root-selection.md)

## Implementation

- Removed `workspace-name` paragraph from both header renderings (null tree state and normal state)
- Fixed inverted button logic: `workspaceRoot ? Reselect : Open folder` (was incorrectly `!workspaceRoot`)
- Reselect folder button uses `action-button--text` style (text button, not primary button)
- Open folder button remains as primary button style
- Updated tests to check for file tree content instead of workspace-name in header
- Tests pass, typecheck passes

## Implementation

- Removed `workspace-name` paragraph from both header renderings (null tree state and normal state)
- Open folder / Reselect folder buttons remain in same position, only the workspace path display was removed
- Tests pass, typecheck passes

