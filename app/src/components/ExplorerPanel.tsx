import { useMemo, useState, useCallback, useEffect, useRef } from 'react'
import type { ButtonHTMLAttributes, CSSProperties, KeyboardEvent, MouseEvent, ReactNode } from 'react'
import type { DraggingPosition, TreeRef, TreeItem, TreeItemIndex } from 'react-complex-tree'
import {
  ControlledTreeEnvironment,
  InteractionMode,
  Tree,
} from 'react-complex-tree'
import 'react-complex-tree/lib/style.css'
import type {
  DirectoryNode,
  FileNode,
  TreeNode as TreeNodeType,
} from '../types/file-system'
import { isDirectoryNode } from '../types/file-system'
import {
  createPlaceholderItem,
  isPlaceholderItemId,
  normalizeCreateName,
  type ExplorerCreateKind,
  type ExplorerPlaceholderItem,
} from '../utils/explorer-create-flow'
import { createExplorerCheckedTreeState } from '../utils/explorer-checked-tree-state'
import {
  buildFilenameWithOriginalExtension,
  buildExplorerTreeData,
  createExplorerTreeDataWithPlaceholder,
  type ExplorerTreeData,
  findExplorerNodeById,
  isExplorerCreateEligible,
  isExplorerFavoriteEligible,
  isExplorerSectionId,
  isExplorerMutationEligible,
  isExplorerMoveEligible,
  migrateExpandedExplorerItemPaths,
  resolveCreateTargetParentId,
  validateExplorerItemName,
  validateExplorerMoveNameAvailable,
  validateSiblingNameAvailable,
} from '../utils/explorer-semantic-model'
import {
  DIRECTORY_COLLECTION_ID,
  EXPLORER_ENTRIES_ID,
  FILE_COLLECTION_ID,
} from '../utils/explorer-working-set'
import { getWorkspaceCapabilities, type WorkspaceCapabilities } from '../workspace-capabilities'
import {
  ContextMenu,
  getContextMenuPosition,
  isContextMenuKeyboardEvent,
  type ContextMenuAction,
} from './ContextMenu'
import { EditorNotice } from './EditorNotice'

const OPEN_FOLDERS_KEY = 'explorer-open-folders'
const EXPLORER_SECTION_STATE_KEY = 'explorer-section-state'
const PREVIEW_OPEN_DELAY_MS = 50
const TREE_ROOT_ITEM_ID_PREFIX = '__explorer-root__'
const TOAST_TIMEOUT_MS = 3000
const REVEAL_ITEM_MARGIN_PX = 10

type ExplorerContextMenuState = {
  x: number
  y: number
  triggerElement: HTMLElement | null
} & ({ itemId: string; targetParentId: string } | { favorite: FileNode })

type ExplorerSearchResult = {
  node: TreeNodeType
  parentPath: string
  ancestorIds: string[]
}

const ExplorerIcon = ({ children, className }: { children: ReactNode; className?: string }) => (
  <svg className={className} viewBox="0 0 20 20" aria-hidden="true" focusable="false">
    {children}
  </svg>
)

const OpenFileIcon = () => (
  <ExplorerIcon>
    <path d="M11.5 3.5H6a1.5 1.5 0 0 0-1.5 1.5v10A1.5 1.5 0 0 0 6 16.5h8A1.5 1.5 0 0 0 15.5 15V7.5zM11.5 3.5v4h4" fill="none" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.4" />
    <path d="M7 11.5h6m-2-2 2 2-2 2" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.4" />
  </ExplorerIcon>
)

const OpenFolderIcon = () => (
  <ExplorerIcon>
    <path d="M3 14.75V6.5a1.5 1.5 0 0 1 1.5-1.5h3l1.25 1.5h5.75A1.5 1.5 0 0 1 16 8v1" fill="none" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.4" />
    <path d="M3 14.75 5 9h12l-2 5.75A1.75 1.75 0 0 1 13.35 16H4a1 1 0 0 1-1-1.25Z" fill="none" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.4" />
  </ExplorerIcon>
)

const NewFileIcon = () => (
  <ExplorerIcon>
    <path d="M11.5 3.5H6a1.5 1.5 0 0 0-1.5 1.5v10A1.5 1.5 0 0 0 6 16.5h8A1.5 1.5 0 0 0 15.5 15V7.5z" fill="none" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.4" />
    <path d="M11.5 3.5v4h4" fill="none" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.4" />
    <path d="M8.25 10h3.5M10 8.25v3.5" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.4" />
  </ExplorerIcon>
)

const NewFolderIcon = () => (
  <ExplorerIcon>
    <path d="M2.75 6.5A1.75 1.75 0 0 1 4.5 4.75h3l1.25 1.5h6A1.75 1.75 0 0 1 16.5 8v6.25A1.75 1.75 0 0 1 14.75 16H4.5a1.75 1.75 0 0 1-1.75-1.75z" fill="none" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.4" />
    <path d="M9.5 9.25v4.5M7.25 11.5h4.5" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.4" />
  </ExplorerIcon>
)

const RefreshIcon = () => (
  <ExplorerIcon>
    <path d="M15.25 7.5A5.75 5.75 0 0 0 5.5 5.1" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.4" />
    <path d="M5.75 2.75v3.5h3.5" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.4" />
    <path d="M4.75 12.5A5.75 5.75 0 0 0 14.5 14.9" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.4" />
    <path d="M14.25 17.25v-3.5h-3.5" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.4" />
  </ExplorerIcon>
)

const SectionChevronIcon = ({ expanded }: { expanded: boolean }) => (
  <span className="rct-tree-item-arrow rct-tree-item-arrow-isFolder" aria-hidden="true">
    {expanded ? (
      <svg viewBox="0 0 16 16">
        <path fillRule="evenodd" clipRule="evenodd" d="M1.646 4.646a.5.5 0 0 1 .708 0L8 10.293l5.646-5.647a.5.5 0 0 1 .708.708l-6 6a.5.5 0 0 1-.708 0l-6-6a.5.5 0 0 1 0-.708z" className="rct-tree-item-arrow-path" />
      </svg>
    ) : (
      <svg viewBox="0 0 16 16">
        <path fillRule="evenodd" clipRule="evenodd" d="M4.646 1.646a.5.5 0 0 1 .708 0l6 6a.5.5 0 0 1 0 .708l-6 6a.5.5 0 0 1-.708-.708L10.293 8 4.646 2.354a.5.5 0 0 1 0-.708z" className="rct-tree-item-arrow-path" />
      </svg>
    )}
  </span>
)

type PersistedExpandedItems = Record<string, string[]>
type ExplorerSectionState = {
  favorites: boolean
  files: boolean
  directories: boolean
}

const defaultExplorerSectionState = (hasFavorites = false): ExplorerSectionState => ({
  favorites: hasFavorites,
  files: true,
  directories: true,
})

export const loadExplorerSectionState = (hasFavorites = false): ExplorerSectionState => {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(EXPLORER_SECTION_STATE_KEY) ?? '')
    if (
      !parsed || typeof parsed !== 'object' || Array.isArray(parsed)
      || typeof (parsed as Partial<ExplorerSectionState>).files !== 'boolean'
      || typeof (parsed as Partial<ExplorerSectionState>).directories !== 'boolean'
    ) {
      return defaultExplorerSectionState(hasFavorites)
    }

    return {
      favorites: typeof (parsed as Partial<ExplorerSectionState>).favorites === 'boolean'
        ? (parsed as ExplorerSectionState).favorites
        : hasFavorites,
      files: (parsed as ExplorerSectionState).files,
      directories: (parsed as ExplorerSectionState).directories,
    }
  } catch {
    return defaultExplorerSectionState(hasFavorites)
  }
}

export const saveExplorerSectionState = (state: ExplorerSectionState): void => {
  try {
    localStorage.setItem(EXPLORER_SECTION_STATE_KEY, JSON.stringify(state))
  } catch {
    /* storage full or unavailable */
  }
}

const getExpansionStorageKey = (tree: TreeNodeType): string => {
  if (!isDirectoryNode(tree) || tree.id !== EXPLORER_ENTRIES_ID) {
    return tree.id
  }

  const directories = tree.children.find((child) => child.id === DIRECTORY_COLLECTION_ID)
  const directoryIds = directories && isDirectoryNode(directories)
    ? directories.children.filter(isDirectoryNode).map((directory) => directory.id)
    : []

  return `${tree.id}:${directoryIds.join('|')}`
}

const loadPersistedExpandedItems = (): PersistedExpandedItems => {
  try {
    const stored = localStorage.getItem(OPEN_FOLDERS_KEY)
    if (!stored) return {}

    const parsed: unknown = JSON.parse(stored)
    if (!parsed || Array.isArray(parsed) || typeof parsed !== 'object') return {}

    return Object.fromEntries(
      Object.entries(parsed).filter((entry): entry is [string, string[]] =>
        Array.isArray(entry[1]) && entry[1].every((item) => typeof item === 'string'),
      ),
    )
  } catch {
    return {}
  }
}

export const loadOpenFolders = (workspaceId: string): string[] | null =>
  loadPersistedExpandedItems()[workspaceId] ?? null

export const saveOpenFolders = (workspaceId: string, folders: string[]): void => {
  try {
    localStorage.setItem(OPEN_FOLDERS_KEY, JSON.stringify({
      ...loadPersistedExpandedItems(),
      [workspaceId]: folders,
    }))
  } catch {
    /* storage full or unavailable */
  }
}

