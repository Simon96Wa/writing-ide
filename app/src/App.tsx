import {
  type ReactNode,
  type MutableRefObject,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import {
  Group,
  Panel,
  Separator,
  type GroupImperativeHandle,
  usePanelRef,
} from 'react-resizable-panels'
import './styles/app.css'
import './styles/base.css'
import './styles/menu-bar.css'
import './styles/panel.css'
import './styles/explorer.css'
import './styles/editor.css'
import './styles/chat.css'
import { type TreeNode, type FileNode, isDirectoryNode } from './types/file-system'
import { type OpenTab } from './types/editor'
import {
  type PanelId,
  type PanelLayout,
  clearWorkspaceRoot,
  clearFileEntries,
  loadActiveTab,
  loadLayout,
  loadOpenTabs,
  loadWorkspaceRoot,
  loadFileEntries,
  saveActiveTab,
  saveLayout,
  saveOpenTabs,
} from './types/layout'
import { getExtension, isEditableFile, MAX_TABS } from './utils/constants'
import {
  addDirectoryToExplorerWorkingSet,
  addFileEntryToExplorerWorkingSet,
  createExplorerWorkingSet,
  deriveExplorerTree,
  refreshExplorerWorkingSet,
  removeExplorerEntry,
  replaceDirectoryInExplorerWorkingSet,
  type ExplorerWorkingSet,
} from './utils/explorer-working-set'
import { collectFileLookup } from './utils/file-tree'
import { getAppSupportState } from './utils/support-gate'
import {
  createWorkspacePanelController,
  getWorkspacePanelView,
  transitionWorkspacePanelController,
  type WorkspacePanelEvent,
} from './utils/workspace-panel-state'
import {
  captureActiveDocumentAttachment,
  captureExplorerDocumentAttachment,
  createEditorSelectionAttachment,
  createPdfHighlightAttachment,
  createPdfSelectionAttachment,
  createReadingActiveDocumentAttachment,
  createReadingExplorerDocumentAttachment,
  getPendingWritingiAttachmentCharacters,
  getWritingiAttachmentSnapshots,
  type PendingWritingiAttachment,
  type EditorSelectionChatSource,
  type PdfSelectionChatSource,
  type WritingiAttachmentSnapshot,
} from './utils/chat-attachments'
import { getAttachmentBudgetError } from './settings/prompt-config'
import { extractPdfText } from './utils/pdf-text'
import type { PrioritizedPdfHighlight } from './types/chat'
import {
  browserWorkspaceFileAccess,
} from './utils/browser-file-access'
import {
  ExplorerEntryUnavailableError,
  FavoriteUnavailableError,
  WorkspaceAccessAbortedError,
  WorkspaceAccessUnsupportedError,
  type FavoriteFile,
  type FileEntrySnapshot,
  type WorkspaceFileAccess,
} from './utils/file-access'
import {
  createSampleWorkspaceSnapshot,
  sampleWorkspaceFileAccess,
} from './onboarding/sample-workspace'
import { parseAppDeeplink, type AppDeeplinkIntent } from './deeplinks'
import { MenuBar } from './components/MenuBar'
import { ExplorerPanel, getExplorerItemTooltipPath } from './components/ExplorerPanel'
import { EditorConfirmDialog, EditorPanel } from './components/EditorPanel'
import { ChatPanel, type ImmediateSelection } from './components/ChatPanel'
import { GlobalTooltipLayer } from './components/GlobalTooltipLayer'
import { AssistantSettingsDialog } from './components/AssistantSettingsDialog'
import { ProjectFeedbackDialog } from './components/ProjectFeedbackDialog'
import { OfflineAppInstallBanner } from './components/OfflineAppInstallBanner'
import { OfflineAppUpdateBanner } from './components/OfflineAppUpdateBanner'
import { suggestionStore } from './suggestions/store'
import {
  buildDiscardSuggestionsBeforeThreadChangeConfirmMessage,
  buildDiscardSuggestionsBeforeNewRequestConfirmMessage,
} from './suggestions/suggestion-transitions'
import {
  collectThreadSuggestionMessages,
  getLatestFinalRewriteSuggestions,
} from './suggestions/thread-history'
import {
  AssistantRuntimeBoundary,
  type AssistantRuntimeState,
  useIdeChatRuntime,
} from './assistant-ui/chat-runtime'
import {
  createHttpThreadTitleGenerator,
  createIndexedDbThreadAdapter,
  IndexedDbThreadRepository,
} from './assistant-ui/indexeddb-thread-adapter'
import { parseConfiguredSlashCommand } from './assistant-ui/suggestion-slash-commands'
import { AI_BUBBLE_MENU_COMMANDS, type AiBubbleMenuCommand } from './assistant-ui/ai-bubble-menu-commands'
import { requestBubbleRewrite } from './assistant-ui/bubble-rewrite-request'
import type { BubbleRewriteSelection } from './assistant-ui/locked-ranges'
import type { Suggestion } from './suggestions/types'
import {
  assistantSettingsStore,
} from './settings/store'
import { loadAiFeaturesEnabled, saveAiFeaturesEnabled } from './settings/ai-features'
import { promptConfigStore } from './settings/prompt-config-store'
import {
  loadAssistantModelCatalog,
  loadCachedAssistantModelCatalog,
  saveCachedAssistantModelCatalog,
  type AssistantModelOption,
} from './assistant/model-catalog'
import { getBrowserId } from './feedback/browser-identity'
import { browserProjectFeedbackStore, type ProjectFeedbackStore } from './feedback/project-feedback-store'
import {
  createProjectFeedbackWorkflow,
  type ProjectFeedbackWorkflow,
} from './feedback/project-feedback-workflow'
import {
  getWorkspaceCapabilities,
  SAMPLE_WORKSPACE_READ_ONLY_MESSAGE,
  SAMPLE_WORKSPACE_SAVE_MESSAGE,
  type WorkspaceMode,
} from './workspace-capabilities'
import {
  createOfflineAppOrchestrator,
  type OfflineAppOrchestrator,
  type OfflineAppState,
} from './pwa/offline-app'
import {
  createPwaFileLaunchQueue,
  type PwaFileLaunchQueue,
} from './pwa/file-launch'
import {
  createConnectivityCapabilities,
  type ConnectivityCapabilities,
  type ConnectivityState,
} from './connectivity/capabilities'
import {
  createDocumentDepartureController,
  type DocumentDepartureController,
  type PendingDocumentDeparture,
} from './utils/document-departure'

type ThreadSwitchGuardState = {
  suggestions: Suggestion[]
  activeBatchDocumentId: string | null
  activeBatchDocumentName: string | null
}

type StoredOpenTab = {
  id: string
  name: string
  isPinned?: boolean
}

type AppProps = {
  groupRef?: React.Ref<GroupImperativeHandle>
  chatApi?: string
  workspaceFileAccess?: WorkspaceFileAccess
  sampleWorkspaceEnabled?: boolean
  projectFeedbackStore?: ProjectFeedbackStore
  offlineAppOrchestrator?: OfflineAppOrchestrator
  pwaFileLaunchQueue?: PwaFileLaunchQueue
  connectivityCapabilities?: ConnectivityCapabilities
}

type OpenMode = 'preview' | 'locked'
type WorkspaceSwitchTarget = 'folder' | 'file' | 'sample'
type PendingExplorerDeleteRequest = {
  node: TreeNode
}

type DocumentDepartureContext =
  | { kind: 'workspace-switch'; target: WorkspaceSwitchTarget }
  | { kind: 'pwa-update' }
  | { kind: 'close-explorer-entry'; entryType: 'directory' | 'file' }
  | { kind: 'close-tabs'; action: 'close-tab' | 'close-others' | 'close-all' }

const getDirectoryTrees = (tree: TreeNode | null): import('./types/file-system').DirectoryNode[] => {
  if (!tree) return []
  if (tree.id === '__explorer-entries__' && isDirectoryNode(tree)) {
    const directorySection = tree.children.find((child): child is import('./types/file-system').DirectoryNode => (
      child.id === '__explorer-directories__' && isDirectoryNode(child)
    ))
    return directorySection?.children.filter(isDirectoryNode) ?? []
  }
  if (tree.id === '__explorer-directories__' && isDirectoryNode(tree)) {
    return tree.children.filter(isDirectoryNode)
  }
  return isDirectoryNode(tree) ? [tree] : []
}

const getDocumentId = (file: FileNode): string => file.documentId ?? file.id
const isPdfDocument = (name: string) => getExtension(name) === '.pdf'

const collectDocumentIds = (node: TreeNode): Set<string> => {
  if (!isDirectoryNode(node)) return new Set([getDocumentId(node)])
  return node.children.reduce((ids, child) => {
    collectDocumentIds(child).forEach((id) => ids.add(id))
    return ids
  }, new Set<string>())
}

const collectCanonicalDocumentIds = (node: TreeNode): Set<string> => {
  if (!isDirectoryNode(node)) {
    return node.documentId ? new Set([node.documentId]) : new Set()
  }
  return node.children.reduce((ids, child) => {
    collectCanonicalDocumentIds(child).forEach((id) => ids.add(id))
    return ids
  }, new Set<string>())
}

const collectExplorerDocumentIds = (
  directories: import('./types/file-system').DirectoryNode[],
  files: FileNode[],
  favorites: FavoriteFile[],
): Set<string> => {
  const documentIds = new Set(files.map(getDocumentId))
  favorites.forEach((favorite) => documentIds.add(getDocumentId(favorite)))
  directories.forEach((directory) => {
    collectDocumentIds(directory).forEach((id) => documentIds.add(id))
  })
  return documentIds
}

const ChatPanelToggleIcon = ({
  children,
}: {
  children: ReactNode
}) => (
  <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
    {children}
  </svg>
)

const SidePanelExpandIcon = () => (
  <ChatPanelToggleIcon>
    <path
      d="M4.75 4.75h10.5a1 1 0 0 1 1 1v8.5a1 1 0 0 1-1 1H4.75a1 1 0 0 1-1-1v-8.5a1 1 0 0 1 1-1Z"
      fill="none"
      stroke="currentColor"
      strokeLinejoin="round"
      strokeWidth="1.35"
    />
    <path
      d="M12.25 4.75v10.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.35"
    />
    <path
      d="m7.5 10 2-2m-2 2 2 2"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.5"
    />
  </ChatPanelToggleIcon>
)

const findPreviewTabIndex = (tabs: OpenTab[]) =>
  tabs.findIndex((tab) => !tab.isPinned)

const insertLockedTab = (tabs: OpenTab[], newTab: OpenTab) => {
  const previewTabIndex = findPreviewTabIndex(tabs)
  if (previewTabIndex === -1) {
    return [...tabs, newTab]
  }

  return [
    ...tabs.slice(0, previewTabIndex),
    newTab,
    ...tabs.slice(previewTabIndex),
  ]
}

const openTabAsPreview = (tabs: OpenTab[], newTab: OpenTab) => {
  const previewTabIndex = findPreviewTabIndex(tabs)
  if (previewTabIndex !== -1) {
    const nextTabs = [...tabs]
    nextTabs[previewTabIndex] = newTab
    return nextTabs
  }

  if (tabs.length >= MAX_TABS) {
    return [...tabs.slice(1), newTab]
  }

  return [...tabs, newTab]
}

const openTabAsLocked = (tabs: OpenTab[], newTab: OpenTab) => {
  const nextTabs = tabs.length >= MAX_TABS ? tabs.slice(1) : tabs
  return insertLockedTab(nextTabs, newTab)
}

const PROMPT_BUILDER_TAB_ID = 'writingi:prompt-builder'

const getFocusedWorkspacePanelId = (): PanelId | undefined => {
  const activeElement = document.activeElement
  if (!(activeElement instanceof HTMLElement)) {
    return undefined
  }

  return (['explorer', 'editor', 'chat'] as PanelId[]).find((panelId) =>
    activeElement.closest(`.panel--${panelId}`),
  )
}

const collectEditableFiles = (node: TreeNode): FileNode[] => {
  if (!isDirectoryNode(node)) {
    return isEditableFile(node.name) ? [node] : []
  }

  return node.children.flatMap(collectEditableFiles)
}

const loadDefaultTabsForTree = async ({
  tree,
  readFile,
}: {
  tree: TreeNode
  readFile: (fileId: string) => Promise<string>
}): Promise<OpenTab[]> => {
  const editableFiles = collectEditableFiles(tree)

  const tabs = await Promise.all(
    editableFiles.slice(0, MAX_TABS).map(async (file) => ({
      id: file.id,
      name: file.name,
      content: await readFile(file.id),
      isDirty: false,
      isPinned: true,
    })),
  )

  return tabs
}

const getWorkspaceSwitchLabels = (target: WorkspaceSwitchTarget) =>
  target === 'sample'
    ? {
        action: 'Open example project',
        saveAndContinue: 'Save and open example project',
        discardAndContinue: 'Discard and open example project',
      }
    : {
        action: target === 'file' ? 'Open a file' : 'Open a new folder',
        saveAndContinue: 'Save and continue',
        discardAndContinue: 'Discard and continue',
      }

const collectNodeIds = (node: TreeNode): string[] => {
  if (!isDirectoryNode(node)) {
    return [node.id]
  }

  return [node.id, ...node.children.flatMap(collectNodeIds)]
}

const getRenamedNodeId = (
  currentId: string,
  oldNodeId: string,
  newNodeId: string,
): string => {
  if (currentId === oldNodeId) {
    return newNodeId
  }

  const oldPrefix = `${oldNodeId}/`
  if (currentId.startsWith(oldPrefix)) {
    return `${newNodeId}/${currentId.slice(oldPrefix.length)}`
  }

  return currentId
}

export { LAYOUT_STORAGE_KEY, WORKSPACE_ROOT_KEY, OPEN_TABS_KEY, ACTIVE_TAB_KEY } from './types/layout'

const canScrollHorizontally = (element: HTMLElement, deltaX: number) => {
  const maxScrollLeft = element.scrollWidth - element.clientWidth
  if (maxScrollLeft <= 0) {
    return false
  }

  if (deltaX < 0) {
    return element.scrollLeft > 0
  }

  if (deltaX > 0) {
    return element.scrollLeft < maxScrollLeft
  }

  return false
}

export const shouldBlockHistorySwipe = (event: WheelEvent) => {
  if (event.defaultPrevented || event.deltaX === 0) {
    return false
  }

  if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) {
    return false
  }

  let currentTarget = event.target
  while (currentTarget instanceof HTMLElement) {
    if (canScrollHorizontally(currentTarget, event.deltaX)) {
      return false
    }
    currentTarget = currentTarget.parentElement
  }

  return true
}

export const confirmSuggestionThreadChange = ({
  suggestionState,
  confirm,
  discard,
}: {
  suggestionState: ThreadSwitchGuardState
  confirm: (message: string) => boolean
  discard: () => void
}) => {
  const chatSuggestions = suggestionState.suggestions.filter(
    (suggestion) => suggestion.origin.type === 'chat',
  )
  if (!chatSuggestions.length) {
    return true
  }

  const documentName =
    chatSuggestions.at(-1)?.documentName
    ?? chatSuggestions.at(-1)?.documentId
    ?? 'dieses Dokument'
  const shouldDiscard = confirm(
    buildDiscardSuggestionsBeforeThreadChangeConfirmMessage(documentName),
  )

  if (!shouldDiscard) {
    return false
  }

  discard()
  return true
}

export const confirmSuggestionRequest = ({
  suggestionState,
  confirm,
  discard,
}: {
  suggestionState: ThreadSwitchGuardState
  confirm: (message: string) => boolean
  discard: () => void
}) => {
  const chatSuggestions = suggestionState.suggestions.filter(
    (suggestion) => suggestion.origin.type === 'chat',
  )
  if (!chatSuggestions.length) {
    return true
  }

  const documentName =
    chatSuggestions.at(-1)?.documentName
    ?? chatSuggestions.at(-1)?.documentId
    ?? 'dieses Dokument'
  const shouldDiscard = confirm(
    buildDiscardSuggestionsBeforeNewRequestConfirmMessage(documentName),
  )

  if (!shouldDiscard) {
    return false
  }

  discard()
  return true
}

