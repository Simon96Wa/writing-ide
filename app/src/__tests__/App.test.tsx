import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { webcrypto } from 'node:crypto'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { ACTIVE_TAB_KEY, EDITOR_SPLIT_KEY, OPEN_TABS_KEY } from '../types/layout'
import type { FileNode, TreeNode } from '../types/file-system'
import type { WorkspaceFileAccess, WorkspaceSnapshot } from '../utils/file-access'
import type { OfflineAppOrchestrator, OfflineAppState } from '../pwa/offline-app'
import type { PwaFileLaunchQueue } from '../pwa/file-launch'
import type { ConnectivityCapabilities, ConnectivityState } from '../connectivity/capabilities'
import { assistantSettingsStore } from '../settings/store'
import { suggestionStore } from '../suggestions/store'
import { PromptBuilder } from '../components/PromptBuilder'
import { promptConfigStore } from '../settings/prompt-config-store'
import { createPromptConfigStore } from '../settings/prompt-config-store'
import { DEFAULT_PROMPT_CONFIG } from '../settings/prompt-config'
import { AI_BUBBLE_MENU_COMMANDS } from '../assistant-ui/ai-bubble-menu-commands'
import { prepareAssistantRuntimeRequest } from '../assistant-ui/chat-runtime'
import type { UIMessage } from 'ai'

const {
  explorerPanelMock,
  editorPanelMock,
  chatPanelMock,
  runtimeMessages,
  runtimeOptions,
  runtimeStateChange,
  extractPdfTextMock,
  renderRealEditor,
} = vi.hoisted(() => ({
  explorerPanelMock: vi.fn(),
  editorPanelMock: vi.fn(),
  chatPanelMock: vi.fn(),
  runtimeMessages: { current: [] as any[] },
  runtimeOptions: { current: null as any },
  runtimeStateChange: { current: null as any },
  extractPdfTextMock: vi.fn(async () => ({ text: 'First local PDF fixture page.\n\nSecond local PDF fixture page.\n\nThird local PDF fixture page.' })),
  renderRealEditor: { current: false },
}))

vi.mock('../utils/pdf-text', () => ({ extractPdfText: extractPdfTextMock }))

const findFirstFile = (node: TreeNode | null): FileNode | null => {
  if (!node) return null
  if (node.kind === 'file') return node
  for (const child of node.children) {
    const file = findFirstFile(child)
    if (file) return file
  }
  return null
}

vi.mock('../components/ExplorerPanel', () => ({
  getExplorerItemTooltipPath: (itemId: string) => itemId,
  ExplorerPanel: (props: any) => {
    explorerPanelMock(props)
    const file = findFirstFile(props.tree)
    return (
      <section data-testid="panel-explorer" aria-busy={props.isInitialWorkspaceRestorePending}>
        <output aria-label="Explorer restoration state">
          {props.isInitialWorkspaceRestorePending ? 'restoring' : 'ready'}
        </output>
        <output aria-label="Explorer root">{file?.id ?? 'empty'}</output>
        {file ? (
          <button type="button" onClick={() => void props.onOpenFile(file)}>
            Open restored document
          </button>
        ) : null}
      </section>
    )
  },
}))

vi.mock('../components/EditorPanel', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../components/EditorPanel')>()
  return {
  EditorConfirmDialog: (props: any) => {
    return (
      <button type="button" onClick={props.actions[0]?.onClick}>
        Confirm {props.title}
      </button>
    )
  },
  EditorPanel: (props: any) => {
    if (renderRealEditor.current) return <actual.EditorPanel {...props} />
    editorPanelMock(props)
    const activeTab = props.openTabs.find((tab: { id: string }) => tab.id === props.activeTabId)
    return (
      <section data-testid="panel-editor" aria-busy={props.isInitialWorkspaceRestorePending}>
        {props.chatView}
        <output aria-label="Editor active document">{activeTab?.name ?? 'none'}</output>
        <output aria-label="Assistant availability">
          {props.isAssistantAvailable ? 'available' : 'unavailable'}
        </output>
        {activeTab ? (
          <>
            {activeTab.kind === 'prompt-builder' ? <PromptBuilder /> : null}
            <button
              type="button"
              onClick={() => props.onContentChange(activeTab.id, `${activeTab.content} revised`)}
            >
              Edit active document
            </button>
            {activeTab.kind === 'pdf' ? (
              <>
                <button
                  type="button"
                  onClick={() => props.onPdfMutation(activeTab.id, async () => new Uint8Array([37, 80, 68, 70]))}
                >
                  Mutate active PDF
                </button>
                <button type="button" onClick={() => void props.onSaveTab(activeTab.id)}>
                  Save active PDF
                </button>
                <output aria-label="Persisted PDF revision">
                  {props.persistedPdfRevisions[activeTab.id] ?? 'none'}
                </output>
              </>
            ) : null}
          </>
        ) : null}
      </section>
    )
  },
  }
})

vi.mock('../components/ChatPanel', () => ({
  ChatPanel: (props: any) => {
    chatPanelMock(props)
    return (
      <section data-testid="panel-chat">
        <output aria-label="Chat availability">{props.unavailableMessage ?? 'available'}</output>
      </section>
    )
  },
}))

vi.mock('../components/GlobalTooltipLayer', () => ({ GlobalTooltipLayer: () => null }))

vi.mock('../assistant-ui/chat-runtime', async (importOriginal) => ({
  prepareAssistantRuntimeRequest: (await importOriginal<typeof import('../assistant-ui/chat-runtime')>()).prepareAssistantRuntimeRequest,
  AssistantRuntimeBoundary: ({ children, onStateChange }: { children: React.ReactNode, onStateChange: any }) => {
    runtimeStateChange.current = onStateChange
    return children
  },
  useIdeChatRuntime: (options: any) => {
    runtimeOptions.current = options
    return {
      messages: runtimeMessages.current,
      reloadThreadList: vi.fn(async () => undefined),
      runtimeHost: { getClient: () => ({ composer: { getState: () => ({ text: '', attachments: [] }), reset: vi.fn() } }) },
    }
  },
}))

const createSnapshot = (): WorkspaceSnapshot => ({
  directoryName: 'project',
  tree: {
    id: 'project',
    name: 'project',
    kind: 'directory',
    children: [{ id: 'project/draft.md', name: 'draft.md', kind: 'file' }],
  },
})

const createWorkspaceAccess = ({
  restoreWorkspaces = async () => ({ workspaces: [createSnapshot()] }),
}: {
  restoreWorkspaces?: WorkspaceFileAccess['restoreWorkspaces']
} = {}) => {
  const readFile = vi.fn(async () => 'First draft')
  const workspaceFileAccess = {
    restoreWorkspaces,
    restoreWorkspace: vi.fn(async () => null),
    restoreFileEntries: vi.fn(async () => []),
    restoreFavorites: vi.fn(async () => []),
    resolveDocument: vi.fn(async (fileId: string) => ({
      id: fileId,
      name: fileId.split('/').at(-1) ?? fileId,
      kind: 'file' as const,
    })),
    readFile,
    hasNode: vi.fn(() => true),
  } as unknown as WorkspaceFileAccess

  return { workspaceFileAccess, readFile }
}

const createOfflineApp = (overrides: Partial<OfflineAppState> = {}) => {
  const state: OfflineAppState = {
    isSetup: true,
    canInstall: false,
    isUpdateReady: false,
    isUpdateActivating: false,
    isBannerDismissed: false,
    ...overrides,
  }
  const requestInstall = vi.fn(async () => 'accepted' as const)
  const activateUpdate = vi.fn()
  const offlineAppOrchestrator: OfflineAppOrchestrator = {
    getState: () => ({ ...state }),
    subscribe: () => () => undefined,
    start: () => undefined,
    stop: () => undefined,
    dismissBanner: () => undefined,
    requestInstall,
    activateUpdate,
  }

  return { offlineAppOrchestrator, requestInstall, activateUpdate }
}

const createConnectivityCapabilities = (state: ConnectivityState): ConnectivityCapabilities => ({
  getState: () => ({ ...state }),
  subscribe: () => () => undefined,
  start: () => undefined,
  stop: () => undefined,
  checkServer: async () => undefined,
  dismissReconnectedNotice: () => undefined,
})

const setViewportWidth = (width: number) => {
  Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: width })
}

