## Type

AFK

## What to build

Reliably save completed Chat turns and their message parts through the existing Thread and Branch history, including when a response starts and finishes before the runtime observes an intermediate running state. Reopening a Thread must restore the user message, assistant response and selected Branch without needing another request or closing the view.

## Acceptance criteria

- [ ] Reproduce the missed persistence with an immediately completed response through the ordinary Chat runtime and verify that both messages survive reopening or reloading.
- [ ] Preserve message parts, including validated PDF citations, and their parent relationships and selected Branch for completed, edited and regenerated responses.
- [ ] Preserve background Thread behavior, cancellation, errors, existing history compatibility and concurrent independent Threads. Surface storage failures through the existing error handling rather than silently claiming a successful save.
- [ ] Add focused integration coverage for the synchronous completion race and restoration, plus the minimum coverage needed for affected Branch and failure behavior. Remove obsolete paths or tests if replaced.

## Offline behavior

- [ ] Previously saved history remains available offline without network requests or additional workspace-data caches.
- [ ] Requests continue to use the central connectivity/capabilities boundary. Verify applicable offline, reconnection and server-unavailable behavior through existing seams.

## Suggested approach

First confirm the race and identify the earliest reliable completion notification and the supported persistence contract in the installed assistant-ui and AI SDK versions. Prefer a supported upstream fix or public API that makes the existing history adapter persist the final message state independently of React observing a transient running state. If an upgrade or upstream fix is needed, assess compatibility with ADR 0014 and existing integration behavior before selecting it. If Writingi-specific coordination is necessary, extend the existing history boundary with a single authoritative, idempotent persistence path that preserves message IDs, parent relationships and selected heads, handles concurrent completions and reports failures. Do not rely on arbitrary timing delays or duplicate Branch/history stores. Verify the chosen approach against immediate completion, normal streaming and restoration.

## Existing capabilities

- The installed `@assistant-ui/ai-sdk` runtime uses `useExternalHistory` and the `ThreadHistoryAdapter.withFormat` contract. The observed race also occurs in the ordinary Chat path. The current public adapter exposes no persistence flush, and an AI SDK completion callback alone does not flush SDK history.
- `RepositoryHistoryAdapter` and the existing IndexedDB repository already implement formatted message persistence and selected Branch restoration. ADR 0014 assigns background Thread orchestration to assistant-ui. Reuse these boundaries and re-evaluate the installed SDK APIs before adding custom coordination.
- Issues #315 and #316 depend on reliably restoring citation data as part of ordinary message history.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: high

## Blocked by

None - can start immediately.

## Labels

- needs-triage
- chat
- persistence