function App({
  groupRef,
  chatApi,
  workspaceFileAccess = browserWorkspaceFileAccess,
  sampleWorkspaceEnabled,
  projectFeedbackStore = browserProjectFeedbackStore,
  offlineAppOrchestrator,
  pwaFileLaunchQueue,
  connectivityCapabilities,
}: AppProps) {
  const offlineAppRef = useRef<OfflineAppOrchestrator | null>(null)
  if (!offlineAppRef.current) {
    offlineAppRef.current = offlineAppOrchestrator ?? createOfflineAppOrchestrator()
  }
  const pwaFileLaunchQueueRef = useRef<PwaFileLaunchQueue | null>(null)
  if (!pwaFileLaunchQueueRef.current) {
    pwaFileLaunchQueueRef.current = pwaFileLaunchQueue ?? createPwaFileLaunchQueue()
  }
  const pwaFileLaunchPromiseRef = useRef(Promise.resolve())
  const pendingPwaFileLaunchesRef = useRef<FileSystemFileHandle[]>([])
  const [offlineAppState, setOfflineAppState] = useState<OfflineAppState>(
    () => offlineAppRef.current?.getState() ?? {
      isSetup: false,
      canInstall: false,
      isUpdateReady: false,
      isUpdateActivating: false,
      isBannerDismissed: false,
    },
  )
  const connectivityRef = useRef<ConnectivityCapabilities | null>(null)
  if (!connectivityRef.current) {
    connectivityRef.current = connectivityCapabilities ?? createConnectivityCapabilities()
  }
  const [connectivityState, setConnectivityState] = useState<ConnectivityState>(
    () => connectivityRef.current?.getState() ?? {
      browserOnline: false,
      serverReachable: false,
      isOffline: true,
      isAvailable: false,
      unavailableMessage: 'You are offline. Local work remains available; AI features require a connection.',
      showReconnectedNotice: false,
    },
  )
  const [appSupportState] = useState(() => getAppSupportState())
  const [storedWorkspaceRoot] = useState(() => loadWorkspaceRoot())
  const [legacyFileEntries] = useState(() => loadFileEntries())
  const enableSampleWorkspace = sampleWorkspaceEnabled ?? workspaceFileAccess === browserWorkspaceFileAccess
  const storedOpenTabsRef = useRef<StoredOpenTab[]>(loadOpenTabs())
  const hasRestorableExplorerEntriesRef = useRef(
    Boolean(storedWorkspaceRoot || legacyFileEntries.length),
  )
  const assistantSettingsState = useSyncExternalStore(
    useCallback((listener) => assistantSettingsStore.subscribe(listener), []),
    useCallback(() => assistantSettingsStore.getState(), []),
    useCallback(() => assistantSettingsStore.getState(), []),
  )
  const assistantSettings = assistantSettingsState.settings
  useEffect(() => { void assistantSettingsStore.hydrateFromStorage() }, [])
  const promptConfigState = useSyncExternalStore(promptConfigStore.subscribe, promptConfigStore.getState)
  useEffect(() => { void promptConfigStore.hydrate() }, [])
  const attachmentBudget = promptConfigState.active.attachmentBudget
  const [assistantModelOptions, setAssistantModelOptions] = useState<AssistantModelOption[]>(() =>
    loadCachedAssistantModelCatalog(assistantSettings.apiKey)?.models ?? [],
  )
  const [modelCatalogMessage, setModelCatalogMessage] = useState<string | null>(null)
  const [browserId] = useState(() => getBrowserId())
  const [isProjectFeedbackOpen, setIsProjectFeedbackOpen] = useState(false)
  const [isAssistantSettingsOpen, setIsAssistantSettingsOpen] = useState(false)
  const [hasProjectFeedbackDraft, setHasProjectFeedbackDraft] = useState(false)
  const projectFeedbackWorkflowRef = useRef<ProjectFeedbackWorkflow | null>(null)
  const projectFeedbackWorkflow = projectFeedbackWorkflowRef.current ?? (
    projectFeedbackWorkflowRef.current = createProjectFeedbackWorkflow({
      store: projectFeedbackStore,
      browserId,
      getAvailability: () => {
        const state = connectivityRef.current?.getState()
        return {
          isAvailable: state?.isAvailable ?? false,
          unavailableMessage: state?.unavailableMessage ?? null,
        }
      },
    })
  )
  const projectFeedbackState = useSyncExternalStore(
    projectFeedbackWorkflow.subscribe,
    projectFeedbackWorkflow.getState,
    projectFeedbackWorkflow.getState,
  )
  const [initialSuggestionState] = useState(() => suggestionStore.getState())
  const [selectedChatThreadId, setSelectedChatThreadId] = useState<string | undefined>()
  const [chatThreadListError, setChatThreadListError] = useState<string | null>(null)
  const [assistantRuntimeState, setAssistantRuntimeState] = useState<AssistantRuntimeState>({
    isThreadListLoading: true,
    isThreadLoading: true,
    isThreadRunning: false,
  })
  const [didFinishInitialChatThreadListHydration, setDidFinishInitialChatThreadListHydration] = useState(false)
  const [chatRepository] = useState(() => new IndexedDbThreadRepository())
  const [panelControllerState, setPanelControllerState] = useState(() =>
    createWorkspacePanelController({
      viewportWidth: window.innerWidth,
      desktopLayout: loadLayout(),
    }),
  )
  const panelControllerStateRef = useRef(panelControllerState)
  const responsiveFocusTimeoutRef = useRef<number | undefined>(undefined)
  const workspaceGroupRef = useRef<GroupImperativeHandle | null>(null)
  const pendingPanelLayoutRef = useRef<PanelLayout | undefined>(undefined)
  const pendingPanelLayoutFrameRef = useRef<number | undefined>(undefined)
  const explorerPanelRef = usePanelRef()
  const editorPanelRef = usePanelRef()
  const chatPanelRef = usePanelRef()
  const setWorkspaceGroupRef = useCallback((nextGroupRef: GroupImperativeHandle | null) => {
    workspaceGroupRef.current = nextGroupRef

    if (typeof groupRef === 'function') {
      groupRef(nextGroupRef)
      return
    }

    if (groupRef) {
      (groupRef as MutableRefObject<GroupImperativeHandle | null>).current = nextGroupRef
    }
  }, [groupRef])
  const panelState = useMemo(
    () => getWorkspacePanelView(panelControllerState),
    [panelControllerState],
  )
  const requestPanelLayout = useCallback((layout: PanelLayout) => {
    pendingPanelLayoutRef.current = layout
    if (pendingPanelLayoutFrameRef.current !== undefined) {
      return
    }

    pendingPanelLayoutFrameRef.current = window.requestAnimationFrame(() => {
      pendingPanelLayoutFrameRef.current = undefined
      const nextLayout = pendingPanelLayoutRef.current
      pendingPanelLayoutRef.current = undefined
      const group = workspaceGroupRef.current
      if (!group || !nextLayout) {
        return
      }

      const currentLayout = group.getLayout()
      const alreadyApplied = (
        Math.abs((currentLayout.explorer ?? 0) - nextLayout.explorer) < 0.001
        && Math.abs((currentLayout.editor ?? 0) - nextLayout.editor) < 0.001
        && Math.abs((currentLayout.chat ?? 0) - nextLayout.chat) < 0.001
      )
      if (!alreadyApplied) {
        group.setLayout(nextLayout)
      }
    })
  }, [])
  const applyPanelEvent = useCallback((event: WorkspacePanelEvent) => {
    const previousState = panelControllerStateRef.current
    const transition = transitionWorkspacePanelController(previousState, event)
    panelControllerStateRef.current = transition.state
    setPanelControllerState(transition.state)
    if (event.type !== 'resize-completed' && transition.state !== previousState) {
      requestPanelLayout(transition.view.layout)
    }
    if (transition.persistLayout) {
      saveLayout(transition.persistLayout)
    }
    if (transition.focusTarget) {
      if (responsiveFocusTimeoutRef.current !== undefined) {
        window.clearTimeout(responsiveFocusTimeoutRef.current)
      }
      responsiveFocusTimeoutRef.current = window.setTimeout(() => {
        document.querySelector<HTMLButtonElement>(
          `[data-menu-panel="${transition.focusTarget}"]`,
        )?.focus()
        responsiveFocusTimeoutRef.current = undefined
      })
    }
  }, [requestPanelLayout])
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>('real')
  const activeWorkspaceFileAccess =
    workspaceMode === 'sample' ? sampleWorkspaceFileAccess : workspaceFileAccess
  const [explorerWorkingSet, setExplorerWorkingSetState] = useState<ExplorerWorkingSet>(() => createExplorerWorkingSet())
  const explorerWorkingSetRef = useRef(explorerWorkingSet)
  const setExplorerWorkingSet = useCallback((nextWorkingSet: ExplorerWorkingSet) => {
    explorerWorkingSetRef.current = nextWorkingSet
    setExplorerWorkingSetState(nextWorkingSet)
  }, [])
  const tree = useMemo(() => deriveExplorerTree(explorerWorkingSet), [explorerWorkingSet])
  const directoryTrees = explorerWorkingSet.directories
  const fileEntries = explorerWorkingSet.fileEntries
  const [favorites, setFavorites] = useState<FavoriteFile[]>([])
  const favoritesRef = useRef<FavoriteFile[]>([])
  const favoriteToggleQueueRef = useRef<Promise<void>>(Promise.resolve())
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('loading')

  useEffect(() => {
    favoritesRef.current = favorites
  }, [favorites])

  const replaceDirectoryTree = useCallback((nextDirectoryTree: import('./types/file-system').DirectoryNode) => {
    const currentDirectories = explorerWorkingSetRef.current.directories.length
      ? explorerWorkingSetRef.current.directories
      : getDirectoryTrees(tree)
    setExplorerWorkingSet(replaceDirectoryInExplorerWorkingSet(
      { ...explorerWorkingSetRef.current, directories: currentDirectories },
      nextDirectoryTree,
    ))
  }, [setExplorerWorkingSet, tree])
  const refreshDocumentViews = useCallback(() => {
    // The browser file-access layer annotates existing Directory nodes after
    // resolving a handle to a Document. Rebuilding only the Explorer root
    // exposes those annotations without re-reading the filesystem.
    if (workspaceMode !== 'real') {
      return
    }
    setExplorerWorkingSet({ ...explorerWorkingSetRef.current })
  }, [setExplorerWorkingSet, workspaceMode])
  const [message, setMessage] = useState<string | null>(null)
  const [openTabs, setOpenTabs] = useState<OpenTab[]>([])
  // Deliberately not restored or serialized: saved Highlights belong to the
  // PDF, while their use as chat context belongs only to this app session.
  const [highlightContextSelections, setHighlightContextSelections] = useState<Record<string, string[]>>({})
  const [savedPdfHighlights, setSavedPdfHighlights] = useState<Record<string, PrioritizedPdfHighlight[]>>({})
  const [persistedPdfRevisions, setPersistedPdfRevisions] = useState<Record<string, number>>({})
  const [activeTabId, setActiveTabId] = useState<string | null>(() => loadActiveTab())
  const [checkedFiles, setCheckedFiles] = useState<Set<string>>(() => new Set())
  const [didFinishInitialWorkspaceRestore, setDidFinishInitialWorkspaceRestore] = useState(false)
  const [tabWarning, setTabWarning] = useState<string | null>(null)
  const [pendingDocumentDeparture, setPendingDocumentDeparture] =
    useState<PendingDocumentDeparture<DocumentDepartureContext> | null>(null)
  const [pendingExplorerDeleteRequest, setPendingExplorerDeleteRequest] =
    useState<PendingExplorerDeleteRequest | null>(null)
  const [suggestionWarning, setSuggestionWarning] = useState<string | null>(initialSuggestionState.warning)
  const [staleSuggestionMessageIds, setStaleSuggestionMessageIds] = useState<string[]>(
    initialSuggestionState.staleSourceMessageIds,
  )
  const [chatComposerFocusToken, setChatComposerFocusToken] = useState(0)
  // Composer drafts deliberately live only for this App session. Sent snapshots
  // move into the existing UI-message/IndexedDB history path.
  const [pendingChatAttachments, setPendingChatAttachments] = useState<PendingWritingiAttachment[]>([])
  const [sourceNavigation, setSourceNavigation] = useState<{
    documentId: string
    requestId: string
    source: WritingiAttachmentSnapshot['source']
  } | null>(null)
  const sourceRequestRef = useRef(0)
  const attachmentCaptureGenerationRef = useRef(0)
  const explorerAttachmentCapturesRef = useRef(new Map<string, string>())
  const [aiFeaturesPreference, setAiFeaturesPreference] = useState(loadAiFeaturesEnabled)
  const isAiFeaturesEnabled = aiFeaturesPreference && Boolean(assistantSettings.apiKey.trim())
  const [sendSelectionsImmediately, setSendSelectionsImmediately] = useState(false)
  const [immediateSelection, setImmediateSelection] = useState<ImmediateSelection | null>(null)
  const [immediateSendNotice, setImmediateSendNotice] = useState<string | null>(null)
  const openTabsRef = useRef(openTabs)
  const saveTimersRef = useRef(new Map<string, ReturnType<typeof setTimeout>>())
  const saveErrorTimersRef = useRef(new Map<string, ReturnType<typeof setTimeout>>())
  const attachmentErrorDismissalTimersRef = useRef(new Map<string, number>())
  const saveQueuesRef = useRef(new Map<string, Promise<boolean>>())
  const reopenRequestsRef = useRef(new Map<string, object>())
  const pausedAutoSaveTabsRef = useRef(new Set<string>())
  const pdfMutationSerializersRef = useRef(new Map<string, () => Promise<Uint8Array>>())
  const pendingPdfBytesRef = useRef(new Map<string, Uint8Array>())
  const [tabSaveStates, setTabSaveStates] = useState<Record<string, 'saving' | 'saved' | 'error' | 'paused'>>({})
  const processedSuggestionMessagesRef = useRef(
    new Set<string>(
      [],
    ),
  )

  const activeTab = useMemo(() => {
    if (!activeTabId) return null
    return openTabs.find((tab) => tab.id === activeTabId) ?? null
  }, [activeTabId, openTabs])
  const handleStartNewChatThread = useCallback(() => {
    const capturedTab = activeTab
    const generation = attachmentCaptureGenerationRef.current + 1
    attachmentCaptureGenerationRef.current = generation

    if (!capturedTab || (!isEditableFile(capturedTab.name) && capturedTab.kind !== 'pdf')) {
      setPendingChatAttachments((attachments) => attachments.filter((attachment) => (
        (attachment.status === 'ready' ? attachment.snapshot.source : attachment.source).kind !== 'active-document'
      )))
      return
    }

    const hasExplorerAttachment = pendingChatAttachments.some((attachment) => {
      const source = attachment.status === 'ready' ? attachment.snapshot.source : attachment.source
      return source.kind === 'explorer-document' && source.documentId === capturedTab.id
    })
    if (hasExplorerAttachment) {
      setPendingChatAttachments((attachments) => attachments.filter((attachment) => (
        (attachment.status === 'ready' ? attachment.snapshot.source : attachment.source).kind !== 'active-document'
      )))
      return
    }

    const attachmentId = `writingi-${globalThis.crypto.randomUUID()}`
    setPendingChatAttachments((attachments) => [
      ...attachments.filter((attachment) => (
        (attachment.status === 'ready' ? attachment.snapshot.source : attachment.source).kind !== 'active-document'
      )),
      createReadingActiveDocumentAttachment(capturedTab, attachmentId),
    ])
    void captureActiveDocumentAttachment(capturedTab, {
      attachmentId,
      extractPdfText,
      readPdfFile: activeWorkspaceFileAccess.readBinaryFile,
    }).then((attachment) => {
      if (attachmentCaptureGenerationRef.current === generation) {
        setPendingChatAttachments((attachments) => attachments.map((pendingAttachment) => (
          (pendingAttachment.status === 'ready' ? pendingAttachment.snapshot.id : pendingAttachment.id) === attachmentId
            ? attachment
            : pendingAttachment
        )))
      }
    })
  }, [activeTab, activeWorkspaceFileAccess, pendingChatAttachments])

  useEffect(() => {
    const attachedDocumentIds = new Set(pendingChatAttachments.flatMap((attachment) => {
      const source = attachment.status === 'ready' ? attachment.snapshot.source : attachment.source
      return source.kind === 'active-document' || source.kind === 'explorer-document'
        ? [source.documentId]
        : []
    }))

    setCheckedFiles((checked) => (
      checked.size === attachedDocumentIds.size
      && Array.from(checked).every((documentId) => attachedDocumentIds.has(documentId))
        ? checked
        : attachedDocumentIds
    ))
  }, [pendingChatAttachments])

  const handleRemovePendingChatAttachment = useCallback((attachmentId: string) => {
    const removedAttachment = pendingChatAttachments.find((attachment) => (
      (attachment.status === 'ready' ? attachment.snapshot.id : attachment.id) === attachmentId
    ))
    const removedSource = removedAttachment?.status === 'ready'
      ? removedAttachment.snapshot.source
      : removedAttachment?.source
    if (removedSource?.kind === 'explorer-document') {
      explorerAttachmentCapturesRef.current.delete(removedSource.documentId)
      setCheckedFiles((checked) => {
        if (!checked.has(removedSource.documentId)) return checked
        const next = new Set(checked)
        next.delete(removedSource.documentId)
        return next
      })
    } else if (removedSource?.kind === 'pdf-highlight') {
      setHighlightContextSelections((previous) => {
        const selectedIds = previous[removedSource.documentId] ?? []
        const nextSelectedIds = selectedIds.filter((highlightId) => (
          highlightId !== removedSource.highlightId
        ))
        if (nextSelectedIds.length === selectedIds.length) return previous
        return { ...previous, [removedSource.documentId]: nextSelectedIds }
      })
    } else if (removedSource?.kind === 'active-document') {
      attachmentCaptureGenerationRef.current += 1
    }
    setPendingChatAttachments((attachments) => attachments.filter((attachment) => (
      (attachment.status === 'ready' ? attachment.snapshot.id : attachment.id) !== attachmentId
    )))
  }, [pendingChatAttachments])

  useEffect(() => {
    const erroredAttachmentIds = new Set<string>()

    pendingChatAttachments.forEach((attachment) => {
      if (attachment.status !== 'error') return

      erroredAttachmentIds.add(attachment.id)
      if (attachmentErrorDismissalTimersRef.current.has(attachment.id)) return

      const { id } = attachment
      const timer = window.setTimeout(() => {
        attachmentErrorDismissalTimersRef.current.delete(id)
        handleRemovePendingChatAttachment(id)
      }, 3_000)

      attachmentErrorDismissalTimersRef.current.set(id, timer)
    })

    attachmentErrorDismissalTimersRef.current.forEach((timer, attachmentId) => {
      if (erroredAttachmentIds.has(attachmentId)) return
      window.clearTimeout(timer)
      attachmentErrorDismissalTimersRef.current.delete(attachmentId)
    })
  }, [handleRemovePendingChatAttachment, pendingChatAttachments])
  const effectiveChatNavigationMode: 'overview' | 'thread' = selectedChatThreadId ? 'thread' : 'overview'
  const workspaceModeRef = useRef<WorkspaceMode>(workspaceMode)
  const didProcessInitialDeeplinkRef = useRef(false)
  const workspaceCapabilities = useMemo(
    () => getWorkspaceCapabilities(workspaceMode),
    [workspaceMode],
  )
  const activeTabIdRef = useRef<string | null>(activeTabId)
  const handleSaveTabRef = useRef<(tabId: string) => Promise<boolean>>(async () => false)
  const handleSaveTabsRef = useRef<(tabIds: string[]) => Promise<boolean>>(async () => false)
  const documentDepartureControllerRef =
    useRef<DocumentDepartureController<DocumentDepartureContext> | null>(null)

  useEffect(() => {
    const offlineApp = offlineAppRef.current
    if (!offlineApp) {
      return undefined
    }

    const unsubscribe = offlineApp.subscribe(setOfflineAppState)
    offlineApp.start()
    setOfflineAppState(offlineApp.getState())

    return () => {
      unsubscribe()
      offlineApp.stop()
    }
  }, [])

  useEffect(() => {
    const connectivity = connectivityRef.current
    if (!connectivity) {
      return undefined
    }

    const unsubscribe = connectivity.subscribe(setConnectivityState)
    connectivity.start()
    setConnectivityState(connectivity.getState())

    return () => {
      unsubscribe()
      connectivity.stop()
    }
  }, [])

  useEffect(() => {
    if (!connectivityState.showReconnectedNotice) {
      return undefined
    }

    const timeoutId = window.setTimeout(() => {
      connectivityRef.current?.dismissReconnectedNotice()
    }, 4_000)

    return () => window.clearTimeout(timeoutId)
  }, [connectivityState.showReconnectedNotice])

  const closeConfirmState = useMemo(() => {
    if (pendingDocumentDeparture?.context.kind !== 'close-tabs') return null

    const tabs = pendingDocumentDeparture.dirtyTabIds
      .map((tabId) => openTabs.find((tab) => tab.id === tabId))
      .filter((tab): tab is OpenTab => tab !== undefined)

    if (!tabs.length) {
      return null
    }

    return {
      action: pendingDocumentDeparture.context.action,
      tabs,
    }
  }, [openTabs, pendingDocumentDeparture])
  const showOfflineAppInstallBanner =
    !offlineAppState.isSetup
    && offlineAppState.canInstall
    && !offlineAppState.isBannerDismissed
  const pendingWorkspaceSwitchTabs = useMemo(() => {
    if (pendingDocumentDeparture?.context.kind !== 'workspace-switch') return []
    return pendingDocumentDeparture.dirtyTabIds
      .map((tabId) => openTabs.find((tab) => tab.id === tabId))
      .filter((tab): tab is OpenTab => tab !== undefined)
  }, [openTabs, pendingDocumentDeparture])
  const pendingPwaUpdateTabs = useMemo(
    () => (pendingDocumentDeparture?.context.kind === 'pwa-update' ? pendingDocumentDeparture.dirtyTabIds : [])
      .map((tabId) => openTabs.find((tab) => tab.id === tabId))
      .filter((tab): tab is OpenTab => tab !== undefined),
    [openTabs, pendingDocumentDeparture],
  )
  const pendingWorkspaceSwitchLabels = useMemo(
    () => getWorkspaceSwitchLabels(
      pendingDocumentDeparture?.context.kind === 'workspace-switch'
        ? pendingDocumentDeparture.context.target
        : 'folder',
    ),
    [pendingDocumentDeparture],
  )

  const updateOpenTabs = useCallback((
    nextTabsOrUpdater: OpenTab[] | ((prev: OpenTab[]) => OpenTab[]),
  ) => {
    const nextTabs =
      typeof nextTabsOrUpdater === 'function'
        ? nextTabsOrUpdater(openTabsRef.current)
        : nextTabsOrUpdater
    openTabsRef.current = nextTabs
    setOpenTabs(nextTabs)
    const openTabIds = new Set(nextTabs.map((tab) => tab.id))
    for (const tabId of pausedAutoSaveTabsRef.current) {
      if (!openTabIds.has(tabId)) pausedAutoSaveTabsRef.current.delete(tabId)
    }
    for (const tabId of reopenRequestsRef.current.keys()) {
      if (!openTabIds.has(tabId)) reopenRequestsRef.current.delete(tabId)
    }
    setPersistedPdfRevisions((previous) => {
      const retained = Object.entries(previous).filter(([tabId]) => openTabIds.has(tabId))
      return retained.length === Object.keys(previous).length
        ? previous
        : Object.fromEntries(retained)
    })
  }, [])

  const clearScheduledSave = useCallback((tabId: string) => {
    const timer = saveTimersRef.current.get(tabId)
    if (timer !== undefined) {
      clearTimeout(timer)
      saveTimersRef.current.delete(tabId)
    }
  }, [])

  const pauseAutoSaveForReopen = useCallback((tabId: string) => {
    clearScheduledSave(tabId)
    pausedAutoSaveTabsRef.current.add(tabId)
    setTabSaveStates((previous) => ({ ...previous, [tabId]: 'paused' }))
    setTabWarning('Could not reload this file while it has unsaved changes or is saving. Automatic saving is paused. Saving may overwrite changes made outside Writingi; save or close the document before reopening.')
  }, [clearScheduledSave])

  const clearSaveError = useCallback((tabId: string) => {
    const timer = saveErrorTimersRef.current.get(tabId)
    if (timer !== undefined) {
      clearTimeout(timer)
      saveErrorTimersRef.current.delete(tabId)
    }
    setTabSaveStates((previous) => {
      if (!(tabId in previous)) return previous
      const { [tabId]: _removed, ...next } = previous
      return next
    })
  }, [])

  const clearAllSaveErrors = useCallback(() => {
    saveErrorTimersRef.current.forEach((timer) => clearTimeout(timer))
    saveErrorTimersRef.current.clear()
    setTabSaveStates({})
  }, [])

  const showSaveError = useCallback((tabId: string) => {
    const previousTimer = saveErrorTimersRef.current.get(tabId)
    if (previousTimer !== undefined) clearTimeout(previousTimer)
    setTabSaveStates((prev) => ({ ...prev, [tabId]: 'error' }))
    const errorTimer = setTimeout(() => {
      if (saveErrorTimersRef.current.get(tabId) !== errorTimer) return
      saveErrorTimersRef.current.delete(tabId)
      setTabSaveStates((previous) => {
        if (previous[tabId] !== 'error') return previous
        const { [tabId]: _removed, ...next } = previous
        return next
      })
    }, 5_000)
    saveErrorTimersRef.current.set(tabId, errorTimer)
    setTabWarning('Could not save the file.')
  }, [])

  useEffect(() => {
    openTabsRef.current = openTabs
  }, [openTabs])

  useEffect(() => {
    activeTabIdRef.current = activeTabId
  }, [activeTabId])

  useEffect(() => {
    workspaceModeRef.current = workspaceMode
  }, [workspaceMode])

  const showOnboardingPanelView = useCallback(() => {
    applyPanelEvent({ type: 'enter-onboarding' })
  }, [applyPanelEvent])

  const restorePanelViewAfterOnboarding = useCallback(() => {
    applyPanelEvent({ type: 'leave-onboarding' })
  }, [applyPanelEvent])

  const showSampleWorkspace = useCallback(async () => {
    if (!enableSampleWorkspace) {
      return
    }
    const workspace = createSampleWorkspaceSnapshot()
    const defaultTabs = await loadDefaultTabsForTree({
      tree: workspace.tree,
      readFile: sampleWorkspaceFileAccess.readFile,
    })
    clearAllSaveErrors()
    setWorkspaceMode('sample')
    setExplorerWorkingSet(createExplorerWorkingSet({ directories: [workspace.tree] }))
    updateOpenTabs(defaultTabs)
    setActiveTabId(defaultTabs[0]?.id ?? null)
    setCheckedFiles(new Set())
    setTabWarning(null)
    documentDepartureControllerRef.current?.cancel()
    setStatus('ready')
    setMessage(null)
  }, [clearAllSaveErrors, enableSampleWorkspace, updateOpenTabs])

  const resetWorkspaceState = useCallback(() => {
    clearAllSaveErrors()
    updateOpenTabs([])
    setActiveTabId(null)
    setCheckedFiles(new Set())
    setTabWarning(null)
    documentDepartureControllerRef.current?.cancel()
  }, [clearAllSaveErrors, updateOpenTabs])

  const showEmptyWorkspace = useCallback(() => {
    restorePanelViewAfterOnboarding()
    workspaceModeRef.current = 'real'
    setWorkspaceMode('real')
    setExplorerWorkingSet(createExplorerWorkingSet())
    clearFileEntries()
    resetWorkspaceState()
    setStatus('idle')
    setMessage(null)
  }, [resetWorkspaceState, restorePanelViewAfterOnboarding])

  const restoreRealWorkspace = useCallback(async ({
    onFailure = 'empty',
  }: {
    onFailure?: 'empty' | 'preserve'
  } = {}) => {
    setStatus('loading')
    setMessage(null)
    const isMigratingLegacyWorkspace = storedWorkspaceRoot !== null
    if (workspaceModeRef.current === 'sample') {
      workspaceModeRef.current = 'real'
      resetWorkspaceState()
    }

    try {
      const restoredWorkspacesPromise = isMigratingLegacyWorkspace
        ? workspaceFileAccess.restoreWorkspace().then((workspace) => [workspace].filter(
          (candidate): candidate is NonNullable<typeof candidate> => candidate !== null,
        ))
        : workspaceFileAccess.restoreWorkspaces?.().then((snapshot) => snapshot.workspaces) ?? Promise.resolve([])
      // IndexedDB-backed Documents, not Local Storage display metadata,
      // decide whether individual File Entries are restorable.
      const restoredFilesPromise: Promise<FileNode[]> = workspaceFileAccess.restoreFileEntries
        ? workspaceFileAccess.restoreFileEntries().catch(() => {
          // A failed Document migration must not discard independently
          // restorable Directories or leave a partial File Entry visible.
          return []
        })
        : Promise.resolve([])
      const restoredFavoritesPromise: Promise<FavoriteFile[]> = workspaceFileAccess.restoreFavorites
        ? workspaceFileAccess.restoreFavorites().catch(() => {
          // Favorites are quick-access state; a storage failure must not
          // prevent independently persisted Explorer Entries from restoring.
          return []
        })
        : Promise.resolve([])
      const [restoredWorkspaces, restoredFiles, restoredFavorites] = await Promise.all([
        restoredWorkspacesPromise,
        restoredFilesPromise,
        restoredFavoritesPromise,
      ])
      if (!restoredWorkspaces.length && !restoredFiles.length && !restoredFavorites.length) {
        if (onFailure === 'empty') {
          showEmptyWorkspace()
        }
        return false
      }

      const restoredWorkingSet = createExplorerWorkingSet({
        fileEntries: restoredFiles,
        directories: restoredWorkspaces.map((workspace) => workspace.tree),
      })
      const storedTabs = loadOpenTabs()
      storedOpenTabsRef.current = storedTabs
      const storedActiveTabId = loadActiveTab()
      const restoredTabs: OpenTab[] = []
      const resolvePersistedDocumentId = async (reference: string): Promise<string> => {
        try {
          return await workspaceFileAccess.resolveDocumentId?.(reference) ?? reference
        } catch {
          // Directory-backed tabs continue using their existing reference when
          // the optional Document migration store is unavailable.
          return reference
        }
      }

      for (const tab of storedTabs) {
        try {
          const documentId = await resolvePersistedDocumentId(tab.id)
          if (restoredTabs.some((restored) => restored.id === documentId)) continue
          if (isPdfDocument(tab.name)) {
            const pdfFile = await workspaceFileAccess.readBinaryFile?.(documentId)
            if (!pdfFile) continue
            restoredTabs.push({
              id: documentId,
              name: tab.name,
              content: '',
              kind: 'pdf',
              pdfFile,
              isDirty: false,
              isPinned: tab.isPinned ?? true,
            })
          } else {
            const content = await workspaceFileAccess.readFile(documentId)
            restoredTabs.push({
              id: documentId,
              name: tab.name,
              content,
              kind: 'text',
              isDirty: false,
              isPinned: tab.isPinned ?? true,
            })
          }
        } catch {
          /* skip inaccessible tabs */
        }
      }

      const builderTab = openTabsRef.current.find((tab) => tab.kind === 'prompt-builder')
      const nextTabs = builderTab ? [...restoredTabs, builderTab] : restoredTabs

      clearAllSaveErrors()
      hasRestorableExplorerEntriesRef.current = true
      restorePanelViewAfterOnboarding()
      setWorkspaceMode('real')
      setExplorerWorkingSet(restoredWorkingSet)
      setFavorites(restoredFavorites)
      if (isMigratingLegacyWorkspace) {
        clearWorkspaceRoot()
      }
      // Retire the legacy Local Storage restoration signal once IndexedDB has
      // supplied the canonical Document records.
      clearFileEntries()
      updateOpenTabs(nextTabs)
      const restoredActiveTabId = storedActiveTabId
        ? await resolvePersistedDocumentId(storedActiveTabId)
        : null
      const activeTabExists = nextTabs.some((tab) => tab.id === restoredActiveTabId)
      setActiveTabId(builderTab?.id ?? (activeTabExists ? restoredActiveTabId : nextTabs[0]?.id ?? null))
      setCheckedFiles(new Set())
      setTabWarning(null)
      documentDepartureControllerRef.current?.cancel()
      setStatus('ready')
      setMessage(null)
      return true
    } catch {
      if (onFailure === 'empty') {
        showEmptyWorkspace()
      }
      return false
    }
  }, [
    clearAllSaveErrors,
    resetWorkspaceState,
    restorePanelViewAfterOnboarding,
    showEmptyWorkspace,
    updateOpenTabs,
    workspaceFileAccess,
    storedWorkspaceRoot,
  ])

  const fileLookup = useMemo(() => collectFileLookup(tree), [tree])

  useEffect(() => {
    const apiKey = assistantSettings.apiKey.trim()
    const cachedCatalog = apiKey ? loadCachedAssistantModelCatalog(apiKey) : null

    if (!apiKey) {
      setAssistantModelOptions([])
      setModelCatalogMessage(null)
      return
    }

    if (cachedCatalog) {
      setAssistantModelOptions(cachedCatalog.models)
    }

    if (!connectivityState.isAvailable) {
      setModelCatalogMessage(cachedCatalog
        ? 'Showing the last available Gemini model list while AI services are unavailable.'
        : null)
      return
    }

    let disposed = false
    void loadAssistantModelCatalog(apiKey)
      .then((catalog) => {
        if (!disposed) {
          saveCachedAssistantModelCatalog(apiKey, catalog)
          setAssistantModelOptions(catalog.models)
          setModelCatalogMessage(null)

          const selectedModelId = assistantSettingsStore.getState().settings.modelId
          if (
            !catalog.models.some((model) => model.id === selectedModelId)
            && catalog.defaultModelId
          ) {
            assistantSettingsStore.replaceSettings({
              ...assistantSettingsStore.getState().settings,
              modelId: catalog.defaultModelId,
            })
            setModelCatalogMessage(
              `Your selected Gemini model is no longer available. Switched to the standard model.`,
            )
          }
        }
      })
      .catch(() => {
        if (!disposed) {
          setAssistantModelOptions(cachedCatalog?.models ?? [])
          setModelCatalogMessage(cachedCatalog
            ? 'Unable to update Gemini models. Showing the last available list.'
            : 'Unable to load available Gemini models.')
        }
      })

    return () => {
      disposed = true
    }
  }, [assistantSettings.apiKey, connectivityState.isAvailable])

  useEffect(() => {
    if (!isProjectFeedbackOpen || !connectivityState.isAvailable) {
      return
    }

    void projectFeedbackWorkflow.load()
    return projectFeedbackWorkflow.cancelLoad
  }, [connectivityState.isAvailable, isProjectFeedbackOpen, projectFeedbackWorkflow])

  const buildChatRequestBody = useCallback(async () => {
    await promptConfigStore.hydrate()
    const settings = assistantSettingsStore.getState().settings
    if (!settings.apiKey.trim()) throw new Error('Open Settings to add or unlock your Gemini key before using AI features.')
    return {
      settings,
      systemPrompt: promptConfigStore.getState().active.chatSystemPrompt,
      editPrompt: promptConfigStore.getState().active.editPrompt,
      slashCommands: promptConfigStore.getState().active.slashCommands,
      attachmentBudget: promptConfigStore.getState().active.attachmentBudget,
    }
  }, [])

  const titleGenerationRef = useRef({
    isAvailable: false,
    settings: assistantSettings,
  })
  const reloadThreadListRef = useRef<() => Promise<void>>(async () => undefined)
  titleGenerationRef.current = {
    isAvailable: connectivityState.isAvailable && Boolean(assistantSettings.apiKey.trim()),
    settings: assistantSettings,
  }

  const handleSettledThreadIdChange = useCallback((threadId: string | undefined) => {
    setSelectedChatThreadId(threadId)
  }, [])

  const handleThreadListErrorChange = useCallback((error: Error | null) => {
    setChatThreadListError(error?.message ?? null)
  }, [])

  const handleAssistantRuntimeStateChange = useCallback((nextState: AssistantRuntimeState) => {
    // The Assistant UI store is mounted below App. Let its provider-backed
    // selectors drive this shell state instead of retaining a subscription to
    // a client object that can be replaced during the initial mount.
    setAssistantRuntimeState((previousState) => (
      previousState.isThreadListLoading === nextState.isThreadListLoading
      && previousState.isThreadLoading === nextState.isThreadLoading
      && previousState.isThreadRunning === nextState.isThreadRunning
        ? previousState
        : nextState
    ))
  }, [])

  const threadAdapter = useMemo(() => createIndexedDbThreadAdapter({
    repository: chatRepository,
    generateTitle: createHttpThreadTitleGenerator({
      endpoint: '/api/threads/title',
      isAvailable: () => titleGenerationRef.current.isAvailable,
      getRequestBody: () => ({ settings: titleGenerationRef.current.settings }),
    }),
    onThreadActivity: () => { void reloadThreadListRef.current() },
    onThreadListErrorChange: handleThreadListErrorChange,
  }), [chatRepository, handleThreadListErrorChange])

  const {
    messages,
    reloadThreadList,
    runtimeHost: assistantRuntimeHost,
  } = useIdeChatRuntime({
    api: chatApi ?? '/api/chat',
    threadAdapter,
    threadId: selectedChatThreadId,
    onThreadIdChange: handleSettledThreadIdChange,
    getRequestBody: buildChatRequestBody,
  })
  const isThreadListLoading = assistantRuntimeState.isThreadListLoading
  const isThreadLoading = assistantRuntimeState.isThreadLoading
  reloadThreadListRef.current = reloadThreadList

  useEffect(() => {
    if (!isThreadListLoading) {
      setDidFinishInitialChatThreadListHydration(true)
    }
  }, [isThreadListLoading])

  const visibleMessageBranchKey = messages.map((message) => message.id).join('\u0000')
  useEffect(() => {
    const sentAttachmentIds = new Set(messages.flatMap((message) => (
      getWritingiAttachmentSnapshots(message).map(({ id }) => id)
    )))
    if (!sentAttachmentIds.size) return

    const handedOffExplorerDocumentIds = new Set(pendingChatAttachments.flatMap((attachment) => {
      const attachmentId = attachment.status === 'ready' ? attachment.snapshot.id : attachment.id
      const source = attachment.status === 'ready' ? attachment.snapshot.source : attachment.source
      return sentAttachmentIds.has(attachmentId) && source.kind === 'explorer-document'
        ? [source.documentId]
        : []
    }))
    if (handedOffExplorerDocumentIds.size) {
      handedOffExplorerDocumentIds.forEach((documentId) => {
        explorerAttachmentCapturesRef.current.delete(documentId)
      })
      setCheckedFiles((checked) => {
        const next = new Set(Array.from(checked).filter((documentId) => (
          !handedOffExplorerDocumentIds.has(documentId)
        )))
        return next.size === checked.size ? checked : next
      })
    }

    const handedOffPdfHighlights = new Map<string, Set<string>>()
    pendingChatAttachments.forEach((attachment) => {
      const attachmentId = attachment.status === 'ready' ? attachment.snapshot.id : attachment.id
      const source = attachment.status === 'ready' ? attachment.snapshot.source : attachment.source
      if (!sentAttachmentIds.has(attachmentId) || source.kind !== 'pdf-highlight') return
      const highlightIds = handedOffPdfHighlights.get(source.documentId) ?? new Set<string>()
      highlightIds.add(source.highlightId)
      handedOffPdfHighlights.set(source.documentId, highlightIds)
    })
    if (handedOffPdfHighlights.size) {
      setHighlightContextSelections((previous) => {
        const next = { ...previous }
        handedOffPdfHighlights.forEach((sentHighlightIds, documentId) => {
          next[documentId] = (next[documentId] ?? []).filter((highlightId) => (
            !sentHighlightIds.has(highlightId)
          ))
        })
        return next
      })
    }

    setPendingChatAttachments((attachments) => {
      const next = attachments.filter((attachment) => {
        const attachmentId = attachment.status === 'ready' ? attachment.snapshot.id : attachment.id
        return !sentAttachmentIds.has(attachmentId)
      })
      return next.length === attachments.length ? attachments : next
    })
  }, [messages, pendingChatAttachments, visibleMessageBranchKey])

  const isAttachmentSnapshotPending = pendingChatAttachments.some((attachment) => (
    attachment.status === 'reading'
  )) || promptConfigState.status === 'loading'
  const attachmentBlockMessage = useMemo(() => {
    const failedAttachment = pendingChatAttachments.find((attachment) => attachment.status === 'error')
    if (failedAttachment?.status === 'error') return failedAttachment.error
    if (!getAttachmentBudgetError(getPendingWritingiAttachmentCharacters(pendingChatAttachments), attachmentBudget)) return null

    const labels = pendingChatAttachments.flatMap((attachment) => (
      attachment.status === 'ready' ? [attachment.snapshot.label] : []
    ))
    return `${[...new Set(labels)].join(', ')} exceed the ${attachmentBudget.toLocaleString('en-US')} attachment character limit.`
  }, [attachmentBudget, pendingChatAttachments])
  const requestedThreadId = selectedChatThreadId ?? null
  const isSelectedThreadLoading = Boolean(requestedThreadId && isThreadLoading)
  // Assistant UI also sets this while it revalidates an already displayed
  // thread list. Reserve the blocking placeholder for initial hydration;
  // replacing the overview during a background refresh visibly jolts the UI.
  const isChatOverviewLoading = !didFinishInitialChatThreadListHydration && isThreadListLoading

  const missingApiKeyMessage = assistantSettings.apiKey.trim()
    ? null
    : assistantSettingsState.status === 'locked'
      ? 'Your Gemini key is locked. Open Settings to unlock it before using AI features.'
      : assistantSettingsState.hasLegacyKey
        ? 'Open Settings to encrypt your existing Gemini key before using AI features.'
        : 'No Gemini API key available. Open Settings to add or unlock one before sending chat requests.'

  useEffect(() => {
    const handleResize = () => {
      applyPanelEvent({
        type: 'viewport-changed',
        viewportWidth: window.innerWidth,
        focusedPanelId: getFocusedWorkspacePanelId(),
      })
    }

    window.addEventListener('resize', handleResize)
    return () => {
      window.removeEventListener('resize', handleResize)
      if (pendingPanelLayoutFrameRef.current !== undefined) {
        window.cancelAnimationFrame(pendingPanelLayoutFrameRef.current)
      }
      if (responsiveFocusTimeoutRef.current !== undefined) {
        window.clearTimeout(responsiveFocusTimeoutRef.current)
      }
    }
  }, [applyPanelEvent])

  const closeProjectFeedback = useCallback(() => {
    if (!isProjectFeedbackOpen) {
      return true
    }

    if (
      hasProjectFeedbackDraft
      && !window.confirm('You have unsaved feedback text. Discard it and close the feedback board?')
    ) {
      return false
    }

    setIsProjectFeedbackOpen(false)
    setHasProjectFeedbackDraft(false)
    return true
  }, [hasProjectFeedbackDraft, isProjectFeedbackOpen])

  const closeUtilityDialogs = useCallback(() => {
    if (!closeProjectFeedback()) {
      return false
    }

    setIsAssistantSettingsOpen(false)
    return true
  }, [closeProjectFeedback])

  const handleLayout = useCallback((nextLayout: Record<string, number>) => {
    applyPanelEvent({ type: 'resize-completed', layout: nextLayout })
  }, [applyPanelEvent])

  const resetPanelLayout = useCallback(() => {
    applyPanelEvent({ type: 'reset-layout' })
  }, [applyPanelEvent])

  const showAllPanels = useCallback(() => {
    applyPanelEvent({ type: 'show-all-panels' })
  }, [applyPanelEvent])

  useEffect(() => {
    suggestionStore.restoreFromThread(
      effectiveChatNavigationMode === 'thread' ? messages : [],
      { notify: true, threadId: requestedThreadId },
    )
    processedSuggestionMessagesRef.current = new Set(
      collectThreadSuggestionMessages(messages).map((message) => message.messageId),
    )
  }, [effectiveChatNavigationMode, requestedThreadId, visibleMessageBranchKey])

  useEffect(() => {
    if (effectiveChatNavigationMode !== 'thread') {
      return
    }

    const threadSuggestionMessages = collectThreadSuggestionMessages(messages)

    for (const message of messages) {
      if (message.role !== 'assistant') continue
      if (processedSuggestionMessagesRef.current.has(message.id)) continue
      const suggestionsData = getLatestFinalRewriteSuggestions(message)
      if (!suggestionsData) continue
      const matchingMessage = threadSuggestionMessages.find((entry) => entry.messageId === message.id)
      suggestionStore.replaceSuggestions(
        message.id,
        suggestionsData.suggestions,
        {
          documentId: matchingMessage?.documentId ?? null,
          documentName: matchingMessage?.documentName ?? null,
        },
        { threadId: requestedThreadId },
      )
      processedSuggestionMessagesRef.current.add(message.id)
    }
  }, [messages])

  useEffect(() => {
    return suggestionStore.subscribe(() => {
      const nextState = suggestionStore.getState()
      setSuggestionWarning(nextState.warning)
      setStaleSuggestionMessageIds(nextState.staleSourceMessageIds)
    })
  }, [])

  const handleSaveTab = useCallback((tabId: string) => {
    clearScheduledSave(tabId)
    const tab = openTabsRef.current.find((t) => t.id === tabId)
    if (!tab) return Promise.resolve(false)
    if (!workspaceCapabilities.canSave) {
      setTabWarning(SAMPLE_WORKSPACE_SAVE_MESSAGE)
      return Promise.resolve(false)
    }
    if (tab.kind === 'pdf' && !tab.isDirty) return Promise.resolve(true)

    // PDF.js' stock viewer ignores another save while saveDocument() is in
    // flight. Keep the same boundary for every save trigger, including Ctrl+S
    // and document-departure flows that do not pass through the toolbar.
    const inFlightSave = saveQueuesRef.current.get(tabId)
    if (tab.kind === 'pdf' && inFlightSave) return inFlightSave

    clearSaveError(tabId)
    setTabSaveStates((prev) => ({ ...prev, [tabId]: 'saving' }))
    const previousSave = inFlightSave ?? Promise.resolve(true)
    const save = previousSave.then(async () => {
      const currentTab = openTabsRef.current.find((candidate) => candidate.id === tabId)
      if (!currentTab) return true

      const contentToPersist = currentTab.content
      let pdfBytesToPersist = pendingPdfBytesRef.current.get(tabId)
      try {
        if (currentTab.kind === 'pdf') {
          const serializePdf = pdfMutationSerializersRef.current.get(tabId)
          if (serializePdf) {
            pdfBytesToPersist = await serializePdf()
            pendingPdfBytesRef.current.set(tabId, pdfBytesToPersist)
            if (pdfMutationSerializersRef.current.get(tabId) === serializePdf) {
              pdfMutationSerializersRef.current.delete(tabId)
            }
          }
          if (!pdfBytesToPersist || !activeWorkspaceFileAccess.writeBinaryFile) {
            throw new Error('PDF binary writes are unavailable.')
          }
          await activeWorkspaceFileAccess.writeBinaryFile(tabId, pdfBytesToPersist)
          // Invalidate the saved-Highlight list without putting full PDF bytes
          // into React state. The file is read only if the list opens later.
          setPersistedPdfRevisions((previous) => ({
            ...previous,
            [tabId]: (previous[tabId] ?? 0) + 1,
          }))
        } else {
          await activeWorkspaceFileAccess.writeFile(tabId, contentToPersist)
        }
      } catch {
        showSaveError(tabId)
        return false
      }

      const latestTab = openTabsRef.current.find((candidate) => candidate.id === tabId)
      const pendingPdfBytes = pendingPdfBytesRef.current.get(tabId)
      const didPersistLatestContent = currentTab.kind === 'pdf'
        ? !pdfMutationSerializersRef.current.has(tabId) && pendingPdfBytes === pdfBytesToPersist
        : latestTab?.content === contentToPersist
      if (currentTab.kind === 'pdf' && pendingPdfBytes === pdfBytesToPersist) {
        // saveDocument() returns a full-document buffer. Keep it outside React
        // only for a failed-write retry, then release it immediately after the
        // workspace accepted the bytes so the next save starts at first-save
        // memory pressure rather than retaining another complete PDF.
        pendingPdfBytesRef.current.delete(tabId)
      }
      if (didPersistLatestContent) {
        if (pausedAutoSaveTabsRef.current.delete(tabId)) setTabWarning(null)
        updateOpenTabs((prev) => prev.map((candidate) => (
          candidate.id === tabId ? { ...candidate, isDirty: false } : candidate
        )))
      }
      setTabSaveStates((prev) => {
        if (didPersistLatestContent) return { ...prev, [tabId]: 'saved' }
        if (currentTab.kind !== 'pdf' || prev[tabId] !== 'saving') return prev
        const { [tabId]: _finishedSave, ...next } = prev
        return next
      })
      return didPersistLatestContent
    })

    saveQueuesRef.current.set(tabId, save)
    void save.finally(() => {
      if (saveQueuesRef.current.get(tabId) === save) {
        saveQueuesRef.current.delete(tabId)
      }
    })
    return save
  }, [activeWorkspaceFileAccess, clearSaveError, clearScheduledSave, showSaveError, updateOpenTabs, workspaceCapabilities.canSave])

  const scheduleSaveTab = useCallback((tabId: string) => {
    if (reopenRequestsRef.current.has(tabId)) {
      pauseAutoSaveForReopen(tabId)
      return
    }
    if (!workspaceCapabilities.canSave || pausedAutoSaveTabsRef.current.has(tabId)) return

    clearScheduledSave(tabId)
    setTabSaveStates((prev) => ({ ...prev, [tabId]: 'saving' }))
    saveTimersRef.current.set(tabId, setTimeout(() => {
      saveTimersRef.current.delete(tabId)
      void handleSaveTab(tabId)
    }, 1_000))
  }, [clearScheduledSave, handleSaveTab, pauseAutoSaveForReopen, workspaceCapabilities.canSave])

  const handleSaveTabs = useCallback(async (tabIds: string[]) => {
    for (const tabId of tabIds) {
      const didSave = await handleSaveTab(tabId)
      if (!didSave) {
        return false
      }
    }

    return true
  }, [handleSaveTab])

  useEffect(() => {
    handleSaveTabsRef.current = handleSaveTabs
  }, [handleSaveTabs])

  const getDocumentDepartureController = useCallback(() => {
    if (!documentDepartureControllerRef.current) {
      documentDepartureControllerRef.current = createDocumentDepartureController({
        getDirtyTabIds: (tabIds) => {
          const requestedTabIds = new Set(tabIds)
          return openTabsRef.current
            .filter((tab) => requestedTabIds.has(tab.id) && tab.isDirty)
            .map((tab) => tab.id)
        },
        saveTabs: (tabIds) => handleSaveTabsRef.current([...tabIds]),
        onPendingChange: setPendingDocumentDeparture,
      })
    }

    return documentDepartureControllerRef.current
  }, [])

  useEffect(() => {
    handleSaveTabRef.current = handleSaveTab
  }, [handleSaveTab])

  useEffect(() => () => {
    saveTimersRef.current.forEach((timer) => clearTimeout(timer))
    saveTimersRef.current.clear()
    saveErrorTimersRef.current.forEach((timer) => clearTimeout(timer))
    saveErrorTimersRef.current.clear()
    attachmentErrorDismissalTimersRef.current.forEach((timer) => clearTimeout(timer))
    attachmentErrorDismissalTimersRef.current.clear()
  }, [])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key === 's') {
        event.preventDefault()
        const currentActiveTabId = activeTabIdRef.current
        if (currentActiveTabId) {
          void handleSaveTabRef.current(currentActiveTabId)
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  useEffect(() => {
    const handleWheel = (event: WheelEvent) => {
      if (shouldBlockHistorySwipe(event)) {
        event.preventDefault()
      }
    }

    window.addEventListener('wheel', handleWheel, { passive: false, capture: true })
    return () => window.removeEventListener('wheel', handleWheel, { capture: true })
  }, [])

  useEffect(() => {
    if (workspaceMode === 'sample') {
      showOnboardingPanelView()
    }
  }, [showOnboardingPanelView, workspaceMode])

  // The IndexedDB-backed file-access boundary is the sole source of truth for
  // startup restoration. Do not display the sample workspace until its initial
  // probe has established that no Directory, File Entry, or Favorite remains.
  useEffect(() => {
    let cancelled = false
    const tryAutoRestore = async () => {
      try {
        const didRestore = await restoreRealWorkspace({ onFailure: 'preserve' })
        if (didRestore && !cancelled) {
          return
        }
        if (!cancelled && enableSampleWorkspace) {
          await showSampleWorkspace()
        } else if (!cancelled) {
          showEmptyWorkspace()
        }
      } catch {
        if (!cancelled && enableSampleWorkspace) {
          await showSampleWorkspace()
        } else if (!cancelled) {
          showEmptyWorkspace()
        }
      }
      finally {
        if (!cancelled) {
          setDidFinishInitialWorkspaceRestore(true)
        }
      }
    }
    tryAutoRestore()
    return () => { cancelled = true }
  }, [
    restoreRealWorkspace,
    showSampleWorkspace,
    showEmptyWorkspace,
    enableSampleWorkspace,
  ])

  const handlePickFolder = useCallback(async () => {
    setStatus('loading')
    setMessage(null)
    try {
      const workspace = await workspaceFileAccess.pickWorkspace()
      workspaceModeRef.current = 'real'
      hasRestorableExplorerEntriesRef.current = true
      restorePanelViewAfterOnboarding()
      setWorkspaceMode('real')
      setExplorerWorkingSet(createExplorerWorkingSet({ directories: [workspace.tree] }))
      clearFileEntries()
      resetWorkspaceState()
      setStatus('ready')
    } catch (error) {
      if (error instanceof WorkspaceAccessUnsupportedError) {
        setStatus('error')
        setMessage('Directory access is not supported in this browser.')
        return
      }
      if (error instanceof WorkspaceAccessAbortedError) {
        setStatus(tree ? 'ready' : 'idle')
        return
      }
      setStatus('error')
      setMessage('Could not load the selected Directory.')
    }
  }, [resetWorkspaceState, restorePanelViewAfterOnboarding, tree, workspaceFileAccess])

  const handlePickAdditionalFolder = useCallback(async () => {
    setStatus('loading')
    setMessage(null)
    try {
      // Keep the file-access adapter as the call receiver. BrowserWorkspaceFileAccess
      // relies on its instance state while scanning and registering the new Directory.
      const workspace = workspaceFileAccess.pickAdditionalWorkspace
        ? await workspaceFileAccess.pickAdditionalWorkspace()
        : await workspaceFileAccess.pickWorkspace()
      const currentDirectories = explorerWorkingSetRef.current.directories.length
        ? explorerWorkingSetRef.current.directories
        : getDirectoryTrees(tree)
      setExplorerWorkingSet(addDirectoryToExplorerWorkingSet(
        { ...explorerWorkingSetRef.current, directories: currentDirectories },
        workspace.tree,
      ))
      hasRestorableExplorerEntriesRef.current = true
      setStatus('ready')
    } catch (error) {
      if (error instanceof WorkspaceAccessUnsupportedError) {
        setStatus('error')
        setMessage('Directory access is not supported in this browser.')
        return
      }
      if (error instanceof WorkspaceAccessAbortedError) {
        setStatus(tree ? 'ready' : 'idle')
        return
      }
      setStatus('error')
      setMessage('Could not read the selected Directory.')
    }
  }, [tree, workspaceFileAccess])

  const refreshOpenDocument = useCallback(async (tabId: string, fileAccess: WorkspaceFileAccess) => {
    const request = {}
    reopenRequestsRef.current.set(tabId, request)
    const tab = openTabsRef.current.find((candidate) => candidate.id === tabId)
    if (!tab) return
    if (tab.isDirty || saveTimersRef.current.has(tabId) || saveQueuesRef.current.has(tabId)) {
      pauseAutoSaveForReopen(tabId)
      reopenRequestsRef.current.delete(tabId)
      return
    }
    try {
      let content: string | undefined
      let pdfFile: File | undefined
      if (tab.kind === 'pdf') {
        if (!fileAccess.readBinaryFile || !tab.pdfFile) throw new Error('PDF reader is unavailable.')
        const nextFile = await fileAccess.readBinaryFile(tabId)
        // A browser File snapshot may become unreadable after an external edit.
        const [previousBytes, nextBytes] = await Promise.all([
          tab.pdfFile.arrayBuffer().catch(() => null),
          nextFile.arrayBuffer(),
        ])
        const previous = previousBytes ? new Uint8Array(previousBytes) : null
        const next = new Uint8Array(nextBytes)
        if (!previous || previous.length !== next.length || previous.some((byte, index) => byte !== next[index])) {
          pdfFile = nextFile
        }
      } else {
        content = await fileAccess.readFile(tabId)
      }
      if (reopenRequestsRef.current.get(tabId) !== request) return
      const current = openTabsRef.current.find((candidate) => candidate.id === tabId)
      if (!current) return
      if (current !== tab || current.isDirty || saveTimersRef.current.has(tabId) || saveQueuesRef.current.has(tabId)) {
        if (current.isDirty || saveTimersRef.current.has(tabId) || saveQueuesRef.current.has(tabId)) pauseAutoSaveForReopen(tabId)
        else setTabWarning('The document changed while it was being reloaded. Please reopen it again.')
        return
      }
      if (pdfFile || (content !== undefined && content !== tab.content)) {
        updateOpenTabs((tabs) => tabs.map((candidate) => candidate.id === tabId
          ? { ...candidate, ...(pdfFile ? { pdfFile } : { content: content! }) }
          : candidate))
      }
      setTabWarning(null)
    } catch {
      if (reopenRequestsRef.current.get(tabId) === request && openTabsRef.current.includes(tab)) {
        setTabWarning(`Could not reload ${tab.name}. The open document has not been changed.`)
      }
    } finally {
      if (reopenRequestsRef.current.get(tabId) === request) reopenRequestsRef.current.delete(tabId)
    }
  }, [pauseAutoSaveForReopen, updateOpenTabs])

  const addFileEntryToExplorer = useCallback(async (result: FileEntrySnapshot) => {
    const isLeavingSampleWorkspace = workspaceModeRef.current === 'sample'
    workspaceModeRef.current = 'real'
    hasRestorableExplorerEntriesRef.current = true
    restorePanelViewAfterOnboarding()
    setWorkspaceMode('real')
    if (isLeavingSampleWorkspace) {
      resetWorkspaceState()
    }
    const currentFiles = result.replacedFileEntryId
      ? explorerWorkingSetRef.current.fileEntries.filter((file) => file.id !== result.replacedFileEntryId)
      : explorerWorkingSetRef.current.fileEntries
    const nextFiles = result.isExisting
      ? currentFiles
      : addFileEntryToExplorerWorkingSet(
        createExplorerWorkingSet({ fileEntries: currentFiles }),
        result.file,
      ).fileEntries
    const currentDirectories = isLeavingSampleWorkspace
      ? []
      : explorerWorkingSetRef.current.directories.length
        ? explorerWorkingSetRef.current.directories
        : getDirectoryTrees(tree)
    if (isLeavingSampleWorkspace) {
      setExplorerWorkingSet(createExplorerWorkingSet({ fileEntries: nextFiles }))
    }
    if (!isLeavingSampleWorkspace) {
      setExplorerWorkingSet(createExplorerWorkingSet({ fileEntries: nextFiles, directories: currentDirectories }))
    }
    if (result.replacedFileEntryId) {
      const previousId = result.replacedFileEntryId
      updateOpenTabs((tabs) => tabs.map((tab) => (
        tab.id === previousId ? { ...tab, id: result.file.id, name: result.file.name } : tab
      )))
      setCheckedFiles((previous) => new Set(Array.from(previous, (id) => (
        id === previousId ? result.file.id : id
      ))))
      setTabSaveStates((previous) => {
        if (!(previousId in previous)) return previous
        const { [previousId]: previousState, ...next } = previous
        return { ...next, [result.file.id]: previousState }
      })
      setActiveTabId((current) => current === previousId ? result.file.id : current)
    }
    const existingTab = openTabsRef.current.find((tab) =>
      tab.id === result.file.id || tab.id === result.replacedFileEntryId,
    )
    if (existingTab) {
      setActiveTabId(result.file.id)
      await refreshOpenDocument(result.file.id, workspaceFileAccess)
      return
    }
    let newTab: OpenTab
    if (isPdfDocument(result.file.name)) {
      if (!workspaceFileAccess.readBinaryFile) {
        throw new Error('PDF reader is unavailable.')
      }
      newTab = {
        id: result.file.id,
        name: result.file.name,
        content: '',
        kind: 'pdf',
        pdfFile: await workspaceFileAccess.readBinaryFile(result.file.id),
        isDirty: false,
        isPinned: false,
      }
    } else {
      newTab = {
        id: result.file.id,
        name: result.file.name,
        content: await workspaceFileAccess.readFile(result.file.id),
        kind: 'text',
        isDirty: false,
        isPinned: false,
      }
    }
    updateOpenTabs((tabs) => openTabAsPreview(tabs, newTab))
    setActiveTabId(result.file.id)
  }, [refreshOpenDocument, resetWorkspaceState, restorePanelViewAfterOnboarding, tree, updateOpenTabs, workspaceFileAccess])

  const handlePickFile = useCallback(async () => {
    if (!workspaceFileAccess.pickFile) {
      setMessage('Opening individual files is not supported in this browser.')
      return
    }

    setStatus('loading')
    setMessage(null)
    try {
      const result = await workspaceFileAccess.pickFile()
      await addFileEntryToExplorer(result)
      setStatus('ready')
    } catch (error) {
      if (error instanceof WorkspaceAccessAbortedError) {
        setStatus(tree ? 'ready' : 'idle')
        return
      }
      setStatus('error')
      setMessage('Could not open the selected file.')
    }
  }, [addFileEntryToExplorer, tree, workspaceFileAccess])

  const handleToggleFavorite = useCallback((file: FileNode) => {
    const toggle = async () => {
      try {
        // A Directory row initially has a path id, whereas Favorites use the
        // canonical Document id. Resolve it before comparing so the same file
        // always toggles one Favorite instead of creating duplicate tiles.
        const resolved = await workspaceFileAccess.resolveDocument?.(file.id)
        const documentId = resolved?.documentId ?? resolved?.id ?? file.documentId ?? file.id
        const existingFavorite = favoritesRef.current.find((favorite) => (
          favorite.id === documentId || favorite.documentId === documentId
        ))

        if (existingFavorite) {
          await workspaceFileAccess.removeFavorite?.(existingFavorite.id)
          setFavorites((current) => {
            const next = current.filter((favorite) => favorite.id !== existingFavorite.id)
            favoritesRef.current = next
            return next
          })
        } else {
          const favorite = await workspaceFileAccess.addFavorite?.(file.id)
          if (!favorite) throw new Error('Favorites are not available.')
          setFavorites((current) => {
            const favoriteId = favorite.documentId ?? favorite.id
            if (current.some((entry) => (entry.documentId ?? entry.id) === favoriteId)) {
              return current
            }
            const next = [...current, favorite]
            favoritesRef.current = next
            return next
          })
        }
        refreshDocumentViews()
      } catch {
        setMessage(`Could not update Favorite for ${file.name}.`)
      }
    }

    // Clicks can arrive before React has painted the changed star. Serialize
    // them so a second click reliably reverses the first operation.
    const scheduledToggle = favoriteToggleQueueRef.current.then(toggle, toggle)
    favoriteToggleQueueRef.current = scheduledToggle.catch(() => undefined)
  }, [refreshDocumentViews, workspaceFileAccess])

  const handleOpenFavorite = useCallback(async (
    favorite: FavoriteFile,
    openMode: OpenMode = 'preview',
  ) => {
    if (!workspaceFileAccess.openFavorite) {
      setMessage(`Could not open ${favorite.name}.`)
      return
    }
    setStatus('loading')
    setMessage(null)
    try {
      const result = await workspaceFileAccess.openFavorite(favorite.id)
      await addFileEntryToExplorer(result)
      if (openMode === 'locked') {
        updateOpenTabs((tabs) => tabs.map((tab) => (
          tab.id === result.file.id ? { ...tab, isPinned: true } : tab
        )))
      }
      setStatus('ready')
    } catch (error) {
      setStatus(tree ? 'ready' : 'idle')
      if (error instanceof FavoriteUnavailableError) {
        setFavorites((current) => current.filter((item) => item.id !== favorite.id))
      }
      setMessage(`Could not open ${favorite.name}.`)
    }
  }, [addFileEntryToExplorer, tree, updateOpenTabs, workspaceFileAccess])

  const handlePwaFileLaunch = useCallback(async (handle: FileSystemFileHandle) => {
    if (!workspaceFileAccess.openFileHandle) {
      return
    }
    setStatus('loading')
    setMessage(null)
    try {
      const result = await workspaceFileAccess.openFileHandle(handle)
      await addFileEntryToExplorer(result)
      updateOpenTabs((tabs) => tabs.map((tab) => (
        tab.id === result.file.id ? { ...tab, isPinned: true } : tab
      )))
      setStatus('ready')
    } catch {
      setStatus(tree ? 'ready' : 'idle')
      setMessage(`Could not open ${handle.name}.`)
    }
  }, [addFileEntryToExplorer, tree, updateOpenTabs, workspaceFileAccess])

  const schedulePwaFileLaunch = useCallback((handle: FileSystemFileHandle) => {
    pwaFileLaunchPromiseRef.current = pwaFileLaunchPromiseRef.current
      .then(() => handlePwaFileLaunch(handle))
      .catch(() => undefined)
  }, [handlePwaFileLaunch])

  useEffect(() => {
    if (!didFinishInitialWorkspaceRestore) {
      return
    }

    const pendingLaunches = pendingPwaFileLaunchesRef.current.splice(0)
    pendingLaunches.forEach(schedulePwaFileLaunch)
  }, [didFinishInitialWorkspaceRestore, schedulePwaFileLaunch])

  useEffect(() => {
    const queue = pwaFileLaunchQueueRef.current
    if (!queue) {
      return
    }
    queue.subscribe((handle) => {
      if (!didFinishInitialWorkspaceRestore) {
        pendingPwaFileLaunchesRef.current.push(handle)
        return
      }
      schedulePwaFileLaunch(handle)
    })
  }, [didFinishInitialWorkspaceRestore, schedulePwaFileLaunch])

  const removeFileEntryFromExplorer = useCallback((fileId: string) => {
    const removedFile = explorerWorkingSetRef.current.fileEntries.find((file) => file.id === fileId)
    const removedDocumentId = removedFile ? getDocumentId(removedFile) : fileId
    const nextFiles = explorerWorkingSetRef.current.fileEntries.filter((file) => file.id !== fileId)
    const remainingDocumentIds = collectExplorerDocumentIds(
      explorerWorkingSetRef.current.directories,
      nextFiles,
      favorites,
    )
    setExplorerWorkingSet({ ...explorerWorkingSetRef.current, fileEntries: nextFiles })
    setCheckedFiles((previous) => new Set(Array.from(previous).filter((id) => (
      id !== fileId && (id !== removedDocumentId || remainingDocumentIds.has(id))
    ))))
    void workspaceFileAccess.removeFileEntry?.(fileId)
    if (!nextFiles.length && explorerWorkingSetRef.current.directories.length === 0) {
      hasRestorableExplorerEntriesRef.current = false
      setStatus('idle')
    }
  }, [favorites, workspaceFileAccess])

  const handleRefreshWorkspace = useCallback(async () => {
    if (!tree) {
      return
    }

    if (!workspaceCapabilities.canRefresh) {
      setMessage(SAMPLE_WORKSPACE_READ_ONLY_MESSAGE)
      return
    }

    setStatus('loading')
    setMessage(null)

    try {
      const refreshedExplorer = await workspaceFileAccess.refreshExplorerEntries?.()
      const refreshedCollection = refreshedExplorer ?? await workspaceFileAccess.refreshWorkspaces?.()
      const refreshedDirectories = refreshedCollection?.workspaces.map((workspace) => workspace.tree)
        ?? [await activeWorkspaceFileAccess.buildTree()]
      const refreshedFiles = refreshedExplorer?.fileEntries ?? explorerWorkingSetRef.current.fileEntries
      setExplorerWorkingSet(refreshExplorerWorkingSet(explorerWorkingSetRef.current, {
        directories: refreshedDirectories,
        fileEntries: refreshedFiles,
      }))
      if (refreshedExplorer) {
        setFavorites(refreshedExplorer.favorites)
      }
      setCheckedFiles((prev) => new Set(Array.from(prev).filter((id) => workspaceFileAccess.hasNode(id))))
      if (!refreshedDirectories.length && refreshedFiles.length === 0) {
        hasRestorableExplorerEntriesRef.current = false
        setStatus('idle')
      } else {
        setStatus('ready')
      }
    } catch {
      setStatus('error')
      setMessage('Could not refresh the workspace tree.')
    }
  }, [activeWorkspaceFileAccess, tree, workspaceCapabilities.canRefresh, workspaceFileAccess])

  const handleToggleChecked = useCallback((nodeId: string, checked: boolean) => {
    // Directory rows are view ids. Resolve editable files before persisting
    // selection so checking two paths for one handle cannot duplicate a source.
    void Promise.resolve(activeWorkspaceFileAccess.resolveDocument?.(nodeId))
      .then((document) => {
        refreshDocumentViews()
        return document ?? {
          id: nodeId,
          name: fileLookup.get(nodeId) ?? nodeId.split('/').at(-1) ?? nodeId,
          kind: 'file' as const,
        }
      })
      .catch(() => ({
        id: nodeId,
        name: fileLookup.get(nodeId) ?? nodeId.split('/').at(-1) ?? nodeId,
        kind: 'file' as const,
      }))
      .then((document) => {
        const documentId = document.id
        if (!isEditableFile(document.name) && !isPdfDocument(document.name)) {
          return
        }

        setCheckedFiles((prev) => {
          const next = new Set(prev)
          if (checked) next.add(documentId)
          else next.delete(documentId)
          return next
        })

        if (!checked) {
          explorerAttachmentCapturesRef.current.delete(documentId)
          setPendingChatAttachments((attachments) => attachments.filter((attachment) => {
            const source = attachment.status === 'ready' ? attachment.snapshot.source : attachment.source
            return source.kind !== 'explorer-document' || source.documentId !== documentId
          }))
          return
        }

        if (activeTabIdRef.current === documentId) {
          attachmentCaptureGenerationRef.current += 1
        }
        const attachmentId = `writingi-${globalThis.crypto.randomUUID()}`
        explorerAttachmentCapturesRef.current.set(documentId, attachmentId)
        setPendingChatAttachments((attachments) => [
          ...attachments.filter((attachment) => {
            const source = attachment.status === 'ready' ? attachment.snapshot.source : attachment.source
            return source.kind === 'editor-selection'
              || source.kind === 'pdf-selection'
              || source.documentId !== documentId
          }),
          createReadingExplorerDocumentAttachment(document, attachmentId),
        ])
        void captureExplorerDocumentAttachment(document, {
          attachmentId,
          readFile: activeWorkspaceFileAccess.readFile,
          readPdfFile: activeWorkspaceFileAccess.readBinaryFile,
          extractPdfText,
        }).then((attachment) => {
          if (explorerAttachmentCapturesRef.current.get(documentId) !== attachmentId) return
          setPendingChatAttachments((attachments) => attachments.map((pendingAttachment) => (
            (pendingAttachment.status === 'ready' ? pendingAttachment.snapshot.id : pendingAttachment.id) === attachmentId
              ? attachment
              : pendingAttachment
          )))
        })
      })
  }, [activeWorkspaceFileAccess, fileLookup, refreshDocumentViews])

  const requestWorkspaceSwitch = useCallback((
    target: WorkspaceSwitchTarget,
    onContinue: () => void | Promise<void>,
  ) => {
    setTabWarning(null)
    void getDocumentDepartureController().request({
      affectedTabIds: openTabsRef.current.map((tab) => tab.id),
      context: { kind: 'workspace-switch', target },
      onContinue,
    })
  }, [getDocumentDepartureController])

  const handleOpenSampleWorkspace = useCallback(() => {
    if (!closeUtilityDialogs()) {
      return
    }

    if (workspaceMode === 'sample') {
      return
    }

    requestWorkspaceSwitch('sample', async () => {
      await showSampleWorkspace()
    })
  }, [closeUtilityDialogs, requestWorkspaceSwitch, showSampleWorkspace, workspaceMode])

  const handleToggleSampleWorkspace = useCallback(() => {
    if (!closeUtilityDialogs()) {
      return
    }

    if (workspaceMode === 'sample') {
      if (hasRestorableExplorerEntriesRef.current) {
        void restoreRealWorkspace()
        return
      }

      showEmptyWorkspace()
      return
    }

    handleOpenSampleWorkspace()
  }, [closeUtilityDialogs, handleOpenSampleWorkspace, restoreRealWorkspace, showEmptyWorkspace, workspaceMode])

  const handleRequestAddDirectory = useCallback(() => {
    if (workspaceMode === 'real' && tree) {
      void handlePickAdditionalFolder()
      return
    }
    requestWorkspaceSwitch('folder', handlePickFolder)
  }, [handlePickAdditionalFolder, handlePickFolder, requestWorkspaceSwitch, tree, workspaceMode])

  const handleRequestPickFile = useCallback(() => {
    if (workspaceMode === 'real') {
      void handlePickFile()
      return
    }
    requestWorkspaceSwitch('file', handlePickFile)
  }, [handlePickFile, requestWorkspaceSwitch, workspaceMode])

  const handleCancelPickFolder = useCallback(() => {
    getDocumentDepartureController().cancel()
  }, [getDocumentDepartureController])

  const activateOfflineAppUpdate = useCallback(() => {
    offlineAppRef.current?.activateUpdate()
  }, [])

  const handleRequestOfflineAppUpdate = useCallback(() => {
    if (!offlineAppState.isUpdateReady) {
      return
    }

    void getDocumentDepartureController().request({
      affectedTabIds: openTabsRef.current.map((tab) => tab.id),
      context: { kind: 'pwa-update' },
      onContinue: activateOfflineAppUpdate,
    })
  }, [activateOfflineAppUpdate, getDocumentDepartureController, offlineAppState.isUpdateReady])

  const handleCancelOfflineAppUpdate = useCallback(() => {
    getDocumentDepartureController().cancel()
  }, [getDocumentDepartureController])

  // Autosave open tabs
  useEffect(() => {
    if (!didFinishInitialWorkspaceRestore || workspaceMode !== 'real') return
    saveOpenTabs(openTabs.filter((tab) => tab.kind !== 'prompt-builder').map((tab) => ({ id: tab.id, name: tab.name, isPinned: tab.isPinned })))
    saveActiveTab(activeTabId === PROMPT_BUILDER_TAB_ID ? null : activeTabId)
  }, [activeTabId, didFinishInitialWorkspaceRestore, openTabs, workspaceMode])

  // Sync save on page unload
  useEffect(() => {
    if (!didFinishInitialWorkspaceRestore || workspaceMode !== 'real') return
    const handleUnload = (event: BeforeUnloadEvent) => {
      const currentTabs = openTabsRef.current
      saveOpenTabs(currentTabs.filter((tab) => tab.kind !== 'prompt-builder').map((tab) => ({ id: tab.id, name: tab.name, isPinned: tab.isPinned })))
      saveActiveTab(activeTabId === PROMPT_BUILDER_TAB_ID ? null : activeTabId)

      if (!currentTabs.some((tab) => tab.isDirty)) {
        return
      }

      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', handleUnload)
    return () => window.removeEventListener('beforeunload', handleUnload)
  }, [activeTabId, didFinishInitialWorkspaceRestore, workspaceMode])

  const handleOpenFile = useCallback(
    async (node: FileNode, openMode: OpenMode = 'preview', refreshExisting = true) => {
      if (!isEditableFile(node.name) && !isPdfDocument(node.name)) {
        setTabWarning('Could not open the selected file.')
        return
      }
      const alreadyOpen = openTabsRef.current.find((tab) => tab.id === (node.documentId ?? node.id))
      const resolvingRequest = refreshExisting && alreadyOpen ? {} : null
      if (resolvingRequest && alreadyOpen) reopenRequestsRef.current.set(alreadyOpen.id, resolvingRequest)
      if (refreshExisting && alreadyOpen && (alreadyOpen.isDirty || saveTimersRef.current.has(alreadyOpen.id))) {
        pauseAutoSaveForReopen(alreadyOpen.id)
      }
      let document = node
      try {
        document = await activeWorkspaceFileAccess.resolveDocument?.(node.id) ?? node
      } catch {
        if (alreadyOpen && resolvingRequest) {
          if (reopenRequestsRef.current.get(alreadyOpen.id) !== resolvingRequest) return
          reopenRequestsRef.current.delete(alreadyOpen.id)
        }
        setTabWarning('Could not open the selected file.')
        return
      }
      if (alreadyOpen && resolvingRequest) {
        if (reopenRequestsRef.current.get(alreadyOpen.id) !== resolvingRequest) return
        reopenRequestsRef.current.delete(alreadyOpen.id)
      }
      const existing = openTabsRef.current.find((tab) => tab.id === document.id)
      if (existing) {
        if (openMode === 'locked' && !existing.isPinned) {
          updateOpenTabs((prev) =>
            prev.map((tab) => (tab.id === document.id ? { ...tab, isPinned: true } : tab)),
          )
        }
        setActiveTabId(existing.id)
        refreshDocumentViews()
        if (refreshExisting) {
          await refreshOpenDocument(existing.id, activeWorkspaceFileAccess)
        } else {
          setTabWarning(null)
        }
        return
      }
      try {
        let newTab: OpenTab
        if (isPdfDocument(document.name)) {
          if (!activeWorkspaceFileAccess.readBinaryFile) {
            throw new Error('PDF reader is unavailable.')
          }
          newTab = {
            id: document.id,
            name: document.name,
            content: '',
            kind: 'pdf',
            pdfFile: await activeWorkspaceFileAccess.readBinaryFile(document.id),
            isDirty: false,
            isPinned: openMode === 'locked',
          }
        } else {
          newTab = {
            id: document.id,
            name: document.name,
            content: await activeWorkspaceFileAccess.readFile(document.id),
            kind: 'text',
            isDirty: false,
            isPinned: openMode === 'locked',
          }
        }
        updateOpenTabs((prev) =>
          openMode === 'locked' ? openTabAsLocked(prev, newTab) : openTabAsPreview(prev, newTab),
        )
        setActiveTabId(document.id)
        refreshDocumentViews()
        setTabWarning(null)
      } catch (error) {
        if (error instanceof ExplorerEntryUnavailableError) {
          if (explorerWorkingSetRef.current.fileEntries.some((file) => file.id === document.id)) {
            removeFileEntryFromExplorer(document.id)
          } else {
            await handleRefreshWorkspace()
          }
        }
        setTabWarning('Could not open the selected file.')
      }
    },
    [activeWorkspaceFileAccess, handleRefreshWorkspace, pauseAutoSaveForReopen, refreshDocumentViews, refreshOpenDocument, removeFileEntryFromExplorer, updateOpenTabs],
  )

  const getChatAttachmentTooltipPath = useCallback((documentId: string) => (
    getExplorerItemTooltipPath(documentId, tree)
  ), [tree])

  const handleOpenAttachmentDocument = useCallback((
    documentId: string,
    openMode: OpenMode = 'preview',
  ) => {
    void handleOpenFile({
      id: documentId,
      name: fileLookup.get(documentId) ?? documentId.split('/').at(-1) ?? documentId,
      kind: 'file',
    }, openMode, false)
  }, [fileLookup, handleOpenFile])

  const handleOpenSource = useCallback(async (source: WritingiAttachmentSnapshot['source']) => {
    const request = ++sourceRequestRef.current
    setSourceNavigation(null)
    const { documentId } = source
    if (!documentId) return
    await handleOpenFile({
      id: documentId,
      name: fileLookup.get(documentId) ?? documentId.split('/').at(-1) ?? documentId,
      kind: 'file',
    }, 'preview', false)
    if (request === sourceRequestRef.current && openTabsRef.current.some((tab) => tab.id === documentId)) {
      setSourceNavigation({ documentId, source, requestId: globalThis.crypto.randomUUID() })
    }
  }, [fileLookup, handleOpenFile])

  const handleCreateFile = useCallback(async (parentId: string, name: string) => {
    if (!workspaceCapabilities.canCreate) {
      throw new Error(SAMPLE_WORKSPACE_READ_ONLY_MESSAGE)
    }
    const createdFile = await activeWorkspaceFileAccess.createFile(parentId, name)
    const nextTree = await activeWorkspaceFileAccess.buildTree()
    replaceDirectoryTree(nextTree)
    return createdFile
  }, [activeWorkspaceFileAccess, replaceDirectoryTree, workspaceCapabilities.canCreate])

  const handleCreateFolder = useCallback(async (parentId: string, name: string) => {
    if (!workspaceCapabilities.canCreate) {
      throw new Error(SAMPLE_WORKSPACE_READ_ONLY_MESSAGE)
    }
    const createdFolder = await activeWorkspaceFileAccess.createFolder(parentId, name)
    const nextTree = await activeWorkspaceFileAccess.buildTree()
    replaceDirectoryTree(nextTree)
    return createdFolder
  }, [activeWorkspaceFileAccess, replaceDirectoryTree, workspaceCapabilities.canCreate])

  const handleRenameExplorerItem = useCallback(async (
    node: TreeNode,
    newName: string,
  ): Promise<TreeNode> => {
    if (!workspaceCapabilities.canRename) {
      throw new Error(SAMPLE_WORKSPACE_READ_ONLY_MESSAGE)
    }

    const canonicalDocumentIds = collectCanonicalDocumentIds(node)
    const isAffectedTab = (tab: OpenTab): boolean => (
      canonicalDocumentIds.has(tab.id)
      || (canonicalDocumentIds.size === 0 && (
        tab.id === node.id || (isDirectoryNode(node) && tab.id.startsWith(`${node.id}/`))
      ))
    )
    const affectedTabIds = openTabsRef.current
      .filter(isAffectedTab)
      .map((tab) => tab.id)
    const dirtyAffectedTabIds = openTabsRef.current
      .filter((tab) => affectedTabIds.includes(tab.id) && tab.isDirty)
      .map((tab) => tab.id)

    if (dirtyAffectedTabIds.length) {
      const didSave = await handleSaveTabs(dirtyAffectedTabIds)
      if (!didSave) {
        throw new Error('Could not save unsaved changes before rename.')
      }
    }

    const renamedNode = isDirectoryNode(node)
      ? await activeWorkspaceFileAccess.renameFolder(node.id, newName)
      : await activeWorkspaceFileAccess.renameFile(node.id, newName)
    const nextTree = await activeWorkspaceFileAccess.buildTree()
    const oldNodeId = node.id
    const newNodeId = renamedNode.id

    updateOpenTabs((prev) =>
      prev.map((tab) => {
        if (canonicalDocumentIds.has(tab.id)) {
          return !isDirectoryNode(node)
            ? { ...tab, name: renamedNode.name, isDirty: false }
            : { ...tab, isDirty: false }
        }
        const nextId = getRenamedNodeId(tab.id, oldNodeId, newNodeId)
        if (nextId === tab.id) {
          return tab
        }

        return {
          ...tab,
          id: nextId,
          name: tab.id === oldNodeId && !isDirectoryNode(renamedNode)
            ? renamedNode.name
            : tab.name,
          isDirty: false,
        }
      }),
    )

    setCheckedFiles((prev) => (
      new Set(Array.from(prev).map((id) => (
        canonicalDocumentIds.has(id) ? id : getRenamedNodeId(id, oldNodeId, newNodeId)
      )))
    ))

    setActiveTabId((current) => (
      current
        ? canonicalDocumentIds.has(current) ? current : getRenamedNodeId(current, oldNodeId, newNodeId)
        : current
    ))
    if (!isDirectoryNode(node)) {
      const documentId = getDocumentId(node)
      setFavorites((current) => current.map((favorite) => (
        getDocumentId(favorite) === documentId
          ? { ...favorite, name: renamedNode.name }
          : favorite
      )))
    }
    replaceDirectoryTree(nextTree)
    setTabWarning(null)
    return renamedNode
  }, [
    activeWorkspaceFileAccess,
    handleSaveTabs,
    updateOpenTabs,
    workspaceCapabilities.canRename,
  ])

  const handleMoveExplorerItem = useCallback(async (
    node: TreeNode,
    targetParentId: string,
  ): Promise<TreeNode> => {
    if (!workspaceCapabilities.canMove) {
      throw new Error(SAMPLE_WORKSPACE_READ_ONLY_MESSAGE)
    }

    const canonicalDocumentIds = collectCanonicalDocumentIds(node)
    const isAffectedTab = (tab: OpenTab): boolean => (
      canonicalDocumentIds.has(tab.id)
      || (canonicalDocumentIds.size === 0 && (
        tab.id === node.id || (isDirectoryNode(node) && tab.id.startsWith(`${node.id}/`))
      ))
    )
    const affectedTabIds = openTabsRef.current
      .filter(isAffectedTab)
      .map((tab) => tab.id)
    const dirtyAffectedTabIds = openTabsRef.current
      .filter((tab) => affectedTabIds.includes(tab.id) && tab.isDirty)
      .map((tab) => tab.id)

    if (dirtyAffectedTabIds.length) {
      const didSave = await handleSaveTabs(dirtyAffectedTabIds)
      if (!didSave) {
        throw new Error('Could not save unsaved changes before move.')
      }
    }

    const movedNode = isDirectoryNode(node)
      ? await activeWorkspaceFileAccess.moveFolder(node.id, targetParentId)
      : await activeWorkspaceFileAccess.moveFile(node.id, targetParentId)
    const refreshedCollection = await workspaceFileAccess.refreshWorkspaces?.()
    const nextDirectories = refreshedCollection?.workspaces.map((workspace) => workspace.tree) ?? null
    const nextTree = nextDirectories ? null : await activeWorkspaceFileAccess.buildTree()
    const oldNodeId = node.id
    const newNodeId = movedNode.id

    updateOpenTabs((prev) =>
      prev.map((tab) => {
        if (canonicalDocumentIds.has(tab.id)) {
          return { ...tab, isDirty: false }
        }
        const nextId = getRenamedNodeId(tab.id, oldNodeId, newNodeId)
        if (nextId === tab.id) {
          return tab
        }

        return {
          ...tab,
          id: nextId,
          name: tab.id === oldNodeId && !isDirectoryNode(movedNode)
            ? movedNode.name
            : tab.name,
          isDirty: false,
        }
      }),
    )

    setCheckedFiles((prev) => (
      new Set(Array.from(prev).map((id) => (
        canonicalDocumentIds.has(id) ? id : getRenamedNodeId(id, oldNodeId, newNodeId)
      )))
    ))

    setActiveTabId((current) => (
      current
        ? canonicalDocumentIds.has(current) ? current : getRenamedNodeId(current, oldNodeId, newNodeId)
        : current
    ))
    if (nextDirectories) {
      setExplorerWorkingSet({ ...explorerWorkingSetRef.current, directories: nextDirectories })
    } else if (nextTree) {
      replaceDirectoryTree(nextTree)
    }
    setTabWarning(null)
    return movedNode
  }, [
    activeWorkspaceFileAccess,
    handleSaveTabs,
    updateOpenTabs,
    workspaceCapabilities.canMove,
    workspaceFileAccess,
  ])

  const cleanupDeletedWorkspaceState = useCallback((deletedNode: TreeNode) => {
    const deletedNodeIds = new Set(collectNodeIds(deletedNode))
    const deletedDocumentIds = collectDocumentIds(deletedNode)
    const isDeletedDocument = (documentId: string) => (
      deletedNodeIds.has(documentId) || deletedDocumentIds.has(documentId)
    )
    new Set([...deletedNodeIds, ...deletedDocumentIds]).forEach(clearSaveError)

    updateOpenTabs((prev) => {
      const nextTabs = prev.filter((tab) => !isDeletedDocument(tab.id))
      setActiveTabId((prevActiveTabId) => {
        if (prevActiveTabId && !isDeletedDocument(prevActiveTabId)) {
          return prevActiveTabId
        }

        return nextTabs[0]?.id ?? null
      })
      return nextTabs
    })

    setCheckedFiles((prev) => (
      new Set(Array.from(prev).filter((id) => !isDeletedDocument(id)))
    ))
  }, [clearSaveError, updateOpenTabs])

  const deleteExplorerNode = useCallback(async (node: TreeNode) => {
    if (!workspaceCapabilities.canDelete) {
      setTabWarning(SAMPLE_WORKSPACE_READ_ONLY_MESSAGE)
      return
    }

    try {
      if (isDirectoryNode(node)) {
        await activeWorkspaceFileAccess.deleteFolder(node.id)
      } else {
        await activeWorkspaceFileAccess.deleteFile(node.id)
      }

      const deletedNodeIds = new Set(collectNodeIds(node))
      const deletedDocumentIds = collectDocumentIds(node)
      const isDeletedFavorite = (favorite: FavoriteFile) => (
        deletedNodeIds.has(favorite.id) || deletedDocumentIds.has(getDocumentId(favorite))
      )
      const deletedFavoriteIds = favorites
        .filter(isDeletedFavorite)
        .map((favorite) => favorite.id)
      await Promise.all(
        deletedFavoriteIds.map((fileId) => workspaceFileAccess.removeFavorite?.(fileId)),
      )
      if (deletedFavoriteIds.length > 0) {
        setFavorites((current) => {
          const next = current.filter((favorite) => !isDeletedFavorite(favorite))
          favoritesRef.current = next
          return next
        })
      }

      const nextTree = await activeWorkspaceFileAccess.buildTree()
      cleanupDeletedWorkspaceState(node)
      replaceDirectoryTree(nextTree)
      setPendingExplorerDeleteRequest(null)
      setTabWarning(null)
    } catch {
      setTabWarning(
        isDirectoryNode(node)
          ? 'Could not delete the selected folder.'
          : 'Could not delete the selected file.',
      )
    }
  }, [
    activeWorkspaceFileAccess,
    cleanupDeletedWorkspaceState,
    favorites,
    workspaceCapabilities.canDelete,
    workspaceFileAccess,
  ])

  const handleRequestDeleteExplorerItem = useCallback((node: TreeNode) => {
    setPendingExplorerDeleteRequest({ node })
    setTabWarning(null)
  }, [])

  const handleCancelExplorerDelete = useCallback(() => {
    setPendingExplorerDeleteRequest(null)
  }, [])

  const handleConfirmExplorerDelete = useCallback(() => {
    if (!pendingExplorerDeleteRequest) {
      return
    }

    void deleteExplorerNode(pendingExplorerDeleteRequest.node)
  }, [deleteExplorerNode, pendingExplorerDeleteRequest])

  const closeTabs = useCallback((
    tabIds: string[],
    options?: { nextActiveTabId?: string | null },
  ) => {
    const closeTabIds = new Set(tabIds)
    const closingDocumentIds = new Set(
      openTabsRef.current
        .filter((tab) => closeTabIds.has(tab.id))
        .map((tab) => tab.id),
    )
    tabIds.forEach((tabId) => {
      clearSaveError(tabId)
      pdfMutationSerializersRef.current.delete(tabId)
      pendingPdfBytesRef.current.delete(tabId)
    })
    setSavedPdfHighlights((previous) => {
      const next = { ...previous }
      tabIds.forEach((tabId) => delete next[tabId])
      return next
    })
    setSourceNavigation((request) => request && closeTabIds.has(request.documentId) ? null : request)

    updateOpenTabs((prev) => {
      const nextTabs = prev.filter((tab) => !closeTabIds.has(tab.id))

      closingDocumentIds.forEach((documentId) => {
        if (!nextTabs.some((tab) => tab.id === documentId)) {
          suggestionStore.discardBubbleSuggestionsForDocument(documentId)
        }
      })

      setActiveTabId((prevActive) => {
        const preferredTabId = options?.nextActiveTabId ?? null

        if (preferredTabId && nextTabs.some((tab) => tab.id === preferredTabId)) {
          return preferredTabId
        }

        if (prevActive && !closeTabIds.has(prevActive)) {
          return prevActive
        }

        return nextTabs[0]?.id ?? null
      })

      return nextTabs
    })

  }, [clearSaveError, updateOpenTabs])

  const removeDirectoryFromExplorer = useCallback((directoryId: string) => {
    const removedDirectory = explorerWorkingSetRef.current.directories.find((directory) => directory.id === directoryId)
    const removedDocumentIds = removedDirectory ? collectDocumentIds(removedDirectory) : new Set<string>()
    const nextDirectories = explorerWorkingSetRef.current.directories.filter((directory) => directory.id !== directoryId)
    const remainingDocumentIds = collectExplorerDocumentIds(nextDirectories, explorerWorkingSetRef.current.fileEntries, favorites)
    setExplorerWorkingSet(removeExplorerEntry(explorerWorkingSetRef.current, directoryId))
    setCheckedFiles((previous) => new Set(
      Array.from(previous).filter((id) => (
        (id !== directoryId && !id.startsWith(`${directoryId}/`))
        && (!removedDocumentIds.has(id) || remainingDocumentIds.has(id))
      )),
    ))
    void workspaceFileAccess.removeWorkspace?.(directoryId)

    if (!nextDirectories.length && explorerWorkingSetRef.current.fileEntries.length === 0) {
      hasRestorableExplorerEntriesRef.current = false
      setStatus('idle')
    }
  }, [favorites, workspaceFileAccess])

  const handleRequestCloseDirectory = useCallback((directoryId: string) => {
    const directory = explorerWorkingSetRef.current.directories.find((entry) => entry.id === directoryId)
    const closingDocumentIds = directory ? collectDocumentIds(directory) : new Set<string>()
    const remainingDocumentIds = collectExplorerDocumentIds(
      explorerWorkingSetRef.current.directories.filter((entry) => entry.id !== directoryId),
      explorerWorkingSetRef.current.fileEntries,
      favorites,
    )
    const tabIds = openTabsRef.current
      .filter((tab) => (
        tab.id === directoryId
        || tab.id.startsWith(`${directoryId}/`)
        || (closingDocumentIds.has(tab.id) && !remainingDocumentIds.has(tab.id))
      ))
      .map((tab) => tab.id)
    void getDocumentDepartureController().request({
      affectedTabIds: tabIds,
      context: { kind: 'close-explorer-entry', entryType: 'directory' },
      onContinue: () => {
        closeTabs(tabIds)
        removeDirectoryFromExplorer(directoryId)
      },
    })
  }, [closeTabs, favorites, getDocumentDepartureController, removeDirectoryFromExplorer])

  const handleRequestCloseFileEntry = useCallback((fileId: string) => {
    const file = explorerWorkingSetRef.current.fileEntries.find((entry) => entry.id === fileId)
    const documentId = file ? getDocumentId(file) : fileId
    const remainingDocumentIds = collectExplorerDocumentIds(
      explorerWorkingSetRef.current.directories,
      explorerWorkingSetRef.current.fileEntries.filter((entry) => entry.id !== fileId),
      favorites,
    )
    const tab = !remainingDocumentIds.has(documentId)
      ? openTabsRef.current.find((candidate) => candidate.id === documentId || candidate.id === fileId)
      : undefined
    void getDocumentDepartureController().request({
      affectedTabIds: tab ? [fileId] : [],
      context: { kind: 'close-explorer-entry', entryType: 'file' },
      onContinue: () => {
        closeTabs(tab ? [fileId] : [])
        removeFileEntryFromExplorer(fileId)
      },
    })
  }, [closeTabs, favorites, getDocumentDepartureController, removeFileEntryFromExplorer])

  const requestCloseTabs = useCallback((
    tabIds: string[],
    {
      action,
      nextActiveTabId = null,
    }: {
      action: Extract<DocumentDepartureContext, { kind: 'close-tabs' }>['action']
      nextActiveTabId?: string | null
    },
  ) => {
    const requestedTabs = Array.from(
      new Map(
        tabIds
          .map((tabId) => openTabsRef.current.find((tab) => tab.id === tabId))
          .filter((tab): tab is OpenTab => tab !== undefined)
          .map((tab) => [tab.id, tab]),
      ).values(),
    )

    if (!requestedTabs.length) {
      return
    }

    const requestedTabIds = requestedTabs.map((tab) => tab.id)
    const resolvedNextActiveTabId =
      nextActiveTabId && requestedTabs.some((tab) => tab.id === nextActiveTabId)
        ? nextActiveTabId
        : null

    setTabWarning(null)
    void getDocumentDepartureController().request({
      affectedTabIds: requestedTabIds,
      context: { kind: 'close-tabs', action },
      onContinue: () => closeTabs(requestedTabIds, { nextActiveTabId: resolvedNextActiveTabId }),
    })
  }, [closeTabs, getDocumentDepartureController])

  const handleRequestCloseTab = useCallback((tabId: string) => {
    requestCloseTabs([tabId], { action: 'close-tab' })
  }, [requestCloseTabs])

  const handleRequestCloseOtherTabs = useCallback((tabId: string) => {
    const otherTabIds = openTabsRef.current
      .filter((tab) => tab.id !== tabId)
      .map((tab) => tab.id)

    requestCloseTabs(otherTabIds, {
      action: 'close-others',
      nextActiveTabId: tabId,
    })
  }, [requestCloseTabs])

  const handleRequestCloseAllTabs = useCallback(() => {
    requestCloseTabs(
      openTabsRef.current.map((tab) => tab.id),
      {
        action: 'close-all',
        nextActiveTabId: null,
      },
    )
  }, [requestCloseTabs])

  const handleCancelCloseTabs = useCallback(() => {
    getDocumentDepartureController().cancel()
  }, [getDocumentDepartureController])

  const handleSelectTab = useCallback((tabId: string) => {
    setActiveTabId(tabId)
    setTabWarning(null)
  }, [])

  const handleLockTab = useCallback((tabId: string) => {
    updateOpenTabs((tabs) => tabs.map((tab) => (
      tab.id === tabId && !tab.isPinned ? { ...tab, isPinned: true } : tab
    )))
  }, [updateOpenTabs])

  const handleTabContentChange = useCallback((tabId: string, content: string) => {
    if (workspaceCapabilities.readOnly) {
      setTabWarning(SAMPLE_WORKSPACE_READ_ONLY_MESSAGE)
      return
    }
    updateOpenTabs((prev) =>
      prev.map((tab) =>
        tab.id === tabId ? { ...tab, content, isDirty: true, isPinned: true } : tab,
      ),
    )
    scheduleSaveTab(tabId)
  }, [scheduleSaveTab, updateOpenTabs, workspaceCapabilities.readOnly])

  const handlePdfMutation = useCallback((tabId: string, serializePdf: () => Promise<Uint8Array>) => {
    if (workspaceCapabilities.readOnly) {
      setTabWarning(SAMPLE_WORKSPACE_READ_ONLY_MESSAGE)
      return
    }
    pdfMutationSerializersRef.current.set(tabId, serializePdf)
    updateOpenTabs((prev) => prev.map((tab) => (
      tab.id === tabId ? { ...tab, isDirty: true, isPinned: true } : tab
    )))
  }, [updateOpenTabs, workspaceCapabilities.readOnly])

  const readPersistedPdf = useCallback((tabId: string) => {
    if (!activeWorkspaceFileAccess.readBinaryFile) {
      return Promise.reject(new Error('PDF binary reads are unavailable.'))
    }
    return activeWorkspaceFileAccess.readBinaryFile(tabId)
  }, [activeWorkspaceFileAccess])

  const handleHighlightContextSelectionChange = useCallback((tabId: string, selectedHighlightIds: string[]) => {
    // This never passes through `updateOpenTabs`, so choosing source text
    // cannot pin/dirty a tab, trigger workspace persistence, or invoke PDF.js.
    const normalizedIds = Array.from(new Set(selectedHighlightIds))
    const selectedIdSet = new Set(normalizedIds)
    const documentName = openTabs.find((tab) => tab.id === tabId)?.name
    const highlightsById = new Map(
      (savedPdfHighlights[tabId] ?? []).map((highlight) => [highlight.id, highlight]),
    )

    setHighlightContextSelections((previous) => ({
      ...previous,
      [tabId]: normalizedIds,
    }))
    setPendingChatAttachments((attachments) => {
      const retained = attachments.filter((attachment) => {
        const source = attachment.status === 'ready' ? attachment.snapshot.source : attachment.source
        return source.kind !== 'pdf-highlight'
          || source.documentId !== tabId
          || selectedIdSet.has(source.highlightId)
      })
      if (!documentName) return retained

      const attachedHighlightIds = new Set(retained.flatMap((attachment) => {
        const source = attachment.status === 'ready' ? attachment.snapshot.source : attachment.source
        return source.kind === 'pdf-highlight' && source.documentId === tabId
          ? [source.highlightId]
          : []
      }))
      const additions = normalizedIds.flatMap((highlightId) => {
        const highlight = highlightsById.get(highlightId)
        if (!highlight || attachedHighlightIds.has(highlightId)) return []
        return [createPdfHighlightAttachment({
          documentId: tabId,
          documentName,
          highlight,
          attachmentId: `writingi-${globalThis.crypto.randomUUID()}`,
        })]
      })
      return additions.length ? [...retained, ...additions] : retained
    })
  }, [openTabs, savedPdfHighlights])

  const handleSavedHighlightsChange = useCallback((tabId: string, highlights: PrioritizedPdfHighlight[]) => {
    setSavedPdfHighlights((previous) => ({ ...previous, [tabId]: highlights }))
  }, [])

  const handleTogglePanel = useCallback((panelId: PanelId) => {
    if (panelId === 'chat' && !panelState.visibility.chat) {
      setSelectedChatThreadId(undefined)
    }

    if (panelState.mode !== 'desktop') {
      applyPanelEvent({ type: 'toggle-responsive-panel', panelId })
      return
    }

    const panel = panelId === 'explorer'
      ? explorerPanelRef.current
      : panelId === 'editor'
        ? editorPanelRef.current
        : chatPanelRef.current
    if (!panel) return

    if (panel.isCollapsed()) panel.expand()
    else panel.collapse()

    const nextLayout = workspaceGroupRef.current?.getLayout()
    if (nextLayout) {
      applyPanelEvent({ type: 'resize-completed', layout: nextLayout })
    }
  }, [
    applyPanelEvent,
    chatPanelRef,
    editorPanelRef,
    explorerPanelRef,
    panelState.mode,
    panelState.visibility.chat,
  ])

  const handleMenuTogglePanel = useCallback((panelId: PanelId) => {
    if (!closeUtilityDialogs()) {
      return
    }

    handleTogglePanel(panelId)
  }, [closeUtilityDialogs, handleTogglePanel])

  const handleOpenPromptBuilder = useCallback(() => {
    if (!closeUtilityDialogs()) return
    if (!openTabsRef.current.some((tab) => tab.id === PROMPT_BUILDER_TAB_ID)) {
      updateOpenTabs((tabs) => [...tabs, {
        id: PROMPT_BUILDER_TAB_ID,
        name: 'Prompt Builder',
        content: '',
        kind: 'prompt-builder',
        isDirty: false,
        isPinned: true,
      }])
    }
    setActiveTabId(PROMPT_BUILDER_TAB_ID)
    if (!panelState.visibility.editor) handleTogglePanel('editor')
  }, [closeUtilityDialogs, handleTogglePanel, panelState.visibility.editor, updateOpenTabs])

  const handleOpenProjectFeedback = useCallback(() => {
    if (!connectivityState.isAvailable) {
      return
    }
    setIsAssistantSettingsOpen(false)
    setIsProjectFeedbackOpen(true)
  }, [connectivityState.isAvailable])

  const handleToggleProjectFeedback = useCallback(() => {
    if (isProjectFeedbackOpen) {
      closeProjectFeedback()
      return
    }

    handleOpenProjectFeedback()
  }, [closeProjectFeedback, handleOpenProjectFeedback, isProjectFeedbackOpen])

  const handleOpenAssistantSettings = useCallback(() => {
    if (!closeProjectFeedback()) {
      return
    }

    setIsAssistantSettingsOpen(true)
  }, [closeProjectFeedback])

  const handleToggleAssistantSettings = useCallback(() => {
    if (isAssistantSettingsOpen) {
      setIsAssistantSettingsOpen(false)
      return
    }

    handleOpenAssistantSettings()
  }, [handleOpenAssistantSettings, isAssistantSettingsOpen])

  const handleHomeClick = useCallback(() => {
    const hasSettingsMenuViewOpen = isAssistantSettingsOpen || isProjectFeedbackOpen || workspaceMode === 'sample'

    if (!hasSettingsMenuViewOpen) {
      resetPanelLayout()
      return
    }

    if (!closeUtilityDialogs()) return

    if (workspaceMode === 'sample') {
      if (hasRestorableExplorerEntriesRef.current) void restoreRealWorkspace()
      else showEmptyWorkspace()
      return
    }

    showAllPanels()
  }, [
    closeUtilityDialogs,
    isAssistantSettingsOpen,
    isProjectFeedbackOpen,
    resetPanelLayout,
    restoreRealWorkspace,
    showAllPanels,
    showEmptyWorkspace,
    workspaceMode,
  ])

  const handleAppDeeplink = useCallback((intent: AppDeeplinkIntent) => {
    switch (intent) {
      case 'open-settings':
        handleOpenAssistantSettings()
        return
      case 'open-feedback':
        handleOpenProjectFeedback()
        return
      case 'open-help':
        handleOpenSampleWorkspace()
        return
    }
  }, [handleOpenAssistantSettings, handleOpenProjectFeedback, handleOpenSampleWorkspace])

  const consumeDeeplinkHash = useCallback(() => {
    const intent = parseAppDeeplink(window.location.hash)

    if (!intent) {
      return false
    }

    handleAppDeeplink(intent)
    window.history.replaceState(
      window.history.state,
      '',
      `${window.location.pathname}${window.location.search}`,
    )
    return true
  }, [handleAppDeeplink])

  useEffect(() => {
    if (didProcessInitialDeeplinkRef.current) {
      return
    }

    if (!didFinishInitialWorkspaceRestore) {
      return
    }

    didProcessInitialDeeplinkRef.current = true
    consumeDeeplinkHash()
  }, [consumeDeeplinkHash, didFinishInitialWorkspaceRestore])

  useEffect(() => {
    const handleHashChange = () => {
      if (!didFinishInitialWorkspaceRestore) {
        return
      }

      consumeDeeplinkHash()
    }

    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [consumeDeeplinkHash, didFinishInitialWorkspaceRestore])

  const canLeaveCurrentThread = useCallback(() => {
    return confirmSuggestionThreadChange({
      suggestionState: suggestionStore.getState(),
      confirm: window.confirm,
      discard: () => suggestionStore.discardChatSuggestionsForActiveThread(),
    })
  }, [])

  const handleOpenOverview = useCallback(() => {
    if (effectiveChatNavigationMode === 'overview') {
      return
    }

    if (!canLeaveCurrentThread()) {
      return
    }

    setSelectedChatThreadId(undefined)
  }, [canLeaveCurrentThread, effectiveChatNavigationMode])

  const handleFocusChatComposer = useCallback(() => {
    setChatComposerFocusToken((value) => value + 1)
  }, [])

  const handoffSelection = useCallback((attachment: PendingWritingiAttachment) => {
    if (attachment.status !== 'ready') return
    const snapshot = attachment.snapshot
    const isOverBudget = Boolean(getAttachmentBudgetError(snapshot.text.length, attachmentBudget))
    const reason = !connectivityState.isAvailable
      ? connectivityState.unavailableMessage ?? 'Immediate sending is unavailable.'
      : promptConfigState.status === 'loading'
        ? 'Prompt configuration is still loading. Selection added to the Composer.'
        : missingApiKeyMessage
        ?? (isChatOverviewLoading || isSelectedThreadLoading
          ? 'Chat is still loading. Selection added to the Composer.'
          : isOverBudget
            ? `${snapshot.label} exceeds the ${attachmentBudget.toLocaleString('en-US')} attachment character limit.`
            : null)
    if (sendSelectionsImmediately && !reason) {
      setImmediateSendNotice(null)
      setImmediateSelection(snapshot)
    } else {
      setPendingChatAttachments((attachments) => [...attachments, attachment])
      if (sendSelectionsImmediately) setImmediateSendNotice(reason)
      handleFocusChatComposer()
    }
    if (!panelState.visibility.chat) {
      handleTogglePanel('chat')
    }
  }, [attachmentBudget, connectivityState.isAvailable, connectivityState.unavailableMessage, handleFocusChatComposer, handleTogglePanel, isChatOverviewLoading, isSelectedThreadLoading, missingApiKeyMessage, panelState.visibility.chat, promptConfigState.status, sendSelectionsImmediately])

  const handleAddSelectionToChat = useCallback((selection: EditorSelectionChatSource) => {
    handoffSelection(createEditorSelectionAttachment(selection, `writingi-${globalThis.crypto.randomUUID()}`))
  }, [handoffSelection])

  const handleAddPdfSelectionToChat = useCallback((selection: PdfSelectionChatSource) => {
    handoffSelection(createPdfSelectionAttachment(selection, `writingi-${globalThis.crypto.randomUUID()}`))
  }, [handoffSelection])

  const sendBubbleActionToChat = useCallback(async (actionId: string, selection: EditorSelectionChatSource | PdfSelectionChatSource, kind: 'editor' | 'pdf') => {
    const activeConfig = promptConfigStore.getState().active
    const action = activeConfig.bubbleActions.find((entry) => entry.id === actionId && entry.mode === 'send-to-chat')
    if (!action || !selection.text.trim() || !isAiFeaturesEnabled) return
    const attachment = kind === 'pdf'
      ? createPdfSelectionAttachment(selection, `writingi-${globalThis.crypto.randomUUID()}`)
      : createEditorSelectionAttachment(selection, `writingi-${globalThis.crypto.randomUUID()}`)
    if (attachment.status !== 'ready') return
    const reason = !connectivityState.isAvailable
      ? connectivityState.unavailableMessage ?? 'Chat is unavailable.'
      : promptConfigState.status === 'loading'
        ? 'Prompt configuration is still loading.'
        : missingApiKeyMessage
        ?? (isChatOverviewLoading || isSelectedThreadLoading
          ? 'Chat is still loading.'
          : getAttachmentBudgetError(attachment.snapshot.text.length, activeConfig.attachmentBudget))
    if (reason) {
      setImmediateSendNotice(reason)
      return
    }
    let documentSnapshot: WritingiAttachmentSnapshot | undefined
    if (action.contextScope === 'active-document') {
      if (!activeTab || activeTab.id !== selection.documentId
        || (kind === 'pdf' ? activeTab.kind !== 'pdf' : activeTab.kind === 'pdf' || !isEditableFile(activeTab.name))) {
        setImmediateSendNotice('The active Document no longer matches the selected text.')
        return
      }
      const captured = await captureActiveDocumentAttachment(activeTab, {
        attachmentId: `writingi-${globalThis.crypto.randomUUID()}`,
        extractPdfText,
        readPdfFile: activeWorkspaceFileAccess.readBinaryFile,
      })
      if (captured.status !== 'ready') {
        setImmediateSendNotice('Could not read the active Document snapshot.')
        return
      }
      documentSnapshot = captured.snapshot
      const budgetError = getAttachmentBudgetError(attachment.snapshot.text.length + documentSnapshot.text.length, activeConfig.attachmentBudget)
      if (budgetError) {
        setImmediateSendNotice(budgetError)
        return
      }
    }
    if (!canLeaveCurrentThread()) return
    setImmediateSendNotice(null)
    setSelectedChatThreadId(undefined)
    setImmediateSelection({ snapshot: attachment.snapshot, prompt: action.prompt, documentSnapshot })
    if (!panelState.visibility.chat) handleTogglePanel('chat')
  }, [activeTab, activeWorkspaceFileAccess, canLeaveCurrentThread, connectivityState.isAvailable, connectivityState.unavailableMessage, handleTogglePanel, isAiFeaturesEnabled, isChatOverviewLoading, isSelectedThreadLoading, missingApiKeyMessage, panelState.visibility.chat, promptConfigState.status])

  const handleSelectAssistantModel = useCallback((modelId: string) => {
    assistantSettingsStore.replaceSettings({
      ...assistantSettingsStore.getState().settings,
      modelId,
    })
  }, [])

  const handleBeforeSend = useCallback((prompt: string) => {
    if (!connectivityState.isAvailable || !assistantSettingsStore.getState().settings.apiKey.trim() || isAttachmentSnapshotPending || attachmentBlockMessage) {
      return false
    }

    const activeConfig = promptConfigStore.getState().active
    const command = parseConfiguredSlashCommand(prompt, activeConfig.editPrompt, activeConfig.slashCommands)
    if (command?.responseMode !== 'suggestions') {
      return true
    }

    return confirmSuggestionRequest({
      suggestionState: suggestionStore.getState(),
      confirm: window.confirm,
      discard: () => suggestionStore.discardChatSuggestionsForActiveThread(),
    })
  }, [attachmentBlockMessage, connectivityState.isAvailable, isAttachmentSnapshotPending])

  const handleToggleAiFeatures = useCallback(() => {
    if (!isAiFeaturesEnabled && !assistantSettings.apiKey.trim()) {
      handleOpenAssistantSettings()
      return
    }

    setAiFeaturesPreference((current) => {
      const next = !current
      saveAiFeaturesEnabled(next)
      return next
    })
  }, [assistantSettings.apiKey, handleOpenAssistantSettings, isAiFeaturesEnabled])

  const handleRunAiBubbleCommand = useCallback(async (command: AiBubbleMenuCommand, selection: BubbleRewriteSelection, signal: AbortSignal) => {
    if (
      !connectivityState.isAvailable
      || !assistantSettingsStore.getState().settings.apiKey.trim()
      || !selection.selectedText.trim()
    ) {
      return
    }

    await promptConfigStore.hydrate()
    if (signal.aborted) return
    const activeConfig = promptConfigStore.getState().active
    const activeAction = command.id === 'correct'
      ? AI_BUBBLE_MENU_COMMANDS[0]
      : activeConfig.bubbleActions.find((action) => action.id === command.id)
    if (!activeAction) return
    const contextScope = activeAction.contextScope
    let activeDocument
    if (contextScope === 'active-document') {
      if (!activeTab || activeTab.id !== selection.documentId || activeTab.kind === 'pdf'
        || !isEditableFile(activeTab.name)) {
        throw new Error('The active Document no longer matches the selected text.')
      }
      const captured = await captureActiveDocumentAttachment(activeTab, {
        attachmentId: `writingi-${globalThis.crypto.randomUUID()}`,
        extractPdfText,
        readPdfFile: activeWorkspaceFileAccess.readBinaryFile,
      })
      if (signal.aborted) return
      if (captured.status !== 'ready') throw new Error('Could not read the active Document snapshot.')
      activeDocument = captured.snapshot
    }
    const targetDocument = { documentId: selection.documentId, documentName: selection.documentName }
    const result = await requestBubbleRewrite({
      command: { ...command, prompt: command.id === 'correct' ? activeConfig.correctPrompt : activeAction.prompt },
      selectedText: selection.selectedText,
      selectionDocumentId: selection.documentId,
      contextScope,
      activeDocument,
      attachmentBudget: activeConfig.attachmentBudget,
      settings: assistantSettings,
      signal,
    })
    if (!signal.aborted) suggestionStore.addSuggestions(result.suggestions, targetDocument)
  }, [activeTab, activeWorkspaceFileAccess, assistantSettings, connectivityState.isAvailable])

  return (
    <AssistantRuntimeBoundary
      runtime={assistantRuntimeHost}
      onStateChange={handleAssistantRuntimeStateChange}
    >
      <div className="app">
        <div
          className="app-shell"
          aria-hidden={appSupportState.isSupported ? undefined : true}
          inert={appSupportState.isSupported ? undefined : true}
        >
          <MenuBar
            collapsed={panelState.collapsed}
            toggleDisabled={panelState.toggleDisabled}
            editorTooltip={activeTab ? `Editor - ${activeTab.name}` : 'Editor'}
            chatTooltip={
              panelState.mode === 'single-panel'
                ? 'Assistant requires a viewport of at least 480 px'
                : 'Chat'
            }
            onHomeClick={handleHomeClick}
            onTogglePanel={handleMenuTogglePanel}
            onOpenHelp={handleToggleSampleWorkspace}
            isHelpActive={workspaceMode === 'sample'}
            onOpenFeedback={handleToggleProjectFeedback}
            isFeedbackDisabled={!connectivityState.isAvailable}
            feedbackTooltip={
              connectivityState.isAvailable
                ? 'Feedback'
                : (connectivityState.unavailableMessage ?? 'Project feedback is unavailable.')
            }
            isFeedbackOpen={isProjectFeedbackOpen}
            onOpenSettings={handleToggleAssistantSettings}
            isSettingsOpen={isAssistantSettingsOpen}
            onOpenPromptBuilder={handleOpenPromptBuilder}
            isPromptBuilderActive={activeTabId === PROMPT_BUILDER_TAB_ID}
          />
          {connectivityState.isOffline ? (
            <div className="app-connectivity-indicator" role="status">
              Offline · Local work remains available. AI is unavailable.
            </div>
          ) : null}
          {connectivityState.showReconnectedNotice ? (
            <div className="app-connectivity-indicator app-connectivity-indicator--reconnected" role="status">
              Back online. AI features are available again.
            </div>
          ) : null}
          {showOfflineAppInstallBanner ? (
            <OfflineAppInstallBanner
              onInstall={() => {
                void offlineAppRef.current?.requestInstall()
              }}
              onDismiss={() => offlineAppRef.current?.dismissBanner()}
            />
          ) : null}
          {offlineAppState.isUpdateReady ? (
            <OfflineAppUpdateBanner
              isActivating={offlineAppState.isUpdateActivating}
              onUpdate={handleRequestOfflineAppUpdate}
            />
          ) : null}
          <main
            className="workspace"
            data-responsive-mode={panelState.mode}
            data-responsive-active-panel={
              panelState.mode === 'single-panel'
                ? panelState.activePanel
                : undefined
            }
            data-responsive-side-panel={
              panelState.mode === 'two-panel'
                ? panelState.sidePanel
                : undefined
            }
          >
            {panelState.mode === 'desktop' && panelState.collapsed.chat ? (
              <div className="workspace-chat-toggle" data-testid="workspace-chat-toggle">
                <button
                  type="button"
                  className="action-button action-button--icon action-button--chrome"
                  aria-label="Expand Chat Panel"
                  data-tooltip="Expand Chat Panel"
                  disabled={panelState.toggleDisabled.chat}
                  onClick={() => handleTogglePanel('chat')}
                >
                  <SidePanelExpandIcon />
                </button>
              </div>
            ) : null}
            <Group
              className="panel-group"
              orientation="horizontal"
              defaultLayout={panelState.layout}
              onLayoutChanged={handleLayout}
              id="ide-layout"
              groupRef={setWorkspaceGroupRef}
            >
              <Panel
                id="explorer"
                collapsible={panelState.mode === 'desktop'}
                minSize={panelState.mode === 'desktop' ? '16%' : '0%'}
                panelRef={explorerPanelRef}
              >
                <ExplorerPanel
                  tree={tree}
                  isInitialWorkspaceRestorePending={!didFinishInitialWorkspaceRestore}
                  workspaceMode={workspaceMode}
                  workspaceCapabilities={workspaceCapabilities}
                  status={status}
                  message={message}
                  checkedFiles={checkedFiles}
                  activeFileId={activeTab?.kind === 'prompt-builder' ? null : activeTab?.id ?? null}
                  panelSize={panelState.layout.explorer}
                  onPickFolder={handleRequestAddDirectory}
                  onPickFile={handleRequestPickFile}
                  onOpenExampleProject={handleOpenSampleWorkspace}
                  onRefreshWorkspace={handleRefreshWorkspace}
                  onToggleChecked={handleToggleChecked}
                  onOpenFile={handleOpenFile}
                  onCreateFile={handleCreateFile}
                  onCreateFolder={handleCreateFolder}
                  onRenameItem={handleRenameExplorerItem}
                  onMoveItem={handleMoveExplorerItem}
                  onDeleteItem={handleRequestDeleteExplorerItem}
                  directoryIds={directoryTrees.map((directory) => directory.id)}
                  onCloseDirectory={handleRequestCloseDirectory}
                  fileEntryIds={fileEntries.map((file) => file.id)}
                  onCloseFileEntry={handleRequestCloseFileEntry}
                  favorites={workspaceMode === 'real' ? favorites : []}
                  onToggleFavorite={handleToggleFavorite}
                  onOpenFavorite={handleOpenFavorite}
                />
              </Panel>
              <Separator className="panel-handle" />
              <Panel
                id="editor"
                collapsible={panelState.mode === 'desktop'}
                minSize={panelState.mode === 'desktop' ? '32%' : '0%'}
                panelRef={editorPanelRef}
              >
                <EditorPanel
                  openTabs={openTabs}
                  activeTabId={activeTabId}
                  isInitialWorkspaceRestorePending={!didFinishInitialWorkspaceRestore}
                  isReadOnly={workspaceCapabilities.readOnly}
                  readOnlyNotice={
                    workspaceCapabilities.readOnly && activeTab?.kind !== 'prompt-builder' ? SAMPLE_WORKSPACE_READ_ONLY_MESSAGE : null
                  }
                  tabWarning={tabWarning}
                  pdfWarning={null}
                  panelSize={panelState.layout.editor}
                  closeConfirmState={closeConfirmState}
                  onCloseTab={handleRequestCloseTab}
                  onCloseOtherTabs={handleRequestCloseOtherTabs}
                  onCloseAllTabs={handleRequestCloseAllTabs}
                  favorites={favorites}
                  onToggleFavorite={workspaceMode === 'real' ? handleToggleFavorite : undefined}
                  onCancelCloseTabs={handleCancelCloseTabs}
                  onDiscardAndCloseTabs={() => void getDocumentDepartureController().discard()}
                  onSaveTab={handleSaveTab}
                  tabSaveStates={tabSaveStates}
                  onSaveAndCloseTabs={() => void getDocumentDepartureController().save()}
                  onSelectTab={handleSelectTab}
                  onLockTab={handleLockTab}
                  onContentChange={handleTabContentChange}
                  onPdfMutation={handlePdfMutation}
                  persistedPdfRevisions={persistedPdfRevisions}
                  readPersistedPdf={readPersistedPdf}
                  sourceNavigation={sourceNavigation}
                  highlightContextSelections={highlightContextSelections}
                  onHighlightContextSelectionChange={handleHighlightContextSelectionChange}
                  onSavedHighlightsChange={handleSavedHighlightsChange}
                  isAiFeaturesEnabled={isAiFeaturesEnabled}
                  onToggleAiFeatures={handleToggleAiFeatures}
                  isAssistantAvailable={connectivityState.isAvailable}
                  modelOptions={assistantModelOptions}
                  selectedModelId={assistantSettings.modelId}
                  missingApiKeyMessage={missingApiKeyMessage}
                  onRunAiBubbleCommand={handleRunAiBubbleCommand}
                  bubbleCommands={[...AI_BUBBLE_MENU_COMMANDS, ...promptConfigState.active.bubbleActions.filter((action) => action.mode === 'edit-text').map((action) => ({
                    id: action.id,
                    label: action.label,
                    contextScope: action.contextScope,
                    prompt: action.prompt,
                    responseMode: 'suggestions' as const,
                    outputSchema: AI_BUBBLE_MENU_COMMANDS[0].outputSchema,
                  }))]}
                  chatBubbleActions={promptConfigState.active.bubbleActions.filter((action) => action.mode === 'send-to-chat')}
                  onSendBubbleActionToChat={(actionId, selection) => sendBubbleActionToChat(actionId, selection, 'editor')}
                  onSendPdfBubbleActionToChat={(actionId, selection) => sendBubbleActionToChat(actionId, selection, 'pdf')}
                  onAddSelectionToChat={handleAddSelectionToChat}
                  onAddPdfSelectionToChat={handleAddPdfSelectionToChat}
                  sendSelectionsImmediately={sendSelectionsImmediately}
                  onSelectModel={handleSelectAssistantModel}
                  onOpenSettings={handleOpenAssistantSettings}
                />
              </Panel>
              <Separator className="panel-handle" />
              <Panel
                id="chat"
                collapsible={panelState.mode === 'desktop'}
                minSize={panelState.mode === 'desktop' ? '20%' : '0%'}
                panelRef={chatPanelRef}
              >
                <ChatPanel
                  mode={effectiveChatNavigationMode}
                  missingApiKeyMessage={missingApiKeyMessage}
                  unavailableMessage={connectivityState.unavailableMessage}
                  isOverviewLoading={isChatOverviewLoading}
                  isThreadLoading={isSelectedThreadLoading}
                  warning={[chatThreadListError, suggestionWarning, modelCatalogMessage, immediateSendNotice].filter(Boolean).join(' ').trim() || null}
                  staleSuggestionMessageIds={staleSuggestionMessageIds}
                  panelSize={panelState.layout.chat}
                  composerFocusToken={chatComposerFocusToken}
                  modelOptions={assistantModelOptions}
                  selectedModelId={assistantSettings.modelId}
                  isCollapseDisabled={
                    panelState.toggleDisabled.chat
                  }
                  onSelectModel={handleSelectAssistantModel}
                  onToggleCollapse={() => handleTogglePanel('chat')}
                  onOpenSettings={handleOpenAssistantSettings}
                  onOpenOverview={handleOpenOverview}
                  onFocusComposer={handleFocusChatComposer}
                  onBeforeThreadChange={canLeaveCurrentThread}
                  onBeforeSend={handleBeforeSend}
                  slashCommands={promptConfigState.active.slashCommands}
                  hasActiveEditableDocument={Boolean(activeTab && isEditableFile(activeTab.name))}
                  onStartNewThread={handleStartNewChatThread}
                  pendingAttachments={pendingChatAttachments}
                  onAddChatSelection={(text, passage) => {
                    setPendingChatAttachments((attachments) => [...attachments, {
                      status: 'ready',
                      snapshot: {
                        version: 1,
                        id: `writingi-${globalThis.crypto.randomUUID()}`,
                        source: { kind: 'chat-selection', passage },
                        label: 'Selection from chat',
                        text,
                      },
                    }])
                    handleFocusChatComposer()
                  }}
                  onRemovePendingAttachment={handleRemovePendingChatAttachment}
                  getAttachmentTooltipPath={getChatAttachmentTooltipPath}
                  onOpenAttachmentDocument={handleOpenAttachmentDocument}
                  onOpenSource={handleOpenSource}
                  isAttachmentSnapshotPending={isAttachmentSnapshotPending}
                  attachmentBlockMessage={attachmentBlockMessage}
                  sendSelectionsImmediately={sendSelectionsImmediately}
                  onSendSelectionsImmediatelyChange={setSendSelectionsImmediately}
                  immediateSelection={immediateSelection}
                  onImmediateSelectionHandled={() => setImmediateSelection(null)}
                  onImmediateSelectionUnavailable={(selection, reason) => {
                    if (!('snapshot' in selection)) {
                      setPendingChatAttachments((attachments) => [...attachments, { status: 'ready', snapshot: selection }])
                      handleFocusChatComposer()
                    }
                    setImmediateSendNotice(reason)
                    setImmediateSelection(null)
                  }}
                />
              </Panel>
            </Group>
            {pendingExplorerDeleteRequest ? (
              <EditorConfirmDialog
                title={isDirectoryNode(pendingExplorerDeleteRequest.node) ? 'Delete folder' : 'Delete file'}
                labelledBy="explorer-delete-title"
                describedBy="explorer-delete-description"
                description={isDirectoryNode(pendingExplorerDeleteRequest.node) ? (
                  <>
                    Delete <strong>{pendingExplorerDeleteRequest.node.name}</strong> and all nested files? This cannot be undone.
                  </>
                ) : (
                  <>
                    Delete <strong>{pendingExplorerDeleteRequest.node.name}</strong>? This cannot be undone.
                  </>
                )}
                actions={[
                  {
                    label: isDirectoryNode(pendingExplorerDeleteRequest.node) ? 'Delete folder' : 'Delete file',
                    onClick: handleConfirmExplorerDelete,
                  },
                  { label: 'Cancel', onClick: handleCancelExplorerDelete, secondary: true },
                ]}
              />
            ) : null}
            {pendingDocumentDeparture?.context.kind === 'close-explorer-entry' ? (
              <EditorConfirmDialog
                title="Unsaved changes"
                labelledBy="close-directory-title"
                describedBy="close-directory-description"
                description={`Save or discard unsaved changes before closing this ${
                  pendingDocumentDeparture.context.entryType === 'file' ? 'File Entry' : 'Directory'
                }.`}
                listItems={pendingDocumentDeparture.dirtyTabIds.map((tabId) => (
                  openTabs.find((tab) => tab.id === tabId)?.name ?? tabId
                ))}
                actions={[
                  { label: 'Save and close', onClick: () => void getDocumentDepartureController().save() },
                  { label: 'Discard and close', onClick: () => void getDocumentDepartureController().discard() },
                  {
                    label: 'Cancel',
                    onClick: () => getDocumentDepartureController().cancel(),
                    secondary: true,
                  },
                ]}
              />
            ) : null}
          </main>
        </div>
        {!appSupportState.isSupported ? (
          <div className="app-support-overlay" role="presentation" data-testid="app-support-overlay">
            <section
              className="app-support-dialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby="app-support-title"
              aria-describedby="app-support-description"
            >
              <p className="app-support-eyebrow">Unsupported browser</p>
              <h1 id="app-support-title">This app is currently available only in Chrome and Edge.</h1>
              <p id="app-support-description">
                Switch to Chrome or Edge to continue.
              </p>
            </section>
          </div>
        ) : null}
        {pendingDocumentDeparture?.context.kind === 'workspace-switch' ? (
          <div className="editor-confirm-overlay app-unsaved-workspace-overlay" role="presentation">
            <div
              className="editor-confirm-dialog app-unsaved-workspace-dialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby="unsaved-workspace-title"
              aria-describedby="unsaved-workspace-description"
            >
              <h3 id="unsaved-workspace-title">Unsaved changes</h3>
              <p id="unsaved-workspace-description">
                {pendingWorkspaceSwitchTabs.length === 1 ? (
                  <>
                    <strong>{pendingWorkspaceSwitchTabs[0]?.name}</strong> has unsaved changes.{' '}
                    {pendingWorkspaceSwitchLabels.action} will replace the current workspace and discard them.
                  </>
                ) : (
                  `These files have unsaved changes. ${pendingWorkspaceSwitchLabels.action} will replace the current workspace and discard them.`
                )}
              </p>
              {pendingWorkspaceSwitchTabs.length > 1 ? (
                <ul className="app-unsaved-workspace-list">
                  {pendingWorkspaceSwitchTabs.map((tab) => (
                    <li key={tab.id}>
                      <strong>{tab.name}</strong>
                    </li>
                  ))}
                </ul>
              ) : null}
              <div className="editor-confirm-actions">
                <button type="button" onClick={() => void getDocumentDepartureController().save()}>
                  {pendingWorkspaceSwitchLabels.saveAndContinue}
                </button>
                <button
                  type="button"
                  className="is-secondary"
                  onClick={() => void getDocumentDepartureController().discard()}
                >
                  {pendingWorkspaceSwitchLabels.discardAndContinue}
                </button>
                <button type="button" onClick={handleCancelPickFolder}>
                  Cancel
                </button>
              </div>
            </div>
          </div>
        ) : null}
        {pendingDocumentDeparture?.context.kind === 'pwa-update' ? (
          <div className="editor-confirm-overlay app-unsaved-workspace-overlay" role="presentation">
            <div
              className="editor-confirm-dialog app-unsaved-workspace-dialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby="unsaved-update-title"
              aria-describedby="unsaved-update-description"
            >
              <h3 id="unsaved-update-title">Unsaved changes</h3>
              <p id="unsaved-update-description">
                {pendingPwaUpdateTabs.length === 1 ? (
                  <>
                    <strong>{pendingPwaUpdateTabs[0]?.name}</strong> has unsaved changes. Updating will reload
                    Writingi and discard them unless you save first.
                  </>
                ) : (
                  'These files have unsaved changes. Updating will reload Writingi and discard them unless you save first.'
                )}
              </p>
              {pendingPwaUpdateTabs.length > 1 ? (
                <ul className="app-unsaved-workspace-list">
                  {pendingPwaUpdateTabs.map((tab) => (
                    <li key={tab.id}>
                      <strong>{tab.name}</strong>
                    </li>
                  ))}
                </ul>
              ) : null}
              <div className="editor-confirm-actions">
                <button type="button" onClick={() => void getDocumentDepartureController().save()}>
                  Save and update
                </button>
                <button type="button" className="is-secondary" onClick={() => void getDocumentDepartureController().discard()}>
                  Update without saving
                </button>
                <button type="button" onClick={handleCancelOfflineAppUpdate}>
                  Cancel
                </button>
              </div>
            </div>
          </div>
        ) : null}
        <AssistantSettingsDialog
          isOpen={isAssistantSettingsOpen}
          state={assistantSettingsState}
          onClose={() => setIsAssistantSettingsOpen(false)}
          onSave={assistantSettingsStore.saveApiKey}
          onUnlock={assistantSettingsStore.unlock}
          onMigrate={assistantSettingsStore.migrateApiKey}
          onRemove={assistantSettingsStore.removeApiKey}
          onRetry={assistantSettingsStore.retry}
        />
        <ProjectFeedbackDialog
          isOpen={isProjectFeedbackOpen}
          isLoading={projectFeedbackState.status === 'loading'}
          unavailableMessage={connectivityState.isAvailable
            ? null
            : connectivityState.unavailableMessage}
          browserId={browserId}
          entries={projectFeedbackState.file.entries}
          errorMessage={projectFeedbackState.errorMessage}
          mutationErrorMessage={projectFeedbackState.mutationErrorMessage}
          pendingMutationCount={projectFeedbackState.pendingMutationCount}
          onCreateEntry={projectFeedbackWorkflow.create}
          onDeleteEntry={projectFeedbackWorkflow.delete}
          onToggleUpvote={projectFeedbackWorkflow.toggleUpvote}
          onUpdateEntry={projectFeedbackWorkflow.update}
          onDraftChange={setHasProjectFeedbackDraft}
          onClose={closeProjectFeedback}
        />
        <GlobalTooltipLayer />
      </div>
    </AssistantRuntimeBoundary>
  )
}

export default App
