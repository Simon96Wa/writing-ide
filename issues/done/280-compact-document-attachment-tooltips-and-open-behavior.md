# Compact Document Attachment Tooltips and Open Behavior

## Type

AFK

## What to build

Keep immutable text-selection and PDF-highlight attachment previews readable through their full existing tooltip text. For complete Markdown and PDF Document attachments in both the Chat Composer and persisted chat messages, replace the full snapshot-text tooltip with the same compact Explorer path shown for that Document. Clicking the attachment body opens the Document in the Editor using the Explorer's preview/locked-tab semantics: single click opens a preview and double click opens a locked tab. The Composer remove control must remain removal-only.

## Acceptance criteria

- [x] Editor-selection and PDF-highlight attachments retain their complete snapshot text in the existing multiline tooltip and accessible description.
- [x] Complete active-Document and Explorer-Document Markdown/PDF attachments expose the compact Explorer path instead of their captured content text in both pending Composer cards and persisted message cards.
- [x] The path resolves from the canonical Document identity as well as from a rendered Explorer row identity, so handle-backed Documents retain their visible Explorer path.
- [x] A single click on a complete Document attachment uses the existing preview-tab opening mode; a double click cancels the preview delay and uses the existing locked-tab mode, consistently in Composer and message history.
- [x] Clicking or double clicking the Composer remove `x` never opens the Document.
- [x] Focused Chat, Explorer, and App seam tests cover tooltip selection, click modes, removal isolation, canonical-path lookup, and locked-tab handoff.

## Offline behavior

- [x] Tooltip path resolution uses the already-loaded Explorer tree only.
- [x] Opening an attachment reuses the existing local workspace Document resolution and Editor tab flow; it does not add network access, PDF rendering, serialization, or saving behavior.

## Existing capabilities

- Inspected libraries and project abstractions: assistant-ui Composer attachment primitives, the global tooltip layer, the Explorer path helper, canonical handle-backed Document identity, and the App-owned preview/locked tab opening flow.
- Reusable APIs, components, or utilities: `getExplorerItemTooltipPath`, `handleOpenFile`, and the Explorer's 50 ms preview-delay interaction pattern.
- Custom logic is limited to dispatching complete-document attachment clicks into those existing opening modes and stopping the remove-control events from reaching the attachment card.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: medium

## Blocked by

None.

## Labels

- needs-triage
- chat
- attachments
- explorer
- ux

## Implementation summary

- Classified Composer and persisted-message cards by attachment source: selections and PDF highlights keep their complete-text tooltip behavior, while active and Explorer Document snapshots receive the Explorer path.
- Extended the existing Explorer path lookup to recognize canonical `documentId` values in addition to visual tree-row ids.
- Routed complete-document attachment clicks through `handleOpenFile` with the same preview versus locked modes used by Explorer clicks; the Chat panel owns the shared short delay and double-click cancellation for Composer and message history.
- Preserved the assistant-ui remove primitive and stopped its click and double-click propagation so removal cannot trigger opening.

## Files changed

- `app/src/components/ChatPanel.tsx`
- `app/src/App.tsx`
- `app/src/components/ExplorerPanel.tsx`
- `app/src/__tests__/ChatPanel.test.tsx`
- `app/src/__tests__/App.test.tsx`
- `app/src/__tests__/ExplorerPanel.test.tsx`

## Verification

- `npm.cmd test -- --run src/__tests__/ChatPanel.test.tsx src/__tests__/ExplorerPanel.test.tsx src/__tests__/App.test.tsx` - 3 files and 72 tests passed.
- `npx.cmd eslint src/components/ChatPanel.tsx src/components/ExplorerPanel.tsx src/App.tsx src/__tests__/ChatPanel.test.tsx src/__tests__/ExplorerPanel.test.tsx src/__tests__/App.test.tsx` - passed with existing repository warnings only.
- `npm.cmd run typecheck` - currently blocked by pre-existing uncommitted type errors in `src/__tests__/App.test.tsx` and unrelated timeout typing in `src/App.tsx`.
