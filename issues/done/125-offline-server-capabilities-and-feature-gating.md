# Offline- und Serverstatus als zentrale Anwendungskapabilitaet

Labels: needs-triage

## Type

AFK

## What to build

Introduce one tested connectivity-capability boundary that combines browser network state with lightweight server reachability. Use this state end-to-end to explain offline use in the header and to gate only server-dependent functionality.

When offline, or when the browser is online but the Writingi service is unavailable, local Explorer and Editor workflows remain usable. Assistant Chat, Rewrite Suggestions, and Project Feedback remain discoverable but unavailable with accessible explanatory copy. Existing locally persisted chat threads remain readable. When browser and server connectivity recover, those online capabilities reactivate automatically; no failed assistant request is queued, retried, or specially restored.

## Acceptance criteria

- [x] A dedicated connectivity-capability module derives stable application-facing availability flags from browser network state and server reachability.
- [x] Browser online/offline events are supplemented by a lightweight server availability check at the appropriate lifecycle points, including reconnection.
- [x] A compact header indicator appears only while the app is actually in offline use and explains that local work remains available while AI is not.
- [x] Chat send/composer actions and Rewrite Suggestions triggers are disabled with accessible offline or service-unavailable explanation when their capability is unavailable.
- [x] Existing persisted chat content remains readable while Chat sending is disabled.
- [x] Project Feedback remains visible but disabled with explanatory tooltip/copy, and does not issue feedback API requests while unavailable.
- [x] Explorer, Editor, and local workspace file operations remain enabled when server-dependent capabilities are unavailable.
- [x] Returning browser and server availability automatically re-enables Chat, Rewrite Suggestions, and Project Feedback and provides a concise reconnection acknowledgement where appropriate.
- [x] Connectivity loss during an assistant request uses the existing ordinary error behavior only; this slice introduces no retry queue or draft-recovery behavior.
- [x] Isolated tests cover offline browser state, reachable-browser/unavailable-server state, reconnection, and recovery; App tests cover the visible capability gates.

## Blocked by

- [Installierbare PWA-App-Shell und Header-Installationsbanner](124-installable-pwa-app-shell-and-header-install-banner.md)

## Context

- [ADR 0006: Offline PWA is an app shell, not a workspace cache](../../docs/adr/0006-offline-pwa-is-an-app-shell-not-workspace-cache.md)

## Implementation notes

- Added the `connectivity/capabilities` boundary. It combines `navigator.onLine`, online/offline events, an initial and reconnection `/health` probe, and periodic health checks into stable capability flags for assistant, rewrite, and feedback actions.
- Browser-offline and online-but-service-unavailable states deliberately use different accessible messages. Only a true browser-offline state shows the compact header indicator; a recovered connection briefly shows a concise acknowledgement.
- Chat keeps existing transcript content mounted and readable, while the composer, send control, model selection, and `/edit` submission path are disabled through the same capability. No failed-request retry, queue, or draft-recovery behavior was introduced.
- Project Feedback remains discoverable. Its entry point exposes the unavailable copy as its tooltip, the open dialog disables feedback controls while preserving visibility, and the application callbacks defensively reject unavailable mutations before any store/API call.
- Explorer, Editor, and workspace file operations are intentionally not connected to server availability.

## Files changed

- `app/src/connectivity/capabilities.ts`
- `app/src/connectivity/capabilities.test.ts`
- `app/src/App.tsx`
- `app/src/__tests__/App.test.tsx`
- `app/src/components/ChatPanel.tsx`
- `app/src/__tests__/ChatPanel.test.tsx`
- `app/src/components/ProjectFeedbackDialog.tsx`
- `app/src/components/ProjectFeedbackDialog.test.tsx`
- `app/src/styles/app.css`
- `app/vite.config.ts`

## Verification

- `npm.cmd run test`: 412 passed, 1 skipped, 9 todo.
- `npm.cmd run typecheck`: passed.
- `npm.cmd run build`: passed. Vite reports the pre-existing large-chunk advisory only.
- `git diff --check`: passed.

## Completion

- Dependency 124 is complete in `issues/done/`. No blockers remain.
