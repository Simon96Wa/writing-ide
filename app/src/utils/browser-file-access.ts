import {
  clearStoredDirectoryHandle,
  getStoredDocumentRecords,
  getStoredDirectoryHandle,
  getStoredDirectoryHandles,
  getStoredFileEntryHandles,
  getStoredFavoriteHandles,
  storeDirectoryHandles,
  storeDocumentRecords,
  type StoredDirectoryHandle,
  type StoredDocumentRecord,
} from '../workspace-db'
import { buildDirectoryTree, DIRECTORY_SCAN_CONCURRENCY, mapWithConcurrency } from './file-tree'
import {
  ExplorerEntryUnavailableError,
  WorkspaceAccessAbortedError,
  WorkspaceAccessUnsupportedError,
  FavoriteUnavailableError,
  type WorkspaceFileAccess,
  type ExplorerRefreshSnapshot,
  type FileEntrySnapshot,
  type FavoriteFile,
  type WorkspaceSnapshot,
} from './file-access'
import type { DirectoryNode, FileNode } from '../types/file-system'
import { isDirectoryNode } from '../types/file-system'
import { isSupportedFile } from './constants'

type BrowserWorkspaceState = WorkspaceSnapshot & {
  directoryHandle: FileSystemDirectoryHandle
  fileHandles: Map<string, FileSystemFileHandle>
  nodeIds: Set<string>
}

type DocumentState = StoredDocumentRecord

const isAbortError = (error: unknown): boolean =>
  error instanceof DOMException && error.name === 'AbortError'

const isMissingEntryLookupError = (error: unknown): boolean => {
  if (error instanceof DOMException) {
    return error.name === 'NotFoundError' || error.name === 'TypeMismatchError'
  }

  return error instanceof Error && error.message.startsWith('Missing ')
}

function toFileSystemWritableBytes(bytes: Uint8Array) {
  return bytes.buffer instanceof ArrayBuffer
    ? new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    : new Uint8Array(bytes)
}

export class BrowserWorkspaceFileAccess implements WorkspaceFileAccess {
  private state: BrowserWorkspaceState | null = null
  private states = new Map<string, BrowserWorkspaceState>()
  private documents = new Map<string, DocumentState>()
  private didRestoreDocuments = false
  private documentRestoreInFlight: Promise<void> | null = null
  private fallbackDocumentSequence = 0
  private documentMutationQueue: Promise<void> = Promise.resolve()

  async pickWorkspace(): Promise<WorkspaceSnapshot> {
    const picker = window.showDirectoryPicker?.bind(window)
    if (!picker) {
      throw new WorkspaceAccessUnsupportedError()
    }

    try {
      const handle = await picker()
      this.states.clear()
      const snapshot = await this.setWorkspaceFromHandle(handle)
      this.persistOpenDirectoryHandles()
      return snapshot
    } catch (error) {
      if (isAbortError(error)) {
        throw new WorkspaceAccessAbortedError()
      }
      throw error
    }
  }

  async pickAdditionalWorkspace(): Promise<WorkspaceSnapshot> {
    const picker = window.showDirectoryPicker?.bind(window)
    if (!picker) {
      throw new WorkspaceAccessUnsupportedError()
    }

    try {
      const handle = await picker()
      const existing = await this.findExistingDirectoryState(handle)
      if (existing) {
        return { directoryName: existing.directoryName, tree: existing.tree }
      }
      const snapshot = await this.setWorkspaceFromHandle(handle)
      this.persistOpenDirectoryHandles()
      return snapshot
    } catch (error) {
      if (isAbortError(error)) {
        throw new WorkspaceAccessAbortedError()
      }
      throw error
    }
  }

  async pickFile(): Promise<FileEntrySnapshot> {
    const picker = window.showOpenFilePicker?.bind(window)
    if (!picker) {
      throw new WorkspaceAccessUnsupportedError()
    }

    try {
      const [handle] = await picker({
        multiple: false,
        types: [{
          description: 'Writing documents',
          accept: {
            'text/plain': ['.md', '.txt'],
            'application/pdf': ['.pdf'],
          },
        }],
      })
      if (!handle) {
        throw new Error('No file was selected.')
      }
      return this.openFileHandle(handle)
    } catch (error) {
      if (isAbortError(error)) {
        throw new WorkspaceAccessAbortedError()
      }
      throw error
    }
  }

  async openFileHandle(handle: FileSystemFileHandle): Promise<FileEntrySnapshot> {
    if (!isSupportedFile(handle.name)) {
      throw new Error('Only Markdown, text, and PDF files can be opened.')
    }

    await this.restoreDocuments()
    const directoryId = await this.findDirectoryFileId(handle)
    const document = await this.runDocumentMutation(
      () => this.ensureDocument(handle, directoryId ? [directoryId] : []),
    )
    if (directoryId) {
      await this.assignDocumentIdToDirectoryFile(directoryId, document.id)
    }

    // Preserve the existing Explorer duplicate behavior for a Directory row;
    // its editor tab still uses the canonical Document id.
    if (directoryId && !document.isFileEntry) {
      return {
        file: { id: document.id, name: document.name, kind: 'file', documentId: document.id },
        isExisting: true,
      }
    }

    if (document.isFileEntry) {
      return {
        file: { id: document.id, name: document.name, kind: 'file', documentId: document.id },
        isExisting: true,
      }
    }

    await this.runDocumentMutation(async () => {
      const currentDocument = this.documents.get(document.id) ?? document
      const nextDocuments = new Map(this.documents)
      nextDocuments.set(currentDocument.id, { ...currentDocument, isFileEntry: true })
      await this.commitDocuments(nextDocuments)
    })
    return {
      file: { id: document.id, name: document.name, kind: 'file', documentId: document.id },
      isExisting: false,
    }
  }

