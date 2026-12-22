import {
  resolveCreateTargetParentId,
  validateExplorerItemName,
} from './explorer-semantic-model'

export { resolveCreateTargetParentId }

export type ExplorerCreateKind = 'file' | 'directory'

export type ExplorerPlaceholderItem = {
  id: string
  kind: ExplorerCreateKind
  parentId: string
}

const PLACEHOLDER_PREFIX = '__explorer-create__'

export const createPlaceholderId = (parentId: string, kind: ExplorerCreateKind): string =>
  `${PLACEHOLDER_PREFIX}:${kind}:${parentId}`

export const isPlaceholderItemId = (itemId: string): boolean =>
  itemId.startsWith(PLACEHOLDER_PREFIX)

export const createPlaceholderItem = (
  parentId: string,
  kind: ExplorerCreateKind,
): ExplorerPlaceholderItem => ({
  id: createPlaceholderId(parentId, kind),
  kind,
  parentId,
})

export const validateCreateName = validateExplorerItemName

export const normalizeCreateName = (
  name: string,
  kind: ExplorerCreateKind,
): string => {
  const trimmed = name.trim()

  if (kind !== 'file') {
    return trimmed
  }

  return trimmed.toLowerCase().endsWith('.md')
    ? trimmed.slice(0, -3) + '.md'
    : `${trimmed}.md`
}
