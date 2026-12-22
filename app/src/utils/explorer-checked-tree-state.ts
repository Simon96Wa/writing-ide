import { isPlaceholderItemId } from './explorer-create-flow'
import type { ExplorerTreeItem } from './explorer-semantic-model'

type ExplorerCheckedTreeSelection = 'none' | 'some' | 'all'

export type ExplorerCheckedTreeItemState = {
  isChecked: boolean
  isIndeterminate: boolean
  showCheckbox: boolean
}

type ExplorerCheckedTreeStateOptions = {
  items: Record<string, ExplorerTreeItem>
  checkedItems: ReadonlySet<string>
}

export type ExplorerCheckedTreeState = {
  getItemState: (itemId: string) => ExplorerCheckedTreeItemState
  getToggleTargetIds: (itemId: string) => string[]
}

const DEFAULT_ITEM_STATE: ExplorerCheckedTreeItemState = {
  isChecked: false,
  isIndeterminate: false,
  showCheckbox: true,
}

export function createExplorerCheckedTreeState({
  items,
  checkedItems,
}: ExplorerCheckedTreeStateOptions): ExplorerCheckedTreeState {
  const selectionMemo = new Map<string, ExplorerCheckedTreeSelection>()

  // Explorer item ids identify a rendered view. File items may instead carry
  // the canonical Document id that owns tabs and chat context.
  const getStateId = (itemId: string): string => {
    const documentId = items[itemId]?.data.documentId
    return typeof documentId === 'string' ? documentId : itemId
  }

  const isSelectableItemId = (itemId: string): boolean =>
    !isPlaceholderItemId(itemId) && Boolean(items[itemId])

  const getPersistentChildIds = (itemId: string): string[] =>
    (items[itemId]?.children ?? [])
      .map(String)
      .filter((childId) => isSelectableItemId(childId))

  const selectableLeafMemo = new Map<string, boolean>()

  const hasSelectableLeaf = (itemId: string): boolean => {
    const memoized = selectableLeafMemo.get(itemId)
    if (memoized !== undefined) {
      return memoized
    }

    const item = items[itemId]
    if (!item || !isSelectableItemId(itemId)) {
      selectableLeafMemo.set(itemId, false)
      return false
    }
    if (!item.isFolder) {
      selectableLeafMemo.set(itemId, true)
      return true
    }

    const hasLeaf = getPersistentChildIds(itemId).some(hasSelectableLeaf)
    selectableLeafMemo.set(itemId, hasLeaf)
    return hasLeaf
  }

  const getSelection = (itemId: string): ExplorerCheckedTreeSelection => {
    if (!isSelectableItemId(itemId)) {
      return 'none'
    }

    const memoized = selectionMemo.get(itemId)
    if (memoized) {
      return memoized
    }

    const item = items[itemId]
    if (!item) {
      selectionMemo.set(itemId, 'none')
      return 'none'
    }

    const childIds = getPersistentChildIds(itemId)
    if (item.isFolder && !hasSelectableLeaf(itemId)) {
      selectionMemo.set(itemId, 'none')
      return 'none'
    }

    if (childIds.length === 0) {
      const selection = checkedItems.has(getStateId(itemId)) ? 'all' : 'none'
      selectionMemo.set(itemId, selection)
      return selection
    }

    // Folders are views over their descendants, not context sources in their
    // own right. Persisting a folder id makes an all-checked folder appear
    // correct while its files have not been selected.
    let hasAnyChecked = false
    let hasAllChecked = true

    for (const childId of childIds) {
      // An empty folder neither contributes context nor makes its ancestor
      // partially selected. Its own checkbox may still be rendered, but it
      // must not prevent a parent from selecting all real file descendants.
      if (!hasSelectableLeaf(childId)) {
        continue
      }
      const childSelection = getSelection(childId)
      if (childSelection !== 'none') {
        hasAnyChecked = true
      }
      if (childSelection !== 'all') {
        hasAllChecked = false
      }
    }

    const selection = hasAllChecked ? 'all' : hasAnyChecked ? 'some' : 'none'
    selectionMemo.set(itemId, selection)
    return selection
  }

  const getToggleTargetIds = (itemId: string): string[] => {
    if (!isSelectableItemId(itemId)) {
      return []
    }

    const targets: string[] = []
    const stack = [itemId]

    while (stack.length > 0) {
      const currentId = stack.pop()
      if (!currentId || !isSelectableItemId(currentId)) {
        continue
      }

      const item = items[currentId]
      if (!item) {
        continue
      }

      if (item.isFolder) {
        stack.push(...getPersistentChildIds(currentId))
      } else {
        targets.push(getStateId(currentId))
      }
    }

    return Array.from(new Set(targets))
  }

  const getItemState = (itemId: string): ExplorerCheckedTreeItemState => {
    if (isPlaceholderItemId(itemId)) {
      return {
        isChecked: false,
        isIndeterminate: false,
        showCheckbox: false,
      }
    }

    if (!items[itemId]) {
      return DEFAULT_ITEM_STATE
    }

    const item = items[itemId]
    const stateId = getStateId(itemId)
    const selection = item.isFolder ? getSelection(itemId) : null
    const isChecked = item.isFolder
      ? selection === 'all'
      : checkedItems.has(stateId)
    return {
      isChecked,
      isIndeterminate: selection === 'some',
      showCheckbox: true,
    }
  }

  return {
    getItemState,
    getToggleTargetIds,
  }
}
