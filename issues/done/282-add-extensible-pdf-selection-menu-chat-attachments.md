# Add PDF Text Selection Attachments through an Extensible Selection Menu

## Type

AFK

## What to build

Add the global AI Features control to the PDF header and expose an extensible PDF Selection Menu next to valid text selected in the active PDF reader. Its first action is only `Add to chat`, which freezes the exact selected text as a PDF Text Selection Attachment, opens the Chat panel when necessary, and focuses the Composer. Establish the menu as a reusable selection-scoped action surface so later PDF actions can be added without replacing its selection capture, positioning, dismissal, permission, or accessibility lifecycle.

Keep the feature entirely above the established PDF.js document boundary. PDF.js continues to own page rendering, the selectable text layer, virtualization, permissions, zoom, annotations, serialization, and saving; the application owns only validation of the live browser selection, ephemeral menu state, and the immutable chat attachment snapshot.

## Acceptance criteria

- [x] The active PDF header exposes the same global, persisted AI Features switch and interaction semantics as the text-editor header, without adding PDF-specific toggle state or reloading the PDF viewer when the setting changes.
- [x] With AI Features enabled, a non-empty browser selection whose anchor and focus both belong to the active reader's PDF.js text layer opens a context-near PDF Selection Menu; selections outside that reader, collapsed selections, and image-only PDFs do not.
- [x] The PDF Selection Menu is an extensible action container with accessible toolbar semantics and an action model that can accept later selection-scoped commands; this issue registers only `Add to chat` and does not add speculative actions, command implementations, model selection, or rewrite behavior.
- [x] `Add to chat` freezes the captured text, PDF Document identity, and name as a distinct immutable `pdf-selection` attachment, opens the Chat panel when hidden, focuses the Composer, and uses the existing assistant-ui external-attachment lifecycle and attachment character budget.
- [x] PDF Text Selection Attachments render like text-selection attachments in the Composer and persisted messages, retain their complete-text tooltip/accessible description, and remain valid after the browser selection, PDF tab, or source page surface disappears.
- [x] A PDF Text Selection Attachment is context-only: it is not a PDF Highlight, does not synchronize with Highlight Context Selection, is never selected as a rewrite target, and does not dirty, mutate, serialize, or save the PDF.
- [x] The action respects PDF.js copy permission. A modification-restricted or workspace-read-only PDF may still add selectable text to chat when copying is permitted, while a PDF without copy permission cannot use the action.
- [x] The menu preserves the existing Bubble Menu visual language while using a PDF-independent, shared popover/positioning boundary rather than registering Tiptap's ProseMirror BubbleMenu against the PDF viewer.
- [x] Menu state is discarded when the selection collapses or leaves the active reader, AI Features are disabled, the tab deactivates, the PDF is replaced, or selection geometry becomes stale through reader scrolling, resize, zoom, rotation, page rerendering, or virtualization.
- [x] Pointer interaction with a menu action does not clear the selection before its captured text is used; keyboard users can reach and activate the action, and Escape dismisses the menu without changing the PDF.
- [x] The existing PDF load, initial-fit, render, find, navigation, annotation, Highlight List, rotation, mutation, serialization, save, and error paths remain unchanged.
- [x] Focused coverage proves valid and invalid PDF selection gating, exact snapshot creation, copy-permission behavior, menu dismissal on stale geometry and tab/toggle changes, Chat handoff, persisted attachment rendering, and exclusion from rewrite targeting without retesting PDF.js text-layer internals.

## Offline behavior

- [x] Selection capture, menu positioning, attachment creation, Composer handoff, removal, and persisted-message rendering work locally without network connectivity or a server.
- [x] `Add to chat` itself makes no model request; later submission continues to use the central `connectivity/capabilities` boundary.
- [x] Offline mode triggers no silent request and creates no PDF sidecar, annotation, workspace record, or cache beyond the existing explicit chat-message persistence after send.
- [x] Offline and unavailable-assistant coverage confirms that an already enabled menu can add the local attachment without invoking a provider.

## Existing capabilities

