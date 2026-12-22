# Synchronize Explorer Document Attachments

## Type

AFK

## What to build

Turn the existing Explorer checked-Document interaction into an explicit Writingi attachment source. A checked Document creates a frozen pending Composer attachment; either the Explorer checkbox or the attachment remove control can remove it. Retire the active-file pin because the new active-Document attachment is the explicit chat-context affordance, while retaining the normal active-row and React Complex Tree behavior.

## Acceptance criteria

- [x] Checking an eligible Explorer Document creates exactly one pending Document attachment containing the content available at selection time; selecting the active Document does not create a duplicate source.
- [x] Unchecking a Document removes its matching pending attachment, and removing an Explorer-derived Composer attachment clears exactly its matching checkbox.
- [x] Folder cascade and indeterminate checkbox behavior continue to be owned by the existing React Complex Tree selection boundary; every resulting eligible Document source is reflected once in the pending attachments.
- [x] A failed text or PDF snapshot read leaves a visible errored attachment/source state and prevents sending rather than adding unavailable or live content.
- [x] Explorer-derived attachments follow the agreed global pending manifest across Thread selection and are cleared with their checks only after their message has been handed to the runtime.
- [x] The Explorer no longer renders, reserves layout space for, styles, or tests the active-file pin. The active row remains identifiable and generic Explorer navigation, focus, context menus, Favorites, and read-only restrictions remain unchanged.
- [x] Once replacement attachment behavior is covered, remove the legacy `loadCheckedFiles`/`saveCheckedFiles` localStorage path and its storage key so checked Explorer sources cannot reappear after reload as attachment drafts. Remove the old checked-file request context at the same seam; retain unrelated workspace selection behavior.
- [x] Focused Explorer and App integration tests cover bidirectional synchronization, deduplication, folder selection, failed snapshot reading, successful-send clearing, Thread-switch carry-over, and pin removal.

## Offline behavior

- [x] Checking and unchecking Explorer Documents and composing their snapshots are local workspace operations and make no assistant request.
- [x] Existing workspace access and sample-workspace capability rules still determine whether a Document can be read.
- [x] Offline assistant capability prevents sending but does not silently clear selected Documents or pending attachments.
- [x] Tests cover unavailable assistant service and inaccessible workspace source behavior.

## Existing capabilities

- Inspected libraries and project abstractions: the application-owned `checkedFiles` selection, document identity and workspace read boundaries, React Complex Tree checked-state adapter, active-row state, and the core attachment manifest introduced by #273.
- Reusable APIs, components, or utilities: existing checked-file toggles, canonical Document identity, file lookup, workspace file reads, Explorer semantic tests, and Assistant Composer attachment removal.
- Custom logic is necessary only because generic tree checks must create an immutable source snapshot and synchronize it to the existing assistant-ui Composer attachment; React Complex Tree intentionally does not own that domain behavior under ADR 0004. Attachment rendering, removal, and lifecycle stay with the #273 assistant-ui composition.

## Recommended LLM reasoning

- Model: gpt-6-sol
- Reasoning effort: high

## Blocked by

- #273 - Establish Snapshotted Active-Document Chat Attachments

## Labels

- needs-triage
- explorer
- chat
- attachments

## Implementation summary

- Extended the existing Writingi attachment source and pending-manifest seam so eligible Explorer text and PDF Documents are snapshotted through the workspace access boundary at selection time.
- Synchronized canonical Document identity in both directions: checkbox changes add or remove the matching draft, Composer removal clears only its matching check, and selecting the active Document replaces rather than duplicates its source.
- Kept folder cascade and indeterminate state in the existing React Complex Tree adapter, while the App composes one pending attachment for every eligible resulting Document.
- Retained failed reads as visible errored pending sources that block handoff, and clear Explorer checks only after the matching immutable snapshot appears in runtime message history.
- Removed the active-file pin presentation and layout column while preserving the active-row class and existing Explorer interactions.
- Retired checked-file localStorage restoration/autosave and the checked-file request-context reread; Explorer attachment drafts remain session-only and travel through the existing immutable attachment path.

## Key decisions

- assistant-ui continues to own ready Composer attachment behavior. Writingi adds only Explorer snapshot capture, source synchronization, and pre-descriptor error state to the manifest introduced by issue 273.
- The existing workspace `resolveDocument`, text-read, binary-read, and PDF extraction boundaries remain authoritative; no parallel Document or PDF pipeline was added.
- The pending manifest stays global above Thread selection and is cleared only when a matching attachment ID is observed in message history, so offline or failed requests do not discard drafts.

## Files changed

- `app/src/App.tsx` and `app/src/types/layout.ts` for synchronization, handoff clearing, request-context retirement, and session-only checked state.
- `app/src/utils/chat-attachments.ts` for Explorer text/PDF snapshot capture and typed source identity.
- `app/src/components/ExplorerPanel.tsx`, `app/src/utils/explorer-checked-tree-state.ts`, and `app/src/styles/explorer.css` for attachment labels, folder selection reuse, and active-file pin removal.
- Focused semantic, App, Explorer, and React Complex Tree tests for the observable behavior.

## Verification

- `npm.cmd test` - 52 files and 582 tests passed.
- `npm.cmd run typecheck` - passed.
- `npm.cmd run lint` - passed with 0 errors and the repository's configured 75-warning allowance.

## Blockers or next iteration

- None.
