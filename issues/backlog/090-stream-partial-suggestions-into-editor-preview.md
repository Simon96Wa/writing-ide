## Parent

- [issues/done/084-structured-suggestions-without-tag-parsing.md](../done/084-structured-suggestions-without-tag-parsing.md)
- [issues/done/087-explicit-rewrite-suggestion-trigger-without-keyword-intent.md](../done/087-explicit-rewrite-suggestion-trigger-without-keyword-intent.md)

## What to build

Show streamed partial rewrite suggestions in the editor as a live preview instead of waiting until the final validated suggestion batch arrives.

This slice should preserve the current final-batch safety guarantees while making suggestion generation feel progressively visible in the document.

## Priority

Medium

## Type

AFK

## Acceptance criteria

- [ ] The frontend consumes `status: "partial"` rewrite-suggestions data parts in addition to the final data part.
- [ ] Partial suggestions can appear in the editor before the final batch is complete.
- [ ] Partial suggestions are rendered through a dedicated preview path and are visually distinguishable from final accepted-or-rejectable suggestions.
- [ ] Preview suggestions are not treated as the authoritative persisted batch while streaming is still in progress.
- [ ] Accept/reject actions remain disabled or unavailable for preview-only suggestions until the final batch arrives.
- [ ] When the final validated batch arrives, it replaces the preview state and becomes the normal active suggestion batch.
- [ ] If the stream ends without a valid final batch, the preview suggestions are discarded cleanly.
- [ ] Matching and rendering remain robust when partial suggestion arrays grow or change between streamed updates.
- [ ] Tests cover partial-stream handling, preview replacement on final, and no-persistence-before-final behavior.

## Blocked by

- [issues/done/084-structured-suggestions-without-tag-parsing.md](../done/084-structured-suggestions-without-tag-parsing.md)
- [issues/done/087-explicit-rewrite-suggestion-trigger-without-keyword-intent.md](../done/087-explicit-rewrite-suggestion-trigger-without-keyword-intent.md)

## Context

The current structured suggestions path already streams transient partial data parts from the AI SDK server. However, the app only commits suggestions into the live editor flow once a `status: "final"` payload arrives.

That means the user can see chat-side progress, but the inline suggestion experience still feels batch-oriented.

The desired next step is a preview model:

- partial suggestions can appear progressively in the editor
- the final validated batch still remains the only authoritative suggestion batch
- preview suggestions should not yet behave like stable review items

This is primarily a frontend state-and-rendering problem, not a request-contract change.

## Notes

- Keep the existing app-owned request contract unchanged.
- Prefer a separate preview-suggestion state over overloading the existing final-batch store semantics.
- Treat preview suggestions as ephemeral UI state rather than persisted suggestion state.
- Consider lightweight throttling or debouncing if repeated partial rematching causes visible flicker or expensive recomputation.
- Be careful with partial arrays that temporarily contain incomplete, reordered, or later-corrected suggestions.
