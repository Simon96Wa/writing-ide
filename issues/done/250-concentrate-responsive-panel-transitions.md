# Concentrate Responsive Panel Transitions

## Type

AFK

## What to build

Concentrate responsive Panel layout, collapsed state, visible Panel selection, focus transfer, and persistence transitions in one application-owned deep Module. The application shell composes its resulting state, while react-resizable-panels remains responsible for physical resizing.

## Acceptance criteria

- [x] One authoritative responsive Panel state model derives layout, collapse, and visible Panel behavior instead of maintaining overlapping representations.
- [x] Desktop, compact, and editor-first transitions retain existing visible Panels, menu controls, focus behavior, and chat availability rules.
- [x] Layout restoration and responsive transitions preserve the user's stored intent where the product contract permits it.
- [x] Pure transition tests cover the complete responsive matrix; application tests retain only representative wiring tracers.
- [x] The Module hides transition decisions behind a small product-facing Interface rather than exposing callbacks for every state field.

## Offline behavior

- [x] Responsive transitions, focus, and layout persistence remain fully local.
- [x] Connectivity state affects only existing feature availability and does not alter the responsive Panel model.

## Existing capabilities

- Inspected libraries and project abstractions: react-resizable-panels owns resize mechanics; existing layout storage, visibility helpers, responsive workspace rules, and menu controls define the current product behavior.
- Reusable APIs, components, or utilities: existing pure layout and responsive tests provide transition examples to consolidate.
- Custom logic is necessary because compact and editor-first modes are product behavior beyond the generic Panel library.

## Recommended LLM reasoning

- Model: gpt-5.6-terra
- Reasoning effort: high

## Blocked by

- #249 - Persist Panel Layouts After Completed Resizing.

## Labels

- needs-triage
- layout
- responsive
- architecture
- testing

## Implementation notes (2026-09-12)

- Replaced the split responsive-workspace helpers and application-level derived collapse/toggle state with the `workspace-panel-state` Module. It is the product-facing Interface for desktop, two-panel, and editor-first layout, visibility, menu collapse state, toggle eligibility, active/side-panel metadata, and desktop panel toggles.
- The durable desktop layout remains the source of truth. Responsive visibility remains a transient working set so viewport transitions retain narrowed writer intent; `react-resizable-panels` continues to own physical resizing and receives the Module's derived layout.
- Removed the duplicate responsive helper and moved the pure transition matrix into `workspace-panel-state.test.ts`. The existing application panel-layout suite remains the representative integration seam for persistence and collapse wiring.
- Files changed: `app/src/App.tsx`, `app/src/utils/workspace-panel-state.ts`, `app/src/utils/workspace-panel-state.test.ts`; removed `app/src/utils/responsive-workspace.ts` and `app/src/utils/responsive-workspace.test.ts`.
- Verification: focused node and application seam tests passed; `npm.cmd --prefix app run typecheck` passed; `npm.cmd --prefix app run test` passed (47 files, 556 tests, 7 skipped). Existing Vite config-loader, PDF.js Node-fixture, and EditorPanel async-`act` warnings remain outside this ticket's touched behavior.
