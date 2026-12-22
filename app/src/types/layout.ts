export type PanelId = 'explorer' | 'editor' | 'chat'

export type PanelLayout = Record<PanelId, number>

export type CollapsedState = Record<PanelId, boolean>

export const DEFAULT_LAYOUT: PanelLayout = {
  explorer: 22,
  editor: 56,
  chat: 22,
}

export const LAYOUT_STORAGE_KEY = 'ai-writing-ide:panel-layout'
export const WORKSPACE_ROOT_KEY = 'ai-writing-ide:workspace-root'
export const FILE_ENTRIES_KEY = 'ai-writing-ide:file-entries'
export const OPEN_TABS_KEY = 'ai-writing-ide:open-tabs'
export const ACTIVE_TAB_KEY = 'ai-writing-ide:active-tab'

export const normalizeLayout = (layout: Partial<PanelLayout>): PanelLayout => ({
  explorer:
    Number.isFinite(layout.explorer) && (layout.explorer ?? 0) >= 0
      ? (layout.explorer as number)
      : DEFAULT_LAYOUT.explorer,
  editor:
    Number.isFinite(layout.editor) && ((layout.editor ?? 0) === 0 || (layout.editor ?? 0) >= 10)
      ? (layout.editor as number)
      : DEFAULT_LAYOUT.editor,
  chat:
    Number.isFinite(layout.chat) && (layout.chat ?? 0) >= 0
      ? (layout.chat as number)
      : DEFAULT_LAYOUT.chat,
})

export const loadLayout = (): PanelLayout => {
  if (typeof window === 'undefined') {
    return DEFAULT_LAYOUT
  }

  try {
    const raw = localStorage.getItem(LAYOUT_STORAGE_KEY)
    if (!raw) {
      return DEFAULT_LAYOUT
    }

    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') {
      return DEFAULT_LAYOUT
    }

    return normalizeLayout(parsed as Partial<PanelLayout>)
  } catch {
    return DEFAULT_LAYOUT
  }
}

export const saveLayout = (layout: PanelLayout) => {
  try {
    localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(layout))
  } catch {
    return
  }
}

export const clearWorkspaceRoot = () => {
  try {
    localStorage.removeItem(WORKSPACE_ROOT_KEY)
  } catch {
    return
  }
}

export const loadWorkspaceRoot = (): string | null => {
  try {
    return localStorage.getItem(WORKSPACE_ROOT_KEY)
  } catch {
    return null
  }
}

export type StoredFileEntry = {
  id: string
  name: string
}

export const clearFileEntries = () => {
  try {
    localStorage.removeItem(FILE_ENTRIES_KEY)
  } catch {
    return
  }
}

export const loadFileEntries = (): StoredFileEntry[] => {
  try {
    const raw = localStorage.getItem(FILE_ENTRIES_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed)
      ? parsed.filter((entry): entry is StoredFileEntry => (
        Boolean(entry)
        && typeof entry === 'object'
        && typeof entry.id === 'string'
        && typeof entry.name === 'string'
      ))
      : []
  } catch {
    return []
  }
}

export type StoredTab = {
  id: string
  name: string
  isPinned?: boolean
}

export const saveOpenTabs = (tabs: StoredTab[]) => {
  try {
    localStorage.setItem(OPEN_TABS_KEY, JSON.stringify(tabs))
  } catch {
    return
  }
}

export const loadOpenTabs = (): StoredTab[] => {
  try {
    const raw = localStorage.getItem(OPEN_TABS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((tab): tab is Partial<StoredTab> & Pick<StoredTab, 'id' | 'name'> => (
        typeof tab === 'object'
        && tab !== null
        && typeof tab.id === 'string'
        && typeof tab.name === 'string'
      ))
      .map((tab) => ({
        id: tab.id,
        name: tab.name,
        isPinned: typeof tab.isPinned === 'boolean' ? tab.isPinned : undefined,
      }))
  } catch {
    return []
  }
}

export const saveActiveTab = (tabId: string | null) => {
  try {
    localStorage.setItem(ACTIVE_TAB_KEY, tabId ?? '')
  } catch {
    return
  }
}

export const loadActiveTab = (): string | null => {
  try {
    return localStorage.getItem(ACTIVE_TAB_KEY) || null
  } catch {
    return null
  }
}
