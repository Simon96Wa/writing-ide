## Type

AFK

## What to build

Give every Bubble Rewrite Request a local, accessible editor status control aligned with the upper edge of its Locked Range. While running it shows a loading indicator that becomes a stop control on hover or keyboard focus. Cancelling one request aborts only that request and immediately removes its lock and status. Completion briefly shows a green check; failure releases the lock and shows a red X with an automatically dismissed, anchored error callout.

## Acceptance criteria

- [ ] Every running Bubble Rewrite Request renders an editor-relative gutter control beside the start of its Locked Range.
- [ ] The running control is a semantic, keyboard- and touch-accessible button with an accessible cancellation name; hover and keyboard focus present its stop affordance.
- [ ] Cancelling a request aborts its client and server/provider work, releases only that request's lock, and creates no suggestion, chat message, warning, or error notice.
- [ ] An aborted request never emits or applies a final success batch.
- [ ] A successful request, including an empty suggestion result, releases its lock and shows a green completion check for approximately one second.
- [ ] A failed request releases its lock, shows a red X and an accessible anchored error callout for approximately five seconds, then removes both automatically.
- [ ] The error callout uses the left gutter when space permits and a right-side fallback when it does not.
- [ ] Automated tests cover independent cancellation, abort propagation, success with and without suggestions, failure feedback and dismissal, button semantics/name/focus behavior, and no final result after cancellation.
- [ ] Responsive/manual visual checks cover multiline and wrapped ranges, scrolling, narrow editor widths, and the error-callout fallback position.

## Offline behavior

- [ ] Cancellation works locally even when connectivity drops after a request begins.
- [ ] A connectivity or server failure follows the normal failed-request outcome without retrying, queuing, or caching selected content.
- [ ] Tests cover lost connectivity and unavailable-server failure feedback.

## Existing capabilities

- Inspected libraries and project abstractions: AI SDK request cancellation through an abort signal, TipTap editor-relative decorations/overlays, React state/timers, and the editor's existing warning presentation.
- Reusable APIs, components, or utilities: the Bubble Rewrite Request lifecycle from ticket 001, Locked Range positions from ticket 002, existing editor surface positioning, and central assistant error handling.
- Custom logic is necessary because the editor has no per-request gutter lifecycle control, per-request abort ownership, or anchored transient error presentation.

## Blocked by

- [001 Independent Bubble Correct request path](001-independent-bubble-correct-request-path.md)
- [002 Locked and Reserved editor ranges](002-locked-and-reserved-editor-ranges.md)

## Labels

- needs-triage
- enhancement
- editor
- accessibility
- ai

## Implementation notes

- Added request-owned `AbortController` lifecycles. Cancellation removes only the selected request's lock and control, forwards the signal through the client and server/provider path, and rejects late final results.
- Added editor-relative running, success, and failure controls. The running control is a semantic cancel button; hover and keyboard focus swap the spinner for a stop affordance. Range coordinates follow edits and scrolling, with the error callout choosing a left gutter or right-side fallback.
- Success (including an empty suggestion batch) releases the lock and displays a one-second check. Failures release the lock, show an accessible five-second error callout, then self-dismiss.

## Files changed

- `app/src/components/EditorPanel.tsx`, `app/src/styles/editor.css`, `app/src/App.tsx`
- `app/src/assistant-ui/bubble-rewrite-request.ts`, `app/server/chat-server.ts`
- Corresponding client, editor, and server tests.

## Verification

- `npm.cmd run test`
- `npm.cmd run typecheck`

## Notes for follow-up

- Manual visual review should exercise wrapped/multiline selections, scrolling, and a narrow editor to confirm the gutter fallback in a real browser.