  async restoreWorkspace(): Promise<WorkspaceSnapshot | null> {
    const handle = await getStoredDirectoryHandle()
    if (!handle) {
      this.state = null
      return null
    }

    if (!await this.canReadDirectory(handle)) {
      this.state = null
      return null
    }

    const snapshot = await this.setWorkspaceFromHandle(handle)
    await storeDirectoryHandles([{ id: snapshot.tree.id, handle }])
    await clearStoredDirectoryHandle()
    return snapshot
  }

  async restoreWorkspaces(): Promise<{ workspaces: WorkspaceSnapshot[] }> {
    const handles = await getStoredDirectoryHandles()
    this.states.clear()
    this.state = null
    const restoredStates = (await mapWithConcurrency(
      handles,
      DIRECTORY_SCAN_CONCURRENCY,
      async ({ id, handle }) => {
        if (!await this.canReadDirectory(handle)) return null
        try {
          return await this.createWorkspaceState(handle, id || this.createDirectoryEntryId(handle.name))
        } catch {
          // A deleted, malformed, or otherwise unavailable persisted entry
          // must not prevent the remaining Explorer Entries from restoring.
          return null
        }
      },
    )).filter((state): state is BrowserWorkspaceState => state !== null)

    restoredStates.forEach((state) => this.states.set(state.tree.id, state))
    this.state = restoredStates[0] ?? null
    await Promise.all(restoredStates.map((state) => this.assignDocumentIdsToDirectoryFiles(state)))

    return {
      workspaces: restoredStates.map(({ directoryName, tree }) => ({ directoryName, tree })),
    }
  }

  async refreshWorkspaces(): Promise<{ workspaces: WorkspaceSnapshot[] }> {
    const activeDirectoryId = this.state?.tree.id ?? null
    const refreshedStates = (await Promise.all(Array.from(this.states.values()).map(async (state) => {
      try {
        const { tree, fileHandles, nodeIds } = await buildDirectoryTree(
          state.directoryHandle,
          state.tree.id,
        )
        return { ...state, tree, fileHandles, nodeIds }
      } catch (error) {
        if (isMissingEntryLookupError(error)) {
          return null
        }
        throw error
      }
    }))).filter((state): state is BrowserWorkspaceState => state !== null)
    const nextStates = new Map(refreshedStates.map((state) => [state.tree.id, state]))
    this.states = nextStates
    this.state = (activeDirectoryId ? nextStates.get(activeDirectoryId) : null)
      ?? refreshedStates[0]
      ?? null
    await Promise.all(refreshedStates.map((state) => this.assignDocumentIdsToDirectoryFiles(state)))
    this.persistOpenDirectoryHandles()

    return {
      workspaces: refreshedStates.map(({ directoryName, tree }) => ({ directoryName, tree })),
    }
  }

  async refreshExplorerEntries(): Promise<ExplorerRefreshSnapshot> {
    // Document mutations share one persisted collection; serializing this
    // refresh prevents two stale snapshots from overwriting each other.
    const workspaces = await this.refreshWorkspaces()
    const fileEntries = await this.refreshFileEntries()
    const favorites = await this.refreshFavorites()

    return { ...workspaces, fileEntries, favorites }
  }

  async removeWorkspace(rootId: string): Promise<void> {
    this.states.delete(rootId)
    if (this.state?.tree.id === rootId) {
      this.state = this.states.values().next().value ?? null
    }
    this.persistOpenDirectoryHandles()
  }

  async restoreFileEntries(): Promise<FileNode[]> {
    await this.restoreDocuments()
    const files: FileNode[] = []

    for (const document of this.documents.values()) {
      if (document.isFileEntry && await this.canRestoreDocument(document)) {
        files.push({
          id: document.id,
          name: document.name,
          kind: 'file',
          documentId: document.id,
        })
      }
    }
    return files
  }

  async removeFileEntry(fileId: string): Promise<void> {
    await this.restoreDocuments()
    const document = this.documents.get(fileId)
    if (!document || !document.isFileEntry) return

    const nextDocuments = new Map(this.documents)
    if (document.favoriteOrder === null) {
      nextDocuments.delete(document.id)
    } else {
      nextDocuments.set(document.id, { ...document, isFileEntry: false })
    }
    await this.commitDocuments(nextDocuments)
  }

  async addFavorite(fileId: string): Promise<FavoriteFile> {
    const document = await this.resolveDocumentForReference(fileId)
    if (!isSupportedFile(document.name)) {
      throw new Error('Only Markdown, text, and PDF files can be added to Favorites.')
    }
    if (document.favoriteOrder === null) {
      const nextDocuments = new Map(this.documents)
      nextDocuments.set(document.id, {
        ...document,
        favoriteOrder: this.nextFavoriteOrder(),
      })
      await this.commitDocuments(nextDocuments)
    }
    return { id: document.id, name: document.name, kind: 'file', documentId: document.id }
  }

