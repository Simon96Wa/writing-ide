> Archived: superseded by the single-Chat-tab scope. This issue is not an active implementation or review task.

## Parent

- [Split-View Workspace PRD](../backlog/split-view-workspace/PRD.md), preparing stories 22–24, 30 and 34–35.

## Type

HITL

## Review

[Proposed decision and verification contract](../../docs/adr/0015-simultaneous-chat-views.md) · Human review pending. The installed shared list exposes only the main Thread for interactive use.

## What to build

Investigate and present a reviewable architectural decision for two independently visible assistant-ui Chat Threads with the existing Thread history, cancellation, background streams and Suggestion safeguards. This is a technical feasibility and decision slice: it must establish an actionable route for the implementation, not claim that a Thread-switch test proves simultaneous views work.

## Acceptance criteria

- [ ] Inspect the installed assistant-ui and AI SDK versions, documented public APIs, current runtime and adapter usage, and ADR 0014. Identify how two simultaneous views obtain independent Thread context and navigation while sharing the existing history and orchestration.
- [ ] Demonstrate the proposed public capability at the narrowest appropriate existing integration seam, or document the specific missing capability with evidence and practical alternatives. Assess independent drafts/attachments, concurrent streams, origin-specific cancellation, close/reopen and existing Suggestion guards.
- [ ] Present a concrete recommended route, trade-offs, required changes and verification contract for human review. Identify any upstream or architectural blocker explicitly; do not silently expand reliance on the transitional private seams or create a parallel Chat engine.
- [ ] Human review records the decision or a revised blocker. Remove any obsolete exploratory code or fixtures rather than leaving an unmaintained prototype.

## Offline behavior

- [ ] The decision preserves locally available Thread history and view navigation without network access; it does not add silent requests or workspace-content caching.
- [ ] The proposed route retains central connectivity/capabilities gating for sends and specifies verification of offline, reconnection and server-unavailable behavior through existing seams.

## Existing capabilities

- Inspected libraries and project abstractions: assistant-ui React 0.15.17, assistant-ui AI SDK 0.0.4, existing controlled Thread selection and `backgroundThreads`, and ADR 0014's accepted boundary and private-API restrictions.
- Reusable APIs, components, or utilities: the existing runtime host, IndexedDB Thread adapter, provider-backed background-thread integration, connectivity boundary and Suggestion store.
- Custom logic is necessary only for any demonstrated Writingi-specific view coordination that the SDK cannot provide; compare documented public capabilities and existing integration first.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: xhigh

## Blocked by

None - can start immediately.

## Labels

- needs-triage
- architecture
- chat
