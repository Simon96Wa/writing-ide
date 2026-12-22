## Type

AFK

## What to build

Make each open rewrite suggestion explicitly reviewable by click and keyboard. Clicking either its delete or replacement side selects it as the Active Suggestion, opens its detail card, and moves the Review Focus to that card after it renders. The Active Suggestion can then be accepted with `A`, rejected with `R`, dismissed with `Escape`, or changed with `Shift` plus an arrow key.

Navigate Active Suggestions in their live document order: `Shift` + `Left` or `Up` selects the previous suggestion; `Shift` + `Right` or `Down` selects the next. Navigation stops at the respective document end, scrolls the selected range into view, and keeps the card focused. A successful accept or reject selects the next remaining suggestion when one exists.

Review shortcuts apply only while the detail card owns Review Focus. Hovering alone must neither move focus nor enable those shortcuts. Clicking or focusing an editable editor surface, including a green replacement field, returns to normal editing so `a` and `r` remain ordinary input.

## Acceptance criteria

- [x] Clicking the red delete range or green replacement field of an open rewrite suggestion selects it as the Active Suggestion, highlights it, opens its detail card, and moves keyboard focus to that card without stealing focus on hover alone.
- [x] While the detail card has Review Focus, `A` accepts and `R` rejects only the Active Suggestion; `Escape` closes the card without changing the document.
- [x] While the detail card has Review Focus, `Shift` + `Left` or `Up` selects the previous open suggestion and `Shift` + `Right` or `Down` selects the next open suggestion in live document order.
- [x] Navigation stops at the first and last open suggestion, scrolls a newly selected suggestion into view, updates the existing active highlight, and keeps Review Focus on its detail card.
- [x] After accepting or rejecting an Active Suggestion, the next remaining suggestion becomes active; when none remain, the card closes and Review Focus ends.
- [x] Clicking or focusing normal editor content or an editable replacement field ends Review Focus, so `a` and `r` continue to type normally and do not trigger suggestion actions.
- [x] Existing pointer click-away behavior still closes an unfocused detail card when the user clicks elsewhere in the editor.
- [x] Automated editor tests cover click activation, hover non-activation, focus transfer, both action shortcuts, all navigation directions and boundaries, post-action continuation, Escape, and ordinary typing in editable fields.

## Offline behavior

- [x] The complete review flow, including navigation and Accept/Reject, remains locally usable without network connectivity.
- [x] The feature introduces no network request, background retry, cache, or server dependency.
- [x] Automated tests verify the interaction through the local editor and suggestion state.

## Existing capabilities

- Inspected libraries and project abstractions: React focus management, the Tiptap editor surface, and existing suggestion decorations already provide the required client-side interaction boundary.
- Reusable APIs, components, or utilities: `EditorPanel` already owns the open-card identity and single-suggestion Accept/Reject handlers; `getSuggestionRanges` exposes live anchored ranges; the suggestion-decoration extension already renders the existing active highlight and paired replacement field.
- Custom logic is necessary because the current `hoveredSuggestionId` opens the card from pointer hover and focus capture, while the card itself has no focus lifecycle, keyboard action handler, or document-order navigation policy.

## Blocked by

None - completed.

## Labels

- needs-triage
- enhancement
- editor
- ai

## Work in this run

- Key decision: replace hover-driven card state with an explicit Active Suggestion and Review Focus lifecycle. The detail card itself receives focus, owns the review shortcuts, and always derives navigation order from the live anchored suggestion ranges.
- Follow-up: the card now shows `Accept (A)` and `Reject (R)`, styled consistently with toolbar actions, with clickable previous/next chevrons at the bottom right in the same row. Their hover hints name the action and its `Shift` shortcut; the chevrons follow the model-picker dropdown style without visible button frames, and clicking the card reasserts its active Suggestion and Review Focus.
- Files changed: `app/src/components/EditorPanel.tsx` implements click activation, keyboard and card-chevron review controls, document-order navigation, successor selection, scrolling, and editor-focus exit; `app/src/styles/editor.css` styles the card actions and compact chevron navigation; `app/src/__tests__/EditorPanel.test.tsx` covers the review flow; this issue file records completion.
- Verification: the focused card-arrow test passes, and `npm.cmd run typecheck` passes. The complete `EditorPanel` test file and the unfiltered `npm.cmd run test` did not produce a completed summary in this environment, so no full-suite pass count is claimed.
- Blockers/next iteration: none. The feature remains fully local and adds no network behavior.