  async removeFavorite(fileId: string): Promise<void> {
    await this.restoreDocuments()
    const document = this.documents.get(fileId) ?? await this.findDocumentByReference(fileId)
    if (!document || document.favoriteOrder === null) return

    const nextDocuments = new Map(this.documents)
    if (document.isFileEntry || await this.findDirectoryFileId(document.handle)) {
      nextDocuments.set(document.id, { ...document, favoriteOrder: null })
    } else {
      nextDocuments.delete(document.id)
    }
    await this.commitDocuments(nextDocuments)
  }

  async restoreFavorites(): Promise<FavoriteFile[]> {
    await this.restoreDocuments()
    const favorites: FavoriteFile[] = []
    const orderedDocuments = Array.from(this.documents.values())
      .filter((document) => document.favoriteOrder !== null)
      .sort((first, second) => (first.favoriteOrder ?? 0) - (second.favoriteOrder ?? 0))
    for (const document of orderedDocuments) {
      if (await this.canRestoreDocument(document)) {
        favorites.push({
          id: document.id,
          name: document.name,
          kind: 'file',
          documentId: document.id,
        })
      }
    }
    return favorites
  }

  async openFavorite(fileId: string): Promise<FileEntrySnapshot> {
    await this.restoreDocuments()
    const document = this.documents.get(fileId)
    if (!document || document.favoriteOrder === null) {
      throw new Error('Favorite is unavailable.')
    }

    try {
      await document.handle.getFile()
    } catch (error) {
      if (!isMissingEntryLookupError(error)) {
        throw error
      }
      const nextDocuments = new Map(this.documents)
      if (document.isFileEntry) {
        nextDocuments.set(document.id, { ...document, favoriteOrder: null })
      } else {
        nextDocuments.delete(document.id)
      }
      await this.commitDocuments(nextDocuments)
      throw new FavoriteUnavailableError()
    }

    // When the Favorite already has an open Directory representation, focus
    // that Document rather than manufacturing an additional File Entry.
    const directoryId = await this.findDirectoryFileId(document.handle)
    if (directoryId) {
      await this.assignDocumentIdToDirectoryFile(directoryId, document.id)
      return {
        file: { id: document.id, name: document.name, kind: 'file', documentId: document.id },
        isExisting: true,
      }
    }

    if (document.isFileEntry) {
      return {
        file: { id: document.id, name: document.name, kind: 'file', documentId: document.id },
        isExisting: true,
      }
    }

    const nextDocuments = new Map(this.documents)
    nextDocuments.set(document.id, { ...document, isFileEntry: true })
    await this.commitDocuments(nextDocuments)
    return {
      file: { id: document.id, name: document.name, kind: 'file', documentId: document.id },
      isExisting: false,
    }
  }

  async buildTree(): Promise<DirectoryNode> {
    if (!this.state) {
      throw new Error('No workspace selected.')
    }

    return (await this.rebuildWorkspaceState(this.state)).tree
  }

  readFile = async (fileId: string): Promise<string> => {
    const file = await this.readBinaryFile(fileId)
    return file.text()
  }

  readBinaryFile = async (fileId: string): Promise<File> => {
    const document = this.documents.get(fileId)
    if (document) {
      try {
        return await document.handle.getFile()
      } catch (error) {
        if (!isMissingEntryLookupError(error)) {
          throw error
        }
        const nextDocuments = new Map(this.documents)
        if (document.favoriteOrder === null) {
          nextDocuments.delete(document.id)
        } else {
          nextDocuments.set(document.id, { ...document, isFileEntry: false })
        }
        await this.commitDocuments(nextDocuments)
        throw new ExplorerEntryUnavailableError()
      }
    }
    this.activateStateForNode(fileId)
    const wasKnownNode = this.state?.nodeIds.has(fileId) ?? false
    const attemptRead = async (): Promise<File> => {
      const handle = this.state?.fileHandles.get(fileId)
      if (!handle) {
        throw new Error(`File not found in workspace: ${fileId}`)
      }

      return handle.getFile()
    }

    try {
      return await attemptRead()
    } catch (error) {
      if (!this.state) {
        throw error
      }

      await this.buildTree()
      try {
        return await attemptRead()
      } catch (refreshedError) {
        if (wasKnownNode && (!this.state.fileHandles.has(fileId) || isMissingEntryLookupError(refreshedError))) {
          throw new ExplorerEntryUnavailableError()
        }
        throw refreshedError
      }
    }
  }

  async writeFile(fileId: string, content: string): Promise<void> {
    const document = this.documents.get(fileId)
    if (document) {
      const writable = await document.handle.createWritable()
      await writable.write(content)
      await writable.close()
      return
    }
    this.activateStateForNode(fileId)
    const handle = this.state?.fileHandles.get(fileId)
    if (!handle) {
      throw new Error(`File not found in workspace: ${fileId}`)
    }

    const writable = await handle.createWritable()
    await writable.write(content)
    await writable.close()
  }

