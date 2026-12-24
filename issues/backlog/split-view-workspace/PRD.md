# Split-View Workspace

## Problem Statement

Writers currently work with a fixed Explorer, Editor and Chat layout. Documents and PDFs share one Editor area, while Chat is a dedicated panel. This makes it difficult to compare two Documents, work with a PDF beside a draft, or keep a chosen Chat beside the content it discusses. The fixed Chat toggle and a single selected Chat Thread also prevent writers from arranging several conversations as part of the same workspace.

Writers need a consistent way to open, arrange and return to content without losing existing document edits, chat history, streaming responses, or the established protections around Suggestions.

## Solution

Keep the Explorer as an independently collapsible sidebar and make the remaining workspace contain at most two side-by-side content groups. Each group has a tab bar that can hold Documents, PDFs, Chat views and existing virtual views. A draggable separator adjusts group widths. Tabs can be moved between groups and used to create a split using visible edge drop zones; equivalent tab-menu operations are available without dragging.

New Documents normally open on the left and new Chat tabs on the right, while writers can freely rearrange existing tabs. Every new Chat tab starts at the Thread overview; a Thread or Document may have only one open tab. When there is only a Chat and no open Document, show the Chat alone; opening a Document creates the split. Persist the arrangement, including tabs and active tabs, and restore it after restart. On narrow windows temporarily show one group with a control for switching groups.

Chat and Document interactions retain their established responsibilities. A selection goes to the most recently used Chat tab, creating an overview tab if needed; Document-scoped Chat actions use the most recently focused Document. Opening a Chat source opens the Document in the other group or focuses its existing tab. Closing a Chat tab hides the view without cancelling a running response while the app remains open. Existing Suggestion safeguards and Document/PDF infrastructure remain authoritative.

## User Stories

