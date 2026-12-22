## Parent

- [issues/done/083-ai-sdk-native-chat-server-stream.md](../done/083-ai-sdk-native-chat-server-stream.md)
- [issues/done/084-structured-suggestions-without-tag-parsing.md](../done/084-structured-suggestions-without-tag-parsing.md)
- [issues/done/087-explicit-rewrite-suggestion-trigger-without-keyword-intent.md](../done/087-explicit-rewrite-suggestion-trigger-without-keyword-intent.md)

## What to build

Remove the remaining chat and suggestions legacy compatibility paths once the AI SDK-native server flow, structured suggestions path, and explicit rewrite trigger are all in place.

This slice is the deliberate cleanup pass that turns the transition architecture into the final simplified architecture.

## Priority

High

## Type

AFK

## Acceptance criteria

- [x] Keyword-based rewrite intent detection is removed from the primary runtime path and from compatibility fallbacks that are no longer needed.
- [x] The `<suggestions>...</suggestions>` assistant-text compatibility contract is removed from the primary runtime path and deleted entirely if no longer required.
- [x] Frontend parsing logic that scans assistant free text for suggestion payloads is removed.
- [x] Server-side normalization or replay code that only exists to preserve the old text contract is removed.
- [x] Legacy `promptEnvelope` request-planning fallback is removed once direct `responseMode` and `outputSchema` callers are the only supported runtime contract.
- [x] UI toggles or transcript affordances that only exist for raw legacy suggestions output are removed.
- [x] Tests are updated so they assert the new app-facing contract directly rather than the legacy compatibility shape.
- [x] Audit and issue docs touched by this slice no longer describe removed compatibility behavior as active architecture.

## Blocked by

- [issues/done/083-ai-sdk-native-chat-server-stream.md](../done/083-ai-sdk-native-chat-server-stream.md)
- [issues/done/084-structured-suggestions-without-tag-parsing.md](../done/084-structured-suggestions-without-tag-parsing.md)
- [issues/done/087-explicit-rewrite-suggestion-trigger-without-keyword-intent.md](../done/087-explicit-rewrite-suggestion-trigger-without-keyword-intent.md)

## Context

Several earlier slices intentionally preserve compatibility to reduce migration risk:

- custom SSE compatibility behavior
- keyword-based rewrite detection
- `<suggestions>` tag parsing
- raw legacy suggestions transcript affordances

Those compromises are useful during migration, but they directly oppose the simplification goal if they remain in the codebase after the replacement paths are ready.

## Notes

- This issue should be treated as required completion work, not optional cleanup.
- Prefer deletion over one-more-abstraction when the old path has no remaining callers.
- If a tiny fallback is still needed for old persisted local data, keep it removed from the live runtime path and restrict it to one explicit hydration or migration seam.
- Issue `084` removed the explicit suggestions proxy to FastAPI `/api/legacy/suggestions` and deleted the primary parser-driven suggestions path. This issue should verify and remove any remaining compatibility descriptions, old persisted-data migration leftovers, or request-planning fallbacks that still exist outside the live runtime path.

## Outcome

- Removed the remaining `promptEnvelope` compatibility fallback from `app/server/chat-request.ts` so request planning now relies only on direct `responseMode` and `outputSchema`.
- Updated server request-planning tests to assert the simplified app-owned contract directly.
- Refreshed the chat request contract doc and suggestion-system PRD so they describe the explicit `/edit` trigger and structured `data-rewrite-suggestions` runtime instead of intent detection or `<suggestions>` parsing.
- Added historical framing to legacy audit notes that still document removed compatibility paths for archival reasons.

## Key decisions

- Kept this cleanup focused on suggestion-routing and request-contract legacy paths rather than removing unrelated legacy seams such as old assistant settings hydration.
- Treated old audit content as historical documentation where full rewrites were unnecessary, but removed any implication that those paths are still live architecture.

## Files changed

- `app/server/chat-request.ts`
- `app/server/chat-request.test.ts`
- `docs/assistant/chat-request-contract.md`
- `docs/adr/0003-safe-anchored-rewrite-suggestions.md`
- `issues/audit/CHAT_SIMPLIFICATION_ROADMAP.md`
- `issues/audit/CHAT_AUDIT.md`
- `issues/assistant_ui/088-remove-chat-legacy-compatibility-paths.md`

## Notes

- A separate legacy seam still exists in provider settings hydration for previously persisted nested Gemini settings. That compatibility path was left untouched because it is owned by the provider/settings migration rather than the suggestion trigger architecture.