  async writeBinaryFile(fileId: string, bytes: Uint8Array): Promise<void> {
    const document = this.documents.get(fileId)
    if (document) {
      const writable = await document.handle.createWritable()
      await writable.write(toFileSystemWritableBytes(bytes))
      await writable.close()
      return
    }
    this.activateStateForNode(fileId)
    const handle = this.state?.fileHandles.get(fileId)
    if (!handle) throw new Error(`File not found in workspace: ${fileId}`)
    const writable = await handle.createWritable()
    await writable.write(toFileSystemWritableBytes(bytes))
    await writable.close()
  }

  async createFile(parentId: string, name: string): Promise<FileNode> {
    this.activateStateForNode(parentId)
    const parentHandle = await this.resolveDirectoryHandle(parentId)
    await parentHandle.getFileHandle(name, { create: true })
    const tree = await this.buildTree()
    const createdNode = this.findNodeById(tree, `${parentId}/${name}`)
    if (!createdNode || isDirectoryNode(createdNode)) {
      throw new Error(`Could not create file: ${parentId}/${name}`)
    }

    return createdNode
  }

  async createFolder(parentId: string, name: string): Promise<DirectoryNode> {
    this.activateStateForNode(parentId)
    const parentHandle = await this.resolveDirectoryHandle(parentId)
    await parentHandle.getDirectoryHandle(name, { create: true })
    const tree = await this.buildTree()
    const createdNode = this.findNodeById(tree, `${parentId}/${name}`)
    if (!createdNode || !isDirectoryNode(createdNode)) {
      throw new Error(`Could not create folder: ${parentId}/${name}`)
    }

    return createdNode
  }

  async renameFile(fileId: string, newName: string): Promise<FileNode> {
    this.activateStateForNode(fileId)
    const { parentHandle, entryName, parentId } = await this.resolveWorkspaceParentEntry(fileId)
    if (entryName === newName) {
      const currentNode = this.findNodeById(await this.buildTree(), fileId)
      if (!currentNode || isDirectoryNode(currentNode)) {
        throw new Error(`Could not rename file: ${fileId}`)
      }
      return currentNode
    }

    await this.assertEntryDoesNotExist(parentHandle, newName)
    const sourceHandle = await parentHandle.getFileHandle(entryName)
    const sourceFile = await sourceHandle.getFile()
    const targetHandle = await parentHandle.getFileHandle(newName, { create: true })
    const writable = await targetHandle.createWritable()
    await writable.write(sourceFile)
    await writable.close()
    await parentHandle.removeEntry(entryName)

    await this.retainDocumentAfterFileMutation(
      sourceHandle,
      targetHandle,
      fileId,
      `${parentId}/${newName}`,
    )

    const tree = await this.buildTree()
    const renamedNode = this.findNodeById(tree, `${parentId}/${newName}`)
    if (!renamedNode || isDirectoryNode(renamedNode)) {
      throw new Error(`Could not rename file: ${fileId}`)
    }

    return renamedNode
  }

  async renameFolder(folderId: string, newName: string): Promise<DirectoryNode> {
    this.activateStateForNode(folderId)
    const { parentHandle, entryName, parentId } = await this.resolveWorkspaceParentEntry(folderId)
    if (entryName === newName) {
      const currentNode = this.findNodeById(await this.buildTree(), folderId)
      if (!currentNode || !isDirectoryNode(currentNode)) {
        throw new Error(`Could not rename folder: ${folderId}`)
      }
      return currentNode
    }

    await this.assertEntryDoesNotExist(parentHandle, newName)
    const sourceHandle = await parentHandle.getDirectoryHandle(entryName)
    const targetHandle = await parentHandle.getDirectoryHandle(newName, { create: true })
    await this.copyDirectoryContents(sourceHandle, targetHandle)
    await parentHandle.removeEntry(entryName, { recursive: true })

    const tree = await this.buildTree()
    const renamedNode = this.findNodeById(tree, `${parentId}/${newName}`)
    if (!renamedNode || !isDirectoryNode(renamedNode)) {
      throw new Error(`Could not rename folder: ${folderId}`)
    }

    return renamedNode
  }

  async moveFile(fileId: string, targetParentId: string): Promise<FileNode> {
    const sourceState = this.activateStateForNode(fileId)
    const { parentHandle, entryName, parentId } = await this.resolveWorkspaceParentEntry(fileId)
    if (parentId === targetParentId) {
      const currentNode = this.findNodeById(await this.buildTree(), fileId)
      if (!currentNode || isDirectoryNode(currentNode)) {
        throw new Error(`Could not move file: ${fileId}`)
      }
      return currentNode
    }

    const targetState = this.getWorkspaceStateForNode(targetParentId)
    const targetParentHandle = await this.resolveDirectoryHandle(targetParentId)
    await this.assertEntryDoesNotExist(targetParentHandle, entryName)
    const sourceHandle = await parentHandle.getFileHandle(entryName)
    const sourceFile = await sourceHandle.getFile()
    const targetHandle = await targetParentHandle.getFileHandle(entryName, { create: true })
    const writable = await targetHandle.createWritable()
    await writable.write(sourceFile)
    await writable.close()
    await parentHandle.removeEntry(entryName)

    await this.retainDocumentAfterFileMutation(
      sourceHandle,
      targetHandle,
      fileId,
      `${targetParentId}/${entryName}`,
    )

    const refreshedTargetState = await this.rebuildMovedWorkspaceStates(sourceState, targetState)
    const movedNode = this.findNodeById(refreshedTargetState.tree, `${targetParentId}/${entryName}`)
    if (!movedNode || isDirectoryNode(movedNode)) {
      throw new Error(`Could not move file: ${fileId}`)
    }

    return movedNode
  }

