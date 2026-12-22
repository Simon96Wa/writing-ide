# Exit the sample workspace when opening a real Explorer Entry

## Type

AFK

## What to build

When a writer opens the first real Explorer Entry, leave the derived sample workspace so example content is never mixed with real Explorer Entries. Preserve the current panel layout and retain explicit onboarding as a separate action, consistent with the existing onboarding decision.

## Acceptance criteria

- [x] Opening the first real Directory or File Entry while the sample workspace is visible removes the sample tree and opens the real Entry.
- [x] Opening an additional real Explorer Entry never re-enters or mixes in the sample workspace.
- [x] Transitioning away from sample mode does not reset or overwrite the in-memory or persisted panel layout.
- [x] The explicit onboarding action remains available after real Directories are open.
- [x] Existing real-versus-sample capability gating continues to prevent mutations of example content.

## Offline behavior

- [x] The sample-to-real transition and Directory use work without network access or a server.
- [x] This slice introduces no server request outside the existing connectivity/capabilities boundary.
- [x] Offline mode triggers no silent request and does not cache sample or workspace content beyond the established local handle persistence.
- [x] Offline transitions and unavailable real-workspace restoration are tested.

## Existing capabilities

- Inspected libraries and project abstractions: real and sample workspace modes, capability-based mutation gating, sample workspace adapter, panel-layout persistence, and the explicit onboarding flow.
- Reusable APIs, components, or utilities: existing real-workspace selection flow, sample workspace snapshot, workspace capabilities, and App integration tests for onboarding and panel layout.
- Custom logic is unnecessary because the existing workspace-mode boundary can be extended to the first-real-Directory transition.

## Blocked by

- [149 Open and close multiple Directories in the Explorer](149-open-and-close-multiple-directories.md)
- [151 Open individual Markdown and text files as File Entries](151-open-individual-file-entries.md)

## Labels

- needs-triage

## Completed

### Key decisions

- Keep the sample-to-real boundary in `App`: a first File Entry clears the sample tree, tabs, checked context, and legacy Directory state before constructing the real Explorer collection.
- Open a first File Entry directly through the injected real file-access boundary so the render that initiated the transition cannot read it through the stale sample adapter.
- Offer the existing onboarding CTA for both supported entry types while preserving its established layout and accessibility contract.

### Files changed

- `app/src/App.tsx`
- `app/src/components/ExplorerPanel.tsx`
- `app/src/__tests__/App.test.tsx`

### Verification

- `npm run test` — 499 passed, 1 skipped, 9 todo.
- `npm run typecheck` — passed.

### Notes

- No blockers remain. The transition remains fully local and uses no server request or content cache.