export interface RCTTreeData {
  rootItem: string
  items: Record<string, TreeItem>
}

export function getFileExtension(name: string): string {
  if (!name.includes('.')) return 'folder'
  const ext = name.split('.').pop()?.toLowerCase() ?? ''
  if (ext === 'md') return 'md'
  if (ext === 'pdf') return 'pdf'
  return 'generic'
}

export function getFilenameExtension(name: string): string {
  const dotIndex = name.lastIndexOf('.')
  if (dotIndex <= 0) {
    return ''
  }

  return name.slice(dotIndex)
}

export function getFilenameBasename(name: string): string {
  const extension = getFilenameExtension(name)
  return extension ? name.slice(0, -extension.length) : name
}

export function getExplorerTreeItemTitle(item: TreeItem | undefined): string {
  // React Complex Tree can keep an accessibility reference to a temporary
  // rename item for one render after that item was removed from our data.
  // A missing item has no useful title, but it must not unmount the app.
  if (!item) {
    return ''
  }

  return item.isFolder
    ? item.data.name
    : getFilenameBasename(item.data.name)
}

const adaptExplorerTreeData = (treeData: ExplorerTreeData): RCTTreeData => {
  const rootItemId = `${TREE_ROOT_ITEM_ID_PREFIX}:${treeData.rootItem}`
  const root = treeData.items[treeData.rootItem]
  const isSectionedExplorer = treeData.rootItem === EXPLORER_ENTRIES_ID

  return {
    rootItem: rootItemId,
    items: {
      ...Object.fromEntries(Object.values(treeData.items).map((item) => [item.id, {
        index: item.id,
        data: item.data,
        children: item.children,
        isFolder: item.isFolder,
        canRename: item.canRename,
        canMove: item.canMove,
      }])),
      [rootItemId]: {
        index: rootItemId,
        children: isSectionedExplorer ? root?.children : [treeData.rootItem],
        isFolder: true,
        canRename: false,
        canMove: false,
        data: { id: rootItemId, name: '__root__', kind: 'directory' },
      },
    },
  }
}

export function buildTreeData(node: TreeNodeType): RCTTreeData {
  return adaptExplorerTreeData(buildExplorerTreeData(node))
}

export function getExplorerItemTooltipPath(itemId: string, tree: TreeNodeType | null): string {
  if (!tree) return itemId

  const findPath = (node: TreeNodeType, ancestors: string[]): string | null => {
    const isCollection = [EXPLORER_ENTRIES_ID, FILE_COLLECTION_ID, DIRECTORY_COLLECTION_ID].includes(node.id)
    const nextAncestors = isCollection ? ancestors : [...ancestors, node.name]
    if (node.id === itemId || (!isDirectoryNode(node) && node.documentId === itemId)) {
      return nextAncestors.join('/')
    }

    if (isDirectoryNode(node)) {
      for (const child of node.children) {
        const path = findPath(child, nextAncestors)
        if (path) return path
      }
    }

    return null
  }

  return findPath(tree, []) ?? itemId
}

type ExplorerPanelProps = {
  tree: TreeNodeType | null
  /** True only while the app settles its first local workspace restoration. */
  isInitialWorkspaceRestorePending?: boolean
  workspaceMode?: 'real' | 'sample'
  workspaceCapabilities?: WorkspaceCapabilities
  status: 'idle' | 'loading' | 'ready' | 'error'
  message: string | null
  onDismissMessage?: () => void
  checkedFiles: Set<string>
  activeFileId: string | null
  panelSize: number
  onPickFolder: () => void
  onPickFile?: () => void
  onOpenExampleProject?: () => void
  onRefreshWorkspace: () => void
  onToggleChecked: (nodeId: string, checked: boolean) => void
  onOpenFile: (node: FileNode, openMode?: 'preview' | 'locked') => void
  onCreateFile: (parentId: string, name: string) => Promise<FileNode>
  onCreateFolder: (parentId: string, name: string) => Promise<DirectoryNode>
  onRenameItem?: (node: TreeNodeType, newName: string) => Promise<TreeNodeType>
  onMoveItem?: (node: TreeNodeType, targetParentId: string) => Promise<TreeNodeType>
  onDeleteItem?: (node: TreeNodeType) => void
  directoryIds?: string[]
  onCloseDirectory?: (directoryId: string) => void
  fileEntryIds?: string[]
  onCloseFileEntry?: (fileId: string) => void
  favorites?: FileNode[]
  onToggleFavorite?: (node: FileNode) => void
  onOpenFavorite?: (favorite: FileNode, openMode?: 'preview' | 'locked') => void
}

