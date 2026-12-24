import type { DirectoryNode, TreeNode } from '../types/file-system'
import { isDirectoryNode } from '../types/file-system'
import {
  DIRECTORY_COLLECTION_ID,
  FILE_COLLECTION_ID,
} from './explorer-working-set'
import { isSupportedFile } from './constants'

const WINDOWS_INVALID_NAME_CHARACTERS = /[<>:"\\|?*]/g

/** Application-owned row data; rendering adapters map this to their view types. */
export type ExplorerItemData = {
  id: string
  name: string
  kind: TreeNode['kind']
  documentId?: string
}

export type ExplorerTreeItem = {
  id: string
  data: ExplorerItemData
  children?: string[]
  isFolder: boolean
  canRename?: boolean
  canMove?: boolean
}

export type ExplorerTreeData = {
  rootItem: string
  items: Record<string, ExplorerTreeItem>
}

export type ExplorerPlaceholder = {
  id: string
  kind: 'file' | 'directory'
  parentId: string
  name?: string
}

export const buildExplorerTreeData = (node: TreeNode): ExplorerTreeData => {
  const items: Record<string, ExplorerTreeItem> = {}

  const traverse = (current: TreeNode): void => {
    items[current.id] = {
      id: current.id,
      data: {
        id: current.id,
        name: current.name,
        kind: current.kind,
        ...(!isDirectoryNode(current) && current.documentId
          ? { documentId: current.documentId }
          : {}),
      },
      children: isDirectoryNode(current) && current.children.length > 0
        ? current.children.map((child) => child.id)
        : undefined,
      isFolder: isDirectoryNode(current),
    }

    if (isDirectoryNode(current)) {
      current.children.forEach(traverse)
    }
  }

  traverse(node)
  items[node.id] = { ...items[node.id], canRename: false, canMove: false }
  return { rootItem: node.id, items }
}

export const createExplorerTreeDataWithPlaceholder = (
  treeData: ExplorerTreeData,
  placeholder: ExplorerPlaceholder | null,
  canRename = true,
): ExplorerTreeData => {
  if (!placeholder) return treeData

  const parent = treeData.items[placeholder.parentId]
  if (!parent) return treeData

  return {
    rootItem: treeData.rootItem,
    items: {
      ...treeData.items,
      [placeholder.parentId]: {
        ...parent,
        children: [placeholder.id, ...(parent.children ?? [])],
      },
      [placeholder.id]: {
        id: placeholder.id,
        data: { id: placeholder.id, name: placeholder.name ?? '', kind: placeholder.kind },
        children: placeholder.kind === 'directory' ? [] : undefined,
        isFolder: placeholder.kind === 'directory',
        canRename: canRename && placeholder.name === undefined,
        canMove: false,
      },
    },
  }
}

export const isExplorerSectionId = (itemId: string): boolean =>
  itemId === FILE_COLLECTION_ID || itemId === DIRECTORY_COLLECTION_ID

type ExplorerFavoriteEligibility = {
  name: string
  isFolder: boolean
  isPlaceholder?: boolean
  canFavorite: boolean
}

/** Favorites are supported-document shortcuts, never tree containers or temporary rows. */
export const isExplorerFavoriteEligible = ({
  name,
  isFolder,
  isPlaceholder = false,
  canFavorite,
}: ExplorerFavoriteEligibility): boolean =>
  canFavorite && !isFolder && !isPlaceholder && isSupportedFile(name)

export const findExplorerNodeById = (node: TreeNode, id: string): TreeNode | null => {
  if (node.id === id) {
    return node
  }

  if (!isDirectoryNode(node)) {
    return null
  }

  for (const child of node.children) {
    const found = findExplorerNodeById(child, id)
    if (found) {
      return found
    }
  }

  return null
}

export const findExplorerParentByChildId = (
  node: TreeNode,
  childId: string,
): DirectoryNode | null => {
  if (!isDirectoryNode(node)) {
    return null
  }

  if (node.children.some((child) => child.id === childId)) {
    return node
  }

  for (const child of node.children) {
    const found = findExplorerParentByChildId(child, childId)
    if (found) {
      return found
    }
  }

  return null
}

export const resolveCreateTargetParentId = (
  tree: TreeNode,
  selectedItemId: string | null,
): string => {
  if (!selectedItemId) {
    return tree.id
  }

  const selectedNode = findExplorerNodeById(tree, selectedItemId)
  if (!selectedNode) {
    return tree.id
  }

  return isDirectoryNode(selectedNode)
    ? selectedNode.id
    : findExplorerParentByChildId(tree, selectedItemId)?.id ?? tree.id
}

export const validateExplorerItemName = (name: string): string | null => {
  const trimmed = name.trim()

  if (!trimmed) {
    return 'Name cannot be empty.'
  }

  if (trimmed.includes('/')) {
    return 'Name cannot contain "/".'
  }

  const invalidCharacters = [...new Set(trimmed.match(WINDOWS_INVALID_NAME_CHARACTERS) ?? [])]
  if (invalidCharacters.length === 1) {
    return `Name cannot contain "${invalidCharacters[0]}".`
  }

  if (invalidCharacters.length > 1) {
    return `Name cannot contain invalid characters: ${invalidCharacters.map((character) => `"${character}"`).join(', ')}.`
  }

  if (trimmed.startsWith('.')) {
    return 'Name cannot start with ".".'
  }

  return null
}

const getFilenameExtension = (name: string): string => {
  const dotIndex = name.lastIndexOf('.')
  return dotIndex <= 0 ? '' : name.slice(dotIndex)
}

export const buildFilenameWithOriginalExtension = (
  originalName: string,
  nextBasename: string,
): string => {
  const trimmedBasename = nextBasename.trim()
  const extension = getFilenameExtension(originalName)
  return extension && !trimmedBasename.endsWith(extension)
    ? `${trimmedBasename}${extension}`
    : trimmedBasename
}

export const validateSiblingNameAvailable = (
  root: TreeNode,
  itemId: string,
  nextName: string,
): string | null => {
  const parent = findExplorerParentByChildId(root, itemId)
  if (!parent) {
    return null
  }

  return parent.children.some((child) => child.id !== itemId && child.name === nextName)
    ? `A file or folder named "${nextName}" already exists.`
    : null
}

export const validateExplorerMoveNameAvailable = (
  root: TreeNode,
  sourceId: string,
  targetParentId: string,
): string | null => {
  const source = findExplorerNodeById(root, sourceId)
  const targetParent = findExplorerNodeById(root, targetParentId)
  if (!source || !targetParent || !isDirectoryNode(targetParent)) {
    return null
  }

  return targetParent.children.some((child) =>
    child.id !== source.id && child.name === source.name
  )
    ? `A file or folder named "${source.name}" already exists.`
    : null
}

/** Keeps persisted expansion state aligned when a folder path changes. */
export const migrateExpandedExplorerItemPaths = (
  expandedItemIds: readonly string[],
  previousItemId: string,
  nextItemId: string,
): string[] => {
  if (previousItemId === nextItemId) {
    return [...expandedItemIds]
  }

  const previousItemPrefix = `${previousItemId}/`
  return [...new Set(expandedItemIds.map((itemId) => {
    if (itemId === previousItemId) return nextItemId
    if (itemId.startsWith(previousItemPrefix)) {
      return `${nextItemId}/${itemId.slice(previousItemPrefix.length)}`
    }
    return itemId
  }))]
}

export const isCreateTargetInsideDirectory = (
  tree: TreeNode,
  targetParentId: string,
  directoryEntryIds: ReadonlySet<string>,
): boolean => {
  let currentId: string | null = targetParentId

  while (currentId) {
    if (directoryEntryIds.has(currentId)) {
      return true
    }
    currentId = findExplorerParentByChildId(tree, currentId)?.id ?? null
  }

  return false
}

type ExplorerCreateEligibility = {
  tree: TreeNode
  targetParentId: string | null
  directoryEntryIds: ReadonlySet<string>
  canCreate: boolean
}

export const isExplorerCreateEligible = ({
  tree,
  targetParentId,
  directoryEntryIds,
  canCreate,
}: ExplorerCreateEligibility): boolean => {
  const target = targetParentId ? findExplorerNodeById(tree, targetParentId) : null
  return Boolean(
    canCreate
    && targetParentId
    && target
    && isDirectoryNode(target)
    && isCreateTargetInsideDirectory(tree, targetParentId, directoryEntryIds),
  )
}

type ExplorerMutationEligibility = {
  tree: TreeNode
  itemId: string
  directoryEntryIds: ReadonlySet<string>
  fileEntryIds?: ReadonlySet<string>
  canMutate: boolean
}

export const isExplorerMutationEligible = ({
  tree,
  itemId,
  directoryEntryIds,
  fileEntryIds = new Set<string>(),
  canMutate,
}: ExplorerMutationEligibility): boolean => Boolean(
  canMutate
  && itemId !== tree.id
  && !directoryEntryIds.has(itemId)
  && !fileEntryIds.has(itemId)
  && !isExplorerSectionId(itemId)
  && findExplorerNodeById(tree, itemId),
)

type ExplorerMoveEligibility = {
  tree: TreeNode
  sourceId: string
  targetParentId: string | null
  directoryEntryIds: ReadonlySet<string>
  fileEntryIds?: ReadonlySet<string>
  canMove: boolean
}

export const isExplorerMoveEligible = ({
  tree,
  sourceId,
  targetParentId,
  directoryEntryIds,
  fileEntryIds = new Set<string>(),
  canMove,
}: ExplorerMoveEligibility): boolean => {
  if (
    !canMove
    || !targetParentId
    || sourceId === tree.id
    || directoryEntryIds.has(sourceId)
    || fileEntryIds.has(sourceId)
    || sourceId === targetParentId
    || targetParentId.startsWith(`${sourceId}/`)
  ) {
    return false
  }

  const source = findExplorerNodeById(tree, sourceId)
  const target = findExplorerNodeById(tree, targetParentId)
  return Boolean(source && target && isDirectoryNode(target))
}
