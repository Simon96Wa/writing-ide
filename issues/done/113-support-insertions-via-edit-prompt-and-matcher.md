## Parent

- [ADR 0003: Safe anchored rewrite suggestions](../../docs/adr/0003-safe-anchored-rewrite-suggestions.md)
- [ADR 0003: Safe anchored rewrite suggestions](../../docs/adr/0003-safe-anchored-rewrite-suggestions.md)

## What to build

Extend the existing `/edit` suggestion flow so insertion-style edits can work without introducing a new suggestion contract.

This slice should stay intentionally small:

- sharpen the `/edit` rewrite prompt so the model can express insertions
- extend the shared matcher so suggestions with empty `textToReplace` can resolve as anchored insertion boundaries

The goal is a pragmatic improvement for prompts such as "add a bullet here" or "insert one sentence after this paragraph" without a broader contract redesign.

## Priority

High

## Type

AFK

## Acceptance criteria

- [x] The `/edit` server instruction explicitly tells the model how to represent insertion-style suggestions.
- [x] For insertion-style suggestions, the model is instructed to leave `textToReplace` empty and anchor the insertion with `textBefore` and `textAfter`.
- [x] The matcher no longer rejects non-empty-document suggestions solely because `textToReplace` is empty.
- [x] The matcher can resolve insertion candidates as zero-length ranges anchored by surrounding context.
- [x] Existing replacement-style suggestion behavior does not regress.
- [x] Server-side suggestion sanitization continues to use the shared matcher and keeps filtering to resolved suggestions only.
- [x] Tests cover at least one successful insertion match plus one case where insertion matching falls back safely when no anchored position can be resolved.

## Blocked by

None.

## Context

The current `/edit` workflow is strong for rewrite suggestions that replace existing text, but weak for edits that mainly add new text.

Typical examples:

- add one more bullet to this list
- insert a transition sentence after this paragraph
- add a short intro before this section

Today those requests often end up as `0 suggestions generated` because the matcher expects `textToReplace` to contain a searchable replacement span.

For this slice we do not want to introduce a new operation field or a larger contract migration. Instead, we want one incremental rule:

- when the model wants to insert new text, it may return `textToReplace: ""`
- the matcher should then try to resolve the suggestion from `textBefore` and `textAfter`

This keeps the change local to prompt guidance and matching behavior while preserving the existing structured suggestion shape.

## Notes

- Do not add a new `operation: 'replace' | 'insert'` field in this slice.
- Keep the meaning implicit for now: empty `textToReplace` means insertion-style suggestion.
- Do not require a broader issue split for contract, persistence, or UI redesign as part of this change.
- Keep the matcher conservative enough that unresolved insertion anchors still drop safely, but do not add a product rule that the model must suppress suggestions whenever the insertion point may be non-unique.

## Outcome

- Updated the `/edit` rewrite instruction so insertion-style edits are represented with `textToReplace: ""` plus `textBefore`/`textAfter` anchors.
- Extended the shared matcher to resolve insertion suggestions as zero-length anchored ranges instead of rejecting them outright in non-empty documents.
- Preserved the existing replacement path and server-side sanitization flow.
- Added matcher and server tests for successful insertion resolution and safe fallback when empty replacements have no anchors.
