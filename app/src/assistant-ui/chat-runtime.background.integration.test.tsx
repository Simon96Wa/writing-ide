import { act, render, screen, waitFor, within } from '@testing-library/react'
import {
  ComposerPrimitive,
  ThreadListItemPrimitive,
  ThreadListPrimitive,
  ThreadPrimitive,
  useAuiState,
  type RemoteThreadListAdapter,
} from '@assistant-ui/react'
import { StrictMode, useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import userEvent from '@testing-library/user-event'
import {
  AssistantRuntimeBoundary,
  type AssistantRuntimeState,
  useIdeChatRuntime,
} from './chat-runtime'
import { createIndexedDbThreadAdapter } from './indexeddb-thread-adapter'
import { InMemoryThreadRepository } from './test-utils/in-memory-thread-repository'
import { ChatPanel } from '../components/ChatPanel'
import type { WritingiAttachmentSnapshot } from '../utils/chat-attachments'
import { handleChatRequest } from '../../server/chat-server'
import * as provider from '../../server/provider'
import { createFakeLanguageModel } from '../../server/fake-language-model'

const encoder = new TextEncoder()

const CancellationState = () => {
  const messageCount = useAuiState((state) => state.thread.messages.length)
  const composerText = useAuiState((state) => state.composer.text)

  return <output data-testid="cancellation-state">{`${messageCount}:${composerText}`}</output>
}

const ActiveThreadState = () => {
  const threadId = useAuiState((state) => state.threads.mainThreadId)
  const isRunning = useAuiState((state) => state.thread.isRunning)
  const messages = useAuiState((state) => state.thread.messages)

  return (
    <>
      <output data-testid="active-thread-id">{threadId}</output>
      <output data-testid="active-thread-running">{String(isRunning)}</output>
      <output data-testid="active-thread-messages">{JSON.stringify(messages)}</output>
    </>
  )
}

const ThreadListItemControl = () => {
  const remoteId = useAuiState((state) => state.threadListItem.remoteId)

  return (
    <ThreadListItemPrimitive.Root>
      <ThreadListItemPrimitive.Trigger aria-label={`Select thread ${remoteId}`}>
        Select thread
      </ThreadListItemPrimitive.Trigger>
    </ThreadListItemPrimitive.Root>
  )
}

const ThreadNavigation = () => (
  <>
    <ThreadListPrimitive.New>Create new thread</ThreadListPrimitive.New>
    <ThreadListPrimitive.Items components={{ ThreadListItem: ThreadListItemControl }} />
  </>
)

const ProviderChatControls = ({ includeState = false }: { includeState?: boolean }) => (
  <ThreadPrimitive.Root>
    <ThreadNavigation />
    <ComposerPrimitive.Root>
      <ComposerPrimitive.Input aria-label="Chat input" />
      <ComposerPrimitive.Send>Send</ComposerPrimitive.Send>
      <ComposerPrimitive.Cancel aria-label="Stop generating">Stop</ComposerPrimitive.Cancel>
    </ComposerPrimitive.Root>
    {includeState ? <ActiveThreadState /> : null}
  </ThreadPrimitive.Root>
)

const createThreadAdapter = (): RemoteThreadListAdapter => {
  const threads = new Map<string, {
    remoteId: string
    status: 'regular'
    title: string
  }>()

  return {
    list: async () => ({ threads: [...threads.values()] }),
    initialize: async (threadId) => {
      threads.set(threadId, { remoteId: threadId, status: 'regular', title: 'New chat' })
      return { remoteId: threadId, externalId: undefined }
    },
    fetch: async (threadId) => {
      const thread = threads.get(threadId)
      if (!thread) throw new Error(`Unknown thread ${threadId}`)
      return thread
    },
    rename: async () => undefined,
    archive: async () => undefined,
    unarchive: async () => undefined,
    delete: async () => undefined,
    generateTitle: async () => new ReadableStream() as never,
  }
}

describe('useIdeChatRuntime background threads', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    delete process.env.AI_WRITING_IDE_FAKE_GEMINI
  })

  it('places late PDF citations in their Markdown list items and restores their snapshot evidence offline', async () => {
    Object.defineProperty(HTMLElement.prototype, 'scrollTo', { configurable: true, value: vi.fn() })
    process.env.AI_WRITING_IDE_FAKE_GEMINI = '1'
    const snapshot: WritingiAttachmentSnapshot = {
      version: 1, id: 'pdf-attachment', label: 'paper.pdf', text: 'Original PDF\n evidence.\n\nOther evidence.',
      source: { kind: 'active-document', documentId: 'paper.pdf', documentKind: 'pdf' },
      pages: [{ pageNumber: 1, start: 0, end: 23 }, { pageNumber: 2, start: 25, end: 40 }],
    }
    const secondSnapshot: WritingiAttachmentSnapshot = {
      version: 1, id: 'second-pdf', label: 'second.pdf', text: 'Second document evidence.',
      source: { kind: 'explorer-document', documentId: 'second.pdf', documentKind: 'pdf' },
    }
    const passages = [
      { text: '## Findings\n\n1. **First:** The document describes a change.\n\n',
        citations: [{ sourceId: snapshot.id, excerpt: 'Original PDF evidence.' }] },
      { text: '2. **Second:** The document describes a change.',
        citations: [{ sourceId: snapshot.id, excerpt: 'Other evidence.' }] },
    ]
    vi.spyOn(provider, 'createAssistantModel').mockReturnValue(createFakeLanguageModel(JSON.stringify({ passages })))
    let releaseCitations!: () => void
    const citationsReady = new Promise<void>((resolve) => { releaseCitations = resolve })
    const onOpenSource = vi.fn()
    const fetchChat = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      await new Promise((resolve) => setTimeout(resolve, 20))
      const response = await handleChatRequest(new Request('http://localhost/api/chat', init))
      return new Response(response.body!.pipeThrough(new TransformStream({
        async transform(chunk, controller) {
          if (new TextDecoder().decode(chunk).includes('"type":"data-pdf-citations"')) await citationsReady
          controller.enqueue(chunk)
        },
      })), { headers: response.headers })
    })
    vi.stubGlobal('fetch', fetchChat)
    const repository = new InMemoryThreadRepository()
    await repository.initializeThread('citation-thread')
    const writes = vi.spyOn(repository, 'upsertEntry')
    const adapter = createIndexedDbThreadAdapter({ repository })
    const RuntimeProbe = ({ threadId, includeAttachment = true, includeSecond = false }: { threadId?: string, includeAttachment?: boolean, includeSecond?: boolean }) => {
      const [currentThreadId, setCurrentThreadId] = useState(threadId)
      const [assistantState, setAssistantState] = useState<AssistantRuntimeState>({ isThreadListLoading: true, isThreadLoading: true, isThreadRunning: false })
      const runtime = useIdeChatRuntime({ api: '/api/chat', threadAdapter: adapter, threadId: currentThreadId, onThreadIdChange: setCurrentThreadId })
      return <AssistantRuntimeBoundary runtime={runtime.runtimeHost} onStateChange={setAssistantState}>
        <output data-testid="citation-list-loading">{String(assistantState.isThreadListLoading)}</output>
        <output data-testid="citation-thread-loading">{String(assistantState.isThreadLoading)}</output>
        <ActiveThreadState />
        <ChatPanel mode={currentThreadId ? 'thread' : 'overview'} warning={null} staleSuggestionMessageIds={[]} composerFocusToken={0}
          isOverviewLoading={assistantState.isThreadListLoading} isThreadLoading={Boolean(currentThreadId && assistantState.isThreadLoading)}
          modelOptions={[]} selectedModelId="" onSelectModel={() => undefined}
          onOpenOverview={() => undefined} onFocusComposer={() => undefined}
          onOpenSource={onOpenSource} pendingAttachments={includeAttachment ? [{ status: 'ready', snapshot }] : includeSecond ? [{ status: 'ready', snapshot: secondSnapshot }] : []} />
      </AssistantRuntimeBoundary>
    }
    const user = userEvent.setup()
    const { unmount } = render(<RuntimeProbe threadId="citation-thread" />)
    await waitFor(() => expect(screen.getByTestId('citation-list-loading')).toHaveTextContent('false'))
    await waitFor(() => expect(screen.getByTestId('citation-thread-loading')).toHaveTextContent('false'))
    await screen.findByText('paper.pdf')
    await user.type(screen.getByRole('textbox', { name: /chat input/i }), 'Explain the PDF')
    await user.click(screen.getByRole('button', { name: 'Send' }))
    await screen.findByText('First:')
    expect(screen.queryByRole('button', { name: 'Source 1' })).not.toBeInTheDocument()
    await act(async () => releaseCitations())
    expect((await screen.findByRole('button', { name: 'Source 2' })).closest('li'))
      .toHaveTextContent('Second: The document describes a change.')
    const marker = screen.getByRole('button', { name: 'Source 1' })
    expect(marker.closest('li')).toHaveTextContent('First: The document describes a change.')
    await act(async () => marker.focus())
    expect(within(await screen.findByRole('tooltip')).getByText('Original PDF evidence.')).toBeInTheDocument()
    await user.click(marker)
    expect(onOpenSource).toHaveBeenCalledWith(snapshot.source, { excerpt: 'Original PDF\n evidence.', pageNumber: 1 })
    await user.click(screen.getByRole('button', { name: 'Copy answer' }))
    expect(await navigator.clipboard.readText()).toBe(passages.map((passage) => passage.text).join(''))
    expect(JSON.stringify(fetchChat.mock.calls)).toContain('pdf-attachment')
    await waitFor(() => expect(screen.getByTestId('active-thread-running')).toHaveTextContent('false'))
    await waitFor(() => expect(writes).toHaveBeenCalled())
    await waitFor(async () => {
      const threads = await repository.listThreads()
      expect(threads.length).toBeGreaterThan(0)
      const entries = (await Promise.all(threads.map((thread) => repository.loadEntries(thread.remoteId)))).flat()
      expect(JSON.stringify(entries)).toContain('pdf-citations')
      expect(JSON.stringify(entries)).toContain('Other evidence.')
    })
    const threads = await repository.listThreads()
    const thread = (await Promise.all(threads.map(async (candidate) => ({ candidate, entries: await repository.loadEntries(candidate.remoteId) }))))
      .find(({ entries }) => JSON.stringify(entries).includes('pdf-citations'))!.candidate
    unmount()
    fetchChat.mockClear()
    const reopened = render(<RuntimeProbe threadId={thread!.remoteId} includeAttachment={false} />)
    const restored = await screen.findByRole('button', { name: 'Source 1' })
    await act(async () => restored.focus())
    expect(within(await screen.findByRole('tooltip')).getByText('Original PDF evidence.')).toBeInTheDocument()
    expect(fetchChat).not.toHaveBeenCalled()
    await user.type(screen.getByRole('textbox', { name: /chat input/i }), 'Explain the evidence again')
    await user.click(screen.getByRole('button', { name: 'Send' }))
    await waitFor(() => expect(fetchChat).toHaveBeenCalledTimes(1))
    const sent = JSON.parse(String(fetchChat.mock.calls[0][1]?.body))
    expect(sent.messages.at(-1).parts.some((part: { type: string }) => part.type === 'data-writingi-attachment')).toBe(false)
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'Source 1' })).toHaveLength(2))
    await waitFor(() => expect(screen.getByTestId('active-thread-running')).toHaveTextContent('false'))
    reopened.rerender(<RuntimeProbe threadId={thread!.remoteId} includeAttachment={false} includeSecond />)
    await screen.findByText('second.pdf')
    vi.mocked(provider.createAssistantModel).mockReturnValueOnce(createFakeLanguageModel(JSON.stringify({ passages: [{
      text: 'Both PDFs provide evidence.', citations: [
        { sourceId: snapshot.id, excerpt: 'Original PDF evidence.' },
        { sourceId: secondSnapshot.id, excerpt: secondSnapshot.text },
      ],
    }] })))
    await user.type(screen.getByRole('textbox', { name: /chat input/i }), 'Compare both PDFs')
    await user.click(screen.getByRole('button', { name: 'Send' }))
    await waitFor(() => expect(fetchChat).toHaveBeenCalledTimes(2))
    await screen.findByText('Both PDFs provide evidence.')
    await waitFor(() => expect(screen.getByTestId('active-thread-running')).toHaveTextContent('false'))
    const comparison = screen.getAllByTestId('chat-message-assistant').at(-1)!
    const secondMarker = within(comparison).getByRole('button', { name: 'Source 2' })
    await act(async () => secondMarker.focus())
    expect(within(await screen.findByRole('tooltip')).getByText(secondSnapshot.text)).toBeInTheDocument()
    reopened.rerender(<RuntimeProbe threadId={thread!.remoteId} includeAttachment={false} />)
    const answers = screen.getAllByTestId('chat-message-assistant')
    await user.hover(answers.at(-1)!)
    await user.click(within(answers.at(-1)!).getByRole('button', { name: 'Regenerate response' }))
    await waitFor(() => expect(fetchChat).toHaveBeenCalledTimes(3))
    await waitFor(() => expect(screen.getByTestId('active-thread-running')).toHaveTextContent('false'))
    expect(screen.getByRole('group', { name: 'Message branches' })).toHaveTextContent('2 of 2')
    await user.click(screen.getByRole('button', { name: 'Previous message branch' }))
    expect(screen.getAllByRole('button', { name: 'Source 1' })).toHaveLength(3)

    const originalUserMessage = screen.getAllByTestId('chat-message-user')[0]
    await user.hover(originalUserMessage)
    await user.click(within(originalUserMessage).getByRole('button', { name: 'Edit message' }))
    const edit = await screen.findByRole('textbox', { name: 'Edit chat message' })
    await user.clear(edit)
    await user.type(edit, 'A revised question about the PDF')
    vi.mocked(provider.createAssistantModel).mockReturnValueOnce(createFakeLanguageModel(JSON.stringify({ passages: [{
      text: 'Evidence from both branches.', citations: [
        { sourceId: snapshot.id, excerpt: 'Original PDF evidence.' },
        { sourceId: secondSnapshot.id, excerpt: secondSnapshot.text },
      ],
    }] })))
    await user.click(screen.getByRole('button', { name: 'Save and resend' }))
    await waitFor(() => expect(fetchChat).toHaveBeenCalledTimes(4))
    const edited = JSON.parse(String(fetchChat.mock.calls[3][1]?.body))
    expect(edited.messages).toHaveLength(1)
    expect(JSON.stringify(edited.messages)).toContain(snapshot.id)
    expect(JSON.stringify(edited.messages)).not.toContain(secondSnapshot.id)
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'Source 1' })).toHaveLength(1))
    expect(await screen.findByText('Unverified source', { exact: false })).toBeInTheDocument()
  }, 30000)

  it('opens a new Thread from overview and waits for a cancelled response before sending another selection', async () => {
    Object.defineProperty(HTMLElement.prototype, 'scrollTo', { configurable: true, value: vi.fn() })
    const user = userEvent.setup()
    const abortedRequests: number[] = []
    let requestCount = 0
    vi.stubGlobal('fetch', vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
      const requestNumber = ++requestCount
      return Promise.resolve(new Response(new ReadableStream({
        start(controller) {
          init?.signal?.addEventListener('abort', () => {
            abortedRequests.push(requestNumber)
            try { controller.close() } catch { /* The reader may already be closed. */ }
          }, { once: true })
          controller.enqueue(encoder.encode(`data: {"type":"start","messageId":"assistant-${requestNumber}"}\n\n`))
          if (requestNumber === 2) {
            controller.enqueue(encoder.encode('data: {"type":"text-start","id":"answer-2"}\n\n'))
            controller.enqueue(encoder.encode('data: {"type":"text-delta","id":"answer-2","delta":"Second analysis."}\n\n'))
            controller.enqueue(encoder.encode('data: {"type":"text-end","id":"answer-2"}\n\n'))
            controller.enqueue(encoder.encode('data: {"type":"finish","finishReason":"stop"}\n\n'))
            controller.close()
          }
        },
      }), { headers: { 'content-type': 'text/event-stream' } }))
    }))
    const repository = new InMemoryThreadRepository()
    const snapshot = (id: string, text: string): WritingiAttachmentSnapshot => ({
      version: 1, id, source: { kind: 'editor-selection', documentId: 'draft.md', documentKind: 'text' },
      label: 'Selection from draft.md', text,
    })
    const RuntimeProbe = () => {
      const [threadId, setThreadId] = useState<string | undefined>()
      const [selection, setSelection] = useState<WritingiAttachmentSnapshot | null>(null)
      const [assistantState, setAssistantState] = useState<AssistantRuntimeState>({
        isThreadListLoading: true, isThreadLoading: true, isThreadRunning: false,
      })
      const [adapter] = useState(() => createIndexedDbThreadAdapter({ repository }))
      const runtime = useIdeChatRuntime({ api: '/api/chat', threadAdapter: adapter, threadId, onThreadIdChange: setThreadId })
      return <AssistantRuntimeBoundary runtime={runtime.runtimeHost} onStateChange={setAssistantState}>
        <button type="button" onClick={() => setSelection(snapshot('first-selection', 'First passage.'))}>Send first selection</button>
        <button type="button" onClick={() => setSelection(snapshot('second-selection', 'Second passage.'))}>Send second selection</button>
        <output data-testid="selection-mode">{threadId ? 'thread' : 'overview'}</output>
        <output data-testid="selection-list-loading">{String(assistantState.isThreadListLoading)}</output>
        <ChatPanel
          mode={threadId ? 'thread' : 'overview'}
          isOverviewLoading={assistantState.isThreadListLoading}
          isThreadLoading={Boolean(threadId && assistantState.isThreadLoading)}
          warning={null}
          staleSuggestionMessageIds={[]}
          composerFocusToken={0}
          modelOptions={[]}
          selectedModelId="test-model"
          onSelectModel={() => undefined}
          onOpenOverview={() => setThreadId(undefined)}
          onFocusComposer={() => undefined}
          immediateSelection={selection}
          onImmediateSelectionHandled={() => setSelection(null)}
        />
      </AssistantRuntimeBoundary>
    }
    const { unmount } = render(<RuntimeProbe />)
    await waitFor(() => {
      expect(screen.getByTestId('selection-mode')).toHaveTextContent('overview')
      expect(screen.getByTestId('selection-list-loading')).toHaveTextContent('false')
    })
    await user.type(screen.getByRole('textbox', { name: /chat input/i }), 'Unsent draft')
    await user.click(screen.getByRole('button', { name: 'Send first selection' }))
    await waitFor(() => {
      expect(screen.getByTestId('selection-mode')).toHaveTextContent('thread')
      expect(requestCount).toBe(1)
    })
    expect(screen.getByRole('textbox', { name: /chat input/i })).toHaveValue('Unsent draft')
    await user.click(screen.getByRole('button', { name: 'Send second selection' }))
    await waitFor(() => {
      expect(abortedRequests).toEqual([1])
      expect(requestCount).toBe(2)
      expect(screen.getByText('Second analysis.')).toBeInTheDocument()
    })
    expect(screen.getAllByText('Briefly explain and analyze this passage.')).toHaveLength(1)
    const [thread] = await repository.listThreads()
    expect(thread).toBeDefined()
    await waitFor(async () => {
      const entries = await repository.loadEntries(thread!.remoteId)
      expect(JSON.stringify(entries)).toContain('First passage.')
      expect(JSON.stringify(entries)).toContain('Second passage.')
      const secondTurn = entries.find((entry) => JSON.stringify(entry.message).includes('Second passage.'))
      expect(secondTurn).toBeDefined()
      expect(JSON.stringify(secondTurn?.message)).not.toContain('Briefly explain and analyze this passage.')
    })
    unmount()
  })

  it.each([false, true])('reports the settled list through the provider-backed state bridge (StrictMode=%s)', async (strict) => {
    const RuntimeProbe = () => {
      const [assistantState, setAssistantState] = useState<AssistantRuntimeState>({
        isThreadListLoading: true,
        isThreadLoading: true,
        isThreadRunning: false,
      })
      const [adapter] = useState(() => createIndexedDbThreadAdapter({
        repository: new InMemoryThreadRepository(),
      }))
      const runtime = useIdeChatRuntime({ api: '/api/chat', threadAdapter: adapter })
      return (
        <AssistantRuntimeBoundary runtime={runtime.runtimeHost} onStateChange={setAssistantState}>
          <output data-testid="thread-list-progress">{String(assistantState.isThreadListLoading)}</output>
        </AssistantRuntimeBoundary>
      )
    }

    render(strict ? <StrictMode><RuntimeProbe /></StrictMode> : <RuntimeProbe />)

    await waitFor(() => {
      expect(screen.getByTestId('thread-list-progress')).toHaveTextContent('false')
    })
  })

  it('sends the first message when the runtime already owns a pristine new thread', async () => {
    const user = userEvent.setup()
    vi.stubGlobal('fetch', vi.fn(async () => new Response(new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode('data: {"type":"start","messageId":"assistant-first"}\n\n'))
        controller.enqueue(encoder.encode('data: {"type":"data-rewrite-suggestions","id":"rewrite-suggestions-first","data":{"schema":"rewrite-suggestions-v1","status":"final","reasoning":"Test suggestion","suggestions":[{"textBefore":"","textToReplace":"Persist","textAfter":" this","textReplacement":"Store","reason":"Test"}]}}\n\n'))
        controller.enqueue(encoder.encode('data: {"type":"finish","finishReason":"stop"}\n\n'))
        controller.close()
      },
    }), { headers: { 'content-type': 'text/event-stream' } })))
    const repository = new InMemoryThreadRepository()
    const adapter = createIndexedDbThreadAdapter({ repository })
    const RuntimeProbe = () => {
      const runtime = useIdeChatRuntime({ api: '/api/chat', threadAdapter: adapter })
      return (
        <AssistantRuntimeBoundary runtime={runtime.runtimeHost}>
          <ProviderChatControls />
          <output data-testid="mirrored-messages">{JSON.stringify(runtime.messages)}</output>
        </AssistantRuntimeBoundary>
      )
    }
    const { unmount } = render(<RuntimeProbe />)

    const input = await screen.findByRole('textbox', { name: 'Chat input' })
    await user.type(input, 'Persist this first message.')
    await user.click(screen.getByRole('button', { name: 'Send' }))

    await waitFor(async () => {
      const threads = await repository.listThreads()
      expect(threads).toHaveLength(1)
      expect(screen.getByTestId('mirrored-messages')).toHaveTextContent('Persist this first message.')
      expect(screen.getByTestId('mirrored-messages')).toHaveTextContent('data-rewrite-suggestions')
      expect(fetch).toHaveBeenCalledOnce()
    })

    unmount()
  })

  it('uses the composer cancellation primitive to restore an unanswered prompt while persisted history remains readable', async () => {
    const user = userEvent.setup()
    const repository = new InMemoryThreadRepository()
    const adapter = createIndexedDbThreadAdapter({ repository })
    const abortedRequests: string[] = []

    vi.stubGlobal('fetch', vi.fn((_input: RequestInfo | URL, init?: RequestInit) => Promise.resolve(new Response(new ReadableStream({
      start(controller) {
        init?.signal?.addEventListener('abort', () => {
          abortedRequests.push('chat request')
          controller.close()
        })
      },
    }), { headers: { 'content-type': 'text/event-stream' } }))))

    const RuntimeProbe = () => {
      const runtime = useIdeChatRuntime({ api: '/api/chat', threadAdapter: adapter })

      return (
        <AssistantRuntimeBoundary runtime={runtime.runtimeHost}>
          <ThreadPrimitive.Root>
            <ComposerPrimitive.Root>
              <ComposerPrimitive.Input aria-label="Chat input" />
              <ComposerPrimitive.Send>Send</ComposerPrimitive.Send>
              <ComposerPrimitive.Cancel aria-label="Stop generating">Stop</ComposerPrimitive.Cancel>
            </ComposerPrimitive.Root>
            <CancellationState />
          </ThreadPrimitive.Root>
        </AssistantRuntimeBoundary>
      )
    }

    const { unmount } = render(<RuntimeProbe />)

    const input = await screen.findByRole('textbox', { name: 'Chat input' })
    await user.type(input, 'Keep writing')
    await user.click(screen.getByRole('button', { name: 'Send' }))
    const cancel = await screen.findByRole('button', { name: 'Stop generating' })

    await user.click(cancel)

    await waitFor(async () => {
      expect(abortedRequests).toEqual(['chat request'])
      expect(screen.getByTestId('cancellation-state')).toHaveTextContent('0:Keep writing')
      const [thread] = await repository.listThreads()
      expect(thread).toBeDefined()
      await expect(repository.loadEntries(thread!.remoteId)).resolves.toEqual([
        expect.objectContaining({
          message: expect.objectContaining({
            role: 'user',
            parts: [{ type: 'text', text: 'Keep writing' }],
          }),
        }),
      ])
    })

    unmount()
  })

  it('keeps a switched-away stream mounted while another thread completes and cancels only its originating thread', async () => {
    const abortedRequests: string[] = []
    const responseControllers: ReadableStreamDefaultController<Uint8Array>[] = []
    vi.stubGlobal('fetch', vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
      const signal = init?.signal
      return Promise.resolve(new Response(new ReadableStream({
        start(controller) {
          responseControllers.push(controller)
          signal?.addEventListener('abort', () => {
            abortedRequests.push(`request-${responseControllers.indexOf(controller) + 1}`)
            controller.close()
          })
          controller.enqueue(encoder.encode(`data: {"type":"start","messageId":"assistant-${responseControllers.length}"}\n\n`))
        },
      }), {
        headers: { 'content-type': 'text/event-stream' },
      }))
    }))

    const user = userEvent.setup()
    const RuntimeProbe = () => {
      const runtime = useIdeChatRuntime({ api: '/api/chat', threadAdapter: createThreadAdapter() })
      return (
        <AssistantRuntimeBoundary runtime={runtime.runtimeHost}>
          <ProviderChatControls includeState />
        </AssistantRuntimeBoundary>
      )
    }
    const { unmount } = render(<RuntimeProbe />)

    let input = await screen.findByRole('textbox', { name: 'Chat input' })
    await user.type(input, 'Keep working in this thread.')
    await user.click(screen.getByRole('button', { name: 'Send' }))

    await waitFor(() => {
      expect(screen.getByTestId('active-thread-running')).toHaveTextContent('true')
      expect(screen.getAllByRole('button', { name: /^Select thread / })).toHaveLength(1)
    })
    const firstThreadName = screen.getAllByRole('button', { name: /^Select thread / })[0]!
      .getAttribute('aria-label')!
    const originatingThreadId = screen.getByTestId('active-thread-id').textContent
    expect(originatingThreadId).toBeTruthy()

    act(() => {
      responseControllers[0]?.enqueue(encoder.encode('data: {"type":"text-start","id":"text-background"}\n\n'))
      responseControllers[0]?.enqueue(encoder.encode('data: {"type":"text-delta","id":"text-background","delta":"Partial background answer."}\n\n'))
    })

    await waitFor(() => {
      expect(screen.getByTestId('active-thread-messages')).toHaveTextContent('Partial background answer.')
    })

    await user.click(screen.getByRole('button', { name: 'Create new thread' }))

    await waitFor(() => {
      expect(screen.getByTestId('active-thread-id')).not.toHaveTextContent(originatingThreadId!)
    })

    input = screen.getByRole('textbox', { name: 'Chat input' })
    await user.type(input, 'Finish this second thread.')
    await user.click(screen.getByRole('button', { name: 'Send' }))

    await waitFor(() => {
      expect(responseControllers).toHaveLength(2)
      expect(screen.getAllByRole('button', { name: /^Select thread / })).toHaveLength(2)
    })

    act(() => {
      responseControllers[1]?.enqueue(encoder.encode('data: {"type":"finish","finishReason":"stop"}\n\n'))
      responseControllers[1]?.close()
    })

    await waitFor(() => {
      expect(screen.getByTestId('active-thread-running')).toHaveTextContent('false')
    })
    expect(abortedRequests).toEqual([])

    await user.click(screen.getByRole('button', { name: firstThreadName }))
    await waitFor(() => {
      expect(screen.getByTestId('active-thread-id')).toHaveTextContent(originatingThreadId!)
      expect(screen.getByTestId('active-thread-running')).toHaveTextContent('true')
      expect(screen.getByTestId('active-thread-messages')).toHaveTextContent('Partial background answer.')
    })
    await user.click(screen.getByRole('button', { name: 'Stop generating' }))

    await waitFor(() => {
      expect(abortedRequests).toEqual(['request-1'])
      expect(screen.getByTestId('active-thread-running')).toHaveTextContent('false')
      expect(screen.getByTestId('active-thread-messages')).toHaveTextContent('Partial background answer.')
    })

    unmount()
  })

  it('presents transport failures only for the active thread and clears a recovered thread error', async () => {
    const user = userEvent.setup()
    Object.defineProperty(HTMLElement.prototype, 'scrollTo', {
      configurable: true,
      value: vi.fn(),
    })
    let requestCount = 0
    let rejectBackgroundRequest: ((error: Error) => void) | undefined
    vi.stubGlobal('fetch', vi.fn(() => {
      requestCount += 1

      if (requestCount === 1) {
        return Promise.reject(new Error('First thread request failed'))
      }

      if (requestCount === 2) {
        return Promise.resolve(new Response(new ReadableStream({
          start(controller) {
            controller.enqueue(encoder.encode('data: {"type":"start","messageId":"assistant-recovery"}\n\n'))
            controller.enqueue(encoder.encode('data: {"type":"text-start","id":"text-recovery"}\n\n'))
            controller.enqueue(encoder.encode('data: {"type":"text-delta","id":"text-recovery","delta":"Recovered answer."}\n\n'))
            controller.enqueue(encoder.encode('data: {"type":"text-end","id":"text-recovery"}\n\n'))
            controller.enqueue(encoder.encode('data: {"type":"finish","finishReason":"stop"}\n\n'))
            controller.close()
          },
        }), { headers: { 'content-type': 'text/event-stream' } }))
      }

      return new Promise<Response>((_resolve, reject) => {
        rejectBackgroundRequest = reject
      })
    }))

    const RuntimeProbe = () => {
      const runtime = useIdeChatRuntime({ api: '/api/chat', threadAdapter: createThreadAdapter() })
      const [unavailableMessage, setUnavailableMessage] = useState<string | null>(null)
      const [missingApiKeyMessage, setMissingApiKeyMessage] = useState<string | null>(null)

      return (
        <AssistantRuntimeBoundary runtime={runtime.runtimeHost}>
          <ThreadNavigation />
          <button
            type="button"
            onClick={() => setUnavailableMessage('You are offline. Local work remains available; AI features require a connection.')}
          >
            Show offline notice
          </button>
          <button type="button" onClick={() => setUnavailableMessage(null)}>Restore availability</button>
          <button
            type="button"
            onClick={() => setMissingApiKeyMessage('No Gemini API key saved. Open Settings to add one before sending chat requests.')}
          >
            Show capability notice
          </button>
          <button type="button" onClick={() => setMissingApiKeyMessage(null)}>Restore capability</button>
          <ChatPanel
            mode="thread"
            missingApiKeyMessage={missingApiKeyMessage}
            unavailableMessage={unavailableMessage}
            warning={null}
            staleSuggestionMessageIds={[]}
            composerFocusToken={0}
            modelOptions={[]}
            selectedModelId="test-model"
            onSelectModel={() => undefined}
            onOpenSettings={() => undefined}
            onOpenOverview={() => undefined}
            onFocusComposer={() => undefined}
          />
        </AssistantRuntimeBoundary>
      )
    }

    const { unmount } = render(<RuntimeProbe />)
    const input = await screen.findByRole('textbox', { name: /chat input/i })

    await user.type(input, 'Fail in the first thread')
    await user.click(screen.getByRole('button', { name: 'Send' }))

    await screen.findByRole('status', { name: '' })
    expect(screen.getByRole('status')).toHaveTextContent('First thread request failed')

    await user.click(screen.getByRole('button', { name: 'Show offline notice' }))
    expect(screen.getByTestId('chat-availability-notice')).toHaveTextContent('You are offline.')
    expect(screen.queryByText('First thread request failed')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Restore availability' }))
    await waitFor(() => expect(screen.getByText('First thread request failed')).toBeInTheDocument())

    await user.click(screen.getByRole('button', { name: 'Show capability notice' }))
    expect(screen.getByTestId('chat-setup-notice')).toHaveTextContent('No Gemini API key saved.')
    expect(screen.queryByText('First thread request failed')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Restore capability' }))
    await waitFor(() => expect(screen.getByText('First thread request failed')).toBeInTheDocument())

    await user.clear(input)
    await user.type(input, 'Recover in the first thread')
    await user.click(screen.getByRole('button', { name: 'Send' }))

    await waitFor(() => {
      expect(screen.getByText('Recovered answer.')).toBeInTheDocument()
      expect(screen.queryByText('First thread request failed')).not.toBeInTheDocument()
      expect(screen.getAllByRole('button', { name: /^Select thread / })).toHaveLength(1)
    })
    const firstThreadName = screen.getAllByRole('button', { name: /^Select thread / })[0]!
      .getAttribute('aria-label')!

    await user.click(screen.getByRole('button', { name: 'Create new thread' }))

    await user.type(screen.getByRole('textbox', { name: /chat input/i }), 'Fail in the second thread')
    await user.click(screen.getByRole('button', { name: 'Send' }))
    await waitFor(() => {
      expect(fetch).toHaveBeenCalledTimes(3)
      expect(screen.getAllByRole('button', { name: /^Select thread / })).toHaveLength(2)
    })
    const secondThreadName = screen.getAllByRole('button', { name: /^Select thread / })
      .map((button) => button.getAttribute('aria-label')!)
      .find((name) => name !== firstThreadName)!

    await user.click(screen.getByRole('button', { name: firstThreadName }))
    await waitFor(() => expect(screen.getByText('Recovered answer.')).toBeInTheDocument())
    rejectBackgroundRequest?.(new Error('Second thread request failed'))

    await waitFor(() => {
      expect(screen.queryByText('Second thread request failed')).not.toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: secondThreadName }))
    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('Second thread request failed')
    })

    await user.click(screen.getByRole('button', { name: firstThreadName }))
    await waitFor(() => {
      expect(screen.getByText('Recovered answer.')).toBeInTheDocument()
      expect(screen.queryByText('Second thread request failed')).not.toBeInTheDocument()
    })

    unmount()
  }, 10_000)
})