export function ExplorerPanel({
  tree,
  isInitialWorkspaceRestorePending = false,
  workspaceMode = 'real',
  workspaceCapabilities = getWorkspaceCapabilities(workspaceMode),
  status,
  message,
  onDismissMessage,
  checkedFiles,
  activeFileId,
  panelSize,
  onPickFolder,
  onPickFile = () => undefined,
  onOpenExampleProject = () => undefined,
  onRefreshWorkspace,
  onToggleChecked,
  onOpenFile,
  onCreateFile,
  onCreateFolder,
  onRenameItem = async () => {
    throw new Error('Rename is not available.')
  },
  onMoveItem = async () => {
    throw new Error('Move is not available.')
  },
  onDeleteItem = () => undefined,
  directoryIds = [],
  onCloseDirectory = () => undefined,
  fileEntryIds = [],
  onCloseFileEntry = () => undefined,
  favorites = [],
  onToggleFavorite = () => undefined,
  onOpenFavorite = () => undefined,
}: ExplorerPanelProps) {
  const defaultExpandedItems = useCallback((nextTree: TreeNodeType) => {
    if (!isDirectoryNode(nextTree) || nextTree.id !== EXPLORER_ENTRIES_ID) {
      return [nextTree.id]
    }

    const directories = nextTree.children.find((child) => child.id === DIRECTORY_COLLECTION_ID)
    if (!directories || !isDirectoryNode(directories)) {
      return []
    }

    return directories.children.filter(isDirectoryNode).flatMap((directory) => [
      directory.id,
      ...directory.children.filter(isDirectoryNode).map((child) => child.id),
    ])
  }, [])
  const [expandedItems, setExpandedItems] = useState<string[]>(() =>
    tree ? loadOpenFolders(getExpansionStorageKey(tree)) ?? defaultExpandedItems(tree) : [],
  )
  const [sectionState, setSectionState] = useState<ExplorerSectionState>(() => loadExplorerSectionState(favorites.length > 0))
  const [searchQuery, setSearchQuery] = useState('')
  const [pendingSearchFocusItemId, setPendingSearchFocusItemId] = useState<string | null>(null)
  const expandedWorkspaceKeyRef = useRef<string | null>(tree ? getExpansionStorageKey(tree) : null)
  const explorerEntryIdsRef = useRef({ files: fileEntryIds, directories: directoryIds })
  // Tree selection belongs to the current Explorer interaction. The active
  // Editor document may have more than one rendered Explorer view, and must
  // not turn into a multi-item RCT selection (which disables single-item DnD).
  const [selectedItems, setSelectedItems] = useState<string[]>([])
  const [focusedItem, setFocusedItem] = useState<TreeItemIndex | undefined>(
    () => tree?.id,
  )
  const [placeholderItem, setPlaceholderItem] = useState<ExplorerPlaceholderItem | null>(null)
  const [pendingRenameItemId, setPendingRenameItemId] = useState<string | null>(null)
  const [pendingRevealItemId, setPendingRevealItemId] = useState<string | null>(null)
  const [toastMessage, setToastMessage] = useState<string | null>(null)
  const [menu, setContextMenu] = useState<ExplorerContextMenuState | null>(null)
  const contextMenu = menu && 'itemId' in menu ? menu : null
  const [hoveredItemId, setHoveredItemId] = useState<string | null>(null)
  const pendingOpenTimeoutsRef = useRef(new Map<string, number>())
  const toastTimeoutRef = useRef<number | null>(null)
  const treeRef = useRef<TreeRef | null>(null)
  const filesTreeRef = useRef<TreeRef | null>(null)
  const directoriesTreeRef = useRef<TreeRef | null>(null)
  const panelRef = useRef<HTMLElement | null>(null)
  const searchInputRef = useRef<HTMLInputElement | null>(null)
  const isExplorerActiveRef = useRef(false)
  const explorerBodyRef = useRef<HTMLDivElement | null>(null)
  const directorySectionContentRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const updateActivePanel = (event: Event) => {
      isExplorerActiveRef.current = event.target instanceof Node
        && Boolean(panelRef.current?.contains(event.target))
    }
    const focusSearch = (event: globalThis.KeyboardEvent) => {
      if (!isExplorerActiveRef.current || event.defaultPrevented || (!event.ctrlKey && !event.metaKey)
        || event.altKey || event.shiftKey || event.key.toLowerCase() !== 'f') return

      event.preventDefault()
      searchInputRef.current?.focus()
      searchInputRef.current?.select()
    }

    document.addEventListener('pointerdown', updateActivePanel, true)
    document.addEventListener('focusin', updateActivePanel, true)
    document.addEventListener('keydown', focusSearch, true)
    return () => {
      document.removeEventListener('pointerdown', updateActivePanel, true)
      document.removeEventListener('focusin', updateActivePanel, true)
      document.removeEventListener('keydown', focusSearch, true)
    }
  }, [])

  const treeData = useMemo(() => {
    if (!tree) return null
    return buildExplorerTreeData(tree)
  }, [tree])
  const searchResults = useMemo(() => {
    const query = searchQuery.trim().toLocaleLowerCase()
    if (!tree || !query) return []

    const results: ExplorerSearchResult[] = []
    const visit = (node: TreeNodeType, parentNames: string[], ancestorIds: string[]) => {
      const isCollection = node.id === EXPLORER_ENTRIES_ID || isExplorerSectionId(node.id)
      if (!isCollection && node.name.toLocaleLowerCase().includes(query)) {
        results.push({ node, parentPath: parentNames.join('/') || 'Explorer', ancestorIds })
      }
      if (isDirectoryNode(node)) {
        const nextNames = isCollection ? parentNames : [...parentNames, node.name]
        const nextIds = node.id === EXPLORER_ENTRIES_ID ? ancestorIds : [...ancestorIds, node.id]
        node.children.forEach((child) => visit(child, nextNames, nextIds))
      }
    }
    visit(tree, [], [])
    return results
  }, [searchQuery, tree])
  const directoryIdSet = useMemo(() => new Set(directoryIds), [directoryIds])
  const fileEntryIdSet = useMemo(() => new Set(fileEntryIds), [fileEntryIds])
  const favoriteDocumentIdSet = useMemo(
    () => new Set(favorites.map((favorite) => favorite.documentId ?? favorite.id)),
    [favorites],
  )

  const mergedSemanticTreeData = useMemo(() => {
    if (!treeData || !tree) {
      return null
    }

    return createExplorerTreeDataWithPlaceholder(
      treeData,
      placeholderItem,
      workspaceCapabilities.canCreate,
    )
  }, [treeData, placeholderItem, workspaceCapabilities.canCreate])

  const mergedTreeData = useMemo(
    () => mergedSemanticTreeData && adaptExplorerTreeData(mergedSemanticTreeData),
    [mergedSemanticTreeData],
  )

  const checkedTreeState = useMemo(() => {
    if (!mergedSemanticTreeData) {
      return null
    }

    return createExplorerCheckedTreeState({
      items: mergedSemanticTreeData.items,
      checkedItems: checkedFiles,
    })
  }, [checkedFiles, mergedSemanticTreeData])

  const showToast = useCallback((nextMessage: string) => {
    setToastMessage(nextMessage)
    if (toastTimeoutRef.current !== null) {
      window.clearTimeout(toastTimeoutRef.current)
    }
    toastTimeoutRef.current = window.setTimeout(() => {
      setToastMessage(null)
      toastTimeoutRef.current = null
    }, TOAST_TIMEOUT_MS)
  }, [])

  useEffect(() => {
    if (!treeData || !tree) {
      expandedWorkspaceKeyRef.current = null
      setExpandedItems([])
      return
    }

    const workspaceKey = getExpansionStorageKey(tree)
    if (expandedWorkspaceKeyRef.current !== workspaceKey) {
      expandedWorkspaceKeyRef.current = workspaceKey
      setExpandedItems(loadOpenFolders(workspaceKey) ?? defaultExpandedItems(tree))
      return
    }

    setExpandedItems((current) => {
      const nextExpandedItems = current.filter((itemId) => treeData.items[itemId]?.isFolder)
      if (nextExpandedItems.length === current.length) return current

      saveOpenFolders(workspaceKey, nextExpandedItems)
      return nextExpandedItems
    })
  }, [defaultExpandedItems, tree, treeData])

  useEffect(() => {
    const previous = explorerEntryIdsRef.current
    const addedFile = fileEntryIds.some((id) => !previous.files.includes(id))
    const addedDirectoryIds = directoryIds.filter((id) => !previous.directories.includes(id))
    const addedDirectory = addedDirectoryIds.length > 0

    explorerEntryIdsRef.current = { files: fileEntryIds, directories: directoryIds }
    // Restored Explorer Entries arrive after the initial empty render. They
    // establish the baseline for later user-opened entries; they must not
    // override the section and folder expansion state restored from storage.
    if (isInitialWorkspaceRestorePending) return

    if (!addedFile && !addedDirectory) return

    setSectionState((current) => {
      const next = {
        favorites: current.favorites,
        files: addedFile ? true : current.files,
        directories: addedDirectory ? true : current.directories,
      }
      if (
        next.favorites === current.favorites
        && next.files === current.files
        && next.directories === current.directories
      ) {
        return current
      }
      saveExplorerSectionState(next)
      return next
    })

    if (addedDirectory) {
      setExpandedItems((current) => {
        const next = [...new Set([...current, ...addedDirectoryIds])]
        if (next.length === current.length || !tree) return current
        saveOpenFolders(getExpansionStorageKey(tree), next)
        return next
      })
    }
  }, [directoryIds, fileEntryIds, isInitialWorkspaceRestorePending, tree])

  useEffect(() => {
    if (!treeData || !tree) {
      setFocusedItem(undefined)
      return
    }

    setFocusedItem((current) =>
      current !== undefined && treeData.items[String(current)]
        ? current
        : tree.id,
    )
  }, [tree?.id, treeData])

  useEffect(() => () => {
    pendingOpenTimeoutsRef.current.forEach((timeoutId) => window.clearTimeout(timeoutId))
    pendingOpenTimeoutsRef.current.clear()
    if (toastTimeoutRef.current !== null) {
      window.clearTimeout(toastTimeoutRef.current)
    }
  }, [])

  useEffect(() => {
    if (!pendingRevealItemId || !explorerBodyRef.current || !mergedTreeData?.items[pendingRevealItemId]) {
      return
    }

    const renderedItem = Array.from(
      explorerBodyRef.current.querySelectorAll<HTMLElement>('[data-explorer-item-id], [data-item-index]'),
    ).find((element) =>
      element.dataset.explorerItemId === pendingRevealItemId
      || element.dataset.itemIndex === pendingRevealItemId,
    )

    if (!renderedItem) {
      return
    }

    renderedItem.scrollIntoView({ block: 'nearest' })

    const containerRect = explorerBodyRef.current.getBoundingClientRect()
    const itemRect = renderedItem.getBoundingClientRect()
    const topOverflow = containerRect.top + REVEAL_ITEM_MARGIN_PX - itemRect.top
    const bottomOverflow = itemRect.bottom - (containerRect.bottom - REVEAL_ITEM_MARGIN_PX)

    if (topOverflow > 0) {
      explorerBodyRef.current.scrollTop -= topOverflow
    } else if (bottomOverflow > 0) {
      explorerBodyRef.current.scrollTop += bottomOverflow
    }

    setPendingRevealItemId((current) => (current === pendingRevealItemId ? null : current))
  }, [expandedItems, mergedTreeData, pendingRevealItemId])

  useEffect(() => {
    if (searchQuery.trim() || !pendingSearchFocusItemId) return
    const itemId = pendingSearchFocusItemId
    const targetTree = tree?.id === EXPLORER_ENTRIES_ID ? directoriesTreeRef.current : treeRef.current
    if (!targetTree) return
    targetTree.focusItem(itemId)
    setPendingSearchFocusItemId(null)
  }, [pendingSearchFocusItemId, searchQuery, tree])

  useEffect(() => {
    if (!pendingRenameItemId || !mergedTreeData?.items[pendingRenameItemId]) {
      return
    }

    const renameItemId = pendingRenameItemId
    const handle = window.setTimeout(() => {
      treeRef.current?.startRenamingItem(renameItemId)
      filesTreeRef.current?.startRenamingItem(renameItemId)
      directoriesTreeRef.current?.startRenamingItem(renameItemId)
      setPendingRenameItemId((current) => (current === renameItemId ? null : current))
    }, 0)

    return () => window.clearTimeout(handle)
  }, [mergedTreeData, pendingRenameItemId])

  const expandItemById = useCallback((itemId: string) => {
    if (!tree) return

    if (isExplorerSectionId(itemId)) {
      setSectionState((current) => {
        const key = itemId === FILE_COLLECTION_ID ? 'files' : 'directories'
        if (current[key]) return current
        const next = { ...current, [key]: true }
        saveExplorerSectionState(next)
        return next
      })
      return
    }

    setExpandedItems((current) => {
      if (current.includes(itemId)) {
        return current
      }

      const nextExpandedItems = [...current, itemId]
      saveOpenFolders(getExpansionStorageKey(tree), nextExpandedItems)
      return nextExpandedItems
    })
  }, [tree])

  const collapseItemById = useCallback((itemId: string) => {
    if (!tree) return

    if (isExplorerSectionId(itemId)) {
      setSectionState((current) => {
        const key = itemId === FILE_COLLECTION_ID ? 'files' : 'directories'
        if (!current[key]) return current
        const next = { ...current, [key]: false }
        saveExplorerSectionState(next)
        return next
      })
      return
    }

    setExpandedItems((current) => {
      const nextExpandedItems = current.filter((id) => id !== itemId)
      if (nextExpandedItems.length === current.length) return current

      saveOpenFolders(getExpansionStorageKey(tree), nextExpandedItems)
      return nextExpandedItems
    })
  }, [tree])

  const migrateExpandedItemPath = useCallback((
    previousItemId: string,
    nextItemId: string,
    previousExpandedItems: string[],
  ) => {
    if (!tree || previousItemId === nextItemId) return

    setExpandedItems(() => {
      const nextExpandedItems = migrateExpandedExplorerItemPaths(
        previousExpandedItems,
        previousItemId,
        nextItemId,
      )
      saveOpenFolders(getExpansionStorageKey(tree), nextExpandedItems)
      return nextExpandedItems
    })
  }, [tree])

  const removePlaceholderItem = useCallback(() => {
    setPlaceholderItem(null)
    setPendingRenameItemId(null)
  }, [])

  const handleSelectItems = (_items: TreeItemIndex[], _treeId: string) => {
    if (!tree) return
    const itemId = String(_items[0])
    setSelectedItems([itemId])
    const node = findExplorerNodeById(tree, itemId)

    if (node && !isDirectoryNode(node)) {
      const existingTimeout = pendingOpenTimeoutsRef.current.get(node.id)
      if (existingTimeout !== undefined) {
        window.clearTimeout(existingTimeout)
      }
      const timeoutId = window.setTimeout(() => {
        onOpenFile(node, 'preview')
        pendingOpenTimeoutsRef.current.delete(node.id)
      }, PREVIEW_OPEN_DELAY_MS)
      pendingOpenTimeoutsRef.current.set(node.id, timeoutId)
    }
  }

  const handleFocusItem = useCallback((item: TreeItem, _treeId: string) => {
    setFocusedItem(item.index)
  }, [])

  const handleItemDoubleClick = useCallback((itemId: string) => {
    if (!tree) return
    const pendingTimeout = pendingOpenTimeoutsRef.current.get(itemId)
    if (pendingTimeout !== undefined) {
      window.clearTimeout(pendingTimeout)
      pendingOpenTimeoutsRef.current.delete(itemId)
    }
    setSelectedItems([itemId])
    const node = findExplorerNodeById(tree, itemId)
    if (node && !isDirectoryNode(node)) {
      onOpenFile(node, 'locked')
    }
  }, [onOpenFile, tree])

  const handleCheckboxChange = useCallback((_item: TreeItem, checked: boolean) => {
    checkedTreeState
      ?.getToggleTargetIds(String(_item.index))
      .forEach((nodeId) => onToggleChecked(nodeId, checked))
  }, [checkedTreeState, onToggleChecked])

  const handleFileModifierClick = useCallback((
    event: MouseEvent<HTMLElement>,
    item: TreeItem,
    isChecked: boolean,
  ): boolean => {
    if (!event.ctrlKey && !event.metaKey) {
      return false
    }

    event.preventDefault()
    event.stopPropagation()
    handleCheckboxChange(item, !isChecked)
    return true
  }, [handleCheckboxChange])

  const handleExpandItem = useCallback((_item: TreeItem, _treeId: string) => {
    expandItemById(String(_item.index))
  }, [expandItemById])

  const handleCollapseItem = useCallback((_item: TreeItem, _treeId: string) => {
    collapseItemById(String(_item.index))
  }, [collapseItemById])

  const handleFolderRowClick = useCallback((
    event: MouseEvent<HTMLElement>,
    item: TreeItem,
    isExpanded: boolean,
  ) => {
    if (event.detail > 1 || !item.isFolder) {
      return
    }

    event.preventDefault()
    event.stopPropagation()
    setSelectedItems([String(item.index)])

    if (isExpanded) {
      handleCollapseItem(item, 'explorer')
      return
    }

    handleExpandItem(item, 'explorer')
  }, [handleCollapseItem, handleExpandItem])

  const openItemContextMenu = useCallback((
    item: TreeItem,
    position: { x: number; y: number },
    triggerElement: HTMLElement | null,
  ): boolean => {
    if (
      !tree
      || (!workspaceCapabilities.canCreate && !workspaceCapabilities.canRename && !workspaceCapabilities.canDelete)
      || isPlaceholderItemId(String(item.index))
    ) {
      return false
    }

    pendingOpenTimeoutsRef.current.forEach((timeoutId) => window.clearTimeout(timeoutId))
    pendingOpenTimeoutsRef.current.clear()

    const itemId = String(item.index)
    const targetParentId = resolveCreateTargetParentId(tree, itemId)
    setSelectedItems([itemId])
    setContextMenu({
      itemId,
      targetParentId,
      ...position,
      triggerElement,
    })
    return true
  }, [
    tree,
    workspaceCapabilities.canCreate,
    workspaceCapabilities.canDelete,
    workspaceCapabilities.canRename,
  ])

  const handleItemContextMenu = useCallback((
    event: MouseEvent<HTMLElement>,
    item: TreeItem,
  ) => {
    const triggerElement = event.currentTarget.closest('button')
    if (!openItemContextMenu(item, { x: event.clientX, y: event.clientY }, triggerElement)) {
      return
    }

    event.preventDefault()
    event.stopPropagation()
  }, [openItemContextMenu])

  const handleExplorerKeyboardContextMenu = useCallback((event: KeyboardEvent<HTMLDivElement>) => {
    if (event.defaultPrevented || !isContextMenuKeyboardEvent(event) || !mergedTreeData) {
      return
    }

    const eventTarget = event.target instanceof HTMLElement ? event.target : null
    const targetItemId = eventTarget?.closest<HTMLElement>('[data-explorer-item-id]')?.dataset.explorerItemId
    const itemId = targetItemId ?? (focusedItem === undefined ? null : String(focusedItem))
    if (!itemId) {
      return
    }
    const item = mergedTreeData.items[itemId]
    const itemContainer = Array.from(
      explorerBodyRef.current?.querySelectorAll<HTMLElement>('[data-explorer-item-id]') ?? [],
    ).find((element) => element.dataset.explorerItemId === itemId)
    const triggerElement = eventTarget?.closest<HTMLElement>('button')
      ?? itemContainer?.querySelector<HTMLElement>('button')
      ?? null
    if (!item || !triggerElement) {
      return
    }

    if (!openItemContextMenu(item, getContextMenuPosition(triggerElement), triggerElement)) {
      return
    }

    event.preventDefault()
    event.stopPropagation()
  }, [focusedItem, mergedTreeData, openItemContextMenu])

  const startCreateFlow = useCallback((kind: ExplorerCreateKind, targetParentId: string) => {
    if (!tree) {
      return
    }

    if (!workspaceCapabilities.canCreate) {
      showToast('Example project is read-only. Open a Directory to create files.')
      return
    }

    setContextMenu(null)

    if (placeholderItem) {
      if (placeholderItem.name !== undefined) return
      setSelectedItems([placeholderItem.id])
      setPendingRenameItemId(placeholderItem.id)
      setPendingRevealItemId(placeholderItem.id)
      return
    }

    expandItemById(targetParentId)

    const nextPlaceholder = createPlaceholderItem(targetParentId, kind)
    setPlaceholderItem(nextPlaceholder)
    setSelectedItems([nextPlaceholder.id])
    setPendingRenameItemId(nextPlaceholder.id)
    setPendingRevealItemId(nextPlaceholder.id)
  }, [expandItemById, placeholderItem, showToast, tree, workspaceCapabilities.canCreate])

  const handleDeleteItem = useCallback((itemId: string) => {
    if (!tree) {
      return
    }

    if (!isExplorerMutationEligible({
      tree,
      itemId,
      directoryEntryIds: directoryIdSet,
      fileEntryIds: fileEntryIdSet,
      canMutate: true,
    })) {
      setContextMenu(null)
      return
    }

    if (!workspaceCapabilities.canDelete) {
      showToast('Example project is read-only. Open a Directory to delete files.')
      setContextMenu(null)
      return
    }

    const node = findExplorerNodeById(tree, itemId)
    if (!node) {
      showToast('Could not find the selected item.')
      setContextMenu(null)
      return
    }

    setContextMenu(null)
    onDeleteItem(node)
  }, [directoryIdSet, fileEntryIdSet, onDeleteItem, showToast, tree, workspaceCapabilities.canDelete])

  const startRenameFlow = useCallback((itemId: string) => {
    if (!tree) {
      return
    }

    if (!isExplorerMutationEligible({
      tree,
      itemId,
      directoryEntryIds: directoryIdSet,
      fileEntryIds: fileEntryIdSet,
      canMutate: true,
    })) {
      setContextMenu(null)
      return
    }

    if (!workspaceCapabilities.canRename) {
      showToast('Example project is read-only. Open a Directory to rename files.')
      setContextMenu(null)
      return
    }

    const node = findExplorerNodeById(tree, itemId)
    if (!node) {
      showToast('Could not find the selected item.')
      setContextMenu(null)
      return
    }

    setContextMenu(null)
    setSelectedItems([itemId])
    setPendingRenameItemId(itemId)
    setPendingRevealItemId(itemId)
  }, [directoryIdSet, fileEntryIdSet, showToast, tree, workspaceCapabilities.canRename])

  const handleRenameItem = useCallback(async (item: TreeItem, name: string) => {
    if (!placeholderItem || String(item.index) !== placeholderItem.id) {
      if (!tree) {
        return
      }

      if (!workspaceCapabilities.canRename) {
        showToast('Example project is read-only. Open a Directory to rename files.')
        return
      }

      const itemId = String(item.index)
      if (!isExplorerMutationEligible({
        tree,
        itemId,
        directoryEntryIds: directoryIdSet,
        fileEntryIds: fileEntryIdSet,
        canMutate: true,
      })) {
        return
      }

      const node = findExplorerNodeById(tree, itemId)
      if (!node) {
        showToast('Could not find the selected item.')
        return
      }

      const trimmedName = name.trim()
      const validationError = validateExplorerItemName(trimmedName)
      if (validationError) {
        showToast(validationError)
        return
      }

      const nextName = isDirectoryNode(node)
        ? trimmedName
        : buildFilenameWithOriginalExtension(node.name, trimmedName)
      const duplicateError = validateSiblingNameAvailable(tree, node.id, nextName)
      if (duplicateError) {
        showToast(duplicateError)
        return
      }

      try {
        const renamedNode = await onRenameItem(node, nextName)
        migrateExpandedItemPath(node.id, renamedNode.id, expandedItems)
        setSelectedItems([renamedNode.id])
        setPendingRevealItemId(renamedNode.id)
      } catch {
        showToast(
          isDirectoryNode(node)
            ? 'Could not rename the selected folder.'
            : 'Could not rename the selected file.',
        )
      }
      return
    }

    if (placeholderItem.name !== undefined) return

    const validationError = validateExplorerItemName(name)
    if (validationError) {
      showToast(validationError)
      removePlaceholderItem()
      return
    }

    const normalizedName = normalizeCreateName(name, placeholderItem.kind)
    setPlaceholderItem({ ...placeholderItem, name: normalizedName })
    try {
      if (placeholderItem.kind === 'file') {
        const createdFile = await onCreateFile(placeholderItem.parentId, normalizedName)
        removePlaceholderItem()
        setSelectedItems([createdFile.id])
        setPendingRevealItemId(createdFile.id)
        onOpenFile(createdFile, 'locked')
        return
      }

      const createdFolder = await onCreateFolder(placeholderItem.parentId, normalizedName)
      removePlaceholderItem()
      expandItemById(createdFolder.id)
      setSelectedItems([createdFolder.id])
      setPendingRevealItemId(createdFolder.id)
    } catch {
      showToast(
        placeholderItem.kind === 'file'
          ? 'Could not create the new file.'
          : 'Could not create the new folder.',
      )
      removePlaceholderItem()
    }
  }, [
    expandItemById,
    expandedItems,
    onCreateFile,
    onCreateFolder,
    migrateExpandedItemPath,
    onOpenFile,
    onRenameItem,
    placeholderItem,
    removePlaceholderItem,
    showToast,
    tree,
    directoryIdSet,
    fileEntryIdSet,
    workspaceCapabilities.canRename,
  ])

  const handleAbortRenamingItem = useCallback((item: TreeItem) => {
    if (placeholderItem && placeholderItem.name === undefined && String(item.index) === placeholderItem.id) {
      removePlaceholderItem()
    }
  }, [placeholderItem, removePlaceholderItem])

  const resolveFolderDropTargetId = useCallback((target: DraggingPosition): string | null => {
    if (target.targetType !== 'item') {
      return null
    }

    const targetItemId = String(target.targetItem)
    const targetItem = mergedTreeData?.items[targetItemId]
    return targetItem?.isFolder ? targetItemId : null
  }, [mergedTreeData])

  const validateMoveTarget = useCallback((
    items: TreeItem[],
    target: DraggingPosition,
  ): boolean => {
    if (!tree || !workspaceCapabilities.canMove || items.length !== 1) {
      return false
    }

    const sourceId = String(items[0].index)
    const targetParentId = resolveFolderDropTargetId(target)
    if (
      !targetParentId
      || sourceId === tree.id
      || directoryIdSet.has(sourceId)
      || fileEntryIdSet.has(sourceId)
      || targetParentId === EXPLORER_ENTRIES_ID
      || isExplorerSectionId(targetParentId)
      || isPlaceholderItemId(sourceId)
      || sourceId === targetParentId
      || targetParentId.startsWith(`${sourceId}/`)
    ) {
      return false
    }

    return isExplorerMoveEligible({
      tree,
      sourceId,
      targetParentId,
      directoryEntryIds: directoryIdSet,
      fileEntryIds: fileEntryIdSet,
      canMove: workspaceCapabilities.canMove,
    })
  }, [directoryIdSet, fileEntryIdSet, resolveFolderDropTargetId, tree, workspaceCapabilities.canMove])

  const handleCanDrag = useCallback((items: TreeItem[]) => {
    if (!tree || !workspaceCapabilities.canMove || items.length !== 1) {
      return false
    }

    const itemId = String(items[0].index)
    return itemId !== tree.id
      && !directoryIdSet.has(itemId)
      && !fileEntryIdSet.has(itemId)
      && !isPlaceholderItemId(itemId)
      && Boolean(findExplorerNodeById(tree, itemId))
  }, [directoryIdSet, fileEntryIdSet, tree, workspaceCapabilities.canMove])

  const handleDrop = useCallback(async (
    items: TreeItem[],
    target: DraggingPosition,
  ) => {
    if (!validateMoveTarget(items, target)) {
      showToast('Cannot move the selected item there.')
      return
    }

    const sourceId = String(items[0].index)
    const targetParentId = resolveFolderDropTargetId(target)
    if (!tree || !targetParentId) {
      showToast('Could not find the selected item.')
      return
    }

    const sourceNode = findExplorerNodeById(tree, sourceId)
    if (!sourceNode) {
      showToast('Could not find the selected item.')
      return
    }

    const duplicateError = validateExplorerMoveNameAvailable(tree, sourceId, targetParentId)
    if (duplicateError) {
      showToast(duplicateError)
      return
    }

    try {
      const movedNode = await onMoveItem(sourceNode, targetParentId)
      migrateExpandedItemPath(sourceNode.id, movedNode.id, expandedItems)
      setSelectedItems([movedNode.id])
      setPendingRevealItemId(movedNode.id)
      expandItemById(targetParentId)
    } catch {
      showToast(
        isDirectoryNode(sourceNode)
          ? 'Could not move the selected folder.'
          : 'Could not move the selected file.',
      )
    }
  }, [
    expandItemById,
    expandedItems,
    migrateExpandedItemPath,
    onMoveItem,
    resolveFolderDropTargetId,
    showToast,
    tree,
    validateMoveTarget,
  ])

  const directoryActionLabel = directoryIds.length ? 'Open another directory' : 'Open directory'
  const canRefreshWorkspace =
    workspaceCapabilities.canRefresh && Boolean(tree) && status !== 'loading'
  // Only opened Directories provide writable parents for creation.
  const createDirectoryIds = directoryIds.length
    ? directoryIds
    : tree && tree.id !== EXPLORER_ENTRIES_ID
      ? [tree.id]
      : []
  const handleDirectorySectionWhitespaceContextMenu = useCallback((
    event: MouseEvent<HTMLElement>,
  ) => {
    if (!tree) {
      return
    }

    const targetParentId = resolveCreateTargetParentId(tree, selectedItems[0] ?? null)
    if (!isExplorerCreateEligible({
      tree,
      targetParentId,
      directoryEntryIds: new Set(createDirectoryIds),
      canCreate: workspaceCapabilities.canCreate,
    })) {
      return
    }

    const eventTarget = event.target instanceof Element ? event.target : null
    if (
      !sectionState.directories
      || eventTarget?.closest('[data-explorer-item-id]')
      || event.clientY < (directorySectionContentRef.current?.getBoundingClientRect().top ?? Infinity)
    ) {
      return
    }

    event.preventDefault()
    event.stopPropagation()
    setContextMenu({
      itemId: DIRECTORY_COLLECTION_ID,
      targetParentId,
      x: event.clientX,
      y: event.clientY,
      triggerElement: null,
    })
  }, [
    createDirectoryIds,
    sectionState.directories,
    selectedItems,
    tree,
    workspaceCapabilities.canCreate,
  ])
  const headerContent = (
    <div className="explorer-header-actions" aria-label="Explorer actions">
      <span className="explorer-header-label">Explorer</span>
      {workspaceMode !== 'sample' ? (
        <button
          type="button"
          className="action-button action-button--icon action-button--ghost explorer-refresh-button"
          onClick={onRefreshWorkspace}
          aria-label="Refresh explorer"
          data-tooltip="Refresh explorer"
          disabled={!canRefreshWorkspace}
        >
          <RefreshIcon />
        </button>
      ) : null}
      <div className="explorer-search">
        <input
          ref={searchInputRef}
          type="search"
          aria-label="Search files and folders"
          placeholder="Search files and folders"
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.target.value)}
          onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
            if (event.key === 'Escape') {
              event.stopPropagation()
              setSearchQuery('')
            }
          }}
        />
        {searchQuery ? (
          <button type="button" aria-label="Clear search" onClick={() => setSearchQuery('')}>
            ×
          </button>
        ) : null}
      </div>
    </div>
  )
  const searchResultsView = (
    <div className="explorer-search-results" aria-label="Search results">
      {searchResults.length ? searchResults.map(({ node, parentPath, ancestorIds }) => (
        <button
          type="button"
          className="explorer-search-result"
          key={node.id}
          aria-label={`${isDirectoryNode(node) ? 'Reveal' : 'Open'} ${node.name} in ${parentPath}`}
          data-tooltip={getExplorerItemTooltipPath(node.id, tree)}
          onClick={() => {
            if (!isDirectoryNode(node)) {
              handleSelectItems([node.id], '')
              return
            }
            setSearchQuery('')
            ancestorIds.forEach(expandItemById)
            expandItemById(node.id)
            setSelectedItems([node.id])
            setFocusedItem(node.id)
            setPendingRevealItemId(node.id)
            setPendingSearchFocusItemId(node.id)
          }}
          onDoubleClick={() => {
            if (!isDirectoryNode(node)) handleItemDoubleClick(node.id)
          }}
        >
          <span className={`tree-file-icon tree-file-icon-${isDirectoryNode(node) ? 'folder' : getFileExtension(node.name)}`} aria-hidden="true" />
          <span className="explorer-search-result__text">
            <span className="explorer-search-result__name">{isDirectoryNode(node) ? node.name : getFilenameBasename(node.name)}</span>
            <span className="explorer-search-result__path">{parentPath}</span>
          </span>
        </button>
      )) : <div className="explorer-search-results__empty">No matching files or folders.</div>}
    </div>
  )
  const favoritesSection = (
    <section
      className={`explorer-section explorer-section--favorites explorer-favorites${sectionState.favorites ? ' explorer-section--expanded' : ' explorer-section--collapsed'}`}
      aria-label="Favorites"
    >
      <div className="explorer-section__header">
        <button
          type="button"
          className="explorer-section__toggle"
          aria-label="Favorites"
          aria-expanded={sectionState.favorites}
          onClick={() => setSectionState((current) => {
            const next = { ...current, favorites: !current.favorites }
            saveExplorerSectionState(next)
            return next
          })}
        >
          <span className="explorer-section__label" data-tooltip="Favorites">
            <SectionChevronIcon expanded={sectionState.favorites} />
            Favorites
          </span>
        </button>
      </div>
      {sectionState.favorites ? (
        <div className="explorer-section__content">
          {favorites.length ? (
            <div className="explorer-favorites__tiles">
              {favorites.map((favorite) => (
                <button
                  type="button"
                  className="explorer-favorite-tile"
                  key={favorite.id}
                  onKeyDown={(event) => {
                    if (isContextMenuKeyboardEvent(event)) {
                      event.preventDefault()
                      setContextMenu({
                        favorite,
                        triggerElement: event.currentTarget,
                        ...getContextMenuPosition(event.currentTarget),
                      })
                    }
                  }}
                  onContextMenu={(event) => {
                    event.preventDefault()
                    event.stopPropagation()
                    setContextMenu({
                      favorite,
                      triggerElement: event.currentTarget,
                      x: event.clientX,
                      y: event.clientY,
                    })
                  }}
                  onClick={() => onOpenFavorite(favorite)}
                  onDoubleClick={() => onOpenFavorite(favorite, 'locked')}
                >
                  {getFilenameBasename(favorite.name)}
                </button>
              ))}
            </div>
          ) : <div className="explorer-section__empty">No favorites yet.</div>}
          {menu && 'favorite' in menu ? (
            <ContextMenu
              label="Favorite actions"
              position={menu}
              actions={[{
                id: 'toggle-favorite',
                label: 'Remove from Favorites',
                onSelect: () => onToggleFavorite(menu.favorite),
              }]}
              returnFocusTo={menu.triggerElement}
              onDismiss={() => setContextMenu(null)}
            />
          ) : null}
        </div>
      ) : null}
    </section>
  )
  const renderEmptyPicker = (isFilesSection: boolean) => (
    <div className="explorer-section__empty-picker">
      <button
        type="button"
        className="action-button"
        disabled={status === 'loading'}
        onClick={isFilesSection ? onPickFile : onPickFolder}
      >
        {isFilesSection ? <OpenFileIcon /> : <OpenFolderIcon />}
        {isFilesSection ? 'Open a file' : 'Open a directory'}
      </button>
      <span>
        {isFilesSection
          ? 'PDF or Markdown from your computer'
          : 'Choose a project folder from your computer. It can be empty or already contain PDFs and Markdown files. You can open more folders.'}
      </span>
    </div>
  )

  if (isInitialWorkspaceRestorePending) {
    return (
      <section
        ref={panelRef}
        className="panel panel--explorer"
        data-testid="panel-explorer"
        data-panel-size={panelSize}
        aria-busy="true"
      >
        <div className="panel-header panel-header--explorer">
          {headerContent}
        </div>
        <div className="panel-body panel-body--workspace-restoration rct-tree-container">
          <div className="workspace-restoration-status" role="status" aria-live="polite" aria-label="Restoring workspace">
            Restoring workspace…
          </div>
          <div
            className="workspace-restoration-placeholder workspace-restoration-placeholder--explorer"
            data-testid="explorer-restoration-placeholder"
            aria-hidden="true"
          >
            <span className="workspace-restoration-line workspace-restoration-line--branch" />
            <span className="workspace-restoration-line workspace-restoration-line--leaf" />
            <span className="workspace-restoration-line workspace-restoration-line--leaf workspace-restoration-line--short" />
            <span className="workspace-restoration-line workspace-restoration-line--leaf" />
          </div>
        </div>
      </section>
    )
  }

  if (!tree) {
    return (
      <section
        ref={panelRef}
        className="panel panel--explorer"
        data-testid="panel-explorer"
        data-panel-size={panelSize}
        aria-busy="false"
      >
        <div className="panel-header panel-header--explorer">
          {headerContent}
        </div>
        <div className="panel-body panel-body--empty-state rct-tree-container">
          {message ? <EditorNotice key={message} message={message} onDismiss={onDismissMessage} /> : null}
          {searchQuery.trim() ? searchResultsView : favoritesSection}
          {!searchQuery.trim() ? (
          <>
          {(['files', 'directories'] as const).map((section) => {
            const isFilesSection = section === 'files'
            const label = isFilesSection ? 'Files' : 'Directories'
            const pickerLabel = isFilesSection ? 'Open file' : 'Open directory'
            return (
              <div className={`explorer-section explorer-section--${section}${sectionState[section] ? ' explorer-section--expanded' : ' explorer-section--collapsed'}`} key={section}>
                <div className="explorer-section__header">
                  <button
                    type="button"
                    className="explorer-section__toggle"
                    aria-label={label}
                    aria-expanded={sectionState[section]}
                    onClick={() => setSectionState((current) => {
                      const next = { ...current, [section]: !current[section] }
                      saveExplorerSectionState(next)
                      return next
                    })}
                  >
                    <span className="explorer-section__label" data-tooltip={label}>
                      <SectionChevronIcon expanded={sectionState[section]} />
                      {label}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="action-button action-button--icon action-button--ghost explorer-section__open-button"
                    aria-label={pickerLabel}
                    data-tooltip={pickerLabel}
                    disabled={status === 'loading'}
                    onClick={isFilesSection ? onPickFile : onPickFolder}
                  >
                    {isFilesSection ? <OpenFileIcon /> : <OpenFolderIcon />}
                  </button>
                </div>
                <div className="explorer-section__content">
                  {sectionState[section] ? renderEmptyPicker(isFilesSection) : null}
                </div>
              </div>
            )
          })}
          <div className="panel-empty-actions">
            <button
              type="button"
              className="action-button action-button--text"
              onClick={onOpenExampleProject}
            >
              View example project
            </button>
          </div>
          </>
          ) : null}
        </div>
      </section>
    )
  }

  const workspaceKey = getExpansionStorageKey(tree)
  const workspaceExpandedItems = expandedWorkspaceKeyRef.current === workspaceKey
    ? expandedItems
    : loadOpenFolders(workspaceKey) ?? defaultExpandedItems(tree)
  const visibleExpandedItems = workspaceExpandedItems.filter((itemId) =>
    !isExplorerSectionId(itemId) && Boolean(mergedTreeData?.items[itemId]?.isFolder),
  )
  const treeViewState = {
    focusedItem,
    selectedItems,
    expandedItems: visibleExpandedItems,
  }
  const viewState = tree.id === EXPLORER_ENTRIES_ID
    ? {
        'explorer-files': treeViewState,
        'explorer-directories': treeViewState,
      }
    : { explorer: treeViewState }

  const renderExplorerTreeSection = (section: keyof ExplorerSectionState) => {
    const isFilesSection = section === 'files'
    const itemId = isFilesSection ? FILE_COLLECTION_ID : DIRECTORY_COLLECTION_ID
    const label = isFilesSection ? 'Files' : 'Directories'
    const pickerLabel = isFilesSection ? 'Open file' : directoryActionLabel
    const isExpanded = sectionState[section]
    const treeId = isFilesSection ? 'explorer-files' : 'explorer-directories'

    return (
      <section
        className={`explorer-section explorer-section--${section}${isExpanded ? ' explorer-section--expanded' : ' explorer-section--collapsed'}`}
        key={section}
      >
        <div className="explorer-section__header" data-explorer-item-id={itemId}>
          <button
            type="button"
            className="explorer-section__toggle"
            aria-label={label}
            aria-expanded={isExpanded}
            onClick={() => {
              if (isExpanded) collapseItemById(itemId)
              else expandItemById(itemId)
            }}
          >
            <span className="explorer-section__label" data-tooltip={label}>
              <SectionChevronIcon expanded={isExpanded} />
              {label}
            </span>
          </button>
          <button
            type="button"
            className="action-button action-button--icon action-button--ghost explorer-section__open-button"
            aria-label={pickerLabel}
            data-tooltip={pickerLabel}
            disabled={status === 'loading'}
            onClick={(event) => {
              event.stopPropagation()
              if (isFilesSection) onPickFile()
              else onPickFolder()
            }}
          >
            {isFilesSection ? <OpenFileIcon /> : <OpenFolderIcon />}
          </button>
        </div>
        <div
          ref={!isFilesSection ? directorySectionContentRef : undefined}
          className="explorer-section__content"
        >
          {isExpanded ? (
            <>
              {workspaceMode === 'sample' || !mergedTreeData?.items[itemId]?.children?.length
                ? renderEmptyPicker(isFilesSection)
                : null}
              <Tree
                ref={isFilesSection ? filesTreeRef : directoriesTreeRef}
                treeId={treeId}
                rootItem={itemId}
                treeLabel={label}
              />
              {!isFilesSection ? (
                <div
                  className="explorer-section__whitespace"
                  data-testid="explorer-directory-section-whitespace"
                />
              ) : null}
            </>
          ) : null}
        </div>
      </section>
    )
  }

  const contextMenuNode = contextMenu && tree ? findExplorerNodeById(tree, contextMenu.itemId) : null
  const favoriteContextMenuActions: ContextMenuAction[] = contextMenuNode?.kind === 'file'
    && isExplorerFavoriteEligible({
      name: contextMenuNode.name,
      isFolder: false,
      canFavorite: workspaceMode === 'real',
    })
    ? [{
        id: 'toggle-favorite',
        label: favoriteDocumentIdSet.has(contextMenuNode.documentId ?? contextMenuNode.id)
          ? 'Remove from Favorites'
          : 'Add to Favorites',
        onSelect: () => onToggleFavorite(contextMenuNode),
      }]
    : []

  const contextMenuActions: ContextMenuAction[] = !contextMenu
    ? []
    : fileEntryIdSet.has(contextMenu.itemId)
      ? [
          {
            id: 'close-file',
            label: 'Close file',
            onSelect: () => onCloseFileEntry(contextMenu.itemId),
          },
          ...favoriteContextMenuActions,
        ]
      : [
          ...(isExplorerCreateEligible({
            tree,
            targetParentId: contextMenu.targetParentId,
            directoryEntryIds: new Set(createDirectoryIds),
            canCreate: workspaceCapabilities.canCreate,
          }) ? [
              {
                id: 'new-file',
                label: 'New file',
                onSelect: () => startCreateFlow('file', contextMenu.targetParentId),
              },
              {
                id: 'new-folder',
                label: 'New folder',
                onSelect: () => startCreateFlow('directory', contextMenu.targetParentId),
              },
            ] : []),
          ...(isExplorerMutationEligible({
            tree,
            itemId: contextMenu.itemId,
            directoryEntryIds: directoryIdSet,
            fileEntryIds: fileEntryIdSet,
            canMutate: workspaceCapabilities.canRename,
          }) ? [{
            id: 'rename',
            label: 'Rename',
            onSelect: () => startRenameFlow(contextMenu.itemId),
          }] : []),
          ...(isExplorerMutationEligible({
            tree,
            itemId: contextMenu.itemId,
            directoryEntryIds: directoryIdSet,
            fileEntryIds: fileEntryIdSet,
            canMutate: workspaceCapabilities.canDelete,
          }) ? [{
            id: 'delete',
            label: 'Delete',
            onSelect: () => handleDeleteItem(contextMenu.itemId),
          }] : []),
          ...(directoryIdSet.has(contextMenu.itemId) ? [{
            id: 'close-directory',
            label: 'Close directory',
            onSelect: () => onCloseDirectory(contextMenu.itemId),
          }] : []),
          ...favoriteContextMenuActions,
        ]

  return (
    <section
      ref={panelRef}
      className="panel panel--explorer"
      data-testid="panel-explorer"
      data-panel-size={panelSize}
      aria-busy="false"
    >
      <div className="panel-header panel-header--explorer">
        {headerContent}
      </div>
      <div
        ref={explorerBodyRef}
        className="panel-body rct-tree-container"
        onKeyDown={handleExplorerKeyboardContextMenu}
        onContextMenu={handleDirectorySectionWhitespaceContextMenu}
      >
        {message ? <EditorNotice key={message} message={message} onDismiss={onDismissMessage} /> : null}
        {toastMessage ? <EditorNotice key={toastMessage} message={toastMessage} onDismiss={() => setToastMessage(null)} /> : null}
        {searchQuery.trim() ? searchResultsView : favoritesSection}
        {!searchQuery.trim() && mergedTreeData ? (
          <>
            <ControlledTreeEnvironment
              items={mergedTreeData.items}
              getItemTitle={getExplorerTreeItemTitle}
              renderItem={({ item, depth, children, title, arrow, context }) => {
                const itemId = String(item.index)
                const itemState = checkedTreeState?.getItemState(itemId) ?? {
                  isChecked: false,
                  isIndeterminate: false,
                  showCheckbox: !isPlaceholderItemId(itemId),
                }
                const isPlaceholder = isPlaceholderItemId(itemId)
                const isActiveFile = !item.isFolder
                  && (item.data.documentId ?? itemId) === activeFileId
                const isFavoriteEligible = isExplorerFavoriteEligible({
                  name: item.data.name,
                  isFolder: Boolean(item.isFolder),
                  isPlaceholder,
                  canFavorite: workspaceMode === 'real',
                })
                const isFileEntry = fileEntryIdSet.has(itemId)
                const isFavorite = favoriteDocumentIdSet.has(item.data.documentId ?? itemId)
                const isCreateEligible = Boolean(tree && item.isFolder && !isPlaceholder && !context.isRenaming && isExplorerCreateEligible({
                  tree,
                  targetParentId: itemId,
                  directoryEntryIds: new Set(createDirectoryIds),
                  canCreate: workspaceCapabilities.canCreate,
                }))
                const checkboxVisible = itemState.showCheckbox && (
                  hoveredItemId === itemId
                  || itemState.isChecked
                  || itemState.isIndeterminate
                )
                const favoriteVisible = isFavoriteEligible && (hoveredItemId === itemId || isFavorite)
                const closeVisible = isFileEntry && hoveredItemId === itemId
                const createVisible = isCreateEligible && hoveredItemId === itemId
                const fileControlsVisible = checkboxVisible || favoriteVisible || closeVisible
                const tooltipPath = getExplorerItemTooltipPath(itemId, tree)
                const buttonProps = context.interactiveElementProps as ButtonHTMLAttributes<HTMLButtonElement>
                const handleInteractiveClick = item.isFolder && !isPlaceholder
                  ? (event: MouseEvent<HTMLElement>) => {
                    if (event.detail <= 1) {
                      handleFolderRowClick(event, item, Boolean(context.isExpanded))
                      return
                    }
                    context.interactiveElementProps.onClick?.(event)
                  }
                  : (event: MouseEvent<HTMLElement>) => {
                    if (!isPlaceholder && handleFileModifierClick(event, item, itemState.isChecked)) {
                      return
                    }
                    context.interactiveElementProps.onClick?.(event)
                  }
                const handleInteractiveDoubleClick = !item.isFolder && !isPlaceholder
                  ? (event: MouseEvent<HTMLElement>) => {
                    if (event.ctrlKey || event.metaKey) {
                      event.preventDefault()
                      event.stopPropagation()
                      return
                    }
                    context.interactiveElementProps.onDoubleClick?.(event)
                  }
                  : context.interactiveElementProps.onDoubleClick

                return (
                  <li
                    {...context.itemContainerWithChildrenProps}
                    data-item-name={item.data.name}
                    data-selected={context.isSelected}
                    className={`rct-tree-item-li${item.isFolder ? ' rct-tree-item-li-isFolder' : ''}${context.isSelected ? ' rct-tree-item-li-selected' : ''}${context.isExpanded ? ' rct-tree-item-li-expanded' : ''}${context.isFocused ? ' rct-tree-item-li-focused' : ''}${context.isDraggingOver ? ' rct-tree-item-li-dragging-over' : ''}${context.isSearchMatching ? ' rct-tree-item-li-search-match' : ''}`}
                  >
                    <div
                      {...context.itemContainerWithoutChildrenProps}
                      style={{ '--depthOffset': `${(depth + 1) * 10}px` } as CSSProperties}
                      className={`rct-tree-item-title-container${isPlaceholder || context.isRenaming ? ' explorer-tree-item-title-container--editing' : ''}${item.isFolder ? ' rct-tree-item-title-container-isFolder' : ''}${context.isSelected ? ' rct-tree-item-title-container-selected' : ''}${isActiveFile ? ' rct-tree-item-title-container-active' : ''}${context.isExpanded ? ' rct-tree-item-title-container-expanded' : ''}${context.isFocused ? ' rct-tree-item-title-container-focused' : ''}${context.isDraggingOver ? ' rct-tree-item-title-container-dragging-over' : ''}${context.isSearchMatching ? ' rct-tree-item-title-container-search-match' : ''}`}
                      onMouseEnter={(event) => {
                        context.itemContainerWithoutChildrenProps.onMouseEnter?.(event)
                        setHoveredItemId(itemId)
                      }}
                      onMouseLeave={(event) => {
                        context.itemContainerWithoutChildrenProps.onMouseLeave?.(event)
                        setHoveredItemId((current) => current === itemId ? null : current)
                      }}
                      onFocusCapture={(event) => {
                        context.itemContainerWithoutChildrenProps.onFocusCapture?.(event)
                        setHoveredItemId(itemId)
                      }}
                      onBlurCapture={(event) => {
                        context.itemContainerWithoutChildrenProps.onBlurCapture?.(event)
                        if (!event.currentTarget.contains(event.relatedTarget)) {
                          setHoveredItemId((current) => current === itemId ? null : current)
                        }
                      }}
                    >
                      {arrow}
                      <div
                        className={`explorer-tree-item-content${itemState.showCheckbox || isFavoriteEligible || isFileEntry ? ` explorer-tree-item-content--file-controls-${fileControlsVisible ? 'visible' : 'hidden'} explorer-tree-item-content--checkbox-${checkboxVisible ? 'visible' : 'hidden'} explorer-tree-item-content--favorite-${favoriteVisible ? 'visible' : 'hidden'} explorer-tree-item-content--close-${closeVisible ? 'visible' : 'hidden'}` : ''}${isCreateEligible ? ` explorer-tree-item-content--create-${createVisible ? 'visible' : 'hidden'}` : ''}`}
                        data-explorer-item-id={itemId}
                        data-tooltip={!isPlaceholder && !context.isRenaming ? tooltipPath : undefined}
                        onContextMenu={!isPlaceholder
                          ? (event) => handleItemContextMenu(event, item)
                          : undefined}
                      >
                        <span className="tree-item-leading-slot tree-item-leading-slot--checkbox">
                          {itemState.showCheckbox && !context.isRenaming ? (
                            <input
                              type="checkbox"
                              className="tree-item-checkbox"
                              checked={itemState.isChecked}
                              ref={(el) => {
                                if (el) {
                                  el.indeterminate = itemState.isIndeterminate && !itemState.isChecked
                                }
                              }}
                              onChange={(event) => handleCheckboxChange(item, event.target.checked)}
                              onClick={(event) => event.stopPropagation()}
                              onContextMenu={(event) => event.stopPropagation()}
                              aria-label={`Attach ${item.data.name} to chat`}
                            />
                          ) : (
                            <span className="tree-checkbox-spacer" aria-hidden="true" />
                          )}
                        </span>
                        <div
                          className="explorer-tree-item-label-actions"
                          onClick={context.isRenaming ? undefined : (event) => {
                            if (event.target === event.currentTarget) {
                              handleInteractiveClick(event)
                            }
                          }}
                          onDoubleClick={context.isRenaming ? undefined : (event) => {
                            if (event.target === event.currentTarget) {
                              handleInteractiveDoubleClick?.(event)
                            }
                          }}
                        >
                          <div className="explorer-tree-item-label-actions__content">
                        {context.isRenaming ? (
                          <div
                            {...context.interactiveElementProps}
                            className={`rct-tree-item-button explorer-tree-item-interactive${item.isFolder ? ' rct-tree-item-button-isFolder' : ''}${context.isExpanded ? ' rct-tree-item-button-expanded' : ''}${context.isFocused ? ' rct-tree-item-button-focused' : ''}${context.isDraggingOver ? ' rct-tree-item-button-dragging-over' : ''}${context.isSearchMatching ? ' rct-tree-item-button-search-match' : ''}`}
                            onClick={handleInteractiveClick}
                            onDoubleClick={handleInteractiveDoubleClick}
                          >
                            {title}
                          </div>
                        ) : (
                          <button
                            {...buttonProps}
                            type="button"
                            aria-label={item.data.name}
                            className={`rct-tree-item-button explorer-tree-item-interactive${item.isFolder ? ' rct-tree-item-button-isFolder' : ''}${context.isExpanded ? ' rct-tree-item-button-expanded' : ''}${context.isFocused ? ' rct-tree-item-button-focused' : ''}${context.isDraggingOver ? ' rct-tree-item-button-dragging-over' : ''}${context.isSearchMatching ? ' rct-tree-item-button-search-match' : ''}`}
                            onClick={handleInteractiveClick}
                            onDoubleClick={handleInteractiveDoubleClick}
                          >
                            {title}
                          </button>
                        )}
                        {isFavoriteEligible && !context.isRenaming ? (
                          <button
                            type="button"
                            className="explorer-favorite-toggle"
                            aria-label={isFavorite ? `Remove ${item.data.name} from Favorites` : `Add ${item.data.name} to Favorites`}
                            aria-pressed={isFavorite}
                            onClick={(event) => {
                              event.preventDefault()
                              event.stopPropagation()
                              onToggleFavorite({
                                id: itemId,
                                documentId: item.data.documentId,
                                name: item.data.name,
                                kind: 'file',
                              })
                            }}
                          >
                            {isFavorite ? '★' : '☆'}
                          </button>
                        ) : null}
                        {isFileEntry && !context.isRenaming ? (
                          <button
                            type="button"
                            className="explorer-file-entry-close"
                            aria-label={`Close ${item.data.name}`}
                            data-tooltip="Close File"
                            onClick={(event) => {
                              event.preventDefault()
                              event.stopPropagation()
                              onCloseFileEntry(itemId)
                            }}
                          >
                            ×
                          </button>
                        ) : null}
                        {isCreateEligible ? (
                          <>
                            <button
                              type="button"
                              className="action-button action-button--ghost explorer-folder-create"
                              aria-label={`New file in ${item.data.name}`}
                              data-tooltip="New file"
                              disabled={status === 'loading'}
                              onClick={(event) => {
                                event.stopPropagation()
                                startCreateFlow('file', itemId)
                              }}
                            >
                              <NewFileIcon />
                            </button>
                            <button
                              type="button"
                              className="action-button action-button--ghost explorer-folder-create"
                              aria-label={`New folder in ${item.data.name}`}
                              data-tooltip="New folder"
                              disabled={status === 'loading'}
                              onClick={(event) => {
                                event.stopPropagation()
                                startCreateFlow('directory', itemId)
                              }}
                            >
                              <NewFolderIcon />
                            </button>
                          </>
                        ) : null}
                          </div>
                        </div>
                      </div>
                    </div>
                    {children}
                  </li>
                )
              }}
              renderItemTitle={({ title, item, context }) => {
                const itemId = String(item.index)
                const isPlaceholder = isPlaceholderItemId(itemId)
                const fileExt = item.isFolder
                  ? context.isExpanded ? 'folder-open' : 'folder'
                  : isPlaceholder ? 'md' : getFileExtension(item.data.name)
                const placeholderLabel = title || (isPlaceholder ? (item.isFolder ? 'New folder' : 'New file') : '')
                return (
                  <span
                    className="tree-title-with-icon"
                    data-explorer-item-id={itemId}
                    data-tooltip={!isPlaceholder ? getExplorerItemTooltipPath(itemId, tree) : undefined}
                    onContextMenu={!isPlaceholder
                      ? (event) => handleItemContextMenu(event, item)
                      : undefined}
                  >
                    <span className={`tree-file-icon tree-file-icon-${fileExt}`} />
                    <span className="tree-item-label-text">
                      {placeholderLabel}
                    </span>
                  </span>
                )
              }}
              renderRenameInput={({ formProps, inputProps, inputRef, item }) => {
                const renameItemId = String(item.index)
                const renameItemIsPlaceholder = isPlaceholderItemId(renameItemId)
                const renameItemIsFolder = Boolean(item.isFolder)
                const renameDisplayValue = !renameItemIsPlaceholder && !renameItemIsFolder
                  ? getFilenameBasename(String(inputProps.value ?? ''))
                  : inputProps.value
                const renameItemFileExt = renameItemIsFolder
                  ? 'folder'
                  : renameItemIsPlaceholder ? 'md' : getFileExtension(item.data.name)
                const renameLabel = item.data?.name || (
                  renameItemIsPlaceholder
                    ? (renameItemIsFolder ? 'New folder' : 'New file')
                    : ''
                )
                return (
                  <form
                    {...formProps}
                    className="explorer-rename-form explorer-rename-form--tree-row"
                  >
                    <span className={`tree-file-icon tree-file-icon-${renameItemFileExt}`} />
                    <span className="explorer-rename-fields">
                      <input
                        {...inputProps}
                        value={renameDisplayValue}
                        ref={inputRef}
                        className="explorer-rename-input"
                        aria-label="Rename item"
                        placeholder={renameLabel || undefined}
                      />
                    </span>
                  </form>
                )
              }}
              onSelectItems={handleSelectItems}
              onFocusItem={handleFocusItem}
              onPrimaryAction={(item) => handleItemDoubleClick(String(item.index))}
              onExpandItem={handleExpandItem}
              onCollapseItem={handleCollapseItem}
              onRenameItem={(item, name) => void handleRenameItem(item, name)}
              onAbortRenamingItem={handleAbortRenamingItem}
              canRename={workspaceCapabilities.canRename}
              canDragAndDrop={workspaceCapabilities.canMove}
              canDropOnFolder={workspaceCapabilities.canMove}
              canDrag={handleCanDrag}
              canDropAt={validateMoveTarget}
              onDrop={(items, target) => void handleDrop(items, target)}
              defaultInteractionMode={InteractionMode.DoubleClickItemToExpand}
              viewState={viewState}
            >
              {tree.id === EXPLORER_ENTRIES_ID ? (
                <>
                  {renderExplorerTreeSection('files')}
                  {renderExplorerTreeSection('directories')}
                </>
              ) : (
                <Tree
                  ref={treeRef}
                  treeId="explorer"
                  rootItem={mergedTreeData.rootItem}
                  treeLabel="Explorer"
                />
              )}
            </ControlledTreeEnvironment>
          </>
        ) : null}
        {contextMenu ? (
          <ContextMenu
            label="Explorer item actions"
            position={contextMenu}
            actions={contextMenuActions}
            returnFocusTo={contextMenu.triggerElement}
            onDismiss={() => setContextMenu(null)}
          />
        ) : null}
      </div>
    </section>
  )
}
