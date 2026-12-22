import { act, render, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { UIMessage } from 'ai'
import App from '../App'
import { suggestionStore } from '../suggestions/store'
import { assistantSettingsStore } from '../settings/store'
import type { WorkspaceFileAccess } from '../utils/file-access'
import {
  REWRITE_SUGGESTIONS_DATA_PART_TYPE,
  REWRITE_SUGGESTIONS_SCHEMA,
} from '../suggestions/structured'
import { WRITINGI_ATTACHMENT_DATA_PART_TYPE } from '../utils/chat-attachments'

const { useIdeChatRuntimeMock, chatPanelMock, assistantRuntimeBoundaryMock } = vi.hoisted(() => ({
  useIdeChatRuntimeMock: vi.fn(),
  chatPanelMock: vi.fn(() => <div data-testid="panel-chat" />),
  assistantRuntimeBoundaryMock: vi.fn(),
}))

vi.mock('react-resizable-panels', () => ({
  Group: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  Panel: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  Separator: () => null,
  usePanelRef: () => ({ current: null }),
}))

vi.mock('../assistant-ui/chat-runtime', () => ({
  AssistantRuntimeBoundary: ({
    children,
    onStateChange,
  }: {
    children: ReactNode
    onStateChange?: (state: { isThreadListLoading: boolean; isThreadLoading: boolean; isThreadRunning: boolean }) => void
  }) => {
    assistantRuntimeBoundaryMock(onStateChange)
    return children
  },
  useIdeChatRuntime: useIdeChatRuntimeMock,
}))

vi.mock('../components/MenuBar', () => ({
  MenuBar: () => <div data-testid="menu-bar" />,
}))

vi.mock('../components/ExplorerPanel', () => ({
  ExplorerPanel: () => <div data-testid="panel-explorer" />,
}))

vi.mock('../components/EditorPanel', () => ({
  EditorPanel: () => <div data-testid="panel-editor" />,
}))

vi.mock('../components/ChatPanel', () => ({
  ChatPanel: chatPanelMock,
}))

vi.mock('../components/AssistantSettingsDialog', () => ({
  AssistantSettingsDialog: () => null,
}))

const buildMessage = (id: string, role: UIMessage['role'], text: string): UIMessage => ({
  id,
  role,
  parts: [{ type: 'text', text }],
})

const buildSuggestionMessage = (
  id: string,
  textToReplace: string,
  textReplacement: string,
): UIMessage => ({
  id,
  role: 'assistant',
  parts: [
    {
      type: REWRITE_SUGGESTIONS_DATA_PART_TYPE,
      data: {
        schema: REWRITE_SUGGESTIONS_SCHEMA,
        status: 'final',
        reasoning: 'A rewrite suggestion.',
        suggestions: [{
          textBefore: 'Before ',
          textToReplace,
          textAfter: ' after',
          textReplacement,
          reason: 'Improves clarity.',
        }],
      },
    },
  ],
})

const buildUserMessage = (id: string, documentId: string, documentName: string): UIMessage => ({
  id,
  role: 'user',
  parts: [
    {
      type: WRITINGI_ATTACHMENT_DATA_PART_TYPE,
      data: {
        version: 1,
        id: `attachment-${id}`,
        source: {
          kind: 'active-document',
          documentId,
          documentKind: 'text',
        },
        label: documentName,
        text: `Frozen ${documentName}`,
      },
    },
    { type: 'text', text: '/edit Improve this.' },
  ],
})

const workspaceFileAccess: WorkspaceFileAccess = {
  pickWorkspace: vi.fn(async () => {
    throw new Error('Not used in this test.')
  }),
  restoreWorkspace: vi.fn(async () => null),
  buildTree: vi.fn(async () => {
    throw new Error('Not used in this test.')
  }),
  readFile: vi.fn(async () => {
    throw new Error('Not used in this test.')
  }),
  writeFile: vi.fn(async () => undefined),
  createFile: vi.fn(async () => {
    throw new Error('Not used in this test.')
  }),
  createFolder: vi.fn(async () => {
    throw new Error('Not used in this test.')
  }),
  renameFile: vi.fn(async () => {
    throw new Error('Not used in this test.')
  }),
  renameFolder: vi.fn(async () => {
    throw new Error('Not used in this test.')
  }),
  moveFile: vi.fn(async () => {
    throw new Error('Not used in this test.')
  }),
  moveFolder: vi.fn(async () => {
    throw new Error('Not used in this test.')
  }),
  deleteFile: vi.fn(async () => {
    throw new Error('Not used in this test.')
  }),
  deleteFolder: vi.fn(async () => {
    throw new Error('Not used in this test.')
  }),
  hasNode: vi.fn(() => false),
}

describe('App chat persistence seam', () => {
  beforeEach(() => {
    localStorage.clear()
    suggestionStore.reset()
    assistantSettingsStore.reset()
    useIdeChatRuntimeMock.mockReset()
    chatPanelMock.mockClear()
    assistantRuntimeBoundaryMock.mockClear()
  })

  afterEach(() => {
    vi.restoreAllMocks()
    suggestionStore.reset()
    assistantSettingsStore.reset()
  })

  const runtimeResult = (messages: UIMessage[] = []) => ({
    messages,
    reloadThreadList: vi.fn(async () => undefined),
    runtimeHost: {},
  })

  it('does not read or rewrite legacy localStorage thread records', () => {
    const legacyThreadsKey = 'ai-writing-ide:chat-threads'
    const legacyActiveThreadKey = 'ai-writing-ide:active-chat-thread-id'
    const storedMessages = [buildMessage('assistant-stored', 'assistant', 'Saved reply')]
    const streamingMessages = [buildMessage('assistant-streaming', 'assistant', 'Streaming reply')]

    localStorage.setItem(
      legacyThreadsKey,
      JSON.stringify([
        {
          id: 'thread-1',
          title: 'Existing thread',
          createdAt: '2026-05-20T10:00:00.000Z',
          updatedAt: '2026-05-20T10:00:00.000Z',
          messages: storedMessages,
          activeDocumentId: null,
          activeDocumentName: null,
        },
      ]),
    )
    localStorage.setItem(legacyActiveThreadKey, 'thread-1')

    const getItem = vi.spyOn(Storage.prototype, 'getItem')
    const setItem = vi.spyOn(Storage.prototype, 'setItem')
    const removeItem = vi.spyOn(Storage.prototype, 'removeItem')

    useIdeChatRuntimeMock.mockReturnValue(runtimeResult(streamingMessages))

    render(<App workspaceFileAccess={workspaceFileAccess} />)

    expect(getItem).not.toHaveBeenCalledWith(legacyThreadsKey)
    expect(getItem).not.toHaveBeenCalledWith(legacyActiveThreadKey)
    expect(setItem).not.toHaveBeenCalledWith(legacyThreadsKey, expect.any(String))
    expect(setItem).not.toHaveBeenCalledWith(legacyActiveThreadKey, expect.any(String))
    expect(removeItem).not.toHaveBeenCalledWith(legacyThreadsKey)
    expect(removeItem).not.toHaveBeenCalledWith(legacyActiveThreadKey)

    getItem.mockRestore()
    setItem.mockRestore()
    removeItem.mockRestore()
    expect(
      JSON.parse(localStorage.getItem(legacyThreadsKey) ?? '[]')[0]?.messages,
    ).toEqual(storedMessages)
    expect(localStorage.getItem(legacyActiveThreadKey)).toBe('thread-1')
  })

  it('keeps a settled overview visible during a background thread-list refresh', async () => {
    useIdeChatRuntimeMock.mockReturnValue(runtimeResult())

    render(<App workspaceFileAccess={workspaceFileAccess} />)

    const emitRuntimeState = (state: { isThreadListLoading: boolean; isThreadLoading: boolean; isThreadRunning: boolean }) => {
      const callback = assistantRuntimeBoundaryMock.mock.calls.at(-1)?.[0] as ((nextState: typeof state) => void) | undefined
      expect(callback).toBeTypeOf('function')
      act(() => callback?.(state))
    }

    emitRuntimeState({ isThreadListLoading: false, isThreadLoading: false, isThreadRunning: false })

    await waitFor(() => {
      const props = (chatPanelMock.mock.calls.at(-1) as [Record<string, unknown>] | undefined)?.[0]
      expect(props?.isOverviewLoading).toBe(false)
    })

    emitRuntimeState({ isThreadListLoading: true, isThreadLoading: false, isThreadRunning: false })

    const props = (chatPanelMock.mock.calls.at(-1) as [Record<string, unknown>] | undefined)?.[0]
    expect(props?.isOverviewLoading).toBe(false)
  })

  it('returns to the overview when the chat panel is reopened', async () => {
    useIdeChatRuntimeMock.mockReturnValue(runtimeResult())

    render(<App workspaceFileAccess={workspaceFileAccess} />)

    act(() => {
      const options = useIdeChatRuntimeMock.mock.calls.at(-1)?.[0] as {
        onThreadIdChange?: (threadId: string | undefined) => void
      } | undefined
      options?.onThreadIdChange?.('thread-a')
    })

    await waitFor(() => {
      const props = (chatPanelMock.mock.calls.at(-1) as [Record<string, unknown>] | undefined)?.[0]
      expect(props?.mode).toBe('thread')
    })

    act(() => {
      const props = (chatPanelMock.mock.calls.at(-1) as [Record<string, unknown>] | undefined)?.[0]
      ;(props?.onToggleCollapse as (() => void) | undefined)?.()
    })
    act(() => {
      const props = (chatPanelMock.mock.calls.at(-1) as [Record<string, unknown>] | undefined)?.[0]
      ;(props?.onToggleCollapse as (() => void) | undefined)?.()
    })

    await waitFor(() => {
      const props = (chatPanelMock.mock.calls.at(-1) as [Record<string, unknown>] | undefined)?.[0]
      expect(props?.mode).toBe('overview')
    })
  })

  it('retains the latest chat suggestion batch for each Document when visible history changes', async () => {
    const sharedMessages = [
      buildUserMessage('user-root', 'drafts/root.md', 'root.md'),
      buildSuggestionMessage('assistant-root', 'Root', 'Shared root'),
    ]
    const originalBranch = [
      ...sharedMessages,
      buildUserMessage('user-original', 'drafts/original.md', 'original.md'),
      buildSuggestionMessage('assistant-original', 'Original', 'Original rewrite'),
    ]
    const alternateBranch = [
      ...sharedMessages,
      buildUserMessage('user-alternate', 'drafts/alternate.md', 'alternate.md'),
      buildSuggestionMessage('assistant-alternate', 'Alternate', 'Alternate rewrite'),
    ]
    let visibleMessages = originalBranch
    useIdeChatRuntimeMock.mockImplementation(() => runtimeResult(visibleMessages))

    const { rerender } = render(<App workspaceFileAccess={workspaceFileAccess} />)

    act(() => {
      const options = useIdeChatRuntimeMock.mock.calls.at(-1)?.[0] as {
        onThreadIdChange?: (threadId: string | undefined) => void
      } | undefined
      options?.onThreadIdChange?.('thread-1')
    })

    await waitFor(() => {
      const props = (chatPanelMock.mock.calls.at(-1) as unknown as [Record<string, unknown>] | undefined)?.[0]
      expect(props?.mode).toBe('thread')
    })

    await waitFor(() => {
      expect(suggestionStore.getState()).toMatchObject({
        activeSourceMessageId: 'assistant-original',
        staleSourceMessageIds: ['assistant-root'],
        activeBatchDocumentId: 'drafts/original.md',
      })
    })

    visibleMessages = alternateBranch
    rerender(<App workspaceFileAccess={workspaceFileAccess} />)

    await waitFor(() => {
      expect(suggestionStore.getState()).toMatchObject({
        activeSourceMessageId: 'assistant-alternate',
        staleSourceMessageIds: ['assistant-root'],
        activeBatchDocumentId: 'drafts/alternate.md',
      })
      expect(suggestionStore.getState().suggestions).toEqual(expect.arrayContaining([
        expect.objectContaining({
          sourceMessageId: 'assistant-root',
          textToReplace: 'Root',
          textReplacement: 'Shared root',
        }),
        expect.objectContaining({
          sourceMessageId: 'assistant-alternate',
          textToReplace: 'Alternate',
          textReplacement: 'Alternate rewrite',
        }),
      ]))
    })

    visibleMessages = [
      buildUserMessage('user-chat', 'drafts/chat.md', 'chat.md'),
      buildMessage('assistant-chat', 'assistant', 'A normal chat response.'),
    ]
    rerender(<App workspaceFileAccess={workspaceFileAccess} />)

    await waitFor(() => {
      expect(suggestionStore.getState()).toMatchObject({
        suggestions: [],
        activeSourceMessageId: null,
        staleSourceMessageIds: [],
        activeBatchDocumentId: null,
        activeBatchDocumentName: null,
      })
    })
  })
})
