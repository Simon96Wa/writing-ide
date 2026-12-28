import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { webcrypto } from 'node:crypto'
import userEvent from '@testing-library/user-event'
import { IDBFactory } from 'fake-indexeddb'
import { StrictMode, type ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { IndexedDbThreadRepository } from '../assistant-ui/indexeddb-thread-adapter'
import { assistantSettingsStore } from '../settings/store'
import { ACTIVE_TAB_KEY, EDITOR_SPLIT_KEY, OPEN_TABS_KEY } from '../types/layout'
import type { WorkspaceFileAccess } from '../utils/file-access'

// Keep App, ChatPanel, the runtime/provider, and IndexedDB persistence real.
// Only the unrelated editor/explorer and browser layout are replaced.
vi.mock('react-resizable-panels', () => ({
  Group: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  Panel: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  Separator: () => null,
  usePanelRef: () => ({ current: null }),
}))
vi.mock('../components/EditorPanel', () => ({ EditorPanel: ({ chatView, onCloseChat }: { chatView: ReactNode; onCloseChat: () => void }) =>
  chatView && <><button onClick={onCloseChat}>Close Chat</button>{chatView}</> }))
vi.mock('../components/ExplorerPanel', () => ({
  ExplorerPanel: () => null,
  getExplorerItemTooltipPath: (itemId: string) => itemId,
}))

const createWorkspaceFileAccess = () => ({
  restoreWorkspaces: vi.fn(async () => ({
    workspaces: [{
      directoryName: 'project',
      tree: {
        id: 'project',
        name: 'project',
        kind: 'directory' as const,
        children: [{ id: 'project/draft.md', name: 'draft.md', kind: 'file' as const }],
      },
    }],
  })),
  restoreWorkspace: vi.fn(async () => null),
  restoreFileEntries: vi.fn(async () => []),
  restoreFavorites: vi.fn(async () => []),
  readFile: vi.fn(async () => '# Frozen provider draft'),
  hasNode: vi.fn(() => true),
} as unknown as WorkspaceFileAccess)

describe('App chat loading with the real assistant-ui provider', () => {
  beforeEach(() => {
    localStorage.clear()
    assistantSettingsStore.reset()
    vi.stubGlobal('indexedDB', new IDBFactory())
    vi.stubGlobal('crypto', webcrypto)
    vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 503 })))
    Object.defineProperty(HTMLElement.prototype, 'scrollTo', {
      configurable: true,
      value: vi.fn(),
    })
  })

  afterEach(() => {
    cleanup()
    assistantSettingsStore.reset()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it.each([
    { apiKey: '', saved: false },
    { apiKey: 'test-key', saved: false },
    { apiKey: '', saved: true },
    { apiKey: 'test-key', saved: true },
  ])('settles the overview in Strict Mode (apiKey=$apiKey, saved=$saved)', async ({ apiKey, saved }) => {
    await assistantSettingsStore.hydrateFromStorage()
    assistantSettingsStore.replaceSettings({ apiKey: '', modelId: 'gemini-3.1-flash' })
    if (apiKey) await assistantSettingsStore.saveApiKey(apiKey, 'test unlock password')
    if (saved) {
      const repository = new IndexedDbThreadRepository()
      await repository.initializeThread('saved-session')
      await repository.updateThread('saved-session', (thread) => { thread.title = 'Saved local session' })
    }

    localStorage.setItem(EDITOR_SPLIT_KEY, JSON.stringify({ chatOpen: true }))
    render(<StrictMode><App sampleWorkspaceEnabled={false} /></StrictMode>)

    await waitFor(() => {
      expect(screen.queryByText('Loading chat sessions...')).not.toBeInTheDocument()
      expect(screen.getByText(saved ? 'Saved local session' : apiKey ? 'No chat threads yet. Start a new message to create one.' : 'Set up AI chat')).toBeInTheDocument()
    })
    // Availability checks may run, but reading local sessions must not send a chat request.
    expect(vi.mocked(fetch).mock.calls.some(([url]) => String(url).includes('/api/chat'))).toBe(false)
  })

  it('starts with Chat closed and shows setup only until an API key is added', async () => {
    const user = userEvent.setup()
    render(<App sampleWorkspaceEnabled={false} />)

    expect(screen.queryByTestId('chat-thread-overview')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Chat', hidden: true }))
    expect(await screen.findByText('Set up AI chat')).toBeInTheDocument()
    expect(screen.getByText(/Gemini API key to send messages/)).toBeInTheDocument()
    expect(screen.queryByText('No Gemini API key available.')).not.toBeInTheDocument()

    await assistantSettingsStore.saveApiKey('test-key', 'test unlock password')
    expect(await screen.findByText('No chat threads yet. Start a new message to create one.')).toBeInTheDocument()
    expect(screen.queryByText('Set up AI chat')).not.toBeInTheDocument()
  })

  it('guards a draft and completes a provider-owned stream after closing and reopening Chat', async () => {
    await assistantSettingsStore.saveApiKey('test-key', 'test unlock password')
    assistantSettingsStore.replaceSettings({ apiKey: '', modelId: 'gemini-3.1-flash' })
    let complete!: () => void
    const encoder = new TextEncoder()
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      if (!String(input).includes('/api/chat')) return new Response(null, { status: 503 })
      return new Response(new ReadableStream({
        start(controller) {
          controller.enqueue(encoder.encode('data: {"type":"start","messageId":"assistant-first"}\n\n'))
          controller.enqueue(encoder.encode('data: {"type":"text-start","id":"text-first"}\n\n'))
          complete = () => {
            controller.enqueue(encoder.encode('data: {"type":"text-delta","id":"text-first","delta":"Ready."}\n\n'))
            controller.enqueue(encoder.encode('data: {"type":"text-end","id":"text-first"}\n\n'))
            controller.enqueue(encoder.encode('data: {"type":"finish","finishReason":"stop"}\n\n'))
            controller.close()
          }
        },
      }), { headers: { 'content-type': 'text/event-stream' } })
    })
    vi.stubGlobal('fetch', fetchMock)
    const connectivityCapabilities = {
      getState: () => ({
        browserOnline: true,
        serverReachable: true,
        isOffline: false,
        isAvailable: true,
        unavailableMessage: null,
        showReconnectedNotice: false,
      }),
      subscribe: () => () => {},
      start: vi.fn(),
      stop: vi.fn(),
      checkServer: vi.fn(async () => {}),
      dismissReconnectedNotice: vi.fn(),
    }
    const user = userEvent.setup()
    const repository = new IndexedDbThreadRepository()
    const workspaceFileAccess = createWorkspaceFileAccess()
    localStorage.setItem(OPEN_TABS_KEY, JSON.stringify([
      { id: 'project/draft.md', name: 'draft.md', isPinned: true },
    ]))
    localStorage.setItem(ACTIVE_TAB_KEY, 'project/draft.md')

    localStorage.setItem(EDITOR_SPLIT_KEY, JSON.stringify({ chatOpen: true }))
    render(
      <App
        connectivityCapabilities={connectivityCapabilities}
        workspaceFileAccess={workspaceFileAccess}
      />,
    )

    await screen.findByText('No chat threads yet. Start a new message to create one.')
    await waitFor(() => expect(workspaceFileAccess.readFile).toHaveBeenCalledWith('project/draft.md'))
    const newThread = document.querySelector<HTMLButtonElement>('button[aria-label="New Chat"]')
    expect(newThread).not.toBeNull()
    await user.click(newThread!)
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('/api/chat'))).toBe(false)
    expect(await screen.findByText('draft.md')).toBeInTheDocument()

    const input = document.querySelector<HTMLTextAreaElement>('#chat-input')
    expect(input).not.toBeNull()
    await user.type(input!, 'Start a provider-owned chat.')
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    await user.click(screen.getByText('Close Chat'))
    expect(confirm).toHaveBeenCalledOnce()
    expect(input).toHaveValue('Start a provider-owned chat.')
    const send = document.querySelector<HTMLButtonElement>('button[aria-label="Send"]')
    expect(send).not.toBeNull()
    await user.click(send!)

    await waitFor(() => expect(complete).toBeDefined())
    await user.click(screen.getByText('Close Chat'))
    expect(document.querySelector('#chat-input')).toBeNull()
    expect(confirm).toHaveBeenCalledOnce()
    await user.click(screen.getByRole('button', { name: 'Chat', hidden: true }))
    await screen.findByTestId('chat-thread-overview')
    await waitFor(() => expect(document.querySelector('.chat-thread-tile-main')).toBeTruthy())
    await user.click(document.querySelector<HTMLButtonElement>('.chat-thread-tile-main')!)
    complete()
    expect(await screen.findByText('Ready.')).toBeInTheDocument()
    expect(await screen.findByLabelText('Attached source draft.md')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Remove draft.md attachment' })).not.toBeInTheDocument()

    await waitFor(async () => {
      const threads = await repository.listThreads()
      expect(threads).toHaveLength(1)
      const messages = await repository.loadEntries(threads[0]!.remoteId)
      expect(JSON.stringify(messages)).toContain('Start a provider-owned chat.')
      expect(JSON.stringify(messages)).toContain('# Frozen provider draft')
      expect(JSON.stringify(messages)).toContain('data-writingi-attachment')
      expect(fetchMock.mock.calls.filter(([url]) => String(url).includes('/api/chat'))).toHaveLength(1)
    })
  }, 20000)

  // This composition risk spans asynchronous Settings hydration, the real dialog,
  // catalog discovery, and the provider's send gate; store tests cannot observe it.
  it('keeps Gemini requests gated until the saved key is unlocked in Settings', async () => {
    vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 Chrome/136.0.0.0 Safari/537.36')
    await assistantSettingsStore.saveApiKey('saved-key', 'unlock password')
    assistantSettingsStore.reset()
    const fetchMock = vi.fn<typeof fetch>(async () => new Response(null, { status: 503 }))
    vi.stubGlobal('fetch', fetchMock)
    const connectivityCapabilities = {
      getState: () => ({ browserOnline: true, serverReachable: true, isOffline: false, isAvailable: true, unavailableMessage: null, showReconnectedNotice: false }),
      subscribe: () => () => {}, start: vi.fn(), stop: vi.fn(), checkServer: vi.fn(async () => {}), dismissReconnectedNotice: vi.fn(),
    }
    const user = userEvent.setup()
    render(<App connectivityCapabilities={connectivityCapabilities} />)
    await waitFor(() => expect(assistantSettingsStore.getState().status).toBe('locked'))
    expect(fetchMock).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Settings' }))
    const password = screen.getByLabelText('Unlock password')
    await user.type(password, 'incorrect password')
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Unlock' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not unlock key. Check password or saved data.')
    expect(fetchMock).not.toHaveBeenCalled()
    await user.clear(password)
    await user.type(password, 'unlock password')
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Unlock' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(JSON.parse(fetchMock.mock.calls[0]![1]!.body as string).settings.apiKey).toBe('saved-key')
  })

  it('uses provider-backed controls for offline persisted thread lifecycle without touching legacy records', async () => {
    const repository = new IndexedDbThreadRepository()
    const legacyThreads = JSON.stringify([{ id: 'legacy', messages: ['untouched'] }])
    localStorage.setItem('ai-writing-ide:chat-threads', legacyThreads)
    localStorage.setItem('ai-writing-ide:active-chat-thread-id', 'legacy')
    await repository.initializeThread('first-session')
    await repository.updateThread('first-session', (thread) => { thread.title = 'First local session' })
    await repository.initializeThread('second-session')
    await repository.updateThread('second-session', (thread) => { thread.title = 'Second local session' })
    await repository.initializeThread('archived-session')
    await repository.updateThread('archived-session', (thread) => {
      thread.title = 'Archived local session'
      thread.status = 'archived'
    })
    const user = userEvent.setup()

    localStorage.setItem(EDITOR_SPLIT_KEY, JSON.stringify({ chatOpen: true }))
    render(<App sampleWorkspaceEnabled={false} />)

    const first = (await screen.findByText('First local session')).closest('button')
    const second = screen.getByText('Second local session').closest('button')
    expect(first).not.toBeNull()
    expect(second).not.toBeNull()
    if (!first || !second) throw new Error('Expected thread triggers.')
    expect(first).toHaveAttribute('data-radix-collection-item')
    expect(second).toHaveAttribute('data-radix-collection-item')
    const [firstInList, secondInList] = Array.from(document.querySelectorAll<HTMLButtonElement>(
      '.chat-thread-tile-main[data-radix-collection-item]',
    ))
    firstInList!.focus()
    fireEvent.keyDown(firstInList!, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(secondInList)
    fireEvent.keyDown(secondInList!, { key: 'ArrowUp' })
    expect(document.activeElement).toBe(firstInList)
    await user.click(first)
    await waitFor(() => {
      expect(screen.getByTestId('chat-thread-detail-header')).toHaveTextContent('First local session')
    })

    const back = document.querySelector<HTMLButtonElement>('button[aria-label="Back"]')
    expect(back).not.toBeNull()
    await user.click(back!)
    await screen.findByTestId('chat-thread-overview')

    const rename = document.querySelector<HTMLButtonElement>('button[aria-label="Rename Second local session"]')
    expect(rename).not.toBeNull()
    await user.click(rename!)
    const renameInput = screen.getByDisplayValue('Second local session')
    await user.clear(renameInput)
    await user.type(renameInput, 'Renamed local session')
    await user.click(screen.getByText('Save'))
    await waitFor(async () => {
      expect((await repository.getThread('second-session'))?.title).toBe('Renamed local session')
    })

    const footer = screen.getByTestId('chat-composer-footer')
    Object.defineProperty(footer, 'getBoundingClientRect', {
      configurable: true,
      value: () => new DOMRect(0, 0, 340, 80),
    })
    window.dispatchEvent(new Event('resize'))
    await waitFor(() => expect(footer).toHaveAttribute('data-layout', 'compact'))
    const overflow = document.querySelector<HTMLButtonElement>('button[aria-label="Thread actions for Renamed local session"]')
    expect(overflow).not.toBeNull()
    fireEvent.keyDown(overflow!, { key: 'ArrowRight' })
    expect(overflow).toHaveAttribute('aria-expanded', 'true')
    const archiveMenuItem = await waitFor(() => {
      const item = document.querySelector<HTMLElement>('[role="menuitem"][aria-label="Archive Renamed local session"]')
      expect(item).not.toBeNull()
      return item!
    })
    fireEvent.click(archiveMenuItem)
    const archivedToggle = await screen.findByText('Archived')
    await user.click(archivedToggle.closest('button')!)
    expect(await screen.findByText('Archived local session')).toBeInTheDocument()
    expect(await screen.findByText('Renamed local session')).toBeInTheDocument()

    Object.defineProperty(footer, 'getBoundingClientRect', {
      configurable: true,
      value: () => new DOMRect(0, 0, 720, 80),
    })
    window.dispatchEvent(new Event('resize'))
    await waitFor(() => expect(footer).toHaveAttribute('data-layout', 'default'))

    const restore = document.querySelector<HTMLButtonElement>('button[aria-label="Restore Archived local session"]')
    expect(restore).not.toBeNull()
    await user.click(restore!)
    await waitFor(async () => {
      expect((await repository.getThread('archived-session'))?.status).toBe('regular')
    })

    const requestDelete = document.querySelector<HTMLButtonElement>('button[aria-label="Delete Renamed local session"]')
    expect(requestDelete).not.toBeNull()
    await user.click(requestDelete!)
    const deleteButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('button')).filter((button) => (
      button.textContent?.trim() === 'Delete' && !button.hidden
    ))
    expect(deleteButtons).toHaveLength(1)
    await user.click(deleteButtons[0]!)
    await waitFor(async () => {
      expect(await repository.getThread('second-session')).toBeNull()
    })

    expect(localStorage.getItem('ai-writing-ide:chat-threads')).toBe(legacyThreads)
    expect(localStorage.getItem('ai-writing-ide:active-chat-thread-id')).toBe('legacy')
    expect(vi.mocked(fetch).mock.calls.some(([url]) => String(url).includes('/api/chat'))).toBe(false)
  })
})
