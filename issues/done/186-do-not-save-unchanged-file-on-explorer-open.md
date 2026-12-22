# Do not save an unchanged Document when opened from the Explorer

## Type

AFK

## What to build

Investigate and fix the write operation triggered when a user opens an editable, previously closed Document through a Directory in the Explorer. Loading and initializing the editor must not mark the Document dirty or schedule an autosave. Persist the Document only after its editor content has actually changed from the content loaded for that Document.

## Acceptance criteria

- [ ] Opening a previously closed Markdown Document through a Directory row in the Explorer performs no `WorkspaceFileAccess.writeFile` call.
- [ ] The opened Document is not marked dirty, shows no saving status, and has no autosave timer until its content actually changes.
- [ ] A real user edit still marks the Document dirty and performs exactly the established debounced autosave.
- [ ] Editor initialization, Markdown serialization or normalization, and activating an already open tab do not count as a user edit.
- [ ] Explicit save and save-before-rename, move, or close retain their existing behavior for genuinely dirty Documents.
- [ ] Automated App and Editor tests cover opening without a write, an actual edit followed by autosave, and switching back to an already open tab without a write.

## Offline behavior

- [ ] Locally usable parts work without network connectivity or a server.
- [ ] Server-dependent actions use the central `connectivity/capabilities` boundary.
- [ ] Offline mode triggers no silent requests and does not cache workspace or user data without explicit control.
- [ ] Opening and editing local Documents are tested without server dependencies.

## Existing capabilities

- Inspected libraries and project abstractions: `TabEditor` bridges Tiptap update events into `App`; `App` owns dirty state, debounced save scheduling, save queues, and the `WorkspaceFileAccess.writeFile` boundary.
- Reusable APIs, components, or utilities: `lastEmittedContentRef` in `TabEditor`, `OpenTab.isDirty`, `handleTabContentChange`, `scheduleSaveTab`, and App/Editor test seams with a mocked `writeFile`.
- Custom logic is necessary because: the current content-change bridge marks every emitted update as dirty and schedules a save without confirming that the emitted Markdown differs from the initially loaded or last accepted content.

## Blocked by

None - can start immediately.
