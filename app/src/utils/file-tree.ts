import type { TreeNode, DirectoryNode } from '../types/file-system'
import { isSupportedFile } from './constants'

export type WorkspaceTreeState = {
  tree: DirectoryNode
  fileHandles: Map<string, FileSystemFileHandle>
  nodeIds: Set<string>
}

/**
 * Directory handles can represent arbitrarily large user-selected trees. Keep
 * recursive sibling scans bounded while still allowing independent Folders to
 * begin before a preceding subtree has completely settled.
 */
export const DIRECTORY_SCAN_CONCURRENCY = 4

export const mapWithConcurrency = async <Input, Output>(
  values: readonly Input[],
  limit: number,
  map: (value: Input) => Promise<Output>,
): Promise<Output[]> => {
  const results = new Array<Output>(values.length)
  let nextIndex = 0
  const worker = async () => {
    while (nextIndex < values.length) {
      const index = nextIndex
      nextIndex += 1
      results[index] = await map(values[index])
    }
  }

  await Promise.all(Array.from({ length: Math.min(limit, values.length) }, worker))
  return results
}

export const sortEntries = (first: TreeNode, second: TreeNode) => {
  if (first.kind !== second.kind) {
    return first.kind === 'directory' ? -1 : 1
  }

  return first.name.localeCompare(second.name)
}

export const buildDirectoryTree = async (
  handle: FileSystemDirectoryHandle,
  path = handle.name,
): Promise<WorkspaceTreeState> => {
  const build = async (
    directory: FileSystemDirectoryHandle,
    directoryPath: string,
  ): Promise<WorkspaceTreeState> => {
    const directoryEntries: Array<[string, FileSystemDirectoryHandle]> = []
    const fileEntries: Array<[string, FileSystemFileHandle]> = []

    for await (const [name, entry] of directory.entries()) {
      if (entry.kind === 'directory') {
        directoryEntries.push([name, entry as FileSystemDirectoryHandle])
      } else if (entry.kind === 'file' && isSupportedFile(name)) {
        fileEntries.push([name, entry as FileSystemFileHandle])
      }
    }

    const childStates = await mapWithConcurrency(
      directoryEntries,
      DIRECTORY_SCAN_CONCURRENCY,
      ([name, childHandle]) => build(childHandle, `${directoryPath}/${name}`),
    )
    const children: TreeNode[] = childStates.map((childState) => childState.tree)
    const fileHandles = new Map<string, FileSystemFileHandle>()
    const nodeIds = new Set<string>([directoryPath])

    childStates.forEach((childState) => {
      childState.fileHandles.forEach((fileHandle, id) => fileHandles.set(id, fileHandle))
      childState.nodeIds.forEach((id) => nodeIds.add(id))
    })
    fileEntries.forEach(([name, fileHandle]) => {
      const id = `${directoryPath}/${name}`
      children.push({ id, name, kind: 'file' })
      fileHandles.set(id, fileHandle)
      nodeIds.add(id)
    })
    children.sort(sortEntries)

    return {
      tree: {
        id: directoryPath,
        name: directory.name,
        kind: 'directory',
        children,
      },
      fileHandles,
      nodeIds,
    }
  }

  return build(handle, path)
}

export const collectFileLookup = (node: TreeNode | null) => {
  const lookup = new Map<string, string>()

  if (!node) {
    return lookup
  }

  const walk = (entry: TreeNode) => {
    if (entry.kind === 'file') {
      // Context is owned by the Document, not by an individual Explorer view.
      // Multiple paths for one handle deliberately collapse to one entry here.
      lookup.set(entry.documentId ?? entry.id, entry.name)
      return
    }

    entry.children.forEach(walk)
  }

  walk(node)
  return lookup
}
