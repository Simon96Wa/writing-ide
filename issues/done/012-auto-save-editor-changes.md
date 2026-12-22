# Auto-save accepted editor changes

## Type

AFK

## What to build

Make auto-save the standard persistence path for editable files in a real workspace. After one second without a document-content change, the app writes the current tab content through the existing `WorkspaceFileAccess` / file-handle write path.

Replace the manual Save button in the editor toolbar with an accessible, non-intrusive save status: `Saving…`, `Saved`, or `Could not save`. Ctrl+S remains available as an immediate flush for keyboard users. A failed state must offer a retry without requiring a content change.

Only direct document edits and accepted rewrite suggestions change a tab's saved content. Streaming or preview suggestions, pending review suggestions, and rejected suggestions are transient editor UI and must never start an auto-save.

## Acceptance criteria

- [ ] In a writable real workspace, a content change to an open tab schedules a save one second after the final change; continued typing resets only that tab's timer.
- [ ] Each save writes through the same workspace/file-handle boundary as the existing manual save path; overlapping saves for a tab cannot let stale content overwrite newer content.
- [ ] The editor toolbar replaces the manual Save button with an accessible per-active-tab status: `Saving…` while a write is pending or in progress, `Saved` after the latest content is persisted, and `Could not save` after an error.
- [ ] Ctrl+S immediately flushes the active tab's pending save. When saving fails, the error status provides an explicit retry action.
- [ ] Closing a tab, switching the workspace or sample workspace, renaming/moving an affected file, and activating a PWA update first flush pending saves for affected dirty tabs and proceed only after successful persistence.
- [ ] The existing unsaved-changes confirmation remains as the recovery flow if a write cannot complete or fails. The browser's native unload warning remains active while any tab has pending or failed persistence, because unload cannot reliably await file writes.
- [ ] Successful automatic persistence clears the existing dirty state, so normal auto-saved tabs do not trigger unsaved-change warnings.
- [ ] Partial/preview, pending, and rejected rewrite suggestions do not mark a tab dirty and never persist to disk. Accepting a suggestion updates its target document normally and then enters that document's auto-save flow.
- [ ] The Sample Workspace remains read-only: it schedules no writes and shows no misleading saved status.
- [ ] Tests cover debounce/reset behavior, per-tab isolation, serialization against stale writes, toolbar status transitions, Ctrl+S/retry, controlled-transition flushes and failure fallbacks, browser-unload guarding, and accepted versus preview/pending/rejected suggestions.

## Offline behavior

- [ ] Auto-save is fully local and works without a server or network connection for writable browser-granted workspaces.
- [ ] It uses no `connectivity/capabilities` request and performs no silent network request.
- [ ] The app does not treat the read-only Sample Workspace as persistable and does not cache unsaved workspace content as a side effect.
- [ ] Tests cover saving with server-dependent assistant capabilities unavailable.

## Existing capabilities

- Inspected libraries and project abstractions: Tiptap supplies editor change events but no file autosave; `WorkspaceFileAccess` owns browser file-handle writes; `OpenTab.isDirty`, `handleSaveTab`, existing controlled-transition guards, and the native `beforeunload` guard already define the current persistence boundary.
- Reusable APIs, components, or utilities: `handleSaveTab` / `handleSaveTabs`, `EditorPanel` toolbar state, `EditorConfirmDialog`, and the existing suggestion-store / decoration flow.
- Custom scheduling logic is necessary because Tiptap has no knowledge of Writingi's workspace permission, file handles, read-only Sample Workspace, or app-level dirty-state semantics.

## Notes

- This deliberately has no enable/disable setting and no configurable delay: auto-save is the product default, with a fixed one-second debounce.
- The status replaces the toolbar Save button; it is not a second competing persistence model.

## Completed

- [x] Added a per-tab one-second debounce for real workspace document edits. New edits reset only that tab's timer; the read-only Sample Workspace never schedules writes.
- [x] Kept persistence at the `WorkspaceFileAccess.writeFile` boundary and serialize writes by tab. A completion clears dirty state only if it saved that tab's latest content, so an older write cannot mark newer content as persisted.
- [x] Replaced the toolbar Save button with an accessible live status (`Saving…`, `Saved`, or `Could not save`) and a retry action after failure. Ctrl/Cmd+S and existing guarded save/transition paths immediately flush the same queue.
- [x] Preserved dirty-state based recovery and unload protection while a debounced, in-flight, or failed save remains unresolved.
- [x] Added coverage for the one-second auto-save tracer behavior and toolbar status/retry behavior.

### Key decisions

- Auto-save state remains application-owned rather than expanding `WorkspaceFileAccess`; the file-access boundary stays responsible only for the actual browser/file-handle write.
- Save state is keyed by tab ID, while the queued write re-reads the latest tab data at execution time. This gives each tab independent debouncing and prevents a stale completion from clearing newer edits.

### Files changed

- `app/src/App.tsx`
- `app/src/components/EditorPanel.tsx`
- `app/src/styles/editor.css`
- `app/src/__tests__/App.test.tsx`
- `app/src/__tests__/EditorPanel.test.tsx`

### Verification

- `npm run test`
- `npm run typecheck`

### Blockers / next iteration

- None.
