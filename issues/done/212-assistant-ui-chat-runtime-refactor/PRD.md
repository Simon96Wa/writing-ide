# Assistant-UI-First Chat Runtime

## Problem Statement

The Writing IDE currently renders its chat with assistant-ui primitives, but it still owns much of the conversation engine itself. A local thread store, application-level active-thread state, overview-to-composer handoff, title derivation, finished-message persistence, and streaming navigation guards duplicate responsibilities that assistant-ui already models through its runtime and persistence adapters.

This split makes the chat difficult to evolve. In particular, messages are stored as one linear array per thread, so editing a historic message, regenerating a reply, and keeping alternate conversation branches cannot be implemented without replacing the persistence model. The application currently blocks navigation while a response streams, and the Chat Panel maintains bespoke interaction code for features assistant-ui already provides.

Writers need a local-first conversation workspace that behaves like a modern assistant-ui chat while retaining the Writing IDE's distinct capabilities: workspace context, selected text, structured rewrite suggestions, safe editor application, and model selection. The new foundation must use current Vercel AI SDK and assistant-ui APIs, persist independently of browser local storage, work offline for viewing history, and avoid rebuilding generic chat behavior in application code.

## Solution

Make assistant-ui the single conversation engine and use the current Vercel AI SDK integration path beneath it. Replace the app-owned linear thread store with an assistant-ui-compatible, IndexedDB-backed thread-list and history adapter. The repository stores thread metadata plus a message graph with parent links and a selected head, enabling message editing, regeneration, and branch selection.

The Chat Panel will compose assistant-ui's standard thread list, message, action bar, branch picker, composer, cancellation, and Markdown facilities. The existing IDE chrome and visual language remain, while generic conversation behavior is delegated to documented primitives and runtime actions. A thread may continue generating in the background after the user moves to another thread; its progress remains visible and cancellable.

The app-owned chat request contract, Gemini/provider boundary, editor context, structured rewrite suggestion schema, and safe anchored apply/reject workflow remain intact. Suggestions are re-derived only from the messages visible on the selected branch, so an inactive branch can never reintroduce stale editor changes.

## User Stories

1. As a writer, I want to open the Chat Panel and resume my locally stored conversations after a reload, so that my work remains available without a hosted chat account.
2. As a writer, I want chat history to be stored in IndexedDB, so that longer and branched conversations do not depend on localStorage limits.
3. As a writer, I want existing localStorage chat data to remain untouched, so that this refactoring does not silently migrate, modify, or remove my earlier history.
4. As a writer, I want a new conversation to be created by the standard assistant-ui thread flow, so that the first prompt does not need a bespoke overview-to-thread handoff.
5. As a writer, I want a helpful generated title for a new conversation, so that I can recognize it later without manually naming it.
6. As a writer, I want to create, open, rename, archive, restore, and permanently delete chat sessions through standard assistant-ui interactions, so that conversation management is predictable and accessible.
7. As a writer, I want archived sessions separated from my active sessions, so that I can declutter the current workspace without losing useful research.
8. As a writer, I want a deliberate confirmation before permanently deleting a session, so that a destructive action is not accidental.
9. As a writer, I want to switch to another session while one answer is still generating, so that I can continue other research without waiting.
10. As a writer, I want a generating session visibly marked in the thread list, so that I can see that work is progressing in the background.
11. As a writer, I want to cancel a response in the session where it runs, so that I can stop an unhelpful or expensive generation without affecting other sessions.
12. As a writer, I want a response that was already visible before going offline to remain readable, so that losing connectivity does not hide local work.
13. As a writer, I want sending to remain unavailable when the app cannot reach the assistant service or has no valid configuration, so that I receive a clear state instead of a failed request.
14. As a writer, I want to edit an earlier prompt, so that I can explore a better framing without recreating the full discussion.
15. As a writer, I want editing an earlier prompt to create a separate conversation branch, so that the original reasoning path remains available.
16. As a writer, I want to regenerate an assistant reply, so that I can compare alternatives without overwriting the previous result.
17. As a writer, I want a standard branch picker whenever alternatives exist, so that I can navigate them without losing context.
18. As a writer, I want the selected branch and its head to survive reloads, so that reopening the app restores the conversation I was actually following.
19. As a writer, I want user and assistant message actions such as copy, edit, and regenerate to have the standard availability and disabled behavior, so that interaction remains consistent across messages and stream states.
20. As a keyboard or assistive-technology user, I want standard semantic controls, labels, focus behavior, and disabled states for conversation actions, so that chat features remain operable without a mouse.
21. As a writer, I want Markdown replies to render through the assistant-ui standard renderer, so that tables, links, block quotes, code, and streamed content behave consistently.
22. As a writer, I want the existing Writing IDE appearance around the standard chat controls, so that the chat still feels integrated with the explorer and editor instead of becoming an unrelated widget.
23. As a writer, I want the composer to retain active document, checked sources, selected-text, and model context, so that every request preserves the Writing IDE's relevant semantic input.
24. As a writer, I want the model picker to keep selecting from the existing available model catalog, so that a runtime migration does not hard-code provider model identifiers in the UI.
25. As a writer, I want normal conversation, explicit suggestion requests, and Bubble Rewrite Requests to keep their established request semantics, so that a chat refactor does not change which text can be rewritten.
26. As a writer, I want structured rewrite suggestions to be derived only from the currently selected branch, so that suggestions from discarded alternatives cannot be offered for application.
27. As a writer, I want safely anchored Apply and Reject actions to behave as they do today, so that conversation branching never weakens editor safety.
28. As a writer, I want an assistant response with no rewrite suggestions to remain an ordinary chat answer, so that structured-output handling does not clutter normal discussion.
29. As a writer, I want the chat to use current, compatible Vercel AI SDK and assistant-ui packages, so that the feature is built on supported runtime APIs rather than legacy compatibility paths.
30. As a developer, I want provider-specific request and response concerns to stay behind the existing server boundary, so that replacing or extending a model provider does not leak into persisted chat state or UI components.
31. As a developer, I want the assistant-ui documentation to be the primary source for runtime, adapter, primitive, action, thread, and Markdown behavior, so that custom logic is introduced only where the Writing IDE has an actual domain requirement.
32. As a developer, I want an explicit local-first persistence boundary, so that future synchronization or account-backed storage can replace the adapter without making the Chat Panel own data storage again.

