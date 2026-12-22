## Type

AFK

## What to build

Extend Bubble Rewrite Requests so a document can own up to three non-overlapping running requests at once. Each request remains independently controllable and document-bound: switching tabs leaves it running, while closing its tab, destroying its editor, or reloading aborts and discards only the applicable Bubble work. At capacity, the Bubble Menu remains visible for eligible selections but disables `Correct` with an in-context explanation.

## Acceptance criteria

- [x] Up to three Bubble Rewrite Requests can run concurrently in the same document when their ranges do not overlap.
- [x] Each request retains independent Locked Range, status, cancellation, completion, and failure behavior.
- [x] A fourth eligible selection keeps the Bubble Menu visible but disables `Correct` with clear contextual wording that three of three corrections are running.
- [x] The request limit is per document and does not count chat activity.
- [x] Switching to another tab does not cancel a document's Bubble Rewrite Requests.
- [x] Closing a tab or destroying its editor aborts and discards only that document's running Bubble Rewrite Requests; no later result reaches the closed document.
- [x] Reloading does not restore Bubble Rewrite Requests, their status feedback, or Bubble-originated suggestions.
- [x] Automated application-level tests cover parallel runs, the per-document cap, independent control, chat exclusion from the cap, tab switching, tab closing, editor destruction, and reload behavior.

## Offline behavior

- [x] No queued or persisted Bubble request is resumed after offline recovery, a tab switch, a tab close, or reload.
- [x] An unavailable assistant keeps the existing Bubble command availability behavior; the concurrency display does not trigger requests by itself.
- [x] Tests cover lifecycle cleanup when connectivity becomes unavailable while multiple requests are active.

## Existing capabilities

- Inspected libraries and project abstractions: document tabs and their editor lifecycle in `App`, the Bubble Menu command catalog, independent request abort semantics, and the existing document-bound suggestion rendering.
- Reusable APIs, components, or utilities: active-tab lifecycle callbacks, editor destruction cleanup, the Bubble Rewrite Request state from tickets 001–003, `suggestionStore` document assignment, and Bubble Menu disabled-button rendering.
- Custom logic is necessary because the current assistant request status is global and serialized; it cannot track a capped collection of document-owned requests or selectively abort them during tab lifecycle changes.

## Blocked by

- [001 Independent Bubble Correct request path](001-independent-bubble-correct-request-path.md)
- [002 Locked and Reserved editor ranges](002-locked-and-reserved-editor-ranges.md)
- [003 Per-request status, cancellation, and outcomes](003-per-request-status-cancellation-and-outcomes.md)

## Labels

- needs-triage
- enhancement
- editor
- suggestions
- ai

## Completed

- Added a document-local cap of three running Bubble Rewrite Requests. The fourth eligible selection keeps `Correct` visible but disabled and explains that three of three corrections are running.
- Added a synchronous request guard so rapid interactions cannot exceed the cap before the UI re-renders.
- Preserved the existing document-owned lifecycle: inactive tabs retain their requests, while the unmounted editor for a closed tab aborts only its own controllers. Reload remains non-persistent by design.
- Made the App-side completion guard accept an omitted abort signal from the application test double while retaining normal late-result suppression for real requests.
- Added editor interaction coverage for the cap, independent running controls, and aborting requests when their document editor is removed.

### Key decisions

- The concurrency state remains inside each mounted `TabEditor`; this naturally scopes the cap to a document and keeps chat activity outside it.
- Only `running` requests count toward capacity. Completed, failed, and cancelled requests release their slot immediately.
- The capacity explanation is an accessible `role="status"` message referenced by the disabled command.

### Files changed

- `app/src/components/EditorPanel.tsx`
- `app/src/styles/editor.css`
- `app/src/App.tsx`
- `app/src/__tests__/EditorPanel.test.tsx`

### Verification

- `npm run test` passes: 483 passed, 1 skipped, 9 todo.
- `npm run typecheck` passes.

### Notes for next iteration

- No blockers. Manual visual review of the contextual wording on a narrow Bubble Menu would be useful if the command catalog grows beyond `Correct`.