- Inspected libraries and project abstractions: installed `pdfjs-dist` 6.3.289 already renders the selectable `TextLayerBuilder`, exposes document permissions, and owns viewer lifecycle; the browser Selection and Range APIs expose selected text and viewport geometry; Tiptap's BubbleMenu supports virtual positioning but remains a ProseMirror plugin; assistant-ui accepts complete external `CreateAttachment` descriptors.
- Reusable APIs, components, or utilities: `PdfViewerTab` and its existing stale-geometry guards, the historical reader-scoped selection validation removed with transient chat context, the shared `FloatingPopover` positioning boundary, the editor AI Features switch and Bubble Menu visual language, `createEditorSelectionAttachment`, the global pending-attachment manifest, Chat-panel focus/open coordination, and assistant-ui Composer/message attachment primitives.
- Custom logic is necessary because PDF.js intentionally owns selection rendering but exposes no application-level selected-text command surface, Tiptap's BubbleMenu requires an editor instance, and the existing attachment union distinguishes editor selections and saved PDF Highlights but has no context-only PDF text-selection snapshot.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: high

## Blocked by

None - can start immediately.

## Labels

- needs-triage
- pdf
- chat
- attachments
- ux

## Implementation summary

- Reused one shared `AiFeaturesToggle` in the editor and PDF toolbars so the PDF view consumes the existing persisted application setting without introducing viewer-local state.
- Extended the shared floating-popover boundary to accept immutable viewport geometry, then added a PDF selection action model whose first registered command is `Add to chat`.
- Validated live browser selections against the active PDF.js text layer and copy permission, captured their exact text and range geometry, and discarded the ephemeral menu whenever that geometry becomes stale.
- Added immutable `pdf-selection` snapshots to the existing Writingi attachment manifest and assistant-ui rendering path while deliberately excluding them from rewrite targeting and all PDF mutation/save flows.
- Added focused viewer, permission, attachment, Chat rendering, and App handoff coverage, including offline behavior and persisted rendering after the source surface disappears.

## Key decisions

- PDF.js remains the owner of rendering, text layers, permissions, virtualization, annotations, serialization, and saving; the application stores only an ephemeral browser-selection snapshot until the action is invoked.
- The PDF menu uses the existing framework-independent `FloatingPopover` and the editor Bubble Menu visual classes, not Tiptap's ProseMirror-specific BubbleMenu.
- Menu commands are represented as an action list so later selection-scoped PDF features can be registered without duplicating capture, positioning, dismissal, permission, or accessibility behavior.
- The attachment is context-only immutable text. It shares the selected-text presentation and generic attachment budget/lifecycle but is neither a saved Highlight nor a rewrite target.

## Files changed

- `app/src/components/AiFeaturesToggle.tsx`, `EditorPanel.tsx`, `PdfViewerTab.tsx`, and `FloatingPopover.tsx` for the shared switch, selection lifecycle, extensible menu, and virtual-anchor positioning.
- `app/src/utils/pdf-permissions.ts` and `app/src/utils/chat-attachments.ts` for copy gating and the immutable `pdf-selection` source.
- `app/src/App.tsx` and `app/src/components/ChatPanel.tsx` for pending-manifest handoff, Chat reveal/focus, and pending/persisted presentation.
- Focused tests in `PdfViewerTab.test.tsx`, `pdf-permissions.test.ts`, `chat-attachments.test.ts`, `App.test.tsx`, and `ChatPanel.test.tsx`.
- Kept the full-suite integration mock and narrow pre-existing timer/tree test typings aligned with their production interfaces so the repository feedback loop remains green.

## Verification

- `npm.cmd test -- --run src/components/PdfViewerTab.test.tsx` - 1 file and 78 tests passed.
- `npm.cmd test -- --run src/utils/chat-attachments.test.ts src/utils/pdf-permissions.test.ts` - 2 files and 17 tests passed.
- `npm.cmd test -- --run src/__tests__/ChatPanel.test.tsx src/__tests__/App.test.tsx` - 2 files and 67 tests passed.
- `npm.cmd test -- --run` - 51 files and 607 tests passed.
- `npm.cmd run typecheck` - passed.
- `npm.cmd run lint` - passed with 0 errors and 73 warnings, within the repository's configured allowance.
- `npm.cmd run build` - passed; Vite reported only its existing chunk-size advisory.

## Blockers or next iteration

- None.
