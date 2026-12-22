# Persist Panel Layouts After Completed Resizing

## Type

AFK

## What to build

Use the completed-layout surface of react-resizable-panels for application layout persistence. Preserve the existing visible layout and stored-layout compatibility while stopping persistence and duplicate application-state work for every pointer movement during a resize.

## Acceptance criteria

- [x] Panel resizing retains its current visible behavior, minimum sizes, collapse behavior, and keyboard accessibility.
- [x] Layout persistence and durable application updates run once when resizing completes rather than continuously during pointer movement.
- [x] Existing stored layouts restore correctly; any required compatibility handling remains explicit and covered.
- [x] The application no longer registers the same persistence handler for both continuous and completed layout callbacks.
- [x] Focused layout tests prove resize completion, persistence, restore, and collapse behavior without asserting library internals.

## Offline behavior

- [x] Panel layout remains local browser state and requires no network request.
- [x] Offline and server-unavailable state do not alter Panel persistence or resize behavior.

## Existing capabilities

- Inspected libraries and project abstractions: react-resizable-panels provides completed-layout callbacks and default-layout persistence; existing layout storage and responsive rules define the product contract.
- Reusable APIs, components, or utilities: current layout normalization, panel visibility helpers, and application panel controls remain available.
- Custom logic is necessary only for product-specific responsive behavior and compatibility with existing stored layouts.

## Recommended LLM reasoning

- Model: gpt-5.6-terra
- Reasoning effort: medium

## Blocked by

None - can start immediately.

## Labels

- needs-triage
- layout
- performance
- react-resizable-panels
- refactoring

## Implementation notes (2026-09-12)

- Replaced the continuous `react-resizable-panels` `onLayoutChange` registration with its documented `onLayoutChanged` completion callback. Layout persistence, durable state, and collapsed-state updates now run once when resizing has completed, while stored-layout restoration, collapse behavior, and keyboard accessibility remain library-owned.
- Added focused application layout seam tests for completion-only persistence, compatible stored-layout restoration, and the collapsed-chat control after a completed layout change.
- Files changed: `app/src/App.tsx`; `app/src/__tests__/App.panel-layout.test.tsx`.
- Passing verification: `npm.cmd exec vitest -- run --project=integration src/__tests__/App.panel-layout.test.tsx`; `npm.cmd --prefix app run typecheck`; `npm.cmd --prefix app run test` passed three consecutive runs.
