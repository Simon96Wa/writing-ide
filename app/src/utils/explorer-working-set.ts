import type { DirectoryNode, FileNode, TreeNode } from '../types/file-system'

export const DIRECTORY_COLLECTION_ID = '__explorer-directories__'
export const FILE_COLLECTION_ID = '__explorer-files__'
export const EXPLORER_ENTRIES_ID = '__explorer-entries__'

/** The complete, application-owned collection of independently open Explorer Entries. */
export type ExplorerWorkingSet = {
  directories: DirectoryNode[]
  fileEntries: FileNode[]
}

export const createExplorerWorkingSet = ({
  directories = [],
  fileEntries = [],
}: Partial<ExplorerWorkingSet> = {}): ExplorerWorkingSet => ({ directories, fileEntries })

const documentId = (file: FileNode): string => file.documentId ?? file.id

const collectDocumentIds = (node: TreeNode): Set<string> => {
  if (node.kind === 'file') return new Set([documentId(node)])
  return node.children.reduce((ids, child) => {
    collectDocumentIds(child).forEach((id) => ids.add(id))
    return ids
  }, new Set<string>())
}

/** Derives presentation sections without storing a second tree representation. */
export const deriveExplorerTree = (workingSet: ExplorerWorkingSet): TreeNode | null => {
  const { directories, fileEntries } = workingSet
  if (directories.length === 0 && fileEntries.length === 0) return null

  const directoryDocumentIds = new Set<string>()
  directories.forEach((directory) => {
    collectDocumentIds(directory).forEach((id) => directoryDocumentIds.add(id))
  })
  const visibleFiles = fileEntries.filter((file) => !directoryDocumentIds.has(documentId(file)))

  return {
    id: EXPLORER_ENTRIES_ID,
    name: 'Explorer Entries',
    kind: 'directory',
    children: [
      {
        id: FILE_COLLECTION_ID,
        name: 'Files',
        kind: 'directory',
        children: [...visibleFiles].sort((left, right) => left.name.localeCompare(right.name)),
      },
      {
        id: DIRECTORY_COLLECTION_ID,
        name: 'Directories',
        kind: 'directory',
        children: [...directories].sort((left, right) => left.name.localeCompare(right.name)),
      },
    ],
  }
}

export const addDirectoryToExplorerWorkingSet = (
  workingSet: ExplorerWorkingSet,
  directory: DirectoryNode,
): ExplorerWorkingSet => (
  workingSet.directories.some((entry) => entry.id === directory.id)
    ? workingSet
    : { ...workingSet, directories: [...workingSet.directories, directory] }
)

export const addFileEntryToExplorerWorkingSet = (
  workingSet: ExplorerWorkingSet,
  fileEntry: FileNode,
): ExplorerWorkingSet => (
  workingSet.fileEntries.some((entry) => entry.id === fileEntry.id)
    ? workingSet
    : { ...workingSet, fileEntries: [...workingSet.fileEntries, fileEntry] }
)

export const replaceDirectoryInExplorerWorkingSet = (
  workingSet: ExplorerWorkingSet,
  directory: DirectoryNode,
): ExplorerWorkingSet => ({
  ...workingSet,
  directories: workingSet.directories.map((entry) => entry.id === directory.id ? directory : entry),
})

export const removeExplorerEntry = (workingSet: ExplorerWorkingSet, entryId: string): ExplorerWorkingSet => ({
  directories: workingSet.directories.filter((entry) => entry.id !== entryId),
  fileEntries: workingSet.fileEntries.filter((entry) => entry.id !== entryId),
})

/** Replaces a refresh snapshot atomically, pruning only entries the adapter reports unavailable. */
export const refreshExplorerWorkingSet = (
  _workingSet: ExplorerWorkingSet,
  refreshed: ExplorerWorkingSet,
): ExplorerWorkingSet => createExplorerWorkingSet(refreshed)