  async moveFolder(folderId: string, targetParentId: string): Promise<DirectoryNode> {
    const sourceState = this.activateStateForNode(folderId)
    const { parentHandle, entryName, parentId } = await this.resolveWorkspaceParentEntry(folderId)
    if (parentId === targetParentId) {
      const currentNode = this.findNodeById(await this.buildTree(), folderId)
      if (!currentNode || !isDirectoryNode(currentNode)) {
        throw new Error(`Could not move folder: ${folderId}`)
      }
      return currentNode
    }

    if (targetParentId === folderId || targetParentId.startsWith(`${folderId}/`)) {
      throw new Error('Cannot move a folder into itself or one of its descendants.')
    }

    const targetState = this.getWorkspaceStateForNode(targetParentId)
    const targetParentHandle = await this.resolveDirectoryHandle(targetParentId)
    await this.assertEntryDoesNotExist(targetParentHandle, entryName)
    const sourceHandle = await parentHandle.getDirectoryHandle(entryName)
    const targetHandle = await targetParentHandle.getDirectoryHandle(entryName, { create: true })
    await this.copyDirectoryContents(sourceHandle, targetHandle)
    await parentHandle.removeEntry(entryName, { recursive: true })

    const refreshedTargetState = await this.rebuildMovedWorkspaceStates(sourceState, targetState)
    const movedNode = this.findNodeById(refreshedTargetState.tree, `${targetParentId}/${entryName}`)
    if (!movedNode || !isDirectoryNode(movedNode)) {
      throw new Error(`Could not move folder: ${folderId}`)
    }

    return movedNode
  }

  async deleteFile(fileId: string): Promise<void> {
    this.activateStateForNode(fileId)
    const { parentHandle, entryName } = await this.resolveWorkspaceParentEntry(fileId)
    await parentHandle.removeEntry(entryName)
    await this.buildTree()
  }

  async deleteFolder(folderId: string): Promise<void> {
    this.activateStateForNode(folderId)
    const { parentHandle, entryName } = await this.resolveWorkspaceParentEntry(folderId)
    await parentHandle.removeEntry(entryName, { recursive: true })
    await this.buildTree()
  }

  hasNode(nodeId: string): boolean {
    return this.documents.has(nodeId)
      || Array.from(this.states.values()).some((state) => state.nodeIds.has(nodeId))
  }

  /** Resolves a Directory-row reference to the stable Document used by tabs and context. */
  async resolveDocument(fileId: string): Promise<FileNode> {
    const document = await this.resolveDocumentForReference(fileId)
    return { id: document.id, name: document.name, kind: 'file', documentId: document.id }
  }

  /** Maps a retired path- or file://-reference to its canonical Document id. */
  async resolveDocumentId(reference: string): Promise<string> {
    await this.restoreDocuments()
    return this.documents.get(reference)?.id
      ?? Array.from(this.documents.values()).find((document) => document.legacyIds.includes(reference))?.id
      ?? reference
  }

  private async restoreDocuments(): Promise<void> {
    if (this.didRestoreDocuments) return

    if (!this.documentRestoreInFlight) {
      this.documentRestoreInFlight = this.restoreDocumentsFromStorage()
    }
    try {
      await this.documentRestoreInFlight
    } finally {
      this.documentRestoreInFlight = null
    }
  }

  private async restoreDocumentsFromStorage(): Promise<void> {

    const storedDocuments = await getStoredDocumentRecords()
    const nextDocuments = new Map<string, DocumentState>()
    for (const document of storedDocuments) {
      if (!isSupportedFile(document.name)) continue
      nextDocuments.set(document.id, {
        ...document,
        legacyIds: Array.from(new Set(document.legacyIds)),
      })
    }

    const [legacyFileEntries, legacyFavorites] = await Promise.all([
      getStoredFileEntryHandles(),
      getStoredFavoriteHandles(),
    ])
    let didMigrate = false

    for (const { id, handle } of legacyFileEntries) {
      if (!isSupportedFile(handle.name)) continue
      const document = await this.findDocumentForHandle(handle, nextDocuments)
        ?? this.createDocument(handle, [id])
      const legacyIds = Array.from(new Set([...document.legacyIds, id]))
      nextDocuments.set(document.id, { ...document, isFileEntry: true, legacyIds })
      didMigrate ||= document.id !== id || !document.isFileEntry || legacyIds.length !== document.legacyIds.length
    }

    for (const [favoriteOrder, { id, handle }] of legacyFavorites.entries()) {
      if (!isSupportedFile(handle.name)) continue
      const document = await this.findDocumentForHandle(handle, nextDocuments)
        ?? this.createDocument(handle, [id])
      const legacyIds = Array.from(new Set([...document.legacyIds, id]))
      const nextFavoriteOrder = document.favoriteOrder ?? favoriteOrder
      nextDocuments.set(document.id, { ...document, favoriteOrder: nextFavoriteOrder, legacyIds })
      didMigrate ||= document.id !== id
        || document.favoriteOrder !== nextFavoriteOrder
        || legacyIds.length !== document.legacyIds.length
    }

    if (didMigrate) {
      await storeDocumentRecords(Array.from(nextDocuments.values()))
    }
    this.documents = nextDocuments
    this.didRestoreDocuments = true
  }