## Implementation Decisions

- Upgrade the mutually compatible chat dependency family together: the current AI SDK major, its React hook package, the current assistant-ui AI SDK integration package, assistant-ui React, and the matching provider package. Resolve versions from their official compatibility guidance rather than mixing major lines or preserving the legacy AI SDK 6 integration.
- Keep the application-owned HTTP request contract and server-side provider seam defined by ADR 0002. The package upgrade may update its internal AI SDK implementation, but must not expose provider-native request fields to the browser or persistence layer.
- Use the documented high-level assistant-ui AI SDK runtime path as the per-thread conversation runtime. Do not retain a second application-level `useChat` state consumer merely to orchestrate messages, active threads, or sends in the App component.
- Use assistant-ui's documented multi-thread runtime and persistence adapter contracts. The thread-list adapter owns list, initialization, rename, archive, unarchive, delete, custom metadata, and generated titles; the history adapter owns message graph load, append, update, delete, and AI SDK message-format conversion.
- Back those adapters with a dedicated, versioned browser IndexedDB database for global chat data. Thread records and message repository records must be stored transactionally enough that a completed history write and its selected head cannot leave an invalid visible branch.
- Persist each message with its stable message identity, parent identity, serialized AI SDK message content, and any runtime data required by assistant-ui's supported repository format. Persist the selected head for each thread so the visible branch can be reconstructed exactly.
- Do not read, migrate, rewrite, or delete legacy chat localStorage values. The new IndexedDB repository begins empty; legacy data is intentionally outside the new feature's behavior.
- Retire the active conversation state, message replacement lifecycle, title derivation, streaming-switch guard, and overview-send handoff from the App component once the assistant-ui runtime owns those responsibilities. Remove the old localStorage chat store rather than retaining it as an alternate runtime path.
- Allow started threads to remain mounted or otherwise supported by the documented assistant-ui background-thread mechanism so a user may navigate away while a response continues. Each thread's run state, abort action, and persistence writes must remain isolated from every other thread.
- Implement title generation with the documented assistant-ui title-generation adapter flow, using the existing server/provider policy and selected model context. It must be abort/error-tolerant and must not make an ungenerated title prevent a usable thread.
- Compose documented assistant-ui thread list, thread list item, thread, message, message part, composer, action bar, branch picker, copy, edit, reload, and cancel primitives. Preserve only Writing IDE-specific layout and context slots around them.
- Replace the custom Markdown renderer with the assistant-ui standard Markdown rendering path. Adapt existing CSS to the official component structure rather than recreating Markdown behavior in a custom renderer.
- Use standard assistant-ui archive, restore, rename, deletion, action availability, and accessibility behavior. A minimal app presentation wrapper is permitted only to preserve the established IDE chrome or the existing explicit destructive-action confirmation.
- Keep generic Composer file attachments out of scope. Do not add uploads, MIME validation, remote storage, or attachment context to the chat request in this refactor; retain only existing active-file, checked-source, and selected-text context.
- Continue to render the existing model picker and IDE context chips in the composer as application-specific slots. They feed the existing app-owned request body at send time through the supported assistant-ui transport extension point.
- Keep structured rewrite suggestions as application domain data in AI SDK UI message parts. When a thread/branch changes, derive suggestion state from the currently visible branch only; retain the safe matcher and editor-side application rules from ADR 0003.
- Preserve offline behavior: IndexedDB-backed history remains available without network access, while new sends, title generation, and model discovery follow the established assistant-capability gate.
- Preserve the current responsive panel behavior and settings access. Refactoring to primitives must not remove collapse behavior, narrow composer affordances, notices, or context/status visibility.
- Treat official assistant-ui documentation for the AI SDK runtime, thread management, custom persistence adapters, primitives, actions, branch behavior, and Markdown as the implementation authority. Use Vercel AI SDK documentation as the authority for current package migrations, message-stream responses, and transport behavior. Introduce custom state or interactions only when these documented APIs cannot express a Writing IDE domain requirement.

