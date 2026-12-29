import type { DirectoryNode, FileNode } from '../types/file-system'
import type { WorkspaceFileAccess, WorkspaceSnapshot } from '../utils/file-access'
import acknowledgmentsContent from '../../../ACKNOWLEDGMENTS.md?raw'
import gettingStartedContent from '../../../GETTING_STARTED.md?raw'

const SAMPLE_ROOT_ID = 'sample://workspace'
const SAMPLE_ROOT_NAME = 'Example Project'
export const GETTING_STARTED_ID = 'sample://workspace/GettingStarted.md'
const ACKNOWLEDGEMENTS_ID = 'sample://workspace/ACKNOWLEDGEMENTS.md'

const SAMPLE_FILES = new Map<string, { name: string; content: string }>([
  [
    GETTING_STARTED_ID,
    {
      name: 'GettingStarted.md',
      content: gettingStartedContent,
    },
  ],
  [
    ACKNOWLEDGEMENTS_ID,
    {
      name: 'ACKNOWLEDGEMENTS.md',
      content: acknowledgmentsContent,
    },
  ],
])

const SAMPLE_TREE: DirectoryNode = {
  id: SAMPLE_ROOT_ID,
  name: SAMPLE_ROOT_NAME,
  kind: 'directory',
  children: [
    {
      id: GETTING_STARTED_ID,
      name: 'GettingStarted.md',
      kind: 'file',
    },
    {
      id: ACKNOWLEDGEMENTS_ID,
      name: 'ACKNOWLEDGEMENTS.md',
      kind: 'file',
    },
  ],
}

const cloneTree = (): DirectoryNode =>
  JSON.parse(JSON.stringify(SAMPLE_TREE)) as DirectoryNode

export const createSampleWorkspaceSnapshot = (): WorkspaceSnapshot => ({
  directoryName: SAMPLE_ROOT_NAME,
  tree: cloneTree(),
})

const unsupportedMutation = (): never => {
  throw new Error('Sample workspace is read-only.')
}

export class SampleWorkspaceFileAccess implements WorkspaceFileAccess {
  async pickWorkspace(): Promise<WorkspaceSnapshot> {
    return createSampleWorkspaceSnapshot()
  }

  async restoreWorkspace(): Promise<WorkspaceSnapshot | null> {
    return createSampleWorkspaceSnapshot()
  }

  async buildTree(): Promise<DirectoryNode> {
    return cloneTree()
  }

  async readFile(fileId: string): Promise<string> {
    const file = SAMPLE_FILES.get(fileId)
    if (!file) {
      throw new Error(`Sample file not found: ${fileId}`)
    }

    return file.content
  }

  async resolveDocument(fileId: string): Promise<FileNode> {
    const file = SAMPLE_FILES.get(fileId)
    if (!file) {
      throw new Error(`Sample file not found: ${fileId}`)
    }
    return { id: fileId, name: file.name, kind: 'file' }
  }

  async resolveDocumentId(reference: string): Promise<string> {
    return reference
  }

  readBinaryFile = undefined
  writeBinaryFile = undefined

  async writeFile(_fileId: string, _content: string): Promise<void> {
    unsupportedMutation()
  }

  async createFile(_parentId: string, _name: string): Promise<FileNode> {
    return unsupportedMutation()
  }

  async createFolder(_parentId: string, _name: string): Promise<DirectoryNode> {
    return unsupportedMutation()
  }

  async renameFile(_fileId: string, _newName: string): Promise<FileNode> {
    return unsupportedMutation()
  }

  async renameFolder(_folderId: string, _newName: string): Promise<DirectoryNode> {
    return unsupportedMutation()
  }

  async moveFile(_fileId: string, _targetParentId: string): Promise<FileNode> {
    return unsupportedMutation()
  }

  async moveFolder(_folderId: string, _targetParentId: string): Promise<DirectoryNode> {
    return unsupportedMutation()
  }

  async deleteFile(_fileId: string): Promise<void> {
    unsupportedMutation()
  }

  async deleteFolder(_folderId: string): Promise<void> {
    unsupportedMutation()
  }

  hasNode(nodeId: string): boolean {
    return nodeId === SAMPLE_ROOT_ID || SAMPLE_FILES.has(nodeId)
  }
}

export const sampleWorkspaceFileAccess = new SampleWorkspaceFileAccess()