  private async findDirectoryFileId(handle: FileSystemFileHandle): Promise<string | null> {
    for (const state of this.states.values()) {
      for (const [id, fileHandle] of state.fileHandles) {
        if (await this.isSameFileHandle(fileHandle, handle)) return id
      }
    }
    return null
  }

  private async findDocumentForHandle(
    handle: FileSystemFileHandle,
    documents = this.documents,
  ): Promise<DocumentState | null> {
    for (const document of documents.values()) {
      if (await this.isSameFileHandle(document.handle, handle)) return document
    }
    return null
  }

  private async findDocumentByReference(reference: string): Promise<DocumentState | null> {
    const direct = this.documents.get(reference)
    if (direct) return direct
    const legacyDocument = Array.from(this.documents.values())
      .find((document) => document.legacyIds.includes(reference))
    if (legacyDocument) return legacyDocument

    const handle = this.getDirectoryFileHandle(reference)
    return handle ? this.findDocumentForHandle(handle) : null
  }

  private getDirectoryFileHandle(fileId: string): FileSystemFileHandle | null {
    for (const state of this.states.values()) {
      const handle = state.fileHandles.get(fileId)
      if (handle) return handle
    }
    return null
  }

  private async isSameFileHandle(
    first: FileSystemFileHandle,
    second: FileSystemFileHandle,
  ): Promise<boolean> {
    return first === second || await first.isSameEntry(second)
  }

  private async resolveDocumentForReference(reference: string): Promise<DocumentState> {
    await this.restoreDocuments()
    // A Directory checkbox resolves all its descendants. Serialize the
    // find/create/commit sequence so concurrent resolutions cannot overwrite
    // another handle-backed Document's IndexedDB snapshot.
    return this.runDocumentMutation(async () => {
      const existing = await this.findDocumentByReference(reference)
      if (existing) {
        await this.assignDocumentIdToDirectoryFile(reference, existing.id)
        return existing
      }

      const handle = this.getDirectoryFileHandle(reference)
      if (!handle || !isSupportedFile(handle.name)) {
        throw new Error('Only Markdown, text, and PDF files can be opened.')
      }
      const document = await this.ensureDocument(handle, [reference])
      await this.assignDocumentIdToDirectoryFile(reference, document.id)
      return document
    })
  }

  private async runDocumentMutation<T>(operation: () => Promise<T>): Promise<T> {
    const previous = this.documentMutationQueue
    let release: (() => void) | undefined
    this.documentMutationQueue = new Promise<void>((resolve) => {
      release = resolve
    })

    await previous
    try {
      return await operation()
    } finally {
      release?.()
    }
  }

  private async ensureDocument(
    handle: FileSystemFileHandle,
    legacyIds: string[] = [],
  ): Promise<DocumentState> {
    const existing = await this.findDocumentForHandle(handle)
    if (existing) {
      const nextLegacyIds = Array.from(new Set([...existing.legacyIds, ...legacyIds]))
      if (nextLegacyIds.length !== existing.legacyIds.length || existing.name !== handle.name) {
        const nextDocuments = new Map(this.documents)
        const nextDocument = { ...existing, name: handle.name, legacyIds: nextLegacyIds }
        nextDocuments.set(existing.id, nextDocument)
        await this.commitDocuments(nextDocuments)
        return nextDocument
      }
      return existing
    }

    const document = this.createDocument(handle, legacyIds)
    const nextDocuments = new Map(this.documents)
    nextDocuments.set(document.id, document)
    await this.commitDocuments(nextDocuments)
    return document
  }

  /**
   * Browser file-system rename and move operations are copy-and-delete
   * operations.  The target therefore has a new handle even though it is the
   * same user-facing Document.  Swap the persisted handle only after the
   * filesystem mutation succeeds, so failed validation leaves UI state intact.
   */
  private async retainDocumentAfterFileMutation(
    sourceHandle: FileSystemFileHandle,
    targetHandle: FileSystemFileHandle,
    sourceId: string,
    targetId: string,
  ): Promise<void> {
    await this.restoreDocuments()
    const document = await this.findDocumentForHandle(sourceHandle)
    if (!document) return

    const nextDocuments = new Map(this.documents)
    nextDocuments.set(document.id, {
      ...document,
      handle: targetHandle,
      name: targetHandle.name,
      legacyIds: Array.from(new Set([...document.legacyIds, sourceId, targetId])),
    })
    await this.commitDocuments(nextDocuments)
  }

  private createDocument(handle: FileSystemFileHandle, legacyIds: string[]): DocumentState {
    const randomId = globalThis.crypto?.randomUUID?.()
    const id = randomId ? `document:${randomId}` : `document:${++this.fallbackDocumentSequence}`
    return {
      id,
      name: handle.name,
      handle,
      isFileEntry: false,
      favoriteOrder: null,
      legacyIds: Array.from(new Set(legacyIds)),
    }
  }

  private async commitDocuments(nextDocuments: Map<string, DocumentState>): Promise<void> {
    await storeDocumentRecords(Array.from(nextDocuments.values()))
    this.documents = nextDocuments
    this.didRestoreDocuments = true
  }