## Testing Decisions

- Use the existing application-level chat integration as the primary behavioral seam. Tests should observe rendered conversations, session navigation, messaging, model/context forwarding, suggestion outcomes, and persistence restoration rather than asserting private runtime objects or state-field layout.
- Replace localStorage-oriented thread persistence tests with IndexedDB adapter contract tests. Cover empty initialization, create/list/rename/archive/unarchive/delete, history load/append/update/delete, generated-title lifecycle, parent links, selected heads, and malformed or unavailable storage behavior.
- Add integration coverage for an initially empty IndexedDB repository, browser reload restoration, active session selection, archive views, deletion confirmation, and the explicit non-migration of legacy localStorage thread data.
- Add high-level behavior tests for historic-prompt editing, assistant regeneration, branch creation, branch navigation, and reload restoration of the selected branch. Assert the visible transcript and user-facing branch controls, not implementation-specific repository serialization.
- Add integration coverage for background runs: switching away while streaming, visible generating indication, independent completion/persistence, cancelling the correct run, and no cross-thread message or error leakage.
- Extend existing Chat Panel tests for assistant-ui-standard action bars, copy/edit/reload/cancel availability, accessible names, keyboard focus, disabled states, branch picker behavior, archive/restore/delete actions, and standard Markdown output.
- Extend existing chat-runtime and chat-server tests for the AI SDK 7 transport and UI message stream contract, request-body enrichment at send time, cancellation propagation, title generation, ordinary chat replies, and structured suggestion streams.
- Extend application suggestion-persistence tests so branch switches restore suggestions only from the selected visible history. Include an alternate branch containing suggestions and verify that its suggestions cannot be applied while another branch is selected.
- Retain and run the existing editor suggestion and matcher tests as regression coverage for safe anchors, stale state, apply/reject behavior, and document ownership.
- Verify no regressions in offline capability: saved chats remain readable, composer/send is appropriately unavailable offline, and no runtime path adds a CDN, server persistence requirement, or attachment upload dependency.
- Verify accessibility and responsive behavior manually and with automated assertions where practical: action labels, live status messages, focus recovery after navigation, narrow composer layout, thread list operation, and code/table rendering within the existing panel width range.
- Require the relevant focused test suites plus the full app test suite, TypeScript checking, linting, production build, and dependency audit to pass before the refactor is accepted.

## Out of Scope

- Migration, cleanup, recovery, export, or import of chat history currently stored in localStorage.
- Generic Composer file attachments, uploads, MIME handling, cloud file storage, and provider-specific multimodal attachment flows.
- Account authentication, synchronization across devices, AssistantCloud adoption, a hosted database, collaborative chat, or server-side chat-history persistence.
- Changing the app-owned chat request contract's domain semantics, Gemini-first provider policy, model-catalog policy, or Bubble Rewrite Request architecture.
- Changing the structured rewrite suggestion schema, anchored matcher policy, or editor Apply/Reject safety model.
- Search, full-text indexing, tagging, sharing, or analytics for chat sessions.
- New prompt libraries, quick actions, speech, dictation, message feedback, or follow-up suggestion chips.
- Redesigning the overall IDE shell, editor, explorer, workspace persistence, or non-chat settings workflows.

## Further Notes

- This is a foundational refactor and should be delivered through independently testable vertical slices: dependency/server compatibility, IndexedDB adapters and thread runtime, standard transcript/composer/actions, branching and suggestions, then archive/title/background-run polish. Each slice must preserve the assistant-ui-first principle rather than reintroducing temporary application orchestration.
- The established document persistence decision remains unchanged: document records and browser file handles remain governed by the existing IndexedDB workspace authority. Chat uses its own global local-first repository because chat sessions are not document identities.
- The relevant primary references are assistant-ui's [AI SDK runtime guide](https://www.assistant-ui.com/docs/runtimes/ai-sdk/overview), [AI SDK v7 guide](https://www.assistant-ui.com/docs/runtimes/ai-sdk/v7), [threads guide](https://www.assistant-ui.com/docs/runtimes/concepts/threads), [custom persistence guide](https://www.assistant-ui.com/docs/integrations/persistence/custom-adapter), and [persistence adapter reference](https://www.assistant-ui.com/docs/api-reference/adapters/persistence), plus the [Vercel AI SDK documentation](https://ai-sdk.dev/docs).
- assistant-ui documentation evolves with the packages. Implementers must verify the exact current APIs against those primary documents at the time of each slice instead of copying the former AI SDK 6 adapter shape.
