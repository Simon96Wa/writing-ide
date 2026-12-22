import type { DirectoryNode, FileNode } from '../types/file-system'
// Include the ambient File System Access API declarations used by this boundary.
import type {} from '../types/file-system-access'

export type WorkspaceSnapshot = {
  directoryName: string
  tree: DirectoryNode
}

export type WorkspaceCollectionSnapshot = {
  workspaces: WorkspaceSnapshot[]
}

/** The current contents of every persistent Explorer section. */
export type ExplorerRefreshSnapshot = WorkspaceCollectionSnapshot & {
  fileEntries: FileNode[]
  favorites: FavoriteFile[]
}

/** A top-level File Entry selected explicitly by the writer. */
export type FileEntrySnapshot = {
  file: FileNode
  /** True when the file is already available through another Explorer Entry. */
  isExisting: boolean
  /** Replaces a legacy File Entry that referred to this same file by another id. */
  replacedFileEntryId?: string
}

/** A persistent quick-access reference to one editable file. */
export type FavoriteFile = FileNode

export interface WorkspaceFileAccess {
  pickWorkspace(): Promise<WorkspaceSnapshot>
  /** Adds a Directory without replacing the existing Explorer entries. */
  pickAdditionalWorkspace?(): Promise<WorkspaceSnapshot>
  /** Opens one editable Markdown or text file without requiring a parent Directory. */
  pickFile?(): Promise<FileEntrySnapshot>
  /** Adds an editable file delivered by the installed PWA launch queue. */
  openFileHandle?(handle: FileSystemFileHandle): Promise<FileEntrySnapshot>
  restoreWorkspace(): Promise<WorkspaceSnapshot | null>
  /** Restores all persisted Directories when the implementation supports it. */
  restoreWorkspaces?(): Promise<WorkspaceCollectionSnapshot>
  /** Reloads all currently open Directories as one collection. */
  refreshWorkspaces?(): Promise<WorkspaceCollectionSnapshot>
  /** Revalidates all persistent Explorer sections without requesting new handles. */
  refreshExplorerEntries?(): Promise<ExplorerRefreshSnapshot>
  removeWorkspace?(rootId: string): Promise<void>
  restoreFileEntries?(): Promise<FileNode[]>
  removeFileEntry?(fileId: string): Promise<void>
  addFavorite?(fileId: string): Promise<FavoriteFile>
  removeFavorite?(fileId: string): Promise<void>
  restoreFavorites?(): Promise<FavoriteFile[]>
  openFavorite?(fileId: string): Promise<FileEntrySnapshot>
  /** Resolves an Explorer row to the canonical handle-backed Document. */
  resolveDocument?(fileId: string): Promise<FileNode>
  /** Maps legacy path- and file://-based UI references during restoration. */
  resolveDocumentId?(reference: string): Promise<string>
  buildTree(): Promise<DirectoryNode>
  readFile(fileId: string): Promise<string>
  readBinaryFile?(fileId: string): Promise<File>
  writeFile(fileId: string, content: string): Promise<void>
  /** Writes serialized binary Documents without coercing them through text. */
  writeBinaryFile?(fileId: string, bytes: Uint8Array): Promise<void>
  createFile(parentId: string, name: string): Promise<FileNode>
  createFolder(parentId: string, name: string): Promise<DirectoryNode>
  renameFile(fileId: string, newName: string): Promise<FileNode>
  renameFolder(folderId: string, newName: string): Promise<DirectoryNode>
  moveFile(fileId: string, targetParentId: string): Promise<FileNode>
  moveFolder(folderId: string, targetParentId: string): Promise<DirectoryNode>
  deleteFile(fileId: string): Promise<void>
  deleteFolder(folderId: string): Promise<void>
  hasNode(nodeId: string): boolean
}

export class WorkspaceAccessUnsupportedError extends Error {
  constructor() {
    super('Workspace file access is not supported in this environment.')
    this.name = 'WorkspaceAccessUnsupportedError'
  }
}

export class WorkspaceAccessAbortedError extends Error {
  constructor() {
    super('Workspace selection was aborted.')
    this.name = 'WorkspaceAccessAbortedError'
  }
}

/** The target of a persistent Favorite was removed outside the app. */
export class FavoriteUnavailableError extends Error {
  constructor() {
    super('Favorite is unavailable.')
    this.name = 'FavoriteUnavailableError'
  }
}

/** A persisted Explorer Entry or node was removed outside the app. */
export class ExplorerEntryUnavailableError extends Error {
  constructor() {
    super('Explorer Entry is unavailable.')
    this.name = 'ExplorerEntryUnavailableError'
  }
}