  private nextFavoriteOrder(): number {
    return Math.max(-1, ...Array.from(this.documents.values(), (document) => document.favoriteOrder ?? -1)) + 1
  }

  private async canRestoreDocument(document: DocumentState): Promise<boolean> {
    let permission: PermissionState = 'denied'
    try {
      permission = await document.handle.queryPermission({ mode: 'read' })
    } catch {
      permission = 'denied'
    }
    // IndexedDB restores the handle, but browser permission can be "prompt"
    // after a reload. Keep the Explorer row so access can be retried on open.
    return permission !== 'denied' && isSupportedFile(document.name)
  }

  private async assignDocumentIdToDirectoryFile(fileId: string, documentId: string): Promise<void> {
    const referenceHandle = this.getDirectoryFileHandle(fileId)
    for (const state of this.states.values()) {
      for (const [candidateId, candidateHandle] of state.fileHandles) {
        if (candidateId !== fileId && (!referenceHandle || !await this.isSameFileHandle(candidateHandle, referenceHandle))) {
          continue
        }
        const node = this.findNodeById(state.tree, candidateId)
        if (node && !isDirectoryNode(node)) {
          node.documentId = documentId
        }
      }
    }
  }

  private async assignDocumentIdsToDirectoryFiles(state: BrowserWorkspaceState): Promise<void> {
    await this.restoreDocuments()
    for (const [fileId, handle] of state.fileHandles) {
      const document = await this.findDocumentForHandle(handle)
      if (!document) continue
      const node = this.findNodeById(state.tree, fileId)
      if (node && !isDirectoryNode(node)) {
        node.documentId = document.id
      }
    }
  }

  private async refreshFileEntries(): Promise<FileNode[]> {
    await this.restoreDocuments()
    const fileEntries: FileNode[] = []
    const nextDocuments = new Map(this.documents)

    for (const document of this.documents.values()) {
      if (!document.isFileEntry) continue
      try {
        await document.handle.getFile()
        fileEntries.push({ id: document.id, name: document.name, kind: 'file', documentId: document.id })
      } catch (error) {
        if (!isMissingEntryLookupError(error)) {
          fileEntries.push({ id: document.id, name: document.name, kind: 'file', documentId: document.id })
          continue
        }
        if (document.favoriteOrder === null) {
          nextDocuments.delete(document.id)
        } else {
          nextDocuments.set(document.id, { ...document, isFileEntry: false })
        }
      }
    }

    if (nextDocuments.size !== this.documents.size
      || Array.from(nextDocuments.values()).some((document) => document !== this.documents.get(document.id))) {
      await this.commitDocuments(nextDocuments)
    }
    return fileEntries
  }

  private async refreshFavorites(): Promise<FavoriteFile[]> {
    await this.restoreDocuments()
    const favorites: FavoriteFile[] = []
    const nextDocuments = new Map(this.documents)

    for (const document of Array.from(this.documents.values())
      .filter((entry) => entry.favoriteOrder !== null)
      .sort((first, second) => (first.favoriteOrder ?? 0) - (second.favoriteOrder ?? 0))) {
      try {
        await document.handle.getFile()
        favorites.push({ id: document.id, name: document.name, kind: 'file', documentId: document.id })
      } catch (error) {
        if (!isMissingEntryLookupError(error)) {
          favorites.push({ id: document.id, name: document.name, kind: 'file', documentId: document.id })
          continue
        }
        const currentDocument = nextDocuments.get(document.id) ?? document
        if (currentDocument.isFileEntry) {
          nextDocuments.set(document.id, { ...currentDocument, favoriteOrder: null })
        } else {
          nextDocuments.delete(document.id)
        }
      }
    }

    if (nextDocuments.size !== this.documents.size
      || Array.from(nextDocuments.values()).some((document) => document !== this.documents.get(document.id))) {
      await this.commitDocuments(nextDocuments)
    }
    return favorites
  }

  private async setWorkspaceFromHandle(
    handle: FileSystemDirectoryHandle,
    directoryId = this.createDirectoryEntryId(handle.name),
  ): Promise<WorkspaceSnapshot> {
    const state = await this.createWorkspaceState(handle, directoryId)
    this.state = state
    this.states.set(state.tree.id, state)
    await this.assignDocumentIdsToDirectoryFiles(state)
    return { directoryName: state.directoryName, tree: state.tree }
  }

  private async createWorkspaceState(
    handle: FileSystemDirectoryHandle,
    directoryId: string,
  ): Promise<BrowserWorkspaceState> {
    const { tree, fileHandles, nodeIds } = await buildDirectoryTree(
      handle,
      directoryId,
    )
    const snapshot = { directoryName: handle.name, tree }
    return {
      ...snapshot,
      directoryHandle: handle,
      fileHandles,
      nodeIds,
    }
  }

  private async canReadDirectory(handle: FileSystemDirectoryHandle): Promise<boolean> {
    try {
      return await handle.queryPermission({ mode: 'read' }) === 'granted'
    } catch {
      return false
    }
  }

  private async findExistingDirectoryState(
    handle: FileSystemDirectoryHandle,
  ): Promise<BrowserWorkspaceState | null> {
    for (const state of this.states.values()) {
      if (await state.directoryHandle.isSameEntry(handle)) {
        return state
      }
    }

    return null
  }

