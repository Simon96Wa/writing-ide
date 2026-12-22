# Rewrite suggestions favor safe rejection over fuzzy application

Rewrite suggestions contain exact `textBefore`, `textToReplace`, and `textAfter` anchors; an empty replacement target represents an insertion. One shared matcher validates the generated batch on the server and resolves it again against the live editor text before application. A suggestion without one unique, non-overlapping best match is dropped rather than applied.

The matcher normalizes whitespace and common Markdown markers in anchors, while `position` is only a soft tie-breaker. Batch resolution is deliberately greedy and follows producer order. This sacrifices recall and can discard useful suggestions after edits, but prevents an AI response from silently changing the wrong text.