1. As a writer, I want the Explorer to remain a separate collapsible sidebar, so that browsing files does not consume one of my two content groups.
2. As a writer, I want up to two side-by-side content groups, so that I can work with related material at the same time.
3. As a writer, I want each group to have its own tabs, so that I can switch among several contents without losing their arrangement.
4. As a writer, I want Chat, Markdown Documents, PDFs and existing virtual views to use the same tab workspace, so that I can arrange them consistently.
5. As a writer, I want a single content group when a split is unnecessary, so that the open view can use the available space.
6. As a writer, I want to resize the groups using a separator, so that I can allocate space to the content I am reading or editing.
7. As a keyboard user, I want to resize the separator using the keyboard, so that resizing does not require a pointer.
8. As a writer, I want to drag a tab to the other group, so that I can reorganize the workspace.
9. As a writer, I want to see narrow drop zones at the workspace edges while dragging, so that I can discover where a new split will open.
10. As a writer, I want an edge drop to create a new group when only one exists, so that splitting is a direct action.
11. As a keyboard user, I want a tab-menu action to move a tab into a new group, so that I can create a split without drag-and-drop.
12. As a keyboard user, I want an accessible way to move a tab to an existing group, so that all supported arrangements remain reachable without dragging.
13. As a writer, I want an empty group to disappear after its last tab is closed or moved, so that the remaining group uses the available space.
14. As a writer, I want no more than two content groups, so that the workspace remains manageable.
15. As a writer, I want new Documents and PDFs to open on the left by default, so that their initial location is predictable.
16. As a writer, I want new Chat tabs to open on the right by default, creating the second group when needed, so that I can discuss content alongside it.
17. As a writer, I want those default locations to remain stable after I rearrange tabs, so that future openings behave predictably.
18. As a writer with only a Chat open, I want it to use the available content area, so that no empty Document area occupies space.
19. As a writer with only a Chat open, I want opening a Document to put the Document on the left and Chat on the right, so that the workspace adopts the expected split.
20. As a writer, I want to open a new Chat tab from the app menu or tab bar, so that I can start from anywhere in the workspace.
21. As a writer, I want every new Chat tab to show the Thread overview first, so that I can choose or create a conversation.
22. As a writer, I want multiple Chat tabs, so that I can keep different conversations available at once.
23. As a writer, I want to view two different Chat Threads side by side, so that I can compare their conversations.
24. As a writer, I want each Chat tab to retain its own overview or Thread selection, so that changing one tab does not unexpectedly redirect another.
25. As a writer, I want selecting an already open Thread to focus its existing tab, so that the same conversation is not opened twice.
26. As a writer, I want the redundant overview tab closed when I select an already open Thread, so that unused tabs do not accumulate.
27. As a writer, I want a warning before discarding unsent content from that overview tab, so that I do not lose an accidental draft or attachment.
28. As a writer, I want opening an already open Document or PDF to focus its existing tab, so that there are no competing editable views of the same Document.
29. As a writer, I want a Chat tab with unsent text or attachments to ask before discarding them on close, so that closing does not silently lose my work.
30. As a writer, I want switching tabs during an app session to retain each tab's draft and attachments, so that moving between tasks does not mix or lose them.
31. As a writer, I want closing a Chat tab to leave its saved Thread in the overview, so that closing a view does not delete a conversation.
32. As a writer, I want a response to continue when its Chat tab closes while the app remains open, so that hiding its view does not cancel my request.
33. As a writer, I want to reopen that Thread and see its current or completed response, so that I can return to ongoing work.
34. As a writer, I want explicit cancellation to affect only its originating Thread, so that another conversation can continue independently.
35. As a writer, I want my existing Suggestion safeguards when changing the active Thread, so that pending changes are not silently discarded or misattributed.
36. As a writer, I want closing the Chat view not to discard Suggestions by itself, so that it behaves like the current collapsed Chat panel.
37. As a writer, I want selection-to-Chat actions to target the most recently used Chat tab, so that I can add context without choosing a target every time.
38. As a writer, I want the target Chat to be recognizable, so that I can detect an unintended destination.
39. As a writer with no Chat tab open, I want a selection-to-Chat action to open a new overview tab and retain the selection, so that I can choose or start its conversation.
40. As a writer, I want Document-scoped Chat actions to use my last focused Document even after I focus Chat, so that the intended source remains stable.
41. As a writer, I want the current Document name visible for such actions, so that I can verify the target.
42. As a writer, I want a Chat source or attachment to open an unopened Document in the other group, so that I can inspect the source beside the Chat.
43. As a writer, I want an already open source Document focused in its existing group, so that source navigation does not duplicate it.
44. As a writer, I want source navigation to create a second group when needed, so that the originating Chat remains visible.
45. As a writer, I want open tabs, their group assignment and active tabs restored after restart, so that I can resume my workspace.
46. As a writer, I want unavailable files or Threads handled without preventing the remaining workspace from opening, so that one stale entry does not block restoration.
47. As a writer, I want unsent drafts and attachments to keep their existing session-only lifetime, so that the split feature does not add a new persistence policy.
48. As a writer on a narrow window, I want to see the last focused group and switch to the other, so that both remain usable without an unreadable split.
49. As a writer, I want the two-group arrangement restored when space returns, so that resizing the window does not erase it.
50. As a writer, I want the default and reset workspace to expose Explorer, Document and Chat access with a Thread overview, so that the new layout remains familiar.
51. As a writer, I want the obsolete fixed Chat-panel expansion control removed, so that controls reflect the new tab-based navigation.
52. As a writer, I want edits, PDF annotations, save and close safeguards to behave as before when tabs move or groups change, so that layout actions do not compromise my work.

## Implementation Decisions