describe('App composition seam', () => {
  beforeEach(async () => {
    localStorage.clear()
    localStorage.setItem(EDITOR_SPLIT_KEY, JSON.stringify({ chatOpen: true }))
    assistantSettingsStore.reset()
    vi.stubGlobal('crypto', webcrypto)
    await assistantSettingsStore.saveApiKey('test-key', 'test unlock password', true)
    suggestionStore.reset()
    explorerPanelMock.mockClear()
    editorPanelMock.mockClear()
    chatPanelMock.mockClear()
    runtimeMessages.current = []
    runtimeOptions.current = null
    runtimeStateChange.current = null
    renderRealEditor.current = false
    setViewportWidth(1280)
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    assistantSettingsStore.reset()
    suggestionStore.reset()
  })

  it('skips invalid list content during restore and reports the failed tab in Explorer', async () => {
    renderRealEditor.current = true
    const { workspaceFileAccess } = createWorkspaceAccess()
    workspaceFileAccess.readFile = vi.fn(async (id: string) =>
      id === 'project/broken.md' ? '- # Heading\n  continuation' : 'First draft',
    )
    workspaceFileAccess.writeFile = vi.fn()
    const draft = { id: 'project/draft.md', name: 'draft.md', isPinned: true }
    localStorage.setItem(OPEN_TABS_KEY, JSON.stringify([
      { id: 'project/broken.md', name: 'broken.md', isPinned: false },
      draft,
    ]))

    render(<App workspaceFileAccess={workspaceFileAccess} />)

    await waitFor(() => expect(explorerPanelMock.mock.lastCall?.[0].message).toContain('Could not open broken.md'))
    expect(await screen.findByRole('textbox', { name: /editor for draft.md/i })).toHaveTextContent('First draft')
    expect(JSON.parse(localStorage.getItem(OPEN_TABS_KEY)!)).toEqual([draft])
    expect(workspaceFileAccess.writeFile).not.toHaveBeenCalled()
  })

  it('toggles the Chat from the menu and restores its default group', async () => {
    renderRealEditor.current = true
    const { workspaceFileAccess } = createWorkspaceAccess()
    localStorage.setItem(OPEN_TABS_KEY, JSON.stringify([{ id: 'project/draft.md', name: 'draft.md', isPinned: true }]))
    const user = userEvent.setup()
    localStorage.removeItem(EDITOR_SPLIT_KEY)
    const view = render(<App workspaceFileAccess={workspaceFileAccess} />)
    await screen.findByRole('tab', { name: 'draft.md' })
    await user.click(screen.getByRole('button', { name: 'Chat' }))
    const chat = await screen.findByRole('tab', { name: 'Chat' })
    await waitFor(() => expect(chat.closest('[role="tablist"]')).toHaveAccessibleName('Right group tabs'))
    fireEvent.contextMenu(chat)
    await user.click(screen.getByRole('menuitem', { name: 'Move to other group' }))
    await user.click(screen.getByRole('tab', { name: 'draft.md' }))
    await user.click(screen.getByRole('button', { name: 'Chat' }))
    expect(screen.queryByRole('tab', { name: 'Chat' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Chat' }))
    expect(screen.getByRole('tab', { name: 'Chat' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tablist', { name: 'Right group tabs' })).toBeVisible()
    view.unmount()
    render(<App workspaceFileAccess={workspaceFileAccess} />)
    await screen.findByRole('tab', { name: 'draft.md' })
    expect(screen.getByRole('tablist', { name: 'Right group tabs' })).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Close Chat' }))
    expect(screen.queryByRole('tab', { name: 'Chat' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Chat' }))
    expect(screen.getByRole('tab', { name: 'Chat' }).closest('[role="tablist"]')).toHaveAccessibleName('Right group tabs')
  })

  it('selects the previous tab in display order when closing Chat and documents in a split', async () => {
    renderRealEditor.current = true
    const { workspaceFileAccess } = createWorkspaceAccess()
    const ids = ['draft', 'notes', 'outline'].map((name) => `project/${name}.md`)
    localStorage.setItem(OPEN_TABS_KEY, JSON.stringify(ids.map((id) => ({ id, name: id.slice(8), isPinned: true }))))
    localStorage.setItem(EDITOR_SPLIT_KEY, JSON.stringify({
      chatOpen: true,
      tabOrder: [ids[0], ids[2], ids[1], 'writingi:chat'],
      rightTabIds: [ids[1], ids[2], 'writingi:chat'],
    }))
    const user = userEvent.setup()
    render(<App workspaceFileAccess={workspaceFileAccess} />)
    await screen.findByRole('tab', { name: 'outline.md' })
    await user.click(screen.getByRole('tab', { name: 'Chat' }))
    await user.click(screen.getByRole('button', { name: 'Close Chat' }))
    expect(screen.getByRole('tab', { name: 'notes.md' })).toHaveAttribute('aria-selected', 'true')
    await user.click(screen.getByRole('button', { name: 'Close notes.md' }))
    expect(screen.getByRole('tab', { name: 'outline.md' })).toHaveAttribute('aria-selected', 'true')
    await user.click(screen.getByRole('button', { name: 'Close outline.md' }))
    expect(screen.getByRole('tab', { name: 'draft.md' })).toHaveAttribute('aria-selected', 'true')
  })

  it('restores valid documents in both groups while offline when another document is unavailable', async () => {
    renderRealEditor.current = true
    const { workspaceFileAccess } = createWorkspaceAccess()
    workspaceFileAccess.readFile = vi.fn(async (id: string) => {
      if (id === 'project/missing.md') throw new Error('Unavailable')
      return id === 'project/notes.md' ? 'Second document' : 'First document'
    })
    localStorage.setItem(OPEN_TABS_KEY, JSON.stringify([
      { id: 'project/draft.md', name: 'draft.md', isPinned: true },
      { id: 'project/notes.md', name: 'notes.md', isPinned: true },
      { id: 'project/missing.md', name: 'missing.md', isPinned: true },
    ]))
    localStorage.setItem(ACTIVE_TAB_KEY, 'project/draft.md')
    localStorage.setItem(EDITOR_SPLIT_KEY, JSON.stringify({
      chatOpen: true,
      rightTabIds: ['project/notes.md', 'project/missing.md'],
      leftActiveTabId: 'project/draft.md', rightActiveTabId: 'project/notes.md', leftWidth: 50,
    }))
    const connectivityCapabilities = createConnectivityCapabilities({
      browserOnline: false, serverReachable: false, isOffline: true, isAvailable: false,
      unavailableMessage: 'You are offline.', showReconnectedNotice: false,
    })

    render(<App workspaceFileAccess={workspaceFileAccess} connectivityCapabilities={connectivityCapabilities} />)

    expect(await screen.findByText('First document')).toBeVisible()
    expect(screen.getByText('Second document')).toBeVisible()
    expect(screen.getByRole('tablist', { name: 'Left group tabs' })).toBeVisible()
    expect(screen.getByRole('tablist', { name: 'Right group tabs' })).toBeVisible()
    expect(screen.queryByRole('tab', { name: 'missing.md' })).not.toBeInTheDocument()
    expect(screen.getByLabelText('Chat availability')).toHaveTextContent('You are offline.')
  })

  it('suspends the AI selection prompt while the API key dialog is open', async () => {
    assistantSettingsStore.reset()
    await assistantSettingsStore.hydrateFromStorage()
    const { workspaceFileAccess } = createWorkspaceAccess()
    render(<App workspaceFileAccess={workspaceFileAccess} />)
    await waitFor(() => expect(editorPanelMock.mock.lastCall?.[0].aiActivation).toBeDefined())
    act(() => editorPanelMock.mock.lastCall?.[0].aiActivation.onToggle())
    const close = await screen.findByRole('button', { name: 'Close assistant settings' })
    expect(editorPanelMock.mock.lastCall?.[0].aiActivation).toBeUndefined()
    fireEvent.click(close)
    expect(editorPanelMock.mock.lastCall?.[0].aiActivation).toBeDefined()
  })

  it.each(['unlock', 'setup'])('enables AI after successful key %s from the selection switch', async (mode) => {
    assistantSettingsStore.reset()
    await assistantSettingsStore.hydrateFromStorage()
    if (mode === 'setup') await assistantSettingsStore.removeApiKey()
    const { workspaceFileAccess } = createWorkspaceAccess()
    render(<App workspaceFileAccess={workspaceFileAccess} />)
    await waitFor(() => expect(editorPanelMock.mock.lastCall?.[0].aiActivation).toBeDefined())
    act(() => editorPanelMock.mock.lastCall?.[0].aiActivation.onToggle())
    if (mode === 'setup') {
      fireEvent.change(await screen.findByLabelText('Gemini API key', { selector: 'input' }), { target: { value: 'test-key' } })
    }
    fireEvent.change(await screen.findByLabelText(/unlock password/i), { target: { value: 'test unlock password' } })
    expect(editorPanelMock.mock.lastCall?.[0].isAiFeaturesEnabled).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: mode === 'setup' ? 'Save encrypted key' : 'Unlock' }))
    await waitFor(() => expect(editorPanelMock.mock.lastCall?.[0].isAiFeaturesEnabled).toBe(true))
    expect(localStorage.getItem('editor-ai-features-enabled')).toBe('true')
  })

  it('dismisses the AI selection prompt across editors for the current app session', async () => {
    const { workspaceFileAccess } = createWorkspaceAccess()
    render(<App workspaceFileAccess={workspaceFileAccess} />)
    await waitFor(() => expect(editorPanelMock.mock.lastCall?.[0].aiActivation).toBeDefined())
    act(() => editorPanelMock.mock.lastCall?.[0].aiActivation.onDismiss())
    expect(editorPanelMock.mock.lastCall?.[0].aiActivation).toBeUndefined()
  })

  it('only enables saved editor AI features while the API key is unlocked', async () => {
    localStorage.setItem('editor-ai-features-enabled', 'true')
    assistantSettingsStore.reset()
    await assistantSettingsStore.hydrateFromStorage()
    const { workspaceFileAccess } = createWorkspaceAccess()
    render(<App workspaceFileAccess={workspaceFileAccess} />)

    await waitFor(() => expect(editorPanelMock.mock.lastCall?.[0].isAiFeaturesEnabled).toBe(false))
    await act(async () => { await assistantSettingsStore.unlock('test unlock password') })
    await waitFor(() => expect(editorPanelMock.mock.lastCall?.[0].isAiFeaturesEnabled).toBe(true))
    await act(async () => { await assistantSettingsStore.removeApiKey() })
    await waitFor(() => expect(editorPanelMock.mock.lastCall?.[0].isAiFeaturesEnabled).toBe(false))
    expect(localStorage.getItem('editor-ai-features-enabled')).toBe('true')
  })

  it('opens a virtual Prompt Builder tab and uses its saved prompt for later Chat requests', async () => {
    const { workspaceFileAccess } = createWorkspaceAccess()
    const user = userEvent.setup()
    const view = render(<App workspaceFileAccess={workspaceFileAccess} />)

    await user.click(screen.getByRole('button', { name: 'Prompt Builder' }))
    expect(await screen.findByRole('heading', { name: 'Prompt Builder' })).toBeInTheDocument()
    expect(editorPanelMock.mock.lastCall?.[0].openTabs).toContainEqual(expect.objectContaining({
      kind: 'prompt-builder', isDirty: false,
    }))
    expect(chatPanelMock.mock.lastCall?.[0].hasActiveEditableDocument).toBe(false)
    expect(explorerPanelMock.mock.lastCall?.[0].activeFileId).toBeNull()
    await waitFor(() => expect(localStorage.getItem(OPEN_TABS_KEY)).toContain('writingi:prompt-builder'))

    expect(screen.queryByRole('textbox', { name: 'Chat system prompt' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /^Chat system prompt/ }))
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Chat system prompt' })).toBeEnabled())
    fireEvent.change(screen.getByRole('textbox', { name: 'Chat system prompt' }), { target: { value: 'A saved custom prompt' } })
    expect(screen.getByRole('textbox', { name: 'Chat system prompt' })).toHaveValue('A saved custom prompt')
    expect(promptConfigStore.getState().status).toBe('pending')
    expect((await runtimeOptions.current.getRequestBody()).systemPrompt).not.toBe('A saved custom prompt')
    await waitFor(() => expect(screen.getByRole('status', { name: 'Prompt save status' })).toHaveTextContent('Saved'))
    expect((await runtimeOptions.current.getRequestBody()).systemPrompt).toBe('A saved custom prompt')

    expect(screen.queryByRole('button', { name: /^\/edit/ })).toBeNull()
    await user.click(screen.getByRole('button', { name: /^Correct/ }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Correct task prompt' }), { target: { value: 'Fix spelling only.' } })
    await waitFor(() => expect(screen.getByRole('status', { name: 'Prompt save status' })).toHaveTextContent('Saved'))

    view.unmount()
    render(<App workspaceFileAccess={workspaceFileAccess} />)
    expect(await screen.findByRole('heading', { name: 'Prompt Builder' })).toBeVisible()
    await user.click(screen.getByRole('button', { name: /^Chat system prompt/ }))
    expect(screen.getByRole('textbox', { name: 'Chat system prompt' })).toHaveValue('A saved custom prompt')
    await user.click(screen.getByRole('button', { name: 'Reset system prompt' }))
    await waitFor(() => expect(promptConfigStore.getState().active.chatSystemPrompt).toBe(DEFAULT_PROMPT_CONFIG.chatSystemPrompt))
    await user.click(screen.getByRole('button', { name: /^Correct/ }))
    expect(screen.getByRole('textbox', { name: 'Correct task prompt' })).toHaveValue('Fix spelling only.')
  }, 10_000)

  it('exchanges the active Builder configuration and resets a pending edit across Chat, Bubble, and Composer', async () => {
    await promptConfigStore.hydrate()
    await promptConfigStore.resetAll()
    const { workspaceFileAccess } = createWorkspaceAccess()
    const user = userEvent.setup()
    const createObjectURL = vi.fn((blob: Blob) => {
      expect(blob).toBeInstanceOf(Blob)
      return 'blob:prompt-config'
    })
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createObjectURL })
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() })
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)
    render(<App workspaceFileAccess={workspaceFileAccess} />)
    await user.click(screen.getByRole('button', { name: 'Prompt Builder' }))
    await user.click(screen.getByRole('button', { name: /^Chat system prompt/ }))
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Chat system prompt' })).toBeEnabled())

    fireEvent.change(screen.getByRole('textbox', { name: 'Chat system prompt' }), { target: { value: 'Exported Chat instructions' } })
    const actionId = promptConfigStore.addBubbleAction('send-to-chat')
    promptConfigStore.editBubbleAction(actionId, { label: 'Discuss', prompt: 'Discuss this passage.' })
    const commandId = promptConfigStore.addSlashCommand('suggestions')
    promptConfigStore.editSlashCommand(commandId, { name: 'simplify', prompt: 'Simplify this passage.' })
    await promptConfigStore.saveNow()
    const oldRequest = await runtimeOptions.current.getRequestBody()

    await user.click(screen.getByRole('button', { name: 'Export configuration' }))
    const exportedBlob = createObjectURL.mock.calls[0][0] as Blob
    const exported = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result))
      reader.onerror = () => reject(reader.error)
      reader.readAsText(exportedBlob)
    })
    expect(exported).toContain('version: 1')
    expect(exported).toContain('contextScope: selection')
    expect(exported).toContain('mode: suggestions')

    const importText = async (contents: string) => {
      const file = new File([contents], 'writingi-prompt-configuration.md', { type: 'text/markdown' })
      Object.defineProperty(file, 'text', { value: async () => contents })
      fireEvent.change(screen.getByLabelText('Import configuration'), { target: { files: [file] } })
    }
    await importText(exported.replace('Exported Chat instructions', 'Imported Chat instructions'))
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('imported'))
    expect((await runtimeOptions.current.getRequestBody()).systemPrompt).toBe('Imported Chat instructions')
    expect(oldRequest.systemPrompt).toBe('Exported Chat instructions')
    expect(chatPanelMock.mock.lastCall?.[0].slashCommands).toEqual([expect.objectContaining({ name: 'simplify' })])
    expect(editorPanelMock.mock.lastCall?.[0].chatBubbleActions).toEqual([expect.objectContaining({ label: 'Discuss' })])

    await importText('not frontmatter')
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('frontmatter'))
    expect((await runtimeOptions.current.getRequestBody()).systemPrompt).toBe('Imported Chat instructions')

    const put = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementationOnce(() => { throw new Error('Storage failed') })
    await importText(exported.replace('Exported Chat instructions', 'Failed import'))
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Could not save imported'))
    expect((await runtimeOptions.current.getRequestBody()).systemPrompt).toBe('Imported Chat instructions')
    put.mockRestore()

    fireEvent.change(screen.getByRole('textbox', { name: 'Chat system prompt' }), { target: { value: 'Pending auto-save' } })
    await user.click(screen.getByRole('button', { name: 'Reset all' }))
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('reset to defaults'))
    expect((await runtimeOptions.current.getRequestBody()).systemPrompt).toBe(DEFAULT_PROMPT_CONFIG.chatSystemPrompt)
    expect(chatPanelMock.mock.lastCall?.[0].slashCommands).toEqual([])
    expect(editorPanelMock.mock.lastCall?.[0].chatBubbleActions).toEqual([])
    const reloaded = createPromptConfigStore()
    await reloaded.hydrate()
    expect(reloaded.getState().active).toEqual(DEFAULT_PROMPT_CONFIG)
  })

  it('toggles the Prompt Builder from the menu even after another tab is selected', async () => {
    const { workspaceFileAccess } = createWorkspaceAccess()
    const user = userEvent.setup()
    render(<App workspaceFileAccess={workspaceFileAccess} />)

    const button = screen.getByRole('button', { name: 'Prompt Builder' })
    await user.click(button)
    expect(await screen.findByRole('heading', { name: 'Prompt Builder' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Chat' }))
    expect(button).toHaveClass('is-active')
    await user.click(button)
    await waitFor(() => expect(editorPanelMock.mock.lastCall?.[0].openTabs).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ kind: 'prompt-builder' })]),
    ))
    expect(button).not.toHaveClass('is-active')
  })

  it('saves Composer commands and prepares each result mode from the active configuration', async () => {
    const { workspaceFileAccess } = createWorkspaceAccess()
    await promptConfigStore.hydrate()
    const translate = promptConfigStore.addSlashCommand('chat')
    promptConfigStore.editSlashCommand(translate, { name: 'translate', prompt: 'Translate to French.' })
    await promptConfigStore.saveNow()
    const view = render(<App workspaceFileAccess={workspaceFileAccess} />)
    const chatBody = await runtimeOptions.current.getRequestBody()
    expect(chatPanelMock.mock.lastCall?.[0].slashCommands).toEqual(expect.arrayContaining([expect.objectContaining({ name: 'translate' })]))
    const message = (text: string) => ({ id: 'user-1', role: 'user', parts: [{ type: 'text', text }] }) as UIMessage
    const chatRequest = prepareAssistantRuntimeRequest({ body: chatBody, messages: [message('/translate politely')] })
    expect(chatRequest.body.responseMode).toBe('chat')
    expect(chatRequest.body.messages[0].parts).toEqual([{ type: 'text', text: 'Translate to French.\n\npolitely' }])

    view.unmount()
    const simplify = promptConfigStore.addSlashCommand('suggestions')
    promptConfigStore.editSlashCommand(simplify, { name: 'simplify', prompt: 'Use simpler words.' })
    await promptConfigStore.saveNow()
    render(<App workspaceFileAccess={workspaceFileAccess} />)
    const suggestionRequest = prepareAssistantRuntimeRequest({ body: await runtimeOptions.current.getRequestBody(), messages: [message('/simplify keep the tone')] })
    expect(suggestionRequest.body.responseMode).toBe('suggestions')
    expect(suggestionRequest.body.outputSchema).toBe('rewrite-suggestions-v1')
    expect(suggestionRequest.body.messages[0].parts).toEqual([{ type: 'text', text: 'Use simpler words.\n\nkeep the tone' }])

    await waitFor(() => expect(chatPanelMock.mock.lastCall?.[0].slashCommands).toHaveLength(2))
    for (const command of promptConfigStore.getState().active.slashCommands) promptConfigStore.removeSlashCommand(command.id)
    await promptConfigStore.saveNow()
  }, 10_000)

  it('does not charge old Chat attachments to a new message', async () => {
    const { workspaceFileAccess } = createWorkspaceAccess()
    runtimeMessages.current = [{
      id: 'user-old', role: 'user', parts: [{
        type: 'data-writingi-attachment',
        data: {
          version: 1, id: 'old',
          source: { kind: 'active-document', documentId: 'project/large.md', documentKind: 'text' },
          label: 'large.md', text: 'A'.repeat(180001),
        },
      }],
    }]
    render(<App workspaceFileAccess={workspaceFileAccess} />)
    await waitFor(() => expect(screen.getByLabelText('Explorer restoration state')).toHaveTextContent('ready'))

    act(() => editorPanelMock.mock.lastCall?.[0].onAddSelectionToChat({
      documentId: 'project/draft.md', documentName: 'draft.md', text: 'Short selection',
    }))
    expect(chatPanelMock.mock.lastCall?.[0].attachmentBlockMessage).toBeNull()
  })

  it('sends the saved Correct prompt through the existing Bubble request', async () => {
    const { workspaceFileAccess } = createWorkspaceAccess()
    const connectivityCapabilities = createConnectivityCapabilities({
      browserOnline: true, serverReachable: true, isOffline: false, isAvailable: true,
      unavailableMessage: null, showReconnectedNotice: false,
    })
    render(<App workspaceFileAccess={workspaceFileAccess} connectivityCapabilities={connectivityCapabilities} />)
    await waitFor(() => expect(screen.getByLabelText('Explorer restoration state')).toHaveTextContent('ready'))
    await promptConfigStore.hydrate()
    promptConfigStore.editTaskPrompt('correct', 'Fix only spelling errors.')
    await promptConfigStore.saveNow()

    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({
      schema: 'rewrite-suggestions-v1', status: 'final', reasoning: '', suggestions: [],
    }), { status: 200 }))
    await editorPanelMock.mock.lastCall?.[0].onRunAiBubbleCommand(
      AI_BUBBLE_MENU_COMMANDS[0],
      { id: 'selection-1', from: 1, to: 6, documentId: 'project/draft.md', documentName: 'draft.md', selectedText: 'Wrong' },
      new AbortController().signal,
    )

    const request = fetch.mock.calls.find(([url]) => url === '/api/bubble-rewrite')
    expect(JSON.parse(request?.[1]?.body as string)).toMatchObject({
      command: 'correct', prompt: 'Fix only spelling errors.', context: { selectedText: 'Wrong' },
    })
  })

  it('creates and auto-saves an Edit text action that produces reviewable suggestions for its selected range', async () => {
    const { workspaceFileAccess } = createWorkspaceAccess()
    const user = userEvent.setup()
    const connectivityCapabilities = createConnectivityCapabilities({
      browserOnline: true, serverReachable: true, isOffline: false, isAvailable: true,
      unavailableMessage: null, showReconnectedNotice: false,
    })
    render(<App workspaceFileAccess={workspaceFileAccess} connectivityCapabilities={connectivityCapabilities} />)
    await user.click(await screen.findByRole('button', { name: 'Open restored document' }))
    await user.click(screen.getByRole('button', { name: 'Prompt Builder' }))
    expect(screen.queryByRole('button', { name: 'New action' })).toBeNull()
    await user.click(await screen.findByRole('button', { name: 'Add action' }))
    expect(screen.getByRole('button', { name: 'New action' })).toHaveAttribute('aria-pressed', 'true')
    const actionMode = within(screen.getByRole('group', { name: 'Action mode' }))
    expect(actionMode.getByRole('radio', { name: /Edit text/ })).toBeChecked()
    await user.click(actionMode.getByRole('radio', { name: /Send to chat/ }))
    await user.click(actionMode.getByRole('radio', { name: /Edit text/ }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Action name' }), { target: { value: 'Simplify' } })
    fireEvent.change(screen.getByRole('textbox', { name: 'Action prompt' }), { target: { value: 'Use simpler words.' } })
    await waitFor(() => expect(screen.getByRole('status', { name: 'Prompt save status' })).toHaveTextContent('Saved'))
    expect(screen.getByRole('checkbox', { name: 'Consider whole document' })).not.toBeChecked()
    fireEvent.change(screen.getByRole('textbox', { name: 'Action prompt' }), { target: { value: 'Use clearer words.' } })
    await waitFor(() => expect(screen.getByRole('status', { name: 'Prompt save status' })).toHaveTextContent('Saved'))

    const action = promptConfigStore.getState().active.bubbleActions.find((entry) => entry.label === 'Simplify')
    expect(action).toMatchObject({ mode: 'edit-text', contextScope: 'selection', prompt: 'Use clearer words.' })
    expect(editorPanelMock.mock.lastCall?.[0].bubbleCommands).toContainEqual(expect.objectContaining({ id: action?.id, label: 'Simplify' }))
    act(() => editorPanelMock.mock.lastCall?.[0].onSelectTab('project/draft.md'))
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({
      schema: 'rewrite-suggestions-v1', status: 'final', reasoning: '', suggestions: [{
        textBefore: '', textToReplace: 'Difficult', textAfter: '', textReplacement: 'Simple', reason: 'Clarity',
      }],
    }), { status: 200 }))
    await editorPanelMock.mock.lastCall?.[0].onRunAiBubbleCommand(
      { ...action, responseMode: 'suggestions', outputSchema: 'rewrite-suggestions-v1' },
      { id: 'selection-2', from: 1, to: 10, documentId: 'project/draft.md', documentName: 'draft.md', selectedText: 'Difficult' },
      new AbortController().signal,
    )

    expect(JSON.parse(fetch.mock.calls.find(([url]) => url === '/api/bubble-rewrite')?.[1]?.body as string)).toMatchObject({
      command: action?.id, prompt: 'Use clearer words.', context: { selectedText: 'Difficult' },
    })
    expect(suggestionStore.getState().suggestions).toEqual([expect.objectContaining({
      textToReplace: 'Difficult', textReplacement: 'Simple',
    })])

    act(() => editorPanelMock.mock.lastCall?.[0].onSelectTab('writingi:prompt-builder'))
    await user.click(screen.getByRole('button', { name: 'Delete action: Simplify' }))
    await waitFor(() => expect(screen.getByRole('status', { name: 'Prompt save status' })).toHaveTextContent('Saved'))
    await waitFor(() => expect(editorPanelMock.mock.lastCall?.[0].bubbleCommands).not.toContainEqual(expect.objectContaining({ id: action?.id })))
  })

  it('uses a saved Document-scoped Bubble edit action without widening its selected target', async () => {
    const { workspaceFileAccess } = createWorkspaceAccess()
    const user = userEvent.setup()
    const connectivityCapabilities = createConnectivityCapabilities({
      browserOnline: true, serverReachable: true, isOffline: false, isAvailable: true,
      unavailableMessage: null, showReconnectedNotice: false,
    })
    render(<App workspaceFileAccess={workspaceFileAccess} connectivityCapabilities={connectivityCapabilities} />)
    await user.click(await screen.findByRole('button', { name: 'Open restored document' }))
    await user.click(screen.getByRole('button', { name: 'Prompt Builder' }))
    await user.click(await screen.findByRole('button', { name: 'Add action' }))
    await user.click(screen.getByRole('checkbox', { name: 'Consider whole document' }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Action name' }), { target: { value: 'Simplify' } })
    fireEvent.change(screen.getByRole('textbox', { name: 'Action prompt' }), { target: { value: 'Use simpler words.' } })
    expect(screen.queryByRole('group', { name: 'Context Scope' })).not.toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('status', { name: 'Prompt save status' })).toHaveTextContent('Saved'))
    const action = promptConfigStore.getState().active.bubbleActions.find((entry) => entry.label === 'Simplify')
    if (!action) throw new Error('Saved action missing')
    act(() => editorPanelMock.mock.lastCall?.[0].onSelectTab('project/draft.md'))
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({
      schema: 'rewrite-suggestions-v1', status: 'final', reasoning: '', suggestions: [],
    }), { status: 200 }))
    await editorPanelMock.mock.lastCall?.[0].onRunAiBubbleCommand(
      editorPanelMock.mock.lastCall?.[0].bubbleCommands.find((entry: { id: string }) => entry.id === action.id),
      { id: 'selection-2', from: 1, to: 6, documentId: 'project/draft.md', documentName: 'draft.md', selectedText: 'First' },
      new AbortController().signal,
    )
    expect(JSON.parse(fetch.mock.calls.find(([url]) => url === '/api/bubble-rewrite')?.[1]?.body as string)).toMatchObject({
      contextScope: 'active-document',
      context: { selectedText: 'First', selectionDocumentId: 'project/draft.md', activeDocument: { text: 'First draft', source: { kind: 'active-document', documentId: 'project/draft.md' } } },
    })
    await expect(editorPanelMock.mock.lastCall?.[0].onRunAiBubbleCommand(
      editorPanelMock.mock.lastCall?.[0].bubbleCommands.find((entry: { id: string }) => entry.id === action.id),
      { id: 'stale', from: 1, to: 6, documentId: 'project/other.md', documentName: 'other.md', selectedText: 'First' },
      new AbortController().signal,
    )).rejects.toThrow('active Document')
    expect(fetch.mock.calls.filter(([url]) => url === '/api/bubble-rewrite')).toHaveLength(1)
    promptConfigStore.removeBubbleAction(action.id)
    await promptConfigStore.saveNow()
  })

  it('sends a saved Bubble Chat action with its active Markdown Document', async () => {
    const { workspaceFileAccess } = createWorkspaceAccess()
    const user = userEvent.setup()
    localStorage.setItem('editor-ai-features-enabled', 'true')
    const connectivityCapabilities = createConnectivityCapabilities({
      browserOnline: true, serverReachable: true, isOffline: false, isAvailable: true,
      unavailableMessage: null, showReconnectedNotice: false,
    })
    render(<App workspaceFileAccess={workspaceFileAccess} connectivityCapabilities={connectivityCapabilities} />)
    await user.click(await screen.findByRole('button', { name: 'Open restored document' }))
    await user.click(screen.getByRole('button', { name: 'Prompt Builder' }))
    await user.click(await screen.findByRole('button', { name: 'Add action' }))
    await user.click(screen.getByRole('radio', { name: /Send to chat/ }))
    await user.click(screen.getByRole('checkbox', { name: 'Consider whole document' }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Action name' }), { target: { value: 'Discuss' } })
    fireEvent.change(screen.getByRole('textbox', { name: 'Action prompt' }), { target: { value: 'Discuss this passage.' } })
    await waitFor(() => expect(screen.getByRole('status', { name: 'Prompt save status' })).toHaveTextContent('Saved'))
    const action = promptConfigStore.getState().active.bubbleActions.find((entry) => entry.label === 'Discuss')
    expect(action?.mode).toBe('send-to-chat')
    if (!action) throw new Error('Saved action missing')
    expect(editorPanelMock.mock.lastCall?.[0].chatBubbleActions).toContainEqual(action)
    expect(editorPanelMock.mock.lastCall?.[0].bubbleCommands).not.toContainEqual(expect.objectContaining({ id: action?.id }))
    act(() => runtimeStateChange.current({
      isThreadListLoading: false, isThreadLoading: false, isThreadRunning: false,
    }))
    act(() => editorPanelMock.mock.lastCall?.[0].onSelectTab('project/draft.md'))

    await act(async () => {
      await editorPanelMock.mock.lastCall?.[0].onSendBubbleActionToChat(action.id, {
        documentId: 'project/draft.md', documentName: 'draft.md', text: 'Exact Markdown selection.',
      })
    })
    expect(chatPanelMock.mock.lastCall?.[0].immediateSelection).toMatchObject({
      prompt: 'Discuss this passage.',
      snapshot: { source: { kind: 'editor-selection', documentId: 'project/draft.md' }, text: 'Exact Markdown selection.' },
      documentSnapshot: { source: { kind: 'active-document', documentId: 'project/draft.md' }, text: 'First draft' },
    })
    act(() => chatPanelMock.mock.lastCall?.[0].onImmediateSelectionHandled())

    expect(chatPanelMock.mock.lastCall?.[0].pendingAttachments).toEqual([])
    promptConfigStore.removeBubbleAction(action.id)
    await promptConfigStore.saveNow()
  })

  it('sends a PDF selection with its complete active Document for a saved scoped Chat action', async () => {
    const pdfSnapshot: WorkspaceSnapshot = {
      directoryName: 'project',
      tree: { id: 'project', name: 'project', kind: 'directory', children: [{ id: 'project/research.pdf', name: 'research.pdf', kind: 'file' }] },
    }
    const { workspaceFileAccess } = createWorkspaceAccess({ restoreWorkspaces: async () => ({ workspaces: [pdfSnapshot] }) })
    workspaceFileAccess.readBinaryFile = vi.fn(async () => new File(['%PDF'], 'research.pdf', { type: 'application/pdf' }))
    const user = userEvent.setup()
    localStorage.setItem('editor-ai-features-enabled', 'true')
    const connectivityCapabilities = createConnectivityCapabilities({
      browserOnline: true, serverReachable: true, isOffline: false, isAvailable: true,
      unavailableMessage: null, showReconnectedNotice: false,
    })
    render(<App workspaceFileAccess={workspaceFileAccess} connectivityCapabilities={connectivityCapabilities} />)
    await user.click(await screen.findByRole('button', { name: 'Open restored document' }))
    await user.click(screen.getByRole('button', { name: 'Prompt Builder' }))
    await user.click(await screen.findByRole('button', { name: 'Add action' }))
    await user.click(screen.getByRole('radio', { name: /Send to chat/ }))
    await user.click(screen.getByRole('checkbox', { name: 'Consider whole document' }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Action name' }), { target: { value: 'Discuss PDF' } })
    fireEvent.change(screen.getByRole('textbox', { name: 'Action prompt' }), { target: { value: 'Discuss this.' } })
    expect(screen.queryByRole('group', { name: 'Context Scope' })).not.toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('status', { name: 'Prompt save status' })).toHaveTextContent('Saved'))
    const action = promptConfigStore.getState().active.bubbleActions.find((entry) => entry.label === 'Discuss PDF')
    if (!action) throw new Error('Saved action missing')
    act(() => editorPanelMock.mock.lastCall?.[0].onSelectTab('project/research.pdf'))
    act(() => runtimeStateChange.current({ isThreadListLoading: false, isThreadLoading: false, isThreadRunning: false }))
    await act(async () => {
      await editorPanelMock.mock.lastCall?.[0].onSendPdfBubbleActionToChat(action.id, {
        documentId: 'project/research.pdf', documentName: 'research.pdf', text: 'First local PDF fixture page.',
      })
    })
    expect(chatPanelMock.mock.lastCall?.[0].immediateSelection).toMatchObject({
      prompt: 'Discuss this.',
      snapshot: { source: { kind: 'pdf-selection', documentId: 'project/research.pdf' }, text: 'First local PDF fixture page.' },
      documentSnapshot: { source: { kind: 'active-document', documentId: 'project/research.pdf', documentKind: 'pdf' } },
    })
    expect(chatPanelMock.mock.lastCall?.[0].immediateSelection.documentSnapshot.text).toContain('Third local PDF fixture page.')
    expect(workspaceFileAccess.readBinaryFile).toHaveBeenCalledWith('project/research.pdf')
    expect(extractPdfTextMock).toHaveBeenCalledOnce()
    act(() => chatPanelMock.mock.lastCall?.[0].onImmediateSelectionHandled())
    const pdfReadCount = vi.mocked(workspaceFileAccess.readBinaryFile).mock.calls.length
    await act(async () => {
      await editorPanelMock.mock.lastCall?.[0].onSendPdfBubbleActionToChat(action.id, {
        documentId: 'project/other.pdf', documentName: 'other.pdf', text: 'First local PDF fixture page.',
      })
    })
    expect(chatPanelMock.mock.lastCall?.[0].immediateSelection).toBeNull()
    expect(chatPanelMock.mock.lastCall?.[0].warning).toContain('active Document no longer matches')
    expect(workspaceFileAccess.readBinaryFile).toHaveBeenCalledTimes(pdfReadCount)
    promptConfigStore.removeBubbleAction(action.id)
    await promptConfigStore.saveNow()
  })

  it('restores a workspace before wiring its Explorer launch path into the Editor panel', async () => {
    let resolveRestore: ((snapshot: { workspaces: WorkspaceSnapshot[] }) => void) | undefined
    const restoreWorkspaces = vi.fn(() => new Promise<{ workspaces: WorkspaceSnapshot[] }>((resolve) => {
      resolveRestore = resolve
    }))
    const { workspaceFileAccess, readFile } = createWorkspaceAccess({ restoreWorkspaces })
    const user = userEvent.setup()

    render(<App workspaceFileAccess={workspaceFileAccess} />)

    expect(screen.getByLabelText('Explorer restoration state')).toHaveTextContent('restoring')
    expect(screen.getByTestId('panel-editor')).toHaveAttribute('aria-busy', 'true')

    act(() => resolveRestore?.({ workspaces: [createSnapshot()] }))

    await waitFor(() => expect(screen.getByLabelText('Explorer restoration state')).toHaveTextContent('ready'))
    expect(screen.getByLabelText('Explorer root')).toHaveTextContent('project/draft.md')

    await user.click(screen.getByRole('button', { name: 'Open restored document' }))

    await waitFor(() => expect(screen.getByLabelText('Editor active document')).toHaveTextContent('draft.md'))
    expect(readFile).toHaveBeenCalledWith('project/draft.md')
    expect(chatPanelMock).toHaveBeenCalled()
  })

  it('closes a canonical Document tab when its Explorer file is deleted', async () => {
    const canonicalDocumentId = 'documents/draft.md'
    const snapshot = createSnapshot()
    const file = snapshot.tree.children[0] as FileNode
    file.documentId = canonicalDocumentId
    const favorite: FileNode = {
      id: canonicalDocumentId,
      documentId: canonicalDocumentId,
      name: 'draft.md',
      kind: 'file',
    }
    const { workspaceFileAccess } = createWorkspaceAccess({
      restoreWorkspaces: async () => ({ workspaces: [snapshot] }),
    })
    workspaceFileAccess.restoreFavorites = vi.fn(async () => [favorite])
    workspaceFileAccess.resolveDocument = vi.fn(async () => ({
      id: canonicalDocumentId,
      name: 'draft.md',
      kind: 'file' as const,
    }))
    workspaceFileAccess.deleteFile = vi.fn(async () => undefined)
    workspaceFileAccess.removeFavorite = vi.fn(async () => undefined)
    workspaceFileAccess.buildTree = vi.fn(async () => ({
      id: 'project', name: 'project', kind: 'directory' as const, children: [],
    }))
    const user = userEvent.setup()

    render(<App workspaceFileAccess={workspaceFileAccess} />)

    await user.click(await screen.findByRole('button', { name: 'Open restored document' }))
    await waitFor(() => expect(screen.getByLabelText('Editor active document')).toHaveTextContent('draft.md'))

    act(() => explorerPanelMock.mock.lastCall?.[0].onDeleteItem(file))
    await user.click(await screen.findByRole('button', { name: 'Confirm Delete file' }))

    await waitFor(() => expect(workspaceFileAccess.deleteFile).toHaveBeenCalledWith('project/draft.md'))
    await waitFor(() => expect(editorPanelMock.mock.lastCall?.[0].openTabs).toEqual([]))
    expect(workspaceFileAccess.removeFavorite).toHaveBeenCalledWith(canonicalDocumentId)
    expect(explorerPanelMock.mock.lastCall?.[0].favorites).toEqual([])
  })

  it('opens a complete chat attachment through the existing preview and locked Editor modes', async () => {
    const { workspaceFileAccess } = createWorkspaceAccess()

    render(<App workspaceFileAccess={workspaceFileAccess} />)

    await waitFor(() => expect(screen.getByLabelText('Explorer restoration state')).toHaveTextContent('ready'))
    act(() => chatPanelMock.mock.lastCall?.[0].onOpenAttachmentDocument(
      'project/draft.md',
      'locked',
    ))

    await waitFor(() => expect(screen.getByLabelText('Editor active document')).toHaveTextContent('draft.md'))
    expect(editorPanelMock.mock.lastCall?.[0].openTabs).toEqual([
      expect.objectContaining({ id: 'project/draft.md', isPinned: true }),
    ])
  })

  it('checks the active Document in Explorer while its new Thread attachment is pending', async () => {
    const { workspaceFileAccess } = createWorkspaceAccess()
    localStorage.setItem(OPEN_TABS_KEY, JSON.stringify([
      { id: 'project/draft.md', name: 'draft.md', isPinned: true },
    ]))
    localStorage.setItem(ACTIVE_TAB_KEY, 'project/draft.md')
    const user = userEvent.setup()

    render(<App workspaceFileAccess={workspaceFileAccess} />)

    await waitFor(() => expect(screen.getByLabelText('Editor active document')).toHaveTextContent('draft.md'))
    expect(chatPanelMock.mock.lastCall?.[0].hasActiveEditableDocument).toBe(true)
    act(() => chatPanelMock.mock.lastCall?.[0].onStartNewThread())
    await waitFor(() => expect(chatPanelMock.mock.lastCall?.[0].pendingAttachments).toEqual([
      expect.objectContaining({
        status: 'ready',
        snapshot: expect.objectContaining({
          label: 'draft.md',
          text: 'First draft',
        }),
      }),
    ]))

    const frozenAttachment = chatPanelMock.mock.lastCall?.[0].pendingAttachments[0]
    expect(explorerPanelMock.mock.lastCall?.[0].checkedFiles).toEqual(new Set(['project/draft.md']))
    act(() => editorPanelMock.mock.lastCall?.[0].onSelectTab('project/draft.md'))
    await user.click(screen.getByRole('button', { name: 'Edit active document' }))
    expect(chatPanelMock.mock.lastCall?.[0].pendingAttachments[0]).toEqual(frozenAttachment)

    act(() => chatPanelMock.mock.lastCall?.[0].onRemovePendingAttachment(
      frozenAttachment.snapshot.id,
    ))
    await waitFor(() => {
      expect(chatPanelMock.mock.lastCall?.[0].pendingAttachments).toEqual([])
      expect(explorerPanelMock.mock.lastCall?.[0].checkedFiles).toEqual(new Set())
    })
  })

  it('adds a chat selection to the composer and allows removing it', async () => {
    const { workspaceFileAccess } = createWorkspaceAccess()
    render(<App workspaceFileAccess={workspaceFileAccess} />)
    await waitFor(() => expect(chatPanelMock.mock.lastCall?.[0].onAddChatSelection).toBeTypeOf('function'))
    const focusToken = chatPanelMock.mock.lastCall?.[0].composerFocusToken ?? 0
    act(() => chatPanelMock.mock.lastCall?.[0].onAddChatSelection('Exact chat passage'))
    const props = chatPanelMock.mock.lastCall?.[0]
    expect(props.pendingAttachments).toEqual([expect.objectContaining({
      status: 'ready', snapshot: expect.objectContaining({
        source: { kind: 'chat-selection' }, label: 'Selection from chat', text: 'Exact chat passage',
      }),
    })])
    expect(props.composerFocusToken).toBe(focusToken + 1)
    act(() => props.onRemovePendingAttachment(props.pendingAttachments[0].snapshot.id))
    expect(chatPanelMock.mock.lastCall?.[0].pendingAttachments).toEqual([])
  })

  it('adds a frozen editor selection, opens Chat, focuses the Composer, and removes only that attachment', async () => {
    const { workspaceFileAccess } = createWorkspaceAccess()
    localStorage.setItem(OPEN_TABS_KEY, JSON.stringify([
      { id: 'project/draft.md', name: 'draft.md', isPinned: true },
    ]))
    localStorage.setItem(ACTIVE_TAB_KEY, 'project/draft.md')
    localStorage.removeItem(EDITOR_SPLIT_KEY)
    const user = userEvent.setup()

    render(<App workspaceFileAccess={workspaceFileAccess} />)

    await waitFor(() => expect(screen.getByLabelText('Editor active document')).toHaveTextContent('draft.md'))
    expect(screen.queryByTestId('panel-chat')).toBeNull()
    const focusToken = chatPanelMock.mock.lastCall?.[0].composerFocusToken ?? 0

    act(() => editorPanelMock.mock.lastCall?.[0].onAddSelectionToChat({
      documentId: 'project/draft.md',
      documentName: 'draft.md',
      text: 'Exact selected sentence.',
    }))

    await waitFor(() => expect(chatPanelMock.mock.lastCall?.[0].pendingAttachments).toEqual([{
      status: 'ready',
      snapshot: {
        version: 1,
        id: expect.any(String),
        source: {
          kind: 'editor-selection',
          documentId: 'project/draft.md',
          documentKind: 'text',
        },
        label: 'Selection from draft.md',
        text: 'Exact selected sentence.',
      },
    }]))
    expect(screen.getByTestId('panel-chat')).toBeInTheDocument()
    expect(chatPanelMock.mock.lastCall?.[0].composerFocusToken).toBe(focusToken + 1)

    const frozenAttachment = chatPanelMock.mock.lastCall?.[0].pendingAttachments[0]
    act(() => chatPanelMock.mock.lastCall?.[0].onStartNewThread())
    await waitFor(() => expect(chatPanelMock.mock.lastCall?.[0].pendingAttachments).toHaveLength(2))
    act(() => editorPanelMock.mock.lastCall?.[0].onSelectTab('project/draft.md'))
    await user.click(screen.getByRole('button', { name: 'Edit active document' }))
    expect(chatPanelMock.mock.lastCall?.[0].pendingAttachments[0]).toEqual(frozenAttachment)

    act(() => chatPanelMock.mock.lastCall?.[0].onRemovePendingAttachment(
      frozenAttachment.snapshot.id,
    ))
    expect(chatPanelMock.mock.lastCall?.[0].pendingAttachments).toEqual([
      expect.objectContaining({
        status: 'ready',
        snapshot: expect.objectContaining({
          source: expect.objectContaining({ kind: 'active-document' }),
          text: 'First draft',
        }),
      }),
    ])
    expect(editorPanelMock.mock.lastCall?.[0].openTabs[0].content).toBe('First draft revised')
  })

  it('hands editor and PDF selection snapshots to the immediate sender without changing pending attachments', async () => {
    const { workspaceFileAccess } = createWorkspaceAccess()
    const connectivityCapabilities = createConnectivityCapabilities({
      browserOnline: true, serverReachable: true, isOffline: false, isAvailable: true,
      unavailableMessage: null, showReconnectedNotice: false,
    })
    render(<App workspaceFileAccess={workspaceFileAccess} connectivityCapabilities={connectivityCapabilities} />)
    await waitFor(() => expect(screen.getByLabelText('Explorer restoration state')).toHaveTextContent('ready'))
    act(() => runtimeStateChange.current({
      isThreadListLoading: false, isThreadLoading: false, isThreadRunning: false,
    }))
    act(() => editorPanelMock.mock.lastCall?.[0].onAddSelectionToChat({
      documentId: 'project/draft.md', documentName: 'draft.md', text: 'x'.repeat(180_001),
    }))
    expect(chatPanelMock.mock.lastCall?.[0].attachmentBlockMessage).toBeNull()
    act(() => chatPanelMock.mock.lastCall?.[0].onSendSelectionsImmediatelyChange(true))
    expect(editorPanelMock.mock.lastCall?.[0].sendSelectionsImmediately).toBe(true)

    act(() => editorPanelMock.mock.lastCall?.[0].onAddSelectionToChat({
      documentId: 'project/draft.md', documentName: 'draft.md', text: 'Exact Markdown passage.',
    }))
    expect(chatPanelMock.mock.lastCall?.[0].immediateSelection).toMatchObject({
      source: { kind: 'editor-selection', documentId: 'project/draft.md' },
      text: 'Exact Markdown passage.',
    })
    expect(chatPanelMock.mock.lastCall?.[0].pendingAttachments).toHaveLength(1)

    act(() => chatPanelMock.mock.lastCall?.[0].onImmediateSelectionHandled())
    act(() => editorPanelMock.mock.lastCall?.[0].onAddPdfSelectionToChat({
      documentId: 'project/research.pdf', documentName: 'research.pdf', text: 'Exact PDF passage.',
    }))
    expect(chatPanelMock.mock.lastCall?.[0].immediateSelection).toMatchObject({
      source: { kind: 'pdf-selection', documentId: 'project/research.pdf' },
      text: 'Exact PDF passage.',
    })
    expect(chatPanelMock.mock.lastCall?.[0].pendingAttachments).toHaveLength(1)

    act(() => chatPanelMock.mock.lastCall?.[0].onImmediateSelectionHandled())
    act(() => editorPanelMock.mock.lastCall?.[0].onAddSelectionToChat({
      documentId: 'project/draft.md', documentName: 'draft.md', text: 'y'.repeat(180_001),
    }))
    expect(chatPanelMock.mock.lastCall?.[0].immediateSelection?.text).toHaveLength(180_001)
  })

  it('keeps an editor selection when its source Document is also attached from Explorer', async () => {
    const { workspaceFileAccess } = createWorkspaceAccess()
    localStorage.setItem(OPEN_TABS_KEY, JSON.stringify([
      { id: 'project/draft.md', name: 'draft.md', isPinned: true },
    ]))
    localStorage.setItem(ACTIVE_TAB_KEY, 'project/draft.md')

    render(<App workspaceFileAccess={workspaceFileAccess} />)

    await waitFor(() => expect(screen.getByLabelText('Editor active document')).toHaveTextContent('draft.md'))
    act(() => editorPanelMock.mock.lastCall?.[0].onAddSelectionToChat({
      documentId: 'project/draft.md',
      documentName: 'draft.md',
      text: 'Exact selected sentence.',
    }))
    await waitFor(() => expect(chatPanelMock.mock.lastCall?.[0].pendingAttachments).toHaveLength(1))

    act(() => explorerPanelMock.mock.lastCall?.[0].onToggleChecked('project/draft.md', true))

    await waitFor(() => expect(chatPanelMock.mock.lastCall?.[0].pendingAttachments).toEqual([
      expect.objectContaining({
        status: 'ready',
        snapshot: expect.objectContaining({
          source: expect.objectContaining({ kind: 'editor-selection' }),
          text: 'Exact selected sentence.',
        }),
      }),
      expect.objectContaining({
        status: 'ready',
        snapshot: expect.objectContaining({
          source: expect.objectContaining({ kind: 'explorer-document' }),
          text: 'First draft',
        }),
      }),
    ]))
  })

  it('synchronizes one frozen Explorer attachment with its canonical Document checkbox', async () => {
    const { workspaceFileAccess, readFile } = createWorkspaceAccess()
    localStorage.setItem(OPEN_TABS_KEY, JSON.stringify([
      { id: 'project/draft.md', name: 'draft.md', isPinned: true },
    ]))
    localStorage.setItem(ACTIVE_TAB_KEY, 'project/draft.md')

    render(<App workspaceFileAccess={workspaceFileAccess} />)

    await waitFor(() => expect(screen.getByLabelText('Editor active document')).toHaveTextContent('draft.md'))
    act(() => chatPanelMock.mock.lastCall?.[0].onStartNewThread())
    await waitFor(() => expect(chatPanelMock.mock.lastCall?.[0].pendingAttachments).toHaveLength(1))

    readFile.mockResolvedValueOnce('Snapshot at Explorer selection')
    act(() => explorerPanelMock.mock.lastCall?.[0].onToggleChecked('project/draft.md', true))

    await waitFor(() => {
      expect(explorerPanelMock.mock.lastCall?.[0].checkedFiles).toEqual(new Set(['project/draft.md']))
      expect(chatPanelMock.mock.lastCall?.[0].pendingAttachments).toEqual([{
        status: 'ready',
        snapshot: expect.objectContaining({
          source: {
            kind: 'explorer-document',
            documentId: 'project/draft.md',
            documentKind: 'text',
          },
          label: 'draft.md',
          text: 'Snapshot at Explorer selection',
        }),
      }])
    })

    const snapshotReadCount = readFile.mock.calls.length
    const requestBody = await runtimeOptions.current.getRequestBody()
    expect(requestBody).not.toHaveProperty('context')
    expect(readFile).toHaveBeenCalledTimes(snapshotReadCount)

    const attachmentId = chatPanelMock.mock.lastCall?.[0].pendingAttachments[0].snapshot.id
    act(() => chatPanelMock.mock.lastCall?.[0].onRemovePendingAttachment(attachmentId))

    expect(chatPanelMock.mock.lastCall?.[0].pendingAttachments).toEqual([])
    expect(explorerPanelMock.mock.lastCall?.[0].checkedFiles).toEqual(new Set())

    act(() => explorerPanelMock.mock.lastCall?.[0].onToggleChecked('project/draft.md', true))
    await waitFor(() => expect(chatPanelMock.mock.lastCall?.[0].pendingAttachments[0]?.status).toBe('ready'))
    act(() => explorerPanelMock.mock.lastCall?.[0].onToggleChecked('project/draft.md', false))
    await waitFor(() => {
      expect(chatPanelMock.mock.lastCall?.[0].pendingAttachments).toEqual([])
      expect(explorerPanelMock.mock.lastCall?.[0].checkedFiles).toEqual(new Set())
    })
  })

  it('synchronizes one frozen PDF Highlight attachment with its exact session selection', async () => {
    const pdfSnapshot: WorkspaceSnapshot = {
      directoryName: 'project',
      tree: {
        id: 'project',
        name: 'project',
        kind: 'directory',
        children: [{ id: 'project/research.pdf', name: 'research.pdf', kind: 'file' }],
      },
    }
    const { workspaceFileAccess } = createWorkspaceAccess({
      restoreWorkspaces: async () => ({ workspaces: [pdfSnapshot] }),
    })
    workspaceFileAccess.readBinaryFile = vi.fn(async () => (
      new File(['%PDF'], 'research.pdf', { type: 'application/pdf' })
    ))
    workspaceFileAccess.writeBinaryFile = vi.fn()
    const user = userEvent.setup()

    render(<App workspaceFileAccess={workspaceFileAccess} />)
    await user.click(await screen.findByRole('button', { name: 'Open restored document' }))
    await waitFor(() => expect(screen.getByLabelText('Editor active document')).toHaveTextContent('research.pdf'))

    act(() => editorPanelMock.mock.lastCall?.[0].onSavedHighlightsChange('project/research.pdf', [{
      id: 'highlight-3',
      pageNumber: 3,
      text: 'Complete saved evidence',
    }]))
    act(() => editorPanelMock.mock.lastCall?.[0].onHighlightContextSelectionChange(
      'project/research.pdf',
      ['highlight-3'],
    ))

    await waitFor(() => expect(chatPanelMock.mock.lastCall?.[0].pendingAttachments).toEqual([{
      status: 'ready',
      snapshot: {
        version: 1,
        id: expect.any(String),
        source: {
          kind: 'pdf-highlight',
          documentId: 'project/research.pdf',
          documentKind: 'pdf',
          highlightId: 'highlight-3',
          pageNumber: 3,
        },
        label: 'research.pdf',
        text: 'Complete saved evidence',
      },
    }]))
    expect(editorPanelMock.mock.lastCall?.[0].openTabs[0]).toMatchObject({ isDirty: false })
    expect(workspaceFileAccess.writeBinaryFile).not.toHaveBeenCalled()

    await act(() => chatPanelMock.mock.lastCall?.[0].onOpenSource({ kind: 'pdf-highlight', documentId: 'project/research.pdf', documentKind: 'pdf', highlightId: 'highlight-3', pageNumber: 3 }))
    await waitFor(() => expect(editorPanelMock.mock.lastCall?.[0].sourceNavigation).toMatchObject({
      documentId: 'project/research.pdf', source: { highlightId: 'highlight-3', pageNumber: 3 },
    }))
    const firstRequestId = editorPanelMock.mock.lastCall?.[0].sourceNavigation.requestId
    await act(() => chatPanelMock.mock.lastCall?.[0].onOpenSource({ kind: 'pdf-highlight', documentId: 'project/research.pdf', documentKind: 'pdf', highlightId: 'highlight-3', pageNumber: 3 }))
    await waitFor(() => expect(editorPanelMock.mock.lastCall?.[0].sourceNavigation.requestId).not.toBe(firstRequestId))
    expect(workspaceFileAccess.writeBinaryFile).not.toHaveBeenCalled()

    const attachment = chatPanelMock.mock.lastCall?.[0].pendingAttachments[0].snapshot
    act(() => editorPanelMock.mock.lastCall?.[0].onHighlightContextSelectionChange(
      'project/research.pdf',
      ['highlight-3'],
    ))
    expect(chatPanelMock.mock.lastCall?.[0].pendingAttachments).toEqual([{
      status: 'ready',
      snapshot: attachment,
    }])
    act(() => editorPanelMock.mock.lastCall?.[0].onSavedHighlightsChange('project/research.pdf', [{
      id: 'highlight-3',
      pageNumber: 3,
      text: 'Later changed evidence',
    }]))
    expect(chatPanelMock.mock.lastCall?.[0].pendingAttachments[0].snapshot).toEqual(attachment)

    act(() => chatPanelMock.mock.lastCall?.[0].onRemovePendingAttachment(attachment.id))
    await waitFor(() => {
      expect(chatPanelMock.mock.lastCall?.[0].pendingAttachments).toEqual([])
      expect(editorPanelMock.mock.lastCall?.[0].highlightContextSelections['project/research.pdf']).toEqual([])
    })

    act(() => editorPanelMock.mock.lastCall?.[0].onSavedHighlightsChange('project/research.pdf', [{
      id: 'highlight-3',
      pageNumber: 3,
      text: 'Complete saved evidence',
    }]))
    act(() => editorPanelMock.mock.lastCall?.[0].onHighlightContextSelectionChange(
      'project/research.pdf',
      ['highlight-3'],
    ))
    await waitFor(() => expect(chatPanelMock.mock.lastCall?.[0].pendingAttachments).toHaveLength(1))
    act(() => editorPanelMock.mock.lastCall?.[0].onHighlightContextSelectionChange(
      'project/research.pdf',
      [],
    ))
    await waitFor(() => expect(chatPanelMock.mock.lastCall?.[0].pendingAttachments).toEqual([]))

    act(() => editorPanelMock.mock.lastCall?.[0].onHighlightContextSelectionChange('project/research.pdf', ['highlight-3']))
    await waitFor(() => expect(chatPanelMock.mock.lastCall?.[0].pendingAttachments).toHaveLength(1))
    await act(() => chatPanelMock.mock.lastCall?.[0].onOpenSource({ kind: 'pdf-highlight', documentId: 'project/research.pdf', documentKind: 'pdf', highlightId: 'highlight-3', pageNumber: 3 }))
    await waitFor(() => expect(editorPanelMock.mock.lastCall?.[0].sourceNavigation).toMatchObject({ source: { highlightId: 'highlight-3' } }))
    act(() => editorPanelMock.mock.lastCall?.[0].onCloseTab('project/research.pdf'))
    await waitFor(() => expect(screen.getByLabelText('Editor active document')).toHaveTextContent('none'))
    expect(chatPanelMock.mock.lastCall?.[0].pendingAttachments).toHaveLength(1)
    expect(editorPanelMock.mock.lastCall?.[0].highlightContextSelections['project/research.pdf']).toEqual(['highlight-3'])
    expect(editorPanelMock.mock.lastCall?.[0].sourceNavigation).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Open restored document' }))
    await waitFor(() => expect(screen.getByLabelText('Editor active document')).toHaveTextContent('research.pdf'))
    expect(chatPanelMock.mock.lastCall?.[0].pendingAttachments).toHaveLength(1)
    expect(editorPanelMock.mock.lastCall?.[0].sourceNavigation).toBeNull()
    await act(() => chatPanelMock.mock.lastCall?.[0].onOpenSource({ kind: 'pdf-highlight', documentId: 'project/research.pdf', documentKind: 'pdf', highlightId: 'highlight-3', pageNumber: 3 }))
    await waitFor(() => expect(editorPanelMock.mock.lastCall?.[0].sourceNavigation).toMatchObject({ source: { highlightId: 'highlight-3' } }))
  })

  it('adds a frozen PDF text selection, opens Chat, and focuses the Composer without mutating the PDF', async () => {
    const pdfSnapshot: WorkspaceSnapshot = {
      directoryName: 'project',
      tree: {
        id: 'project',
        name: 'project',
        kind: 'directory',
        children: [{ id: 'project/research.pdf', name: 'research.pdf', kind: 'file' }],
      },
    }
    const { workspaceFileAccess } = createWorkspaceAccess({
      restoreWorkspaces: async () => ({ workspaces: [pdfSnapshot] }),
    })
    workspaceFileAccess.readBinaryFile = vi.fn(async () => (
      new File(['%PDF'], 'research.pdf', { type: 'application/pdf' })
    ))
    workspaceFileAccess.writeBinaryFile = vi.fn()
    const connectivityCapabilities = createConnectivityCapabilities({
      browserOnline: false,
      serverReachable: false,
      isOffline: true,
      isAvailable: false,
      unavailableMessage: 'You are offline. Local work remains available; AI features require a connection.',
      showReconnectedNotice: false,
    })
    localStorage.removeItem(EDITOR_SPLIT_KEY)
    const user = userEvent.setup()

    render(<App workspaceFileAccess={workspaceFileAccess} connectivityCapabilities={connectivityCapabilities} />)
    await user.click(await screen.findByRole('button', { name: 'Open restored document' }))
    await waitFor(() => expect(screen.getByLabelText('Editor active document')).toHaveTextContent('research.pdf'))
    const focusToken = chatPanelMock.mock.lastCall?.[0].composerFocusToken ?? 0

    act(() => editorPanelMock.mock.lastCall?.[0].onAddPdfSelectionToChat({
      documentId: 'project/research.pdf',
      documentName: 'research.pdf',
      text: 'Exact local PDF selection.',
    }))

    await waitFor(() => expect(chatPanelMock.mock.lastCall?.[0].pendingAttachments).toEqual([{
      status: 'ready',
      snapshot: {
        version: 1,
        id: expect.any(String),
        source: {
          kind: 'pdf-selection',
          documentId: 'project/research.pdf',
          documentKind: 'pdf',
        },
        label: 'Selection from research.pdf',
        text: 'Exact local PDF selection.',
      },
    }]))
    expect(screen.getByTestId('panel-chat')).toBeInTheDocument()
    expect(chatPanelMock.mock.lastCall?.[0].composerFocusToken).toBe(focusToken + 1)
    expect(chatPanelMock.mock.lastCall?.[0].unavailableMessage).toContain('Local work remains available')
    expect(editorPanelMock.mock.lastCall?.[0].openTabs[0]).toMatchObject({ isDirty: false })
    expect(workspaceFileAccess.writeBinaryFile).not.toHaveBeenCalled()
    act(() => chatPanelMock.mock.lastCall?.[0].onSendSelectionsImmediatelyChange(true))
    act(() => editorPanelMock.mock.lastCall?.[0].onAddPdfSelectionToChat({
      documentId: 'project/research.pdf', documentName: 'research.pdf', text: 'Another offline selection.',
    }))
    expect(chatPanelMock.mock.lastCall?.[0].immediateSelection).toBeNull()
    expect(chatPanelMock.mock.lastCall?.[0].pendingAttachments).toHaveLength(2)
    expect(chatPanelMock.mock.lastCall?.[0].warning).toContain('You are offline')
  })

  it('clears a PDF Highlight selection only after handoff while its sent snapshot survives closing the PDF', async () => {
    const pdfSnapshot: WorkspaceSnapshot = {
      directoryName: 'project',
      tree: {
        id: 'project',
        name: 'project',
        kind: 'directory',
        children: [{ id: 'project/research.pdf', name: 'research.pdf', kind: 'file' }],
      },
    }
    const { workspaceFileAccess } = createWorkspaceAccess({
      restoreWorkspaces: async () => ({ workspaces: [pdfSnapshot] }),
    })
    workspaceFileAccess.readBinaryFile = vi.fn(async () => (
      new File(['%PDF'], 'research.pdf', { type: 'application/pdf' })
    ))
    const { rerender } = render(<App workspaceFileAccess={workspaceFileAccess} />)
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Open restored document' }))
    await waitFor(() => expect(screen.getByLabelText('Editor active document')).toHaveTextContent('research.pdf'))
    act(() => editorPanelMock.mock.lastCall?.[0].onSavedHighlightsChange('project/research.pdf', [{
      id: 'highlight-2',
      pageNumber: 2,
      text: 'Frozen before the PDF closes',
    }]))
    act(() => editorPanelMock.mock.lastCall?.[0].onHighlightContextSelectionChange(
      'project/research.pdf',
      ['highlight-2'],
    ))
    await waitFor(() => expect(chatPanelMock.mock.lastCall?.[0].pendingAttachments).toHaveLength(1))
    const snapshot = chatPanelMock.mock.lastCall?.[0].pendingAttachments[0].snapshot

    runtimeMessages.current = [{
      id: 'sent-highlight',
      role: 'user',
      parts: [
        { type: 'data-writingi-attachment', data: snapshot },
        { type: 'text', text: 'Use this evidence' },
      ],
    }]
    rerender(<App workspaceFileAccess={workspaceFileAccess} />)

    await waitFor(() => {
      expect(chatPanelMock.mock.lastCall?.[0].pendingAttachments).toEqual([])
      expect(editorPanelMock.mock.lastCall?.[0].highlightContextSelections['project/research.pdf']).toEqual([])
    })
    act(() => editorPanelMock.mock.lastCall?.[0].onCloseTab('project/research.pdf'))
    await waitFor(() => expect(screen.getByLabelText('Editor active document')).toHaveTextContent('none'))
    expect(runtimeMessages.current[0].parts[0].data).toEqual(snapshot)
  })

  it('does not restore legacy checked Explorer sources as attachment drafts', async () => {
    const { workspaceFileAccess } = createWorkspaceAccess()
    localStorage.setItem('ai-writing-ide:checked-files', JSON.stringify(['project/draft.md']))

    render(<App workspaceFileAccess={workspaceFileAccess} />)

    await waitFor(() => expect(screen.getByLabelText('Explorer restoration state')).toHaveTextContent('ready'))
    expect(explorerPanelMock.mock.lastCall?.[0].checkedFiles).toEqual(new Set())
    expect(chatPanelMock.mock.lastCall?.[0].pendingAttachments).toEqual([])
  })

  it('briefly shows an inaccessible Explorer source error, then clears its attachment and check', async () => {
    const realSetTimeout = window.setTimeout
    let dismissAttachmentError: (() => void) | undefined
    vi.spyOn(window, 'setTimeout').mockImplementation((
      (...timeoutArguments: Parameters<typeof window.setTimeout>) => {
        const [callback, delay, ...args] = timeoutArguments
        if (delay === 3_000 && typeof callback === 'function') {
          dismissAttachmentError = () => callback(...args)
          return 0
        }
        return realSetTimeout(...timeoutArguments)
      }
    ) as unknown as typeof window.setTimeout)
    const { workspaceFileAccess, readFile } = createWorkspaceAccess()
    readFile.mockRejectedValueOnce(new Error('permission lost'))

    render(<App workspaceFileAccess={workspaceFileAccess} />)

    await waitFor(() => expect(screen.getByLabelText('Explorer restoration state')).toHaveTextContent('ready'))
    act(() => explorerPanelMock.mock.lastCall?.[0].onToggleChecked('project/draft.md', true))

    await waitFor(() => expect(chatPanelMock.mock.lastCall?.[0].pendingAttachments).toEqual([{
      status: 'error',
      id: expect.any(String),
      label: 'draft.md',
      source: {
        kind: 'explorer-document',
        documentId: 'project/draft.md',
        documentKind: 'text',
      },
      error: 'Could not read snapshot text for draft.md.',
    }]))
    expect(explorerPanelMock.mock.lastCall?.[0].checkedFiles).toEqual(new Set(['project/draft.md']))
    expect(chatPanelMock.mock.lastCall?.[0].attachmentBlockMessage).toBe(
      'Could not read snapshot text for draft.md.',
    )
    expect(chatPanelMock.mock.lastCall?.[0].onBeforeSend('Review this')).toBe(false)

    expect(dismissAttachmentError).toEqual(expect.any(Function))
    act(() => dismissAttachmentError?.())

    expect(chatPanelMock.mock.lastCall?.[0].pendingAttachments).toEqual([])
    expect(explorerPanelMock.mock.lastCall?.[0].checkedFiles).toEqual(new Set())
    expect(chatPanelMock.mock.lastCall?.[0].attachmentBlockMessage).toBeNull()
  })

  it('carries an Explorer draft across Thread history changes and clears its check only after message handoff', async () => {
    const { workspaceFileAccess } = createWorkspaceAccess()
    const { rerender } = render(<App workspaceFileAccess={workspaceFileAccess} />)

    await waitFor(() => expect(screen.getByLabelText('Explorer restoration state')).toHaveTextContent('ready'))
    act(() => explorerPanelMock.mock.lastCall?.[0].onToggleChecked('project/draft.md', true))
    await waitFor(() => expect(chatPanelMock.mock.lastCall?.[0].pendingAttachments[0]?.status).toBe('ready'))
    const attachment = chatPanelMock.mock.lastCall?.[0].pendingAttachments[0].snapshot

    runtimeMessages.current = [{
      id: 'other-thread-message',
      role: 'user',
      parts: [{ type: 'text', text: 'Existing history' }],
    }]
    rerender(<App workspaceFileAccess={workspaceFileAccess} />)

    expect(chatPanelMock.mock.lastCall?.[0].pendingAttachments).toEqual([{
      status: 'ready',
      snapshot: attachment,
    }])
    expect(explorerPanelMock.mock.lastCall?.[0].checkedFiles).toEqual(new Set(['project/draft.md']))

    runtimeMessages.current = [{
      id: 'sent-message',
      role: 'user',
      parts: [
        { type: 'data-writingi-attachment', data: attachment },
        { type: 'text', text: 'Review this' },
      ],
    }]
    rerender(<App workspaceFileAccess={workspaceFileAccess} />)

    await waitFor(() => {
      expect(chatPanelMock.mock.lastCall?.[0].pendingAttachments).toEqual([])
      expect(explorerPanelMock.mock.lastCall?.[0].checkedFiles).toEqual(new Set())
    })
  })

  it('pins a Favorite opened with the locked mode', async () => {
    const favorite: FileNode = { id: 'project/draft.md', name: 'draft.md', kind: 'file' }
    const { workspaceFileAccess } = createWorkspaceAccess()
    workspaceFileAccess.restoreFavorites = vi.fn(async () => [favorite])
    workspaceFileAccess.openFavorite = vi.fn(async () => ({ file: favorite, isExisting: false }))

    render(<App workspaceFileAccess={workspaceFileAccess} />)

    await waitFor(() => expect(explorerPanelMock.mock.lastCall?.[0].favorites).toEqual([favorite]))
    await act(async () => {
      await explorerPanelMock.mock.lastCall?.[0].onOpenFavorite(favorite, 'locked')
    })

    expect(editorPanelMock.mock.lastCall?.[0].openTabs).toEqual([
      expect.objectContaining({ id: favorite.id, isPinned: true }),
    ])
  })

  it('refreshes an open text document from Explorer and Favorites, preserving it on read failure', async () => {
    const file: FileNode = { id: 'project/draft.md', name: 'draft.md', kind: 'file' }
    const { workspaceFileAccess, readFile } = createWorkspaceAccess()
    workspaceFileAccess.restoreFavorites = vi.fn(async () => [file])
    workspaceFileAccess.openFavorite = vi.fn(async () => ({ file, isExisting: true }))
    workspaceFileAccess.pickFile = vi.fn(async () => ({ file, isExisting: true }))
    render(<App workspaceFileAccess={workspaceFileAccess} />)
    await waitFor(() => expect(screen.getByLabelText('Explorer restoration state')).toHaveTextContent('ready'))
    await act(async () => { await explorerPanelMock.mock.lastCall?.[0].onOpenFile(file) })
    readFile.mockResolvedValue('External update')
    await act(async () => { await explorerPanelMock.mock.lastCall?.[0].onOpenFile(file, 'locked') })
    expect(editorPanelMock.mock.lastCall?.[0].openTabs).toEqual([
      expect.objectContaining({ id: file.id, content: 'External update', isPinned: true }),
    ])
    readFile.mockResolvedValue('Favorite update')
    await act(async () => { await explorerPanelMock.mock.lastCall?.[0].onOpenFavorite(file, 'locked') })
    expect(editorPanelMock.mock.lastCall?.[0].openTabs[0].content).toBe('Favorite update')
    readFile.mockResolvedValue('Picker update')
    act(() => explorerPanelMock.mock.lastCall?.[0].onPickFile())
    await waitFor(() => expect(editorPanelMock.mock.lastCall?.[0].openTabs[0].content).toBe('Picker update'))
    readFile.mockRejectedValue(new Error('permission lost'))
    await act(async () => { await explorerPanelMock.mock.lastCall?.[0].onOpenFile(file) })
    expect(editorPanelMock.mock.lastCall?.[0].openTabs[0].content).toBe('Picker update')
    expect(editorPanelMock.mock.lastCall?.[0].tabWarnings[file.id]).toMatch(/could not reload/i)
  })

  it('preserves edits made during a reload and pauses automatic saving', async () => {
    const file: FileNode = { id: 'project/draft.md', name: 'draft.md', kind: 'file' }
    const { workspaceFileAccess, readFile } = createWorkspaceAccess()
    const writeFile = vi.fn(async () => undefined)
    workspaceFileAccess.writeFile = writeFile
    render(<App workspaceFileAccess={workspaceFileAccess} />)
    await waitFor(() => expect(screen.getByLabelText('Explorer restoration state')).toHaveTextContent('ready'))
    await act(async () => { await explorerPanelMock.mock.lastCall?.[0].onOpenFile(file) })
    let finishRead!: (content: string) => void
    readFile.mockImplementationOnce(() => new Promise((resolve) => { finishRead = resolve }))
    let reopening!: Promise<void>
    await act(async () => {
      reopening = explorerPanelMock.mock.lastCall?.[0].onOpenFile(file)
      await Promise.resolve()
    })
    act(() => editorPanelMock.mock.lastCall?.[0].onContentChange(file.id, 'Local edit'))
    await new Promise((resolve) => setTimeout(resolve, 1100))
    expect(writeFile).not.toHaveBeenCalled()
    await act(async () => { finishRead('External edit'); await reopening })
    expect(editorPanelMock.mock.lastCall?.[0].openTabs[0]).toMatchObject({ content: 'Local edit', isDirty: true })
    expect(editorPanelMock.mock.lastCall?.[0].tabWarnings[file.id]).toMatch(/automatic saving is paused/i)
    expect(editorPanelMock.mock.lastCall?.[0].tabSaveStates[file.id]).toBe('paused')
    act(() => editorPanelMock.mock.lastCall?.[0].onContentChange(file.id, 'More local edits'))
    await new Promise((resolve) => setTimeout(resolve, 1100))
    expect(writeFile).not.toHaveBeenCalled()
    await act(async () => { await editorPanelMock.mock.lastCall?.[0].onSaveTab(file.id) })
    expect(writeFile).toHaveBeenCalledWith(file.id, 'More local edits')
    expect(editorPanelMock.mock.lastCall?.[0].tabSaveStates[file.id]).toBe('saved')
    expect(editorPanelMock.mock.lastCall?.[0].tabWarnings[file.id]).toBeUndefined()
  })

  it('reloads changed PDFs but keeps the viewer file for identical bytes', async () => {
    const node: FileNode = { id: 'project/research.pdf', name: 'research.pdf', kind: 'file' }
    const makeFile = (content: string) => {
      const file = new File([content], 'research.pdf', { type: 'application/pdf' })
      Object.defineProperty(file, 'arrayBuffer', { configurable: true, value: async () => new TextEncoder().encode(content).buffer })
      return file
    }
    const initial = makeFile('original')
    const unchanged = makeFile('original')
    const changed = makeFile('modified')
    const { workspaceFileAccess } = createWorkspaceAccess()
    workspaceFileAccess.readBinaryFile = vi.fn().mockResolvedValueOnce(initial).mockResolvedValueOnce(unchanged).mockResolvedValueOnce(changed)
    render(<App workspaceFileAccess={workspaceFileAccess} />)
    await waitFor(() => expect(screen.getByLabelText('Explorer restoration state')).toHaveTextContent('ready'))
    await act(async () => { await explorerPanelMock.mock.lastCall?.[0].onOpenFile(node) })
    await act(async () => { await explorerPanelMock.mock.lastCall?.[0].onOpenFile(node) })
    expect(editorPanelMock.mock.lastCall?.[0].openTabs[0].pdfFile).toBe(initial)
    Object.defineProperty(initial, 'arrayBuffer', { value: async () => { throw new Error('stale file snapshot') } })
    await act(async () => { await explorerPanelMock.mock.lastCall?.[0].onOpenFile(node) })
    expect(editorPanelMock.mock.lastCall?.[0].openTabs[0].pdfFile).toBe(changed)
    act(() => editorPanelMock.mock.lastCall?.[0].onPdfMutation(node.id, async () => new Uint8Array([1])))
    await act(async () => { await explorerPanelMock.mock.lastCall?.[0].onOpenFile(node) })
    expect(editorPanelMock.mock.lastCall?.[0].openTabs[0]).toMatchObject({ pdfFile: changed, isDirty: true })
    expect(workspaceFileAccess.readBinaryFile).toHaveBeenCalledTimes(3)
    expect(editorPanelMock.mock.lastCall?.[0].tabWarnings[node.id]).toMatch(/unsaved changes/i)
  })

  it('keeps a locked former preview tab when another file opens in preview mode', async () => {
    const { workspaceFileAccess } = createWorkspaceAccess()
    render(<App workspaceFileAccess={workspaceFileAccess} />)

    await waitFor(() => expect(screen.getByLabelText('Explorer restoration state')).toHaveTextContent('ready'))
    await act(async () => {
      await explorerPanelMock.mock.lastCall?.[0].onOpenFile({
        id: 'project/draft.md', name: 'draft.md', kind: 'file',
      })
    })
    expect(editorPanelMock.mock.lastCall?.[0].openTabs[0].isPinned).toBe(false)

    act(() => editorPanelMock.mock.lastCall?.[0].onLockTab('project/draft.md'))
    await act(async () => {
      await explorerPanelMock.mock.lastCall?.[0].onOpenFile({
        id: 'project/notes.md', name: 'notes.md', kind: 'file',
      })
    })

    expect(editorPanelMock.mock.lastCall?.[0].openTabs).toEqual([
      expect.objectContaining({ id: 'project/draft.md', isPinned: true }),
      expect.objectContaining({ id: 'project/notes.md', isPinned: false }),
    ])
  })

  it('pins Markdown and PDF files launched directly by the installed app', async () => {
    let onFileLaunch: ((file: FileSystemFileHandle) => void) | undefined
    const pwaFileLaunchQueue: PwaFileLaunchQueue = {
      subscribe: (onFile) => { onFileLaunch = onFile },
    }
    const { workspaceFileAccess } = createWorkspaceAccess()
    workspaceFileAccess.openFileHandle = vi.fn(async (handle: FileSystemFileHandle) => ({
      file: { id: `document:${handle.name}`, name: handle.name, kind: 'file' as const },
      isExisting: false,
    }))
    workspaceFileAccess.readBinaryFile = vi.fn(async (fileId: string) => (
      new File(['%PDF'], fileId, { type: 'application/pdf' })
    ))

    render(<App workspaceFileAccess={workspaceFileAccess} pwaFileLaunchQueue={pwaFileLaunchQueue} />)

    await waitFor(() => expect(onFileLaunch).toBeDefined())
    act(() => {
      onFileLaunch?.({ name: 'brief.md', kind: 'file' } as FileSystemFileHandle)
      onFileLaunch?.({ name: 'source.pdf', kind: 'file' } as FileSystemFileHandle)
    })

    await waitFor(() => expect(editorPanelMock.mock.lastCall?.[0].openTabs).toEqual([
      expect.objectContaining({ id: 'document:brief.md', kind: 'text', isPinned: true }),
      expect.objectContaining({ id: 'document:source.pdf', kind: 'pdf', isPinned: true }),
    ]))
  })

  it('opens desktop launches after a delayed initial Workspace restoration', async () => {
    let resolveRestore: ((snapshot: { workspaces: WorkspaceSnapshot[] }) => void) | undefined
    let onFileLaunch: ((file: FileSystemFileHandle) => void) | undefined
    const restoreWorkspaces = vi.fn(() => new Promise<{ workspaces: WorkspaceSnapshot[] }>((resolve) => {
      resolveRestore = resolve
    }))
    const pwaFileLaunchQueue: PwaFileLaunchQueue = {
      subscribe: (onFile) => { onFileLaunch = onFile },
    }
    const { workspaceFileAccess } = createWorkspaceAccess({ restoreWorkspaces })
    workspaceFileAccess.openFileHandle = vi.fn(async (handle: FileSystemFileHandle) => ({
      file: { id: `document:${handle.name}`, name: handle.name, kind: 'file' as const },
      isExisting: false,
    }))

    render(<App workspaceFileAccess={workspaceFileAccess} pwaFileLaunchQueue={pwaFileLaunchQueue} />)

    await waitFor(() => expect(onFileLaunch).toBeDefined())
    act(() => {
      onFileLaunch?.({ name: 'first.md', kind: 'file' } as FileSystemFileHandle)
      onFileLaunch?.({ name: 'second.md', kind: 'file' } as FileSystemFileHandle)
    })

    expect(workspaceFileAccess.openFileHandle).not.toHaveBeenCalled()

    act(() => resolveRestore?.({ workspaces: [createSnapshot()] }))

    await waitFor(() => expect(editorPanelMock.mock.lastCall?.[0].openTabs).toEqual([
      expect.objectContaining({ id: 'document:first.md', isPinned: true }),
      expect.objectContaining({ id: 'document:second.md', isPinned: true }),
    ]))
    expect(explorerPanelMock.mock.lastCall?.[0].tree).toEqual(expect.objectContaining({
      children: expect.arrayContaining([
        expect.objectContaining({
          id: '__explorer-directories__',
          children: expect.arrayContaining([
            expect.objectContaining({ id: 'project' }),
          ]),
        }),
      ]),
    }))
    expect(workspaceFileAccess.openFileHandle).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ name: 'first.md' }),
    )
    expect(workspaceFileAccess.openFileHandle).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ name: 'second.md' }),
    )
  })

  it('keeps a ready PWA update behind the dirty-document protection seam', async () => {
    const { workspaceFileAccess } = createWorkspaceAccess()
    const { offlineAppOrchestrator, activateUpdate } = createOfflineApp({ isUpdateReady: true })
    localStorage.setItem(OPEN_TABS_KEY, JSON.stringify([
      { id: 'project/draft.md', name: 'draft.md', isPinned: true },
    ]))
    localStorage.setItem(ACTIVE_TAB_KEY, 'project/draft.md')
    const user = userEvent.setup()

    render(<App workspaceFileAccess={workspaceFileAccess} offlineAppOrchestrator={offlineAppOrchestrator} />)

    await screen.findByRole('button', { name: 'Edit active document' })
    await user.click(screen.getByRole('button', { name: 'Edit active document' }))
    await user.click(screen.getByRole('button', { name: 'Aktualisieren' }))

    const dialog = await screen.findByRole('dialog', { name: 'Unsaved changes' })
    expect(within(dialog).getByText(/Updating will reload Writingi/i)).toBeInTheDocument()
    expect(activateUpdate).not.toHaveBeenCalled()

    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(activateUpdate).not.toHaveBeenCalled()
  })

  it('publishes only a saved revision after PDF writes and keeps repeated saves independent from Highlight reads', async () => {
    const pdfSnapshot: WorkspaceSnapshot = {
      directoryName: 'project',
      tree: {
        id: 'project',
        name: 'project',
        kind: 'directory',
        children: [{ id: 'project/report.pdf', name: 'report.pdf', kind: 'file' }],
      },
    }
    const { workspaceFileAccess } = createWorkspaceAccess({
      restoreWorkspaces: async () => ({ workspaces: [pdfSnapshot] }),
    })
    const readBinaryFile = vi.fn(async () => new File(['%PDF'], 'report.pdf', { type: 'application/pdf' }))
    const writeBinaryFile = vi.fn()
      .mockRejectedValueOnce(new Error('disk full'))
      .mockResolvedValueOnce(undefined)
    workspaceFileAccess.readBinaryFile = readBinaryFile
    workspaceFileAccess.writeBinaryFile = writeBinaryFile
    const user = userEvent.setup()

    render(<App workspaceFileAccess={workspaceFileAccess} />)
    await user.click(await screen.findByRole('button', { name: 'Open restored document' }))
    await screen.findByRole('button', { name: 'Mutate active PDF' })
    await user.click(screen.getByRole('button', { name: 'Mutate active PDF' }))

    await user.click(screen.getByRole('button', { name: 'Save active PDF' }))
    await waitFor(() => expect(writeBinaryFile).toHaveBeenCalledTimes(1))
    expect(screen.getByLabelText('Persisted PDF revision')).toHaveTextContent('none')
    expect(editorPanelMock.mock.lastCall?.[0].openTabs[0]).not.toHaveProperty('pdfBytes')

    await user.click(screen.getByRole('button', { name: 'Save active PDF' }))
    await waitFor(() => expect(screen.getByLabelText('Persisted PDF revision')).toHaveTextContent('1'))

    await user.click(screen.getByRole('button', { name: 'Mutate active PDF' }))
    await user.click(screen.getByRole('button', { name: 'Save active PDF' }))
    await waitFor(() => expect(screen.getByLabelText('Persisted PDF revision')).toHaveTextContent('2'))

    expect(writeBinaryFile).toHaveBeenCalledTimes(3)
    expect(writeBinaryFile).toHaveBeenLastCalledWith('project/report.pdf', new Uint8Array([37, 80, 68, 70]))
    expect(readBinaryFile).toHaveBeenCalledOnce()
  })

  it('coalesces duplicate in-flight PDF saves but permits the next changed revision', async () => {
    const pdfSnapshot: WorkspaceSnapshot = {
      directoryName: 'project',
      tree: {
        id: 'project',
        name: 'project',
        kind: 'directory',
        children: [{ id: 'project/report.pdf', name: 'report.pdf', kind: 'file' }],
      },
    }
    const { workspaceFileAccess } = createWorkspaceAccess({
      restoreWorkspaces: async () => ({ workspaces: [pdfSnapshot] }),
    })
    let finishFirstWrite!: () => void
    const firstWrite = new Promise<void>((resolve) => {
      finishFirstWrite = resolve
    })
    const writeBinaryFile = vi.fn(() => firstWrite)
    workspaceFileAccess.readBinaryFile = vi.fn(async () => new File(['%PDF'], 'report.pdf', { type: 'application/pdf' }))
    workspaceFileAccess.writeBinaryFile = writeBinaryFile
    const user = userEvent.setup()

    render(<App workspaceFileAccess={workspaceFileAccess} />)
    await user.click(await screen.findByRole('button', { name: 'Open restored document' }))
    await user.click(await screen.findByRole('button', { name: 'Mutate active PDF' }))

    await user.click(screen.getByRole('button', { name: 'Save active PDF' }))
    await waitFor(() => expect(writeBinaryFile).toHaveBeenCalledOnce())
    expect(editorPanelMock.mock.lastCall?.[0].openTabs[0]).not.toHaveProperty('pdfBytes')
    await user.click(screen.getByRole('button', { name: 'Save active PDF' }))
    expect(writeBinaryFile).toHaveBeenCalledOnce()

    await act(async () => finishFirstWrite())
    await waitFor(() => expect(screen.getByLabelText('Persisted PDF revision')).toHaveTextContent('1'))
    expect(writeBinaryFile).toHaveBeenCalledOnce()

    await user.click(screen.getByRole('button', { name: 'Mutate active PDF' }))
    await user.click(screen.getByRole('button', { name: 'Save active PDF' }))
    await waitFor(() => expect(screen.getByLabelText('Persisted PDF revision')).toHaveTextContent('2'))
    expect(writeBinaryFile).toHaveBeenCalledTimes(2)
  })

  it('offers offline installation after opening a personal folder from onboarding', async () => {
    const { offlineAppOrchestrator, requestInstall } = createOfflineApp({
      isSetup: false,
      canInstall: true,
    })
    const user = userEvent.setup()

    const { workspaceFileAccess } = createWorkspaceAccess({ restoreWorkspaces: async () => ({ workspaces: [] }) })
    workspaceFileAccess.pickWorkspace = vi.fn(async () => createSnapshot())
    render(<App offlineAppOrchestrator={offlineAppOrchestrator} workspaceFileAccess={workspaceFileAccess} sampleWorkspaceEnabled />)

    await waitFor(() => expect(explorerPanelMock.mock.lastCall?.[0].workspaceMode).toBe('sample'))
    expect(screen.queryByRole('region', { name: 'Offline use' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Open example project' }))
    expect(screen.getByLabelText('Explorer root')).toHaveTextContent('sample://workspace/GettingStarted.md')
    act(() => explorerPanelMock.mock.lastCall?.[0].onPickFolder())
    const banner = await screen.findByRole('region', { name: 'Offline use' })
    await user.click(within(banner).getByRole('button', { name: 'Install for offline use' }))

    expect(requestInstall).toHaveBeenCalledOnce()
  })

  it('transitions between responsive panel compositions through the menu-bar controls', async () => {
    setViewportWidth(480)
    const user = userEvent.setup()

    render(<App />)
    await waitFor(() => expect(screen.getByTestId('panel-explorer')).toHaveAttribute('aria-busy', 'false'))

    const workspace = screen.getByRole('main')
    expect(workspace).toHaveAttribute('data-responsive-mode', 'single-panel')
    expect(workspace).toHaveAttribute('data-responsive-active-panel', 'editor')
    expect(screen.getByRole('button', { name: 'Chat' })).toBeEnabled()

    await user.click(screen.getByRole('button', { name: 'Explorer' }))

    expect(workspace).toHaveAttribute('data-responsive-active-panel', 'explorer')
  })

  it('keeps local Explorer attachments while the central connectivity seam gates sending', async () => {
    const { workspaceFileAccess } = createWorkspaceAccess()
    const connectivityCapabilities = createConnectivityCapabilities({
      browserOnline: false,
      serverReachable: false,
      isOffline: true,
      isAvailable: false,
      unavailableMessage: 'You are offline. Local work remains available; AI features require a connection.',
      showReconnectedNotice: false,
    })

    render(
      <App
        connectivityCapabilities={connectivityCapabilities}
        workspaceFileAccess={workspaceFileAccess}
      />,
    )

    expect(screen.getByText('Offline · Local work remains available. AI is unavailable.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Explorer' })).toBeEnabled()
    expect(screen.getByLabelText('Assistant availability')).toHaveTextContent('unavailable')
    expect(screen.getByLabelText('Chat availability')).toHaveTextContent('Local work remains available')

    await waitFor(() => expect(screen.getByLabelText('Explorer restoration state')).toHaveTextContent('ready'))
    act(() => explorerPanelMock.mock.lastCall?.[0].onToggleChecked('project/draft.md', true))
    await waitFor(() => expect(chatPanelMock.mock.lastCall?.[0].pendingAttachments[0]?.status).toBe('ready'))

    expect(explorerPanelMock.mock.lastCall?.[0].checkedFiles).toEqual(new Set(['project/draft.md']))
    expect(chatPanelMock.mock.lastCall?.[0].onBeforeSend('Review this')).toBe(false)
    expect(chatPanelMock.mock.lastCall?.[0].pendingAttachments).toHaveLength(1)
  })

  it('shows the sample project with Chat closed when no real entry can be restored', async () => {
    localStorage.setItem(EDITOR_SPLIT_KEY, JSON.stringify({ chatOpen: true }))
    const { workspaceFileAccess } = createWorkspaceAccess({
      restoreWorkspaces: async () => ({ workspaces: [] }),
    })

    render(<App workspaceFileAccess={workspaceFileAccess} sampleWorkspaceEnabled />)

    await waitFor(() => expect(screen.getByLabelText('Explorer restoration state')).toHaveTextContent('ready'))
    expect(screen.getByLabelText('Explorer root')).toHaveTextContent('sample://workspace/GettingStarted.md')
    expect(editorPanelMock.mock.lastCall?.[0].chatView).toBeFalsy()
    expect(explorerPanelMock.mock.lastCall?.[0].tree).toEqual(expect.objectContaining({
      children: expect.arrayContaining([
        expect.objectContaining({
          id: '__explorer-directories__',
          children: [expect.objectContaining({
            id: 'sample://workspace',
            children: expect.arrayContaining([
              expect.objectContaining({ id: 'sample://workspace/GettingStarted.md' }),
              expect.objectContaining({ id: 'sample://workspace/ACKNOWLEDGEMENTS.md' }),
            ]),
          })],
        }),
      ]),
    }))
  })

  it('explains only the missing picker when requested in the sample workspace', async () => {
    vi.stubGlobal('showOpenFilePicker', undefined)
    vi.stubGlobal('showDirectoryPicker', vi.fn())
    const dialog = vi.fn(function (this: HTMLDialogElement) {
      this.open = true
    })
    render(<App sampleWorkspaceEnabled />)
    const help = document.querySelector('dialog')!
    help.showModal = dialog
    help.close = () => { help.open = false }
    await waitFor(() => expect(screen.getByLabelText('Explorer restoration state')).toHaveTextContent('ready'))
    expect(dialog).not.toHaveBeenCalled()
    act(() => explorerPanelMock.mock.lastCall?.[0].onPickFile())
    fireEvent.click(screen.getByRole('heading', { name: 'Open a file in another browser' }))
    expect(help.open).toBe(true)
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', Object.create(navigator, { clipboard: { value: { writeText } } }))
    fireEvent.click(within(help).getByRole('button', { name: 'Copy link' }))
    expect(await within(help).findByText('Copied')).toBeVisible()
    expect(writeText).toHaveBeenCalledWith('https://writingi.de/')
    fireEvent.click(help)
    expect(help.open).toBe(false)
    expect(screen.getByLabelText('Explorer root')).toHaveTextContent('sample://workspace/GettingStarted.md')
  })

  it('reveals the edited document after Help without rescanning or reading it again', async () => {
    const restoreWorkspaces = vi.fn(async () => ({ workspaces: [createSnapshot()] }))
    const { workspaceFileAccess, readFile } = createWorkspaceAccess({ restoreWorkspaces })
    workspaceFileAccess.writeFile = vi.fn(async () => undefined)
    localStorage.setItem(OPEN_TABS_KEY, JSON.stringify([{ id: 'project/draft.md', name: 'draft.md', isPinned: true }]))
    const user = userEvent.setup()
    render(<App workspaceFileAccess={workspaceFileAccess} sampleWorkspaceEnabled />)
    const activeDocument = screen.getByLabelText('Editor active document')
    await waitFor(() => expect(activeDocument).toHaveTextContent('draft.md'))
    await user.click(screen.getByRole('button', { name: 'Edit active document' }))
    const help = screen.getByRole('button', { name: 'Open example project' })
    await user.click(help)
    await waitFor(() => expect(activeDocument).toHaveTextContent('GettingStarted.md'))
    await waitFor(() => expect(workspaceFileAccess.writeFile).toHaveBeenCalledWith('project/draft.md', 'First draft revised'), { timeout: 3000 })
    await user.click(help)
    expect(activeDocument).toHaveTextContent('draft.md')
    expect(editorPanelMock.mock.lastCall?.[0].openTabs[0]).toMatchObject({ content: 'First draft revised', isDirty: false })
    expect(restoreWorkspaces).toHaveBeenCalledTimes(1)
    expect(readFile).toHaveBeenCalledTimes(1)
  })

  it.each(['file', 'directory'] as const)('adds a %s selected from the example project to the restored Explorer', async (kind) => {
    const { workspaceFileAccess } = createWorkspaceAccess()
    const existingFile = { id: 'existing.md', name: 'existing.md', kind: 'file' as const }
    const newFile = { id: 'new.md', name: 'new.md', kind: 'file' as const }
    const newDirectory = { id: 'new-directory', name: 'new-directory', kind: 'directory' as const, children: [] }
    workspaceFileAccess.restoreFileEntries = vi.fn(async () => [existingFile])
    workspaceFileAccess.pickFile = vi.fn(async () => ({ file: newFile, isExisting: false }))
    workspaceFileAccess.pickAdditionalWorkspace = vi.fn(async () => ({ directoryName: newDirectory.name, tree: newDirectory }))
    const user = userEvent.setup()

    render(<App workspaceFileAccess={workspaceFileAccess} sampleWorkspaceEnabled />)
    await waitFor(() => expect(explorerPanelMock.mock.lastCall?.[0].workspaceMode).toBe('real'))
    await user.click(screen.getByRole('button', { name: 'Open example project' }))
    await waitFor(() => expect(explorerPanelMock.mock.lastCall?.[0].workspaceMode).toBe('sample'))

    act(() => {
      const explorer = explorerPanelMock.mock.lastCall?.[0]
      if (kind === 'file') explorer.onPickFile()
      else explorer.onPickFolder()
    })

    await waitFor(() => {
      const explorer = explorerPanelMock.mock.lastCall?.[0]
      expect(explorer.workspaceMode).toBe('real')
      const tree = JSON.stringify(explorer.tree)
      expect(tree).toContain('existing.md')
      expect(tree).toContain('project/draft.md')
      expect(tree).toContain(kind === 'file' ? 'new.md' : 'new-directory')
      expect(tree).not.toContain('sample://workspace')
    })
  })
})
