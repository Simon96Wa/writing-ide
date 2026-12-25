## Parent

- [Split-View Workspace PRD](../backlog/split-view-workspace/PRD.md), especially stories 1–7, 11–15, 17, 28, 45–46, 50 and 52.

## Type

AFK

## What to build

Let a writer open two different Documents, PDFs or existing virtual views side by side in independently tabbed, horizontally resizable groups while retaining the separate collapsible Explorer and the existing Chat experience. Provide a tab-menu action to create a second group or move a tab to the other group, including keyboard access. Restore the arrangement after restart and preserve existing document identity and editing behavior. This is a usable document split before Chat becomes a tab.

## Acceptance criteria

- [x] Two groups can each show an active view; a group can contain multiple tabs, and a writer can create a split and move tabs through accessible tab-menu actions. No more than two content groups exist.
- [x] Explorer remains separately collapsible; the group separator supports pointer and keyboard resizing. A group disappears when its last tab is moved or closed, with focus transferred to an available target.
- [x] New Documents and PDFs open on the left by default. Opening an already open Document focuses its existing tab, including when it is in the other group; do not create duplicate Document views.
- [x] Persist and restore group membership, active tabs and layout; migrate existing single-list tabs and layout intent, and recover gracefully from inaccessible files without losing other valid entries. Preserve existing workspace modes and reset behavior.
- [x] Moving, hiding, restoring or closing tabs retains the existing dirty-document, save, close-confirmation, source navigation and PDF annotation behavior. Existing Chat remains usable during this intermediate slice.
- [x] Extend existing app/layout tests with focused user-visible coverage, including two Documents, keyboard group actions, restore and a dirty Document or PDF. Remove superseded fixed single-group logic and obsolete coverage as applicable.

## Offline behavior

- [x] Group, tab, resize and restore actions work locally without a server; file access retains existing capability and permission handling.
- [x] No layout action silently requests the network or caches workspace content. Existing connectivity/capabilities rules remain authoritative for Chat and other server-dependent actions.
- [x] Cover the new local split and restoration while offline and verify existing reconnect/server-unavailable behavior remains intact at the relevant existing seam.

## Existing capabilities

- Inspected libraries and project abstractions: `react-resizable-panels` 4.11.0 provides horizontal groups, accessible separators and completed-layout callbacks; Tiptap 3.31.3 and PDF.js 6.3.289 own the existing document views. ADR 0013 keeps PDF.js as the sole PDF document layer.
- Reusable APIs, components, or utilities: the workspace panel controller, layout persistence, EditorPanel tabs, document identity and save/close flow, PDF viewer and existing app layout tests.
- Custom logic is necessary because the resize library does not own Writingi's tab-group membership, active-document routing, restoration and responsive policy. Extend existing seams; do not introduce a second document model, PDF render or save path.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: high

## Blocked by

None - can start immediately.

## Implementation notes

- The existing `EditorPanel` owns group membership and retains all document and PDF views in one keyed stack. Split positioning changes without remounting views, preserving the existing PDF.js document and serializer lifetime. The shared active tab remains the target for document actions; focusing or clicking a view updates that target.
- The tab context menu moves a tab between groups and pins moved previews so opening another preview cannot silently replace a tab in the other group. The existing resizable-panels separator supplies keyboard and pointer resizing; completed widths and group selection are stored locally.
- Real-workspace group state is restored after document IDs resolve, invalid entries are discarded, and the sample workspace remains separate. Workspace reset restores the default split width. Existing single-list storage naturally starts with one group.
- Changed: `App.tsx`, `components/EditorPanel.tsx`, `styles/editor.css`, `types/layout.ts`, and the existing App and EditorPanel tests. Coverage includes keyboard splitting and focus, a dirty view surviving movement, offline restore with an inaccessible file, identity migration and workspace switching.

## Labels

- needs-triage
- layout
- accessibility