- Explorer remains outside the maximum of two content groups. The groups are horizontally arranged, individually tabbed, and physically resizable through the existing panel library. Group content, focus, visibility and persistence are application behavior; the library owns its documented resizing and separator interaction.
- Extend the existing workspace layout and navigation seams to represent group membership, active tabs and last-focused Document and Chat targets. Preserve the existing Document identity, open-Document data, save and close flows; avoid parallel Document models or speculative abstractions.
- Tab placement defaults are physical: new Documents/PDFs left, new Chat tabs right, regardless of earlier manual moves. Opening an already open Document or Thread focuses its existing tab. The Chat-only starting state and source-navigation exception follow the Solution above.
- Each Chat view starts at the overview and has its own navigation and unsent content association. Thread history remains with the existing assistant-ui and IndexedDB integration. Do not duplicate history or introduce another orchestration system without a justified architectural decision.
- Keep background Thread orchestration with assistant-ui as specified by ADR 0014. Investigate the installed public SDK interfaces and current integration for simultaneous independently visible Threads and for close/reopen without cancellation. The existing background-thread test establishes continuation after a Thread switch, not these new cases. Do not add dependencies on the transitional private seams prohibited by the ADR.
- Treat Chat-tab close as hiding its view, not deleting its Thread or cancelling its active request. Ask before discarding unsent text or attachments; do not extend their session-only persistence. The response need only continue while the app remains open.
- Preserve existing Suggestion behavior and safeguards across active Thread changes. Closing the Chat view alone does not discard Suggestions. Investigate how the existing guard applies when multiple Chat views are simultaneously visible; never introduce a new retention policy or misattribute a Suggestion to another Thread or Document.
- Selection-to-Chat uses the most recently used Chat tab, creating an overview if none exists; preserve the selection until the writer chooses or starts a Thread. Document-scoped actions use the last focused Document and identify it visibly. Existing source navigation opens a source in the other group, except that an already open Document is focused where it is.
- Keep the existing PDF.js load, render, annotation, serialization and save flow as the sole PDF infrastructure, consistent with ADR 0013. Reuse existing Tiptap and PDF views and their lifecycle boundaries; do not create a second model, render path or save path.
- Persist group arrangement, tab assignments and active tabs using existing application persistence boundaries where appropriate. Migrate existing single-list tab and layout data, preserve valid content and gracefully recover from missing or inaccessible entries. Preserve existing workspace modes and offline behavior.
- Offer accessible tab-move actions alongside drag-and-drop, use visible edge drop targets, and support focus transfer when a group disappears or a narrow layout hides it. Preserve an operable group-switching control in narrow layouts.
- On first use and reset, present Explorer and Chat overview with a Document group when a Document is open; an empty Document group is not retained beside a lone Chat. Remove the obsolete dedicated Chat expansion control.

## Testing Decisions

- Good tests assert observable writer behavior and Writingi-owned contracts, not component state shape or SDK internals. Reuse the existing application integration seam as the primary proof of group composition, tab movement, accessible controls, placement defaults, focus, restore and missing-entry recovery.
- Extend existing workspace-controller transition tests for app-owned two-group visibility, resize persistence, focus and narrow-window rules where these are most directly observable. Avoid creating a parallel test infrastructure for layout.
- Extend the existing provider-backed Chat integration seam with a focused trace for a stream continuing after its tab closes and the Thread reopening, and a representative trace for independently visible Threads if supported by the selected SDK integration. Preserve existing cancellation and background-thread contracts.
- At the application seam, cover last-focused Document and last-used Chat routing, source opening, duplicate Thread/Document handling, unsent-content confirmation and existing Suggestion safeguards. Include a representative Document/PDF move with dirty or unsaved state, without retesting PDF.js or Tiptap internals.
- Existing panel-layout, editor, Chat and PDF integration tests are prior art. Keep coverage proportional to the change and retain existing required repository checks.

## Out of Scope

- More than two content groups, vertical splits, separate windows or external monitors.
- Simultaneous duplicate views of the same Document, PDF or Chat Thread.
- Persisting unsent Chat drafts or attachments across app restarts, or continuing streams after the app closes.
- Changing the existing Suggestion retention, confirmation or discard policy.
- Replacing PDF.js, creating a second PDF model or changing PDF core loading, editing, rendering, serialization or saving.
- A separate Chat history, replacement Thread orchestration system, or changes to the established Chat request contract solely for this feature.

## Further Notes

This PRD records product intent, not a confirmed implementation design. The simultaneous-Chat SDK capability and lifecycle approach are open technical questions that must be resolved against the installed SDK, current repository usage and ADR 0014 before implementation. If existing public capabilities do not satisfy the requirement, surface the limitation and an architectural decision rather than silently expanding the transitional private bridge.

The associated concept records the discussion and current-code assessment. No individual implementation issues are created by this PRD; backlog decomposition is a separate step.
