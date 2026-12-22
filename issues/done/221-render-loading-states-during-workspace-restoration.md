# Render Loading States During Workspace Restoration

## Type

AFK

## What to build

Make the initial restoration of persisted Explorer Entries, editor tabs, and the active Document an explicit loading phase in the Explorer and Editor panels. During the IndexedDB-backed startup probe and restoration, retain the panel chrome and show accessible loading placeholders instead of an Explorer, tab, or editor empty state. Show the established Sample Workspace or the normal empty editor only after the restoration flow has settled and its result warrants it.

Keep initial restoration distinct from later user-triggered workspace operations: a refresh, open, or mutation must not clear already rendered Explorer or editor data merely to display a blocking startup loader.

## Acceptance criteria

- [x] On application startup, Explorer and Editor expose an accessible busy/loading state from the initial persistence probe until `restoreRealWorkspace` has either restored the real workspace or the completed fallback flow has selected the Sample Workspace.
- [x] While initial restoration is pending, neither panel renders its normal empty-state copy or a misleading Sample Workspace; Explorer shows a tree-shaped placeholder and Editor shows tab/document placeholders while retaining stable panel headers.
- [x] After a settled restore with no eligible persisted tabs, the Editor renders its normal empty state; after a settled no-workspace result, the existing Sample Workspace fallback renders normally.
- [x] Existing Explorer Entries, open tabs, and the active Document remain visible during later refreshes and user-initiated operations; only the relevant action controls use the existing operation status.
- [x] Loading indicators convey text through an appropriate live/status semantic, set the loading region to `aria-busy`, honor reduced-motion preferences, and do not make the established panel controls inaccessible.
- [x] App and panel tests cover persisted-workspace restoration, an empty persistence result, restored and absent tabs, an unavailable persisted entry, and the absence of an empty-state flash before every restore settles.

## Offline behavior

- [x] The initial restoration loading and fallback path work entirely from local IndexedDB and browser File System Access records without network connectivity or a server.
- [x] The loading state makes no server request and continues to use the WorkspaceFileAccess boundary.
- [x] An unavailable, malformed, or permission-revoked local record finishes the loading state through the existing safe fallback rather than leaving a permanent spinner or displaying stale workspace data.
- [x] Offline startup and local-persistence failure paths are covered by tests.

## Existing capabilities

- Inspected libraries and project abstractions: the app's `WorkspaceFileAccess` boundary, the explicit `real`/`sample` workspace modes, and the IndexedDB-backed Document persistence authority.
- Reusable APIs, components, or utilities: `restoreRealWorkspace`, the startup `tryAutoRestore` effect, `ExplorerPanel`, `EditorPanel`, the current workspace operation `status`, and existing App restoration tests.
- Custom logic is necessary because the current operation status does not distinguish unresolved initial restoration from a settled empty workspace, and neither panel receives a hydration-specific presentation state.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: high

## Blocked by

- [#219 Remove the `workspace-roots` Local Storage Bootstrap Hint](219-remove-workspace-roots-localstorage-bootstrap-hint.md)

## Labels

- needs-triage

## Implementation notes

- `didFinishInitialWorkspaceRestore` is now passed to Explorer and Editor as a presentation-only initial-restoration state. It is deliberately independent of the existing operation `status`, so refreshes and user-initiated actions retain their current data instead of rendering a startup blocker.
- Both panels retain their headers and expose `aria-busy` plus a labelled polite status while restoring. Explorer renders a tree-shaped skeleton; Editor renders tab and document skeletons. The shimmer is disabled for `prefers-reduced-motion`.
- The settled restore and safe Sample Workspace fallback continue to use the existing `restoreRealWorkspace` / `showSampleWorkspace` flow and `WorkspaceFileAccess` boundary; no server request was added.

## Files changed

- `app/src/App.tsx`
- `app/src/components/ExplorerPanel.tsx`
- `app/src/components/EditorPanel.tsx`
- `app/src/styles/panel.css`
- `app/src/__tests__/App.test.tsx`
- `app/src/__tests__/ExplorerPanel.test.tsx`
- `app/src/__tests__/EditorPanel.test.tsx`

## Verification

- `npm.cmd run test`
- `npm.cmd run typecheck`

## Notes for review

- No blockers. Existing restoration tests continue to cover empty, unavailable, persisted-entry, and restored-tab outcomes; the new App and panel tests cover the unresolved visual state and prevent empty-state flashes.