  private createDirectoryEntryId(name: string): string {
    let id = name
    let suffix = 2
    while (this.states.has(id)) {
      id = `${name}-${suffix}`
      suffix += 1
    }
    return id
  }

  private activateStateForNode(nodeId: string): BrowserWorkspaceState {
    const state = this.getWorkspaceStateForNode(nodeId)
    this.state = state
    return state
  }

  private getWorkspaceStateForNode(nodeId: string): BrowserWorkspaceState {
    const rootId = nodeId.split('/').filter(Boolean)[0]
    const state = rootId ? this.states.get(rootId) : null
    if (!state) {
      throw new Error(`Node is outside the open Directories: ${nodeId}`)
    }
    return state
  }

  private async rebuildWorkspaceState(
    state: BrowserWorkspaceState,
  ): Promise<BrowserWorkspaceState> {
    const { tree, fileHandles, nodeIds } = await buildDirectoryTree(
      state.directoryHandle,
      state.tree.id,
    )
    const refreshedState = { ...state, tree, fileHandles, nodeIds }
    this.states.set(tree.id, refreshedState)
    if (this.state?.tree.id === tree.id) {
      this.state = refreshedState
    }
    await this.assignDocumentIdsToDirectoryFiles(refreshedState)
    return refreshedState
  }

  private async rebuildMovedWorkspaceStates(
    sourceState: BrowserWorkspaceState,
    targetState: BrowserWorkspaceState,
  ): Promise<BrowserWorkspaceState> {
    if (sourceState.tree.id === targetState.tree.id) {
      return this.rebuildWorkspaceState(sourceState)
    }

    const [, refreshedTargetState] = await Promise.all([
      this.rebuildWorkspaceState(sourceState),
      this.rebuildWorkspaceState(targetState),
    ])
    return refreshedTargetState
  }

  private persistOpenDirectoryHandles(): void {
    storeDirectoryHandles(
      Array.from(this.states, ([id, state]): StoredDirectoryHandle => ({
        id,
        handle: state.directoryHandle,
      })),
    ).catch(() => {
      /* IndexedDB persistence is best-effort. */
    })
  }

  private async resolveDirectoryHandle(parentId: string): Promise<FileSystemDirectoryHandle> {
    const state = this.getWorkspaceStateForNode(parentId)

    const pathSegments = parentId.split('/')
    if (pathSegments[0] !== state.tree.id) {
      throw new Error(`Parent folder is outside the active workspace: ${parentId}`)
    }

    let currentHandle = state.directoryHandle
    for (const segment of pathSegments.slice(1)) {
      currentHandle = await currentHandle.getDirectoryHandle(segment)
    }

    return currentHandle
  }

  private async resolveWorkspaceParentEntry(nodeId: string): Promise<{
    parentHandle: FileSystemDirectoryHandle
    entryName: string
    parentId: string
  }> {
    const state = this.getWorkspaceStateForNode(nodeId)

    const pathSegments = nodeId.split('/').filter(Boolean)
    if (pathSegments[0] !== state.tree.id || pathSegments.length < 2) {
      throw new Error(`Node is outside the active workspace: ${nodeId}`)
    }

    const entryName = pathSegments[pathSegments.length - 1]
    const parentId = pathSegments.slice(0, -1).join('/')
    return {
      parentHandle: await this.resolveDirectoryHandle(parentId),
      entryName,
      parentId,
    }
  }

  private async assertEntryDoesNotExist(
    parentHandle: FileSystemDirectoryHandle,
    entryName: string,
  ): Promise<void> {
    try {
      await parentHandle.getFileHandle(entryName)
      throw new Error(`A file or folder named "${entryName}" already exists.`)
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('A file or folder named')) {
        throw error
      }
      if (!isMissingEntryLookupError(error)) {
        throw error
      }
    }

    try {
      await parentHandle.getDirectoryHandle(entryName)
      throw new Error(`A file or folder named "${entryName}" already exists.`)
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('A file or folder named')) {
        throw error
      }
      if (!isMissingEntryLookupError(error)) {
        throw error
      }
    }
  }

  private async copyDirectoryContents(
    sourceHandle: FileSystemDirectoryHandle,
    targetHandle: FileSystemDirectoryHandle,
  ): Promise<void> {
    for await (const [name, entry] of sourceHandle.entries()) {
      if (entry.kind === 'file') {
        const sourceFile = await (entry as FileSystemFileHandle).getFile()
        const targetFile = await targetHandle.getFileHandle(name, { create: true })
        const writable = await targetFile.createWritable()
        await writable.write(sourceFile)
        await writable.close()
        continue
      }

      const targetDirectory = await targetHandle.getDirectoryHandle(name, { create: true })
      await this.copyDirectoryContents(entry as FileSystemDirectoryHandle, targetDirectory)
    }
  }

  private findNodeById(node: DirectoryNode, nodeId: string): FileNode | DirectoryNode | null {
    if (node.id === nodeId) {
      return node
    }

    for (const child of node.children) {
      if (child.id === nodeId) {
        return child
      }

      if (isDirectoryNode(child)) {
        const nested = this.findNodeById(child, nodeId)
        if (nested) {
          return nested
        }
      }
    }

    return null
  }
}

export const browserWorkspaceFileAccess = new BrowserWorkspaceFileAccess()
