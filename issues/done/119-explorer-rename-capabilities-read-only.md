# Explorer: Rename-Capabilities für Read-only und Root deklarativ absichern

Labels: needs-triage

## What to build

Express Explorer rename permissions through React Complex Tree capabilities before an inline rename can start. In a read-only sample workspace, `F2` must not enter RCT's rename mode. The tree-item adapter must also make explicit which special entries may be renamed, including the temporary create placeholder and the visible workspace root according to a deliberate product policy.

The Workspace/File Access layer remains the final authority and continues to validate all rename attempts.

## Audit reference

- [ADR 0004: React Complex Tree for Explorer interaction](../../docs/adr/0004-react-complex-tree-for-explorer-interaction.md)
- Finding A1: RCT rename is enabled by default although `workspaceCapabilities.canRename` can be false.

## Acceptance criteria

- [x] `ControlledTreeEnvironment` receives `canRename={workspaceCapabilities.canRename}` or an equivalent declarative RCT policy.
- [x] The sample workspace cannot enter inline rename via `F2`, context menu, or another RCT rename trigger.
- [x] The tree-item adapter declares any item-specific rename exclusions with `TreeItem.canRename`.
- [x] The visible workspace root's rename policy is explicit and tested; if root rename is disallowed, RCT blocks it before the handler runs.
- [x] The temporary create placeholder remains renameable only while its create flow is active and writable.
- [x] Existing server/workspace capability checks remain in place as defense in depth.
- [x] Tests cover keyboard rename in a real workspace, keyboard rename rejection in a sample workspace, and the chosen root policy.

## Blocked by

None - can start immediately.

## Verification note

In a writable workspace, selecting a regular file and pressing `F2` intentionally starts inline rename.
