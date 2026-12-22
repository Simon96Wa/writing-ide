export type WorkspaceMode = 'real' | 'sample'

export type WorkspaceCapabilities = {
  readOnly: boolean
  canCreate: boolean
  canRename: boolean
  canMove: boolean
  canDelete: boolean
  canRefresh: boolean
  canSave: boolean
}

export const SAMPLE_WORKSPACE_READ_ONLY_MESSAGE =
  'Example project is read-only. Open a Directory to make changes on your files.'

export const SAMPLE_WORKSPACE_SAVE_MESSAGE =
  'Example project is read-only. Open a Directory to save changes.'

const REAL_WORKSPACE_CAPABILITIES: WorkspaceCapabilities = {
  readOnly: false,
  canCreate: true,
  canRename: true,
  canMove: true,
  canDelete: true,
  canRefresh: true,
  canSave: true,
}

const SAMPLE_WORKSPACE_CAPABILITIES: WorkspaceCapabilities = {
  readOnly: true,
  canCreate: false,
  canRename: false,
  canMove: false,
  canDelete: false,
  canRefresh: false,
  canSave: false,
}

export const getWorkspaceCapabilities = (
  workspaceMode: WorkspaceMode,
): WorkspaceCapabilities =>
  workspaceMode === 'sample'
    ? SAMPLE_WORKSPACE_CAPABILITIES
    : REAL_WORKSPACE_CAPABILITIES
