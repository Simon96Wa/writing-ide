## What to build

Introduce a workspace file access module that exposes workspace operations in app terms such as pick workspace, restore workspace, read file, write file, and build tree, instead of letting browser `FileSystem*Handle` details leak across `App`.

This slice should preserve current behavior while creating an Electron-ready interface in line with ADR-0001.

## Priority

High

## Type

AFK

## Acceptance criteria

- [x] A dedicated workspace file access interface exists for the app's workspace operations.
- [x] Browser File System Access is moved behind an adapter instead of being orchestrated directly from `App`.
- [x] Workspace restore and permission handling still work for the current browser flow.
- [x] Opening and saving editor files still work through the new module.
- [x] Tests can cover workspace behavior without mocking browser handles at every call site.

## Blocked by

None - can start immediately

## Context

[ADR 0001: Workspace access boundary](../../docs/adr/0001-workspace-access-boundary.md) explicitly calls for an abstraction layer so today's browser-based file access can later be replaced by another host implementation. Right now, `App`, tree nodes, and tabs all know too much about browser handle behavior.

## Notes

- Align names and behavior with ADR-0001.
- Treat browser file access as one adapter and leave room for a later Electron adapter.

## Done

Implemented an Electron-ready workspace access boundary via `app/src/utils/file-access.ts` and `app/src/utils/browser-file-access.ts`.

Key decisions made:
- Moved browser `FileSystem*Handle` usage, picker flow, IndexedDB restore, and permission handling into `BrowserWorkspaceFileAccess`.
- Made app-facing tree and tab types serializable by removing direct handle references from `TreeNode` and `OpenTab`.
- Injected `WorkspaceFileAccess` into `App` so app tests can exercise workspace behavior without browser-handle mocks, while keeping the browser adapter as the production default.

Files changed:
- `app/src/App.tsx`
- `app/src/types/file-system.ts`
- `app/src/types/editor.ts`
- `app/src/utils/file-tree.ts`
- `app/src/utils/file-access.ts`
- `app/src/utils/browser-file-access.ts`
- `app/src/__tests__/App.test.tsx`
- `app/src/__tests__/browser-file-access.test.ts`
- `app/src/__tests__/EditorPanel.test.tsx`
- `app/src/__tests__/ExplorerPanel.test.tsx`
- `app/vite.config.ts`

Blockers or notes for next iteration:
- `BrowserWorkspaceFileAccess` already exposes the seam needed for a future Electron adapter; the next step can implement the same interface over IPC without changing `App`.

