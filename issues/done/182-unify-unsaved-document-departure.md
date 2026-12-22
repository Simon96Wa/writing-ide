# Unify unsaved Document departure

## Type

AFK

## What to build

Deepen the repeated “save, discard, or cancel before Documents become unavailable” behavior into one application-owned Module. It must cover tab closure, Close Explorer Entry, workspace replacement, and PWA update while keeping each caller's continuation and wording. Closing a Directory remains Close Explorer Entry, never deletion.

## Acceptance criteria

- [ ] Tab closure, Close Explorer Entry for a Directory or File Entry, workspace replacement, and PWA update use one shared dirty-Document departure policy.
- [ ] When no affected Document is dirty, the requested continuation runs without confirmation.
- [ ] When affected Documents are dirty, save runs before the continuation; a failed save leaves the current Documents and requested operation unchanged.
- [ ] Discard runs the requested continuation, and cancel leaves the current Documents and requested operation unchanged.
- [ ] Each caller retains its context-specific labels and accessible confirmation wording, including the distinction between Close Explorer Entry and deletion.
- [ ] Focused transition tests cover clean, dirty-save, save-failure, discard, and cancel outcomes; existing App workflows retain their behavior.

## Offline behavior

- [ ] Dirty-Document discovery and save/discard/cancel decisions remain local and work without network connectivity.
- [ ] A PWA update continues to wait for the writer's choice before activation; no silent request is introduced.
- [ ] Server-unavailable state does not change local Document departure behavior.
- [ ] No Document content is cached outside the existing workspace access and persistence rules.

## Existing capabilities

- Inspected libraries and project abstractions: `handleSaveTabs`, the existing pending departure state, `EditorConfirmDialog`, PWA update orchestration, and Explorer Entry close flows already implement the required outcomes separately.
- Reusable APIs, components, or utilities: existing save queues, dirty-tab calculation, and operation-specific continuation callbacks can be composed by the new deep Module.
- Custom logic is necessary because the same sequencing currently appears in four callers with different pending state and confirmation rendering.

## Blocked by

None - can start immediately.

## Labels

- needs-triage
- architecture
- editor
- explorer

## Implementation notes

- Added an application-owned Document departure controller that owns dirty-tab discovery and the save, discard, and cancel transition policy.
- Routed tab closure, Close Explorer Entry, workspace replacement, and PWA update through that controller while retaining each caller's existing continuation and confirmation wording.
- Added focused node tests for clean, save-success, save-failure, discard, and cancel outcomes. The existing PWA App tracer remains green.

## Files changed

- `app/src/App.tsx`
- `app/src/utils/document-departure.ts`
- `app/src/utils/document-departure.test.ts`

## Blockers or notes for next iteration

- None. The test suite still emits the existing Vite warning about an extensionless service-worker-template import.
