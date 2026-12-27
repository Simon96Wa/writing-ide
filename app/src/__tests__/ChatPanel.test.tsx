import {
  AssistantRuntimeProvider,
  SimpleTextAttachmentAdapter,
  useLocalRuntime,
  type ExportedMessageRepository,
  type ThreadHistoryAdapter,
  type ThreadMessage,
} from '@assistant-ui/react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ChatModelAdapter, ThreadMessageLike } from '@assistant-ui/react'
import { Profiler, useEffect, useState } from 'react'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { ChatPanel, type ImmediateSelection } from '../components/ChatPanel'
import type { SlashCommand } from '../settings/prompt-config'
import {
  REWRITE_SUGGESTIONS_DATA_PART_TYPE,
  REWRITE_SUGGESTIONS_SCHEMA,
} from '../suggestions/structured'
import {
  WRITINGI_ATTACHMENT_DATA_NAME,
  type PendingWritingiAttachment,
  type WritingiAttachmentSnapshot,
} from '../utils/chat-attachments'

const modelOptions = [
  {
    id: 'gemini-2.5-flash',
    label: 'Gemini 2.5 Flash',
    shortLabel: '2.5 Flash',
  },
  {
    id: 'gemini-2.5-pro',
    label: 'Gemini 2.5 Pro',
    shortLabel: '2.5 Pro',
  },
] as const

const deletionHistoryAdapter = {
  load: async () => ({ messages: [] }),
  append: async () => undefined,
  update: async () => undefined,
  delete: async () => undefined,
} satisfies ThreadHistoryAdapter

const noOpAdapter: ChatModelAdapter = {
  async *run() {},
}

const buildAssistantMessage = (id: string, text: string): ThreadMessage => ({
  id,
  role: 'assistant',
  createdAt: new Date('2026-09-04T12:00:00.000Z'),
  content: [{ type: 'text', text }],
  status: { type: 'complete', reason: 'stop' },
  metadata: {
    unstable_state: null,
    unstable_annotations: [],
    unstable_data: [],
    steps: [],
    custom: {},
  },
})

const buildUserMessage = (id: string, text: string): ThreadMessage => ({
  id,
  role: 'user',
  createdAt: new Date('2026-09-04T12:00:00.000Z'),
  content: [{ type: 'text', text }],
  attachments: [],
  metadata: { custom: {} },
})

const buildSuggestionMessage = (id: string, suggestionCount = 1): ThreadMessageLike => ({
  id,
  role: 'assistant',
  content: [
    {
      type: REWRITE_SUGGESTIONS_DATA_PART_TYPE,
      data: {
        schema: REWRITE_SUGGESTIONS_SCHEMA,
        status: 'final',
        reasoning: 'Kurze Begrundung.',
        suggestions: Array.from({ length: suggestionCount }, (_value, index) => ({
          textBefore: index === 0 ? 'X ' : 'M ',
          textToReplace: index === 0 ? 'A' : 'C',
          textAfter: index === 0 ? ' Y' : ' N',
          textReplacement: index === 0 ? 'B' : 'D',
          reason: `R${index + 1}`,
        })),
      },
    },
  ],
  status: { type: 'complete', reason: 'stop' },
})

const renderChatPanel = ({
  mode = 'thread',
  messages = [],
  messageRepository,
  isOverviewLoading = false,
  isThreadLoading = false,
  warning = null,
  missingApiKeyMessage = null,
  apiKeyActionLabel,
  unavailableMessage = null,
  onOpenSettings = vi.fn(),
  onOpenOverview = vi.fn(),
  onFocusComposer = vi.fn(),
  onBeforeSend,
  slashCommands = [],
  hasActiveEditableDocument = true,
  selectedModelId = 'gemini-2.5-flash',
  onSelectModel = vi.fn(),
  adapter = noOpAdapter,
  supportsMessageDeletion = false,
  pendingAttachments = [],
  onRemovePendingAttachment = vi.fn(),
  onAddChatSelection,
  getAttachmentTooltipPath,
  onOpenAttachmentDocument = vi.fn(),
  onOpenSource = vi.fn(),
  isAttachmentSnapshotPending = false,
  attachmentBlockMessage = null,
  immediateSelections = [],
  sendSelectionsImmediately = false,
  onSendSelectionsImmediatelyChange = vi.fn(),
}: {
  mode?: 'overview' | 'thread'
  messages?: ThreadMessageLike[]
  messageRepository?: ExportedMessageRepository
  isOverviewLoading?: boolean
  isThreadLoading?: boolean
  warning?: string | null
  missingApiKeyMessage?: string | null
  apiKeyActionLabel?: string
  unavailableMessage?: string | null
  onOpenSettings?: () => void
  onOpenOverview?: () => void
  onFocusComposer?: () => void
  onBeforeSend?: (prompt: string) => boolean
  slashCommands?: SlashCommand[]
  hasActiveEditableDocument?: boolean
  selectedModelId?: string
  onSelectModel?: (modelId: string) => void
  adapter?: ChatModelAdapter
  supportsMessageDeletion?: boolean
  pendingAttachments?: PendingWritingiAttachment[]
  onRemovePendingAttachment?: (attachmentId: string) => void
  onAddChatSelection?: (text: string, passage?: import('../utils/passage-navigation').ChatPassage) => void
  getAttachmentTooltipPath?: (documentId: string) => string
  onOpenAttachmentDocument?: (documentId: string, openMode?: 'preview' | 'locked') => void
  onOpenSource?: (source: WritingiAttachmentSnapshot['source']) => void
  isAttachmentSnapshotPending?: boolean
  attachmentBlockMessage?: string | null
  immediateSelections?: ImmediateSelection[]
  sendSelectionsImmediately?: boolean
  onSendSelectionsImmediatelyChange?: (enabled: boolean) => void
} = {}) => {
  const RuntimeHarness = () => {
    const [immediateSelection, setImmediateSelection] = useState<ImmediateSelection | null>(null)
    const [nextImmediateSelectionIndex, setNextImmediateSelectionIndex] = useState(0)
    const runtime = useLocalRuntime(adapter, {
      adapters: {
        ...(supportsMessageDeletion ? { history: deletionHistoryAdapter } : {}),
        ...(immediateSelections.length ? { attachments: new SimpleTextAttachmentAdapter() } : {}),
      },
    })

    useEffect(() => {
      if (messageRepository) {
        runtime.thread.import(messageRepository)
      } else {
        runtime.thread.reset(messages)
      }
    }, [messageRepository, messages, runtime])

    return (
      <AssistantRuntimeProvider runtime={runtime}>
        {immediateSelections.length ? <button type="button" onClick={() => {
          setImmediateSelection(immediateSelections[nextImmediateSelectionIndex] ?? null)
          setNextImmediateSelectionIndex((index) => index + 1)
        }}>Send next selection</button> : null}
        <ChatPanel
          mode={mode}
        missingApiKeyMessage={missingApiKeyMessage}
        apiKeyActionLabel={apiKeyActionLabel}
        unavailableMessage={unavailableMessage}
          isOverviewLoading={isOverviewLoading}
          isThreadLoading={isThreadLoading}
          warning={warning}
          staleSuggestionMessageIds={[]}
          composerFocusToken={0}
          modelOptions={modelOptions}
          selectedModelId={selectedModelId}
          onSelectModel={onSelectModel}
          onOpenSettings={onOpenSettings}
          onOpenOverview={onOpenOverview}
          onFocusComposer={onFocusComposer}
          onBeforeThreadChange={() => true}
          onBeforeSend={onBeforeSend}
          slashCommands={slashCommands}
          hasActiveEditableDocument={hasActiveEditableDocument}
          pendingAttachments={pendingAttachments}
          onRemovePendingAttachment={onRemovePendingAttachment}
          onAddChatSelection={onAddChatSelection}
          getAttachmentTooltipPath={getAttachmentTooltipPath}
          onOpenAttachmentDocument={onOpenAttachmentDocument}
          onOpenSource={onOpenSource}
          isAttachmentSnapshotPending={isAttachmentSnapshotPending}
          attachmentBlockMessage={attachmentBlockMessage}
          immediateSelection={immediateSelection}
          onImmediateSelectionHandled={() => setImmediateSelection(null)}
          sendSelectionsImmediately={sendSelectionsImmediately}
          onSendSelectionsImmediatelyChange={onSendSelectionsImmediatelyChange}
        />
      </AssistantRuntimeProvider>
    )
  }

  const rendered = render(<RuntimeHarness />)

  return rendered
}

const resizeComposerFooter = async (width: number) => {
  const footer = screen.getByTestId('chat-composer-footer')

  Object.defineProperty(footer, 'getBoundingClientRect', {
    configurable: true,
    value: () => new DOMRect(0, 0, width, 80),
  })

  window.dispatchEvent(new Event('resize'))

  await waitFor(() => {
    expect(footer).toHaveAttribute('data-layout', width < 350 ? 'compact' : 'default')
  })

  return footer
}

const editorSelection = (id: string, text: string): WritingiAttachmentSnapshot => ({
  version: 1,
  id,
  source: { kind: 'editor-selection', documentId: 'project/draft.md', documentKind: 'text' },
  label: 'Selection from draft.md',
  text,
})

describe('immediate selection sends', () => {
  beforeAll(() => {
    Object.defineProperty(HTMLElement.prototype, 'scrollTo', { configurable: true, value: vi.fn() })
  })
  it('keeps the accessible switch left of the Composer actions at compact widths', async () => {
    const onSendSelectionsImmediatelyChange = vi.fn()
    const user = userEvent.setup()
    renderChatPanel({ onSendSelectionsImmediatelyChange })
    const footer = await resizeComposerFooter(300)
    const toggle = screen.getByRole('switch', { name: 'Send selections immediately' })
    expect(footer.querySelector('.chat-composer-footer-row')?.firstElementChild).toBe(toggle)
    expect(toggle.querySelector('.editor-toolbar-ai-switch__track')).toBeInTheDocument()
    expect(toggle).toHaveAttribute('aria-checked', 'false')
    await user.click(toggle)
    expect(onSendSelectionsImmediatelyChange).toHaveBeenCalledWith(true)
  })
  it('appends a selected passage as a separate turn while retaining the Composer draft', async () => {
    const user = userEvent.setup()
    const snapshot = editorSelection('selection-now', 'An exact selected passage.')
    const run = vi.fn(async function* () { yield { content: [{ type: 'text' as const, text: 'A short analysis.' }] } })
    renderChatPanel({ adapter: { run }, immediateSelections: [snapshot] })

    await user.type(screen.getByRole('textbox', { name: /chat input/i }), 'My unfinished question')
    await user.click(screen.getByRole('button', { name: 'Send next selection' }))

    expect(await screen.findByText('Briefly explain and analyze this passage.')).toBeInTheDocument()
    expect(await screen.findByLabelText('Attached source Selection from draft.md')).toHaveAttribute('data-tooltip', snapshot.text)
    expect(screen.getByRole('textbox', { name: /chat input/i })).toHaveValue('My unfinished question')
    expect(run).toHaveBeenCalledTimes(1)
  })

  it('starts a new Chat Thread for a configured action and sends its frozen selection with its saved prompt', async () => {
    const user = userEvent.setup()
    const snapshot = editorSelection('action-selection', 'Frozen action passage.')
    const run = vi.fn(async function* () { yield { content: [{ type: 'text' as const, text: 'A new answer.' }] } })
    renderChatPanel({
      mode: 'thread',
      messages: [{ id: 'earlier', role: 'user', content: [{ type: 'text', text: 'Earlier question' }] }],
      adapter: { run },
      immediateSelections: [{ snapshot, prompt: 'Discuss the tone.' }],
    })

    await user.click(screen.getByRole('button', { name: 'Send next selection' }))
    expect(await screen.findByText('Discuss the tone.')).toBeInTheDocument()
    expect(screen.getByLabelText('Attached source Selection from draft.md')).toHaveAttribute('data-tooltip', snapshot.text)
    expect(screen.queryByText('Earlier question')).not.toBeInTheDocument()
    expect(run).toHaveBeenCalledTimes(1)
  })

  it('sends both frozen selection and active Document snapshots for a scoped Chat action', async () => {
    const user = userEvent.setup()
    const snapshot = editorSelection('scoped-selection', 'Frozen passage.')
    const documentSnapshot: WritingiAttachmentSnapshot = {
      version: 1, id: 'scoped-document',
      source: { kind: 'active-document', documentId: 'project/draft.md', documentKind: 'text' },
      label: 'draft.md', text: 'The complete frozen draft.',
    }
    const run = vi.fn(async function* () { yield { content: [{ type: 'text' as const, text: 'A new answer.' }] } })
    renderChatPanel({ adapter: { run }, immediateSelections: [{ snapshot, documentSnapshot, prompt: 'Discuss this.' }] })

    await user.click(screen.getByRole('button', { name: 'Send next selection' }))
    expect(await screen.findByText('Discuss this.')).toBeInTheDocument()
    expect(screen.getByLabelText('Attached source Selection from draft.md')).toHaveAttribute('data-tooltip', snapshot.text)
    expect(screen.getByLabelText('Attached source draft.md')).toHaveAccessibleDescription(documentSnapshot.text)
    expect(run).toHaveBeenCalledTimes(1)
  })

  it('stops a running manually submitted answer before sending the next selection', async () => {
    const user = userEvent.setup()
    const stopped = vi.fn()
    const adapter: ChatModelAdapter = {
      async *run({ abortSignal }) {
        abortSignal.addEventListener('abort', stopped, { once: true })
        await new Promise<void>((resolve) => abortSignal.addEventListener('abort', () => resolve(), { once: true }))
      },
    }
    renderChatPanel({ adapter, immediateSelections: [editorSelection('selection-next', 'Next passage')] })
    await user.type(screen.getByRole('textbox', { name: /chat input/i }), 'First question')
    await user.click(screen.getByRole('button', { name: 'Send' }))
    expect(await screen.findByRole('button', { name: 'Stop generating' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Send next selection' }))

    expect(stopped).toHaveBeenCalledTimes(1)
    expect(await screen.findByLabelText('Attached source Selection from draft.md')).toHaveAttribute('data-tooltip', 'Next passage')
    expect(screen.queryByText('Briefly explain and analyze this passage.')).not.toBeInTheDocument()
    expect(screen.getByText('First question')).toBeInTheDocument()
  })
})

describe('ChatPanel', () => {
  it('reveals a saved verified PDF excerpt on focus and opens its source', async () => {
    const user = userEvent.setup()
    const source = { kind: 'active-document' as const, documentId: 'paper.pdf', documentKind: 'pdf' as const }
    const onOpenSource = vi.fn()
    renderChatPanel({ onOpenSource, messages: [{
      id: 'answer', role: 'assistant', status: { type: 'complete', reason: 'stop' },
      content: [
        { type: 'text', text: '**A finding.**' },
        { type: 'data-pdf-citations', data: { citations: [{
          claimEnd: 14, verified: true, source, label: 'paper.pdf', excerpt: 'Original excerpt', pageNumber: 2,
        }] } },
      ],
    }] })
    const marker = await screen.findByRole('button', { name: /source 1/i })
    marker.focus()
    expect(await screen.findByText('Original excerpt')).toBeInTheDocument()
    expect(screen.getByText(/paper.pdf.*2/)).toBeInTheDocument()
    await user.keyboard('{Enter}')
    expect(onOpenSource).toHaveBeenCalledWith(source, { excerpt: 'Original excerpt', pageNumber: 2 })
    await user.click(marker)
    expect(onOpenSource).toHaveBeenCalledTimes(2)
    await user.click(screen.getByRole('button', { name: 'Copy answer' }))
    expect(await navigator.clipboard.readText()).toBe('**A finding.**')
  })

  it('keeps internal citation syntax out of a Markdown code block', async () => {
    renderChatPanel({ messages: [{ id: 'answer-code', role: 'assistant', status: { type: 'complete', reason: 'stop' }, content: [
      { type: 'text', text: '```text\nsource finding\n```' },
      { type: 'data-pdf-citations', data: { citations: [{ claimEnd: 22, verified: false }] } },
    ] }] })
    await screen.findByText('source finding')
    expect(screen.queryByText(/writingi\.invalid/)).not.toBeInTheDocument()
    expect(screen.getByText('Unverified source', { exact: false })).toBeInTheDocument()
  })

  it('shows an unverified-source indication when an attempted citation has no answer location', async () => {
    renderChatPanel({ messages: [{ id: 'empty-answer', role: 'assistant', status: { type: 'complete', reason: 'stop' }, content: [
      { type: 'data-pdf-citations', data: { citations: [{ claimEnd: 0, verified: false }] } },
    ] }] })
    expect(await screen.findByText('Unverified source', { exact: false })).toBeInTheDocument()
  })
  beforeAll(() => {
    Object.defineProperty(HTMLElement.prototype, 'scrollTo', {
      configurable: true,
      value: vi.fn(),
    })
  })

  it('adds selected message text to chat without sending it', async () => {
    const onAddChatSelection = vi.fn()
    renderChatPanel({ messages: [buildAssistantMessage('assistant-1', 'A useful passage.')], onAddChatSelection })
    const text = await screen.findByText('A useful passage.')
    const range = document.createRange()
    range.selectNodeContents(text)
    range.getBoundingClientRect = () => new DOMRect(10, 10, 100, 20)
    const selection = window.getSelection()!
    selection.removeAllRanges()
    selection.addRange(range)
    fireEvent.mouseUp(text)
    const button = await screen.findByRole('button', { name: 'Add to chat' })
    fireEvent.mouseDown(button)
    fireEvent.click(button)
    expect(onAddChatSelection).toHaveBeenCalledWith('A useful passage.', expect.objectContaining({
      messageId: 'assistant-1', start: 0, end: 17,
    }))
    expect(selection.isCollapsed).toBe(true)
  })

  it('keeps chat editing shortcuts from reaching the PDF.js window listener', async () => {
    const user = userEvent.setup()
    renderChatPanel({ messages: [buildUserMessage('user-1', 'Original prompt.')] })
    const windowKeyDown = vi.fn()
    window.addEventListener('keydown', windowKeyDown)

    try {
      const composer = screen.getByRole('textbox', { name: /chat input/i })
      fireEvent.keyDown(composer, { key: 'a', ctrlKey: true })
      fireEvent.keyDown(composer, { key: 'Backspace' })
      fireEvent.keyDown(composer, { key: 'Delete' })
      expect(windowKeyDown).not.toHaveBeenCalled()

      await user.hover(screen.getByTestId('chat-message-user'))
      await user.click(await screen.findByRole('button', { name: 'Edit message' }))
      const editComposer = await screen.findByRole('textbox', { name: 'Edit chat message' })
      windowKeyDown.mockClear()
      fireEvent.keyDown(editComposer, { key: 'a', ctrlKey: true })
      fireEvent.keyDown(editComposer, { key: 'Backspace' })
      expect(windowKeyDown).not.toHaveBeenCalled()

      fireEvent.keyDown(editComposer, { key: 's', ctrlKey: true })
      expect(windowKeyDown).toHaveBeenCalledOnce()
    } finally {
      window.removeEventListener('keydown', windowKeyDown)
    }
  })

  it('renders the assistant-ui empty state inside the panel shell', () => {
    renderChatPanel()

    expect(screen.queryByRole('heading', { name: 'Chat' })).not.toBeInTheDocument()
    expect(screen.queryByRole('checkbox', { name: /raw/i })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Back' })).toBeInTheDocument()
    expect(screen.getByTestId('chat-thread-detail-header')).toHaveTextContent('New chat')
    expect(screen.getByTestId('chat-empty-state')).toHaveTextContent(
      'No messages yet. Ask a question to start the chat.',
    )
    expect(screen.getByRole('button', { name: /gemini model/i })).toHaveTextContent('2.5 Flash')
    expect(screen.getByPlaceholderText(/type \/ for commands/i)).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'New Chat' })).toHaveLength(1)
  })

  it('shows a busy overview placeholder until the thread list has settled', () => {
    renderChatPanel({
      mode: 'overview',
      isOverviewLoading: true,
    })

    expect(screen.getByTestId('chat-overview-loading-state')).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByRole('status')).toHaveTextContent('Loading chat sessions')
    expect(screen.queryByTestId('chat-overview-empty-state')).not.toBeInTheDocument()
  })

  it('hides the prior transcript and disables session actions while a selected thread hydrates', () => {
    renderChatPanel({
      messages: [buildAssistantMessage('assistant-1', 'Message from the previous session')],
      isThreadLoading: true,
    })

    expect(screen.getByTestId('chat-thread-loading-state')).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByRole('status')).toHaveTextContent('Loading chat session')
    expect(screen.queryByText('Message from the previous session')).not.toBeInTheDocument()
    expect(screen.queryByTestId('chat-empty-state')).not.toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: /chat input/i })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled()
  })

  it('shows a persistent setup hint and blocks sending when no API key is saved', async () => {
    const user = userEvent.setup()
    const onOpenSettings = vi.fn()
    renderChatPanel({
      missingApiKeyMessage: 'No Gemini API key saved. Open Settings to add one before sending chat requests.',
      onOpenSettings,
      onOpenOverview: vi.fn(),
      onFocusComposer: vi.fn(),
      onBeforeSend: vi.fn(),
    })

    expect(screen.getByTestId('chat-setup-notice')).toHaveTextContent(
      'No Gemini API key saved. Open Settings to add one before sending chat requests.',
    )

    const input = screen.getByRole('textbox', { name: /chat input/i })
    await user.type(input, 'Can you help?')
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Add API Key' }))
    expect(onOpenSettings).toHaveBeenCalledTimes(1)
  })

  it('offers to unlock a locked API key', async () => {
    const user = userEvent.setup()
    const onOpenSettings = vi.fn()
    renderChatPanel({ missingApiKeyMessage: 'Gemini API key is locked.', apiKeyActionLabel: 'Unlock', onOpenSettings })

    await user.click(screen.getByRole('button', { name: 'Unlock' }))
    expect(onOpenSettings).toHaveBeenCalledTimes(1)
  })

  it('allows drafting while offline but blocks sending and rewrite requests', async () => {
    const user = userEvent.setup()
    renderChatPanel({
      messages: [
        buildUserMessage('user-1', 'Existing local question'),
        buildAssistantMessage('assistant-1', 'Existing local chat content'),
      ],
      unavailableMessage: 'You are offline. Local work remains available; AI features require a connection.',
    })

    expect(screen.getByRole('log')).toBeInTheDocument()
    expect(screen.getByTestId('chat-availability-notice')).toHaveTextContent(
      'You are offline. Local work remains available; AI features require a connection.',
    )
    const input = screen.getByRole('textbox', { name: /chat input/i })
    await user.type(input, 'Offline draft')
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled()
    await user.type(input, '{Enter}')
    expect(input).toHaveValue('Offline draft')
    await user.hover(screen.getByTestId('chat-message-user'))
    expect(screen.getByRole('button', { name: 'Edit message' })).toBeDisabled()
    await user.hover(screen.getByTestId('chat-message-assistant'))
    expect(screen.getByRole('button', { name: 'Regenerate response' })).toBeDisabled()
  })

  it('shows the abbreviated selected Gemini model and keeps full labels in the dropdown', async () => {
    const user = userEvent.setup()
    const onSelectModel = vi.fn()
    renderChatPanel({
      selectedModelId: 'gemini-2.5-pro',
      onSelectModel,
    })

    const picker = screen.getByRole('button', { name: /gemini model/i })
    expect(picker).toHaveTextContent('2.5 Pro')

    await user.click(picker)
    expect(screen.getByRole('menu', { name: /gemini model options/i })).toBeInTheDocument()
    expect(screen.getByRole('menuitemradio', { name: 'Gemini 2.5 Flash' })).toBeInTheDocument()
    expect(screen.getByRole('menuitemradio', { name: 'Gemini 2.5 Pro' })).toBeInTheDocument()

    await user.click(screen.getByRole('menuitemradio', { name: 'Gemini 2.5 Flash' }))

    expect(onSelectModel).toHaveBeenCalledWith('gemini-2.5-flash')
  })

  it('explains how to add an API key when the model picker has no available models', async () => {
    const user = userEvent.setup()
    const onOpenSettings = vi.fn()
    renderChatPanel({
      missingApiKeyMessage: 'No Gemini API key saved. Open Settings to add one before sending chat requests.',
      onOpenSettings,
    })

    await user.click(screen.getByRole('button', { name: /gemini model/i }))

    expect(screen.getByText(/api key needed/i)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /add gemini api key/i }))
    expect(onOpenSettings).toHaveBeenCalledOnce()
  })

  it('renders structured suggestion data with a status line', async () => {
    renderChatPanel({
      messages: [buildSuggestionMessage('msg-1', 2)],
    })

    await waitFor(() => {
      expect(screen.getByText('Kurze Begrundung.')).toBeInTheDocument()
    })
    expect(screen.getByText('2 suggestions generated.')).toBeInTheDocument()
  })

  it('marks superseded suggestion batches as stale in chat', async () => {
    const RuntimeHarness = () => {
      const runtime = useLocalRuntime(noOpAdapter)

      useEffect(() => {
        runtime.thread.reset([buildSuggestionMessage('msg-1')])
      }, [runtime])

      return (
        <AssistantRuntimeProvider runtime={runtime}>
          <ChatPanel
            mode="thread"
            warning={null}
            staleSuggestionMessageIds={['msg-1']}
            composerFocusToken={0}
            modelOptions={modelOptions}
            selectedModelId="gemini-2.5-flash"
            onSelectModel={vi.fn()}
            onOpenOverview={vi.fn()}
            onFocusComposer={vi.fn()}
          />
        </AssistantRuntimeProvider>
      )
    }

    render(<RuntimeHarness />)

    const staleStatus = await screen.findByText('1 suggestion stale.')
    expect(staleStatus).toHaveClass('chat-suggestion-status', 'is-stale')
  })

  it('renders plain assistant replies without suggestion metadata', async () => {
    renderChatPanel({
      messages: [buildAssistantMessage('msg-2', 'Nur eine normale Antwort.')],
    })

    expect(await screen.findByText('Nur eine normale Antwort.')).toBeInTheDocument()
    expect(screen.queryByText(/suggestion/)).not.toBeInTheDocument()
  })

  it('shows processing and streaming indicators at the appropriate stages of a response', async () => {
    const user = userEvent.setup()
    let startResponse!: () => void
    let finishResponse!: () => void
    const responseStarted = new Promise<void>((resolve) => { startResponse = resolve })
    const responseFinished = new Promise<void>((resolve) => { finishResponse = resolve })
    const adapter: ChatModelAdapter = {
      async *run() {
        await responseStarted
        yield { content: [{ type: 'text', text: 'An answer.' }] }
        await responseFinished
      },
    }
    renderChatPanel({ adapter })

    await user.type(screen.getByRole('textbox', { name: /chat input/i }), 'A question')
    await user.click(screen.getByRole('button', { name: 'Send' }))
    expect(await screen.findByText('Thinking…')).toBeInTheDocument()
    expect(screen.queryByLabelText('Assistant response is streaming')).not.toBeInTheDocument()

    startResponse()
    expect(await screen.findByLabelText('Assistant response is streaming')).toBeInTheDocument()
    expect(screen.queryByText('Thinking…')).not.toBeInTheDocument()

    finishResponse()
    await waitFor(() => expect(screen.queryByLabelText('Assistant response is streaming')).not.toBeInTheDocument())
    expect(await screen.findByText('An answer.')).toBeInTheDocument()
  })

  it('renders assistant Markdown through the standard streaming Markdown surface', async () => {
    renderChatPanel({
      messages: [
        buildAssistantMessage(
          'markdown-1',
          '[Writingi](https://writingi.test)\n\n| Surface | Status |\n| --- | --- |\n| Composer | Ready |\n\n```ts\nconst ready = true\n```',
        ),
      ],
    })

    const link = await screen.findByRole('link', { name: 'Writingi' })
    expect(link).toHaveAttribute('href', 'https://writingi.test')
    expect(link).toHaveAttribute('target', '_blank')
    expect(screen.getByRole('table')).toHaveTextContent('Composer')
    expect(screen.getByText('const ready = true')).toBeInTheDocument()
  })

  it('renders LaTeX math in assistant replies', async () => {
    renderChatPanel({
      messages: [buildAssistantMessage('math-1', 'Familiarization $\\rightarrow$ Generating codes\n\n$$\nx^2\n$$')],
    })

    const message = await screen.findByTestId('chat-message-assistant')
    await vi.waitFor(() => expect(message.querySelectorAll('.katex')).toHaveLength(2))
    expect(message.querySelector('math')).toHaveTextContent('→')
    expect(message.querySelector('.katex-display math')).toHaveTextContent('x2')
  })

  it('shows transcript actions below their bubble only while the message is hovered', async () => {
    const user = userEvent.setup()
    renderChatPanel({
      messages: [
        buildUserMessage('user-1', 'Please improve this paragraph.'),
        buildAssistantMessage('assistant-1', 'Here is an improved paragraph.'),
      ],
    })

    expect(screen.queryByRole('button', { name: 'Edit message' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Copy answer' })).not.toBeInTheDocument()

    const userMessage = screen.getByTestId('chat-message-user')
    await user.hover(userMessage)
    const edit = await screen.findByRole('button', { name: 'Edit message' })
    expect(edit).toBeEnabled()
    expect(edit.closest('.chat-message-footer')?.previousElementSibling).toHaveClass('chat-message-bubble')
    expect(screen.getByRole('button', { name: 'Copy message' })).toHaveAttribute('data-tooltip', 'Copy message')
    expect(edit).toHaveAttribute('data-tooltip', 'Edit message')

    const assistantMessage = screen.getByTestId('chat-message-assistant')
    await user.hover(assistantMessage)
    expect(screen.getByRole('button', { name: 'Copy answer' })).toHaveAttribute('data-tooltip', 'Copy answer')
    const regenerate = screen.getByRole('button', { name: 'Regenerate response' })
    expect(regenerate).toBeEnabled()
    expect(regenerate).toHaveAttribute('data-tooltip', 'Regenerate answer (Gemini 2.5 Flash)')
    expect(regenerate.querySelector('svg.bi-arrow-clockwise')).toBeInTheDocument()

    await user.hover(userMessage)
    await user.click(await screen.findByRole('button', { name: 'Edit message' }))
    expect(await screen.findByRole('textbox', { name: 'Edit chat message' })).toHaveValue(
      'Please improve this paragraph.',
    )
  })

  it('shows each message time in the device-local AM/PM format beside its actions', async () => {
    const user = userEvent.setup()
    const userCreatedAt = new Date(2026, 8, 4, 9, 5)
    const assistantCreatedAt = new Date(2026, 8, 4, 13, 45)
    const userMessage = {
      ...buildUserMessage('user-1', 'Please improve this paragraph.'),
      createdAt: new Date(2026, 8, 4, 1, 5),
      metadata: { custom: { 'writingi.clientTimestamp': userCreatedAt.getTime() } },
    }
    const assistantMessage = {
      ...buildAssistantMessage('assistant-1', 'Here is an improved paragraph.'),
      createdAt: new Date(2026, 8, 4, 2, 45),
      metadata: {
        unstable_state: null,
        unstable_annotations: [],
        unstable_data: [],
        steps: [],
        custom: { 'writingi.clientTimestamp': assistantCreatedAt.getTime() },
      },
    }

    renderChatPanel({ messages: [userMessage, assistantMessage] })

    const userTranscriptMessage = screen.getByTestId('chat-message-user')
    const assistantTranscriptMessage = screen.getByTestId('chat-message-assistant')
    expect(userTranscriptMessage.querySelector('time')).not.toBeInTheDocument()
    expect(assistantTranscriptMessage.querySelector('time')).not.toBeInTheDocument()

    await user.hover(userTranscriptMessage)
    const userTime = userTranscriptMessage.querySelector('time')
    expect(userTime).toHaveTextContent('9:05 AM')
    expect(userTime?.nextElementSibling).toContainElement(screen.getByRole('button', { name: 'Copy message' }))

    await user.hover(assistantTranscriptMessage)
    const assistantTime = assistantTranscriptMessage.querySelector('time')
    expect(assistantTime).toHaveTextContent('1:45 PM')
    expect(assistantTime?.parentElement?.previousElementSibling).toContainElement(screen.getByRole('button', { name: 'Regenerate response' }))
  })

  it('keeps the sent time and copy action available on user messages while a response is generating', async () => {
    const user = userEvent.setup()
    const abortableAdapter: ChatModelAdapter = {
      async *run({ abortSignal }) {
        await new Promise<void>((resolve) => {
          abortSignal.addEventListener('abort', () => resolve(), { once: true })
        })
      },
    }
    const sentAt = new Date(2026, 8, 4, 9, 5)
    const timestampedUserMessage = {
      ...buildUserMessage('user-1', 'Earlier prompt.'),
      metadata: { custom: { 'writingi.clientTimestamp': sentAt.getTime() } },
    }

    renderChatPanel({
      adapter: abortableAdapter,
      messages: [timestampedUserMessage, buildAssistantMessage('assistant-1', 'Earlier response.')],
    })

    await user.type(screen.getByRole('textbox', { name: /chat input/i }), 'Generate another response')
    await user.click(screen.getByRole('button', { name: 'Send' }))
    expect(await screen.findByRole('button', { name: 'Stop generating' })).toBeEnabled()

    const userMessage = screen.getAllByTestId('chat-message-user')[0]
    await user.hover(userMessage)

    expect(userMessage.querySelector('time')).toHaveTextContent('9:05 AM')
    expect(screen.getByRole('button', { name: 'Copy message' })).toHaveAttribute('data-tooltip', 'Copy message')
    expect(screen.queryByRole('button', { name: 'Edit message' })).not.toBeInTheDocument()
  })

  it('navigates persisted alternative replies with accessible branch controls', async () => {
    const user = userEvent.setup()
    renderChatPanel({
      messageRepository: {
        headId: 'assistant-2',
        messages: [
          { parentId: null, message: buildUserMessage('user-1', 'Please improve this paragraph.') },
          { parentId: 'user-1', message: buildAssistantMessage('assistant-1', 'Original response.') },
          { parentId: 'user-1', message: buildAssistantMessage('assistant-2', 'Regenerated response.') },
        ],
      },
    })

    expect(await screen.findByText('Regenerated response.')).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Message branches' })).toHaveTextContent('2 of 2')
    expect(screen.getByRole('button', { name: 'Previous message branch' })).toBeEnabled()

    await user.click(screen.getByRole('button', { name: 'Previous message branch' }))

    expect(await screen.findByText('Original response.')).toBeInTheDocument()
    expect(screen.queryByText('Regenerated response.')).not.toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Message branches' })).toHaveTextContent('1 of 2')
    expect(screen.getByRole('button', { name: 'Next message branch' })).toBeEnabled()
  })

  it('regenerates an assistant reply as a new branch without removing the original', async () => {
    const user = userEvent.setup()
    const adapter: ChatModelAdapter = {
      async run() {
        return { content: [{ type: 'text', text: 'Regenerated response.' }] }
      },
    }
    renderChatPanel({
      adapter,
      messageRepository: {
        headId: 'assistant-1',
        messages: [
          { parentId: null, message: buildUserMessage('user-1', 'Please improve this paragraph.') },
          { parentId: 'user-1', message: buildAssistantMessage('assistant-1', 'Original response.') },
        ],
      },
    })

    await user.hover(screen.getByTestId('chat-message-assistant'))
    await user.click(await screen.findByRole('button', { name: 'Regenerate response' }))

    expect(await screen.findByText('Regenerated response.')).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Message branches' })).toHaveTextContent('2 of 2')
    await user.click(screen.getByRole('button', { name: 'Previous message branch' }))
    expect(await screen.findByText('Original response.')).toBeInTheDocument()
  })

  it('edits a past user message into a new branch and keeps the original available', async () => {
    const user = userEvent.setup()
    const adapter: ChatModelAdapter = {
      async run() {
        return { content: [{ type: 'text', text: 'Response to the edited prompt.' }] }
      },
    }
    renderChatPanel({
      adapter,
      messageRepository: {
        headId: 'assistant-1',
        messages: [
          { parentId: null, message: buildUserMessage('user-1', 'Original prompt.') },
          { parentId: 'user-1', message: buildAssistantMessage('assistant-1', 'Original response.') },
        ],
      },
    })

    await user.hover(screen.getByTestId('chat-message-user'))
    await user.click(await screen.findByRole('button', { name: 'Edit message' }))
    const input = await screen.findByRole('textbox', { name: 'Edit chat message' })
    await user.clear(input)
    await user.type(input, 'Edited prompt.')
    await user.click(screen.getByRole('button', { name: 'Save and resend' }))

    expect(await screen.findByText('Response to the edited prompt.')).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Message branches' })).toHaveTextContent('2 of 2')
    await user.click(screen.getByRole('button', { name: 'Previous message branch' }))
    expect(await screen.findByText('Original prompt.')).toBeInTheDocument()
    expect(screen.getByText('Original response.')).toBeInTheDocument()
  })

  it('keeps a completed branch readable when regeneration fails', async () => {
    const user = userEvent.setup()
    const adapter: ChatModelAdapter = {
      async run() {
        return {
          content: [],
          status: { type: 'incomplete', reason: 'error', error: 'Connection interrupted' },
        }
      },
    }
    renderChatPanel({
      adapter,
      messageRepository: {
        headId: 'assistant-1',
        messages: [
          { parentId: null, message: buildUserMessage('user-1', 'Original prompt.') },
          { parentId: 'user-1', message: buildAssistantMessage('assistant-1', 'Original response.') },
        ],
      },
    })

    await user.hover(screen.getByTestId('chat-message-assistant'))
    await user.click(await screen.findByRole('button', { name: 'Regenerate response' }))

    await waitFor(() => {
      expect(screen.getByRole('group', { name: 'Message branches' })).toHaveTextContent('2 of 2')
    })
    await user.click(screen.getByRole('button', { name: 'Previous message branch' }))
    expect(await screen.findByText('Original response.')).toBeInTheDocument()
  })

  it('uses a square stop icon in the compact composer while generating', async () => {
    const user = userEvent.setup()
    const adapter: ChatModelAdapter = {
      async *run({ abortSignal }) {
        await new Promise<void>((resolve) => {
          abortSignal.addEventListener('abort', () => resolve(), { once: true })
        })
      },
    }
    renderChatPanel({ adapter })

    await user.type(screen.getByRole('textbox', { name: /chat input/i }), 'Keep writing')
    await user.click(screen.getByRole('button', { name: 'Send' }))

    const stop = await screen.findByRole('button', { name: 'Stop generating' })
    await resizeComposerFooter(340)

    expect(stop).toHaveAttribute('data-display', 'icon-only')
    expect(stop.querySelector('.chat-stop-icon svg')).toHaveAttribute('viewBox', '0 0 16 16')
    expect(stop.querySelector('.chat-stop-icon path')).toHaveAttribute(
      'd',
      'M0 2a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2z',
    )

    await user.click(stop)
  })

  it('uses attachment cards as the sole source-provenance UI', () => {
    renderChatPanel()

    expect(screen.queryByRole('button', { name: /sources:/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /selected text:/i })).not.toBeInTheDocument()
  })

  it('keeps warning states visible alongside the composer footer', () => {
    renderChatPanel({ warning: 'Suggestions are stale.' })

    expect(screen.getByRole('status')).toHaveTextContent('Suggestions are stale.')
    expect(screen.getByTestId('chat-status-overlay')).toBeInTheDocument()
    expect(screen.getByTestId('chat-composer-footer')).toBeInTheDocument()
  })

  it('lets users dismiss chat status overlays with the close button', async () => {
    const user = userEvent.setup()
    renderChatPanel({ warning: 'Suggestions are stale.' })

    expect(screen.getByRole('status')).toHaveTextContent(
      'Suggestions are stale.',
    )
    await user.click(screen.getByRole('button', { name: /dismiss status message/i }))

    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(screen.queryByTestId('chat-status-overlay')).not.toBeInTheDocument()
  })

  it('reduces the model picker to an icon-only trigger and switches send to icon-only below 350px', async () => {
    const user = userEvent.setup()
    renderChatPanel()

    await user.click(screen.getByRole('button', { name: /gemini model/i }))
    expect(screen.getByRole('menu', { name: /gemini model options/i })).toBeInTheDocument()

    const footer = await resizeComposerFooter(340)

    expect(footer).toHaveAttribute('data-layout', 'compact')
    expect(screen.queryByRole('menu', { name: /gemini model options/i })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /gemini model/i })).toHaveAttribute('data-display', 'icon-only')
    expect(screen.getByRole('button', { name: 'Send' })).toHaveAttribute('data-display', 'icon-only')

    await user.click(screen.getByRole('button', { name: /gemini model/i }))
    expect(screen.getByRole('menu', { name: /gemini model options/i })).toBeInTheDocument()
  })


  it('opens the overview from the detail back button', async () => {
    const user = userEvent.setup()
    const onOpenOverview = vi.fn()
    renderChatPanel({ onOpenOverview })

    await user.click(screen.getByRole('button', { name: 'Back' }))

    expect(onOpenOverview).toHaveBeenCalledTimes(1)
  })


  it('sends a message through the assistant-ui composer shell', async () => {
    const user = userEvent.setup()
    renderChatPanel()

    const input = screen.getByRole('textbox', { name: /chat input/i })
    await user.type(input, 'Please help with this paragraph')
    await user.click(screen.getByRole('button', { name: 'Send' }))

    await waitFor(() => {
      expect(screen.getByText('Please help with this paragraph')).toBeInTheDocument()
    })
  })

  it('projects a ready manifest snapshot into the Composer and removes it through the attachment primitive', async () => {
    const user = userEvent.setup()
    const onRemovePendingAttachment = vi.fn()
    const onOpenAttachmentDocument = vi.fn()
    const snapshot: WritingiAttachmentSnapshot = {
      version: 1,
      id: 'attachment-1',
      source: {
        kind: 'active-document',
        documentId: 'project/draft.md',
        documentKind: 'text',
      },
      label: 'draft.md',
      text: '# Frozen draft',
    }
    const { container } = renderChatPanel({
      pendingAttachments: [{ status: 'ready', snapshot }],
      onRemovePendingAttachment,
      onOpenAttachmentDocument,
    })

    expect(await screen.findByText('draft.md')).toBeInTheDocument()
    const composer = container.querySelector<HTMLElement>('.chat-input')
    const attachmentStrip = container.querySelector<HTMLElement>('.chat-composer-attachments')
    const input = screen.getByRole('textbox', { name: /chat input/i })
    expect(composer).toContainElement(attachmentStrip)
    expect(Array.from(composer?.children ?? []).indexOf(attachmentStrip!)).toBeLessThan(
      Array.from(composer?.children ?? []).indexOf(input),
    )
    await user.click(screen.getByRole('button', { name: 'Remove draft.md attachment' }))

    expect(onRemovePendingAttachment).toHaveBeenCalledWith('attachment-1')
    await new Promise((resolve) => window.setTimeout(resolve, 60))
    expect(onOpenAttachmentDocument).not.toHaveBeenCalled()
  })

  it('scrolls the Composer attachment strip to a newly added attachment', async () => {
    const user = userEvent.setup()
    const snapshot: WritingiAttachmentSnapshot = {
      version: 1,
      id: 'attachment-scroll',
      source: {
        kind: 'active-document',
        documentId: 'project/draft.md',
        documentKind: 'text',
      },
      label: 'draft.md',
      text: '# Frozen draft',
    }
    const AutoScrollHarness = () => {
      const runtime = useLocalRuntime(noOpAdapter)
      const [pendingAttachments, setPendingAttachments] = useState<PendingWritingiAttachment[]>([])

      return (
        <AssistantRuntimeProvider runtime={runtime}>
          <button type="button" onClick={() => setPendingAttachments([{ status: 'ready', snapshot }])}>
            Add attachment
          </button>
          <ChatPanel
            mode="thread"
            warning={null}
            staleSuggestionMessageIds={[]}
            composerFocusToken={0}
            modelOptions={modelOptions}
            selectedModelId="gemini-2.5-flash"
            onSelectModel={vi.fn()}
            onOpenOverview={vi.fn()}
            onFocusComposer={vi.fn()}
            pendingAttachments={pendingAttachments}
          />
        </AssistantRuntimeProvider>
      )
    }

    const { container } = render(<AutoScrollHarness />)
    const attachmentStrip = container.querySelector<HTMLDivElement>('.chat-composer-attachments')!
    Object.defineProperty(attachmentStrip, 'scrollWidth', { configurable: true, value: 480 })

    await user.click(screen.getByRole('button', { name: 'Add attachment' }))

    await waitFor(() => {
      expect(attachmentStrip.scrollLeft).toBe(480)
    })
  })

  it('shows the Explorer path and opens complete document attachments with the Explorer click modes', async () => {
    const user = userEvent.setup()
    const onOpenAttachmentDocument = vi.fn()
    const snapshot: WritingiAttachmentSnapshot = {
      version: 1,
      id: 'attachment-document',
      source: {
        kind: 'explorer-document',
        documentId: 'workspace/chapter/draft.md',
        documentKind: 'text',
      },
      label: 'draft.md',
      text: '# A very long frozen document snapshot that must not be the tooltip.',
    }
    renderChatPanel({
      pendingAttachments: [{ status: 'ready', snapshot }],
      getAttachmentTooltipPath: (documentId) => `project/${documentId}`,
      onOpenAttachmentDocument,
    })

    const card = (await screen.findByText('draft.md')).closest('.chat-attachment-card')
    expect(card).toHaveAttribute('data-tooltip', 'project/workspace/chapter/draft.md')
    expect(card).not.toHaveAttribute('data-tooltip-multiline')

    await user.click(card!)
    await waitFor(() => {
      expect(onOpenAttachmentDocument).toHaveBeenCalledWith('workspace/chapter/draft.md', 'preview')
    })

    onOpenAttachmentDocument.mockClear()
    await user.dblClick(card!)
    await new Promise((resolve) => window.setTimeout(resolve, 60))
    expect(onOpenAttachmentDocument).toHaveBeenCalledTimes(1)
    expect(onOpenAttachmentDocument).toHaveBeenCalledWith('workspace/chapter/draft.md', 'locked')
  })

  it('does not render a transient card while a snapshot is being captured', () => {
    renderChatPanel({
      pendingAttachments: [{
        status: 'reading',
        id: 'attachment-reading',
        label: 'draft.md',
        source: {
          kind: 'active-document',
          documentId: 'project/draft.md',
          documentKind: 'text',
        },
      }],
    })

    expect(screen.queryByText('Reading snapshot…')).not.toBeInTheDocument()
    expect(screen.queryByText('draft.md')).not.toBeInTheDocument()
  })

  it('shows exactly one PDF card throughout a snapshot replacement', async () => {
    const snapshot: WritingiAttachmentSnapshot = {
      version: 1, id: 'old', label: 'paper.pdf', text: 'Original',
      source: { kind: 'active-document', documentId: 'paper.pdf', documentKind: 'pdf' },
    }
    const counts: number[] = []
    const Harness = ({ attachment }: { attachment: PendingWritingiAttachment }) => {
      const runtime = useLocalRuntime(noOpAdapter)
      return (
        <AssistantRuntimeProvider runtime={runtime}>
          <Profiler id="composer" onRender={() => {
            counts.push(document.querySelectorAll('.chat-composer-attachments .chat-attachment-card').length)
          }}>
            <ChatPanel mode="thread" warning={null} staleSuggestionMessageIds={[]} composerFocusToken={0}
              modelOptions={modelOptions} selectedModelId="gemini-2.5-flash" onSelectModel={vi.fn()}
              onOpenOverview={vi.fn()} onFocusComposer={vi.fn()} pendingAttachments={[attachment]} />
          </Profiler>
        </AssistantRuntimeProvider>
      )
    }
    const { rerender } = render(<Harness attachment={{ status: 'ready', snapshot }} />)
    await screen.findByText('Original')
    counts.length = 0
    rerender(<Harness attachment={{ status: 'reading', id: 'new', label: snapshot.label, source: snapshot.source }} />)
    expect(screen.getByRole('status')).toBeInTheDocument()
    rerender(<Harness attachment={{ status: 'ready', snapshot: { ...snapshot, id: 'new', text: 'Updated' } }} />)
    await screen.findByText('Updated')
    expect(new Set(counts)).toEqual(new Set([1]))
  })

  it('keeps the snapshot loading card visible while PDF text is being extracted', () => {
    renderChatPanel({
      pendingAttachments: [{
        status: 'reading',
        id: 'attachment-reading-pdf',
        label: 'research.pdf',
        source: {
          kind: 'active-document',
          documentId: 'project/research.pdf',
          documentKind: 'pdf',
        },
      }],
    })

    expect(screen.getByRole('status')).toHaveTextContent('Reading snapshot…')
    expect(screen.getByText('research.pdf')).toBeInTheDocument()
  })

  it('blocks sending while a document snapshot is captured without showing a status banner', () => {
    renderChatPanel({ isAttachmentSnapshotPending: true })

    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled()
    expect(screen.queryByText('Wait for the Document snapshot to finish before sending.')).not.toBeInTheDocument()
  })

  it('shows a compact selected-text preview with the complete frozen text as its accessible tooltip description', async () => {
    const text = 'Exact selected text.\nIncluding its complete second line.'
    const snapshot: WritingiAttachmentSnapshot = {
      version: 1,
      id: 'attachment-selection',
      source: {
        kind: 'editor-selection',
        documentId: 'project/draft.md',
        documentKind: 'text',
      },
      label: 'Selection from draft.md',
      text,
    }
    renderChatPanel({ pendingAttachments: [{ status: 'ready', snapshot }] })

    const remove = await screen.findByRole('button', { name: 'Remove Selection from draft.md attachment' })
    const card = remove.closest('.chat-attachment-card')
    expect(card).toHaveTextContent('Exact selected text. Including its complete second line.')
    expect(card).toHaveAttribute('data-tooltip', text)
    expect(remove).toHaveAccessibleDescription(text)
  })

  it('shows a pending PDF text selection with the same complete accessible preview', async () => {
    const text = 'Exact PDF selection.\nIncluding its complete second line.'
    const snapshot: WritingiAttachmentSnapshot = {
      version: 1,
      id: 'attachment-pdf-selection',
      source: {
        kind: 'pdf-selection',
        documentId: 'project/research.pdf',
        documentKind: 'pdf',
      },
      label: 'Selection from research.pdf',
      text,
    }
    renderChatPanel({ pendingAttachments: [{ status: 'ready', snapshot }] })

    const remove = await screen.findByRole('button', { name: 'Remove Selection from research.pdf attachment' })
    const card = remove.closest('.chat-attachment-card')
    expect(card).toHaveTextContent('Exact PDF selection. Including its complete second line.')
    expect(card?.querySelector('.chat-attachment-card-preview')).toHaveTextContent('Exact PDF selection. Including its complete second line.')
    expect(card).toHaveAttribute('data-tooltip', text)
    expect(remove).toHaveAccessibleDescription(text)
  })

  it('presents a pending PDF Highlight with its page and complete accessible snapshot', async () => {
    const onOpenSource = vi.fn()
    const snapshot: WritingiAttachmentSnapshot = {
      version: 1,
      id: 'attachment-highlight',
      source: {
        kind: 'pdf-highlight',
        documentId: 'project/research.pdf',
        documentKind: 'pdf',
        highlightId: 'highlight-7',
        pageNumber: 7,
      },
      label: 'research.pdf',
      text: 'Complete Highlight text, including details beyond the compact preview.',
    }
    renderChatPanel({ pendingAttachments: [{ status: 'ready', snapshot }], onOpenSource })

    const card = await screen.findByLabelText('Attached PDF Highlight research.pdf, page 7')
    expect(card).toHaveTextContent('research.pdf')
    expect(card).toHaveTextContent('PDF · Page 7')
    expect(card).toHaveAccessibleDescription(snapshot.text)
    expect(card).toHaveAttribute('data-tooltip', snapshot.text)
    expect(card).toHaveAttribute('tabindex', '0')
    await userEvent.setup().click(card)
    expect(onOpenSource).toHaveBeenCalledWith(snapshot.source)
  })

  it('uses the compact path and Explorer open modes for a persisted document attachment', async () => {
    const onOpenAttachmentDocument = vi.fn()
    const snapshot: WritingiAttachmentSnapshot = {
      version: 1,
      id: 'attachment-history',
      source: {
        kind: 'active-document',
        documentId: 'project/draft.md',
        documentKind: 'text',
      },
      label: 'draft.md',
      text: '# Frozen history',
    }
    const relatedSnapshot: WritingiAttachmentSnapshot = {
      ...snapshot,
      id: 'attachment-history-related',
      source: {
        kind: 'explorer-document',
        documentId: 'project/notes.md',
        documentKind: 'text',
      },
      label: 'notes.md',
    }
    const message: ThreadMessageLike = {
      id: 'user-attachment',
      role: 'user',
      content: [
        { type: 'data', name: WRITINGI_ATTACHMENT_DATA_NAME, data: snapshot },
        { type: 'data', name: WRITINGI_ATTACHMENT_DATA_NAME, data: relatedSnapshot },
        { type: 'text', text: 'Review this snapshot' },
      ],
    }

    renderChatPanel({
      messages: [message],
      getAttachmentTooltipPath: (documentId) => `project/${documentId}`,
      onOpenAttachmentDocument,
    })

    const card = await screen.findByLabelText('Attached source draft.md')
    const relatedCard = await screen.findByLabelText('Attached source notes.md')
    const attachmentStrip = card.closest('.chat-history-attachments')
    expect(card).toHaveTextContent('draft.md')
    expect(card).toHaveAttribute('data-tooltip', 'project/project/draft.md')
    expect(card).not.toHaveAttribute('data-tooltip-multiline')
    expect(attachmentStrip).toContainElement(relatedCard)
    expect(screen.getByText('Review this snapshot')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Remove draft.md attachment' })).not.toBeInTheDocument()

    fireEvent.click(card)
    await waitFor(() => {
      expect(onOpenAttachmentDocument).toHaveBeenCalledWith('project/draft.md', 'preview')
    })

    onOpenAttachmentDocument.mockClear()
    fireEvent.doubleClick(card)
    await new Promise((resolve) => window.setTimeout(resolve, 60))
    expect(onOpenAttachmentDocument).toHaveBeenCalledTimes(1)
    expect(onOpenAttachmentDocument).toHaveBeenCalledWith('project/draft.md', 'locked')
  })

  it('renders a persisted PDF Highlight as a focusable read-only page preview while offline', async () => {
    const onOpenSource = vi.fn()
    const text = 'Frozen Highlight evidence remains readable after its PDF closes.'
    const snapshot: WritingiAttachmentSnapshot = {
      version: 1,
      id: 'attachment-highlight-history',
      source: {
        kind: 'pdf-highlight',
        documentId: 'project/research.pdf',
        documentKind: 'pdf',
        highlightId: 'highlight-4',
        pageNumber: 4,
      },
      label: 'research.pdf',
      text,
    }
    const message: ThreadMessageLike = {
      id: 'user-highlight',
      role: 'user',
      content: [
        { type: 'data', name: WRITINGI_ATTACHMENT_DATA_NAME, data: snapshot },
        { type: 'text', text: 'Use this evidence' },
      ],
    }

    renderChatPanel({
      messages: [message],
      unavailableMessage: 'Assistant services are unavailable.',
      onOpenSource,
    })

    const card = await screen.findByLabelText('Attached PDF Highlight research.pdf, page 4')
    expect(card).toHaveTextContent('PDF · Page 4')
    expect(card).toHaveAccessibleDescription(text)
    expect(card).toHaveAttribute('data-tooltip', text)
    expect(card).toHaveAttribute('tabindex', '0')
    await userEvent.setup().click(card)
    expect(onOpenSource).toHaveBeenCalledWith(snapshot.source)
    expect(screen.queryByRole('button', { name: 'Remove research.pdf attachment' })).not.toBeInTheDocument()
  })

  it('renders a persisted selected-text attachment as a focusable read-only preview', async () => {
    const text = 'Frozen selection from the original editor state.'
    const snapshot: WritingiAttachmentSnapshot = {
      version: 1,
      id: 'attachment-selection-history',
      source: {
        kind: 'editor-selection',
        documentId: 'project/draft.md',
        documentKind: 'text',
      },
      label: 'Selection from draft.md',
      text,
    }
    const message: ThreadMessageLike = {
      id: 'user-selection-attachment',
      role: 'user',
      content: [
        { type: 'data', name: WRITINGI_ATTACHMENT_DATA_NAME, data: snapshot },
        { type: 'text', text: 'Use this selection' },
      ],
    }

    renderChatPanel({ messages: [message] })

    const card = await screen.findByLabelText('Attached source Selection from draft.md')
    expect(card).toHaveAttribute('tabindex', '0')
    expect(card).toHaveAttribute('data-tooltip', text)
    expect(card).toHaveAccessibleDescription(text)
    expect(card).toHaveTextContent(text)
    expect(card.querySelector('.chat-attachment-card-preview')).toHaveTextContent(text)
    expect(screen.queryByRole('button', { name: /Remove Selection from draft\.md attachment/ })).toBeNull()
  })

  it('renders a persisted PDF text selection after its source surface disappears', async () => {
    const text = 'Frozen selection from the closed PDF surface.'
    const snapshot: WritingiAttachmentSnapshot = {
      version: 1,
      id: 'attachment-pdf-selection-history',
      source: {
        kind: 'pdf-selection',
        documentId: 'project/research.pdf',
        documentKind: 'pdf',
      },
      label: 'Selection from research.pdf',
      text,
    }
    const message: ThreadMessageLike = {
      id: 'user-pdf-selection-attachment',
      role: 'user',
      content: [
        { type: 'data', name: WRITINGI_ATTACHMENT_DATA_NAME, data: snapshot },
        { type: 'text', text: 'Use this PDF selection' },
      ],
    }

    renderChatPanel({ messages: [message] })

    const card = await screen.findByLabelText('Attached source Selection from research.pdf')
    expect(card).toHaveAttribute('tabindex', '0')
    expect(card).toHaveAttribute('data-tooltip', text)
    expect(card).toHaveAccessibleDescription(text)
    expect(card).toHaveTextContent(text)
  })

  it('keeps an unreadable pending source visible and blocks sending without a chat status banner', async () => {
    const user = userEvent.setup()
    const onRemovePendingAttachment = vi.fn()
    const error = 'Could not read snapshot text for missing.pdf.'
    renderChatPanel({
      pendingAttachments: [{
        status: 'error',
        id: 'attachment-error',
        label: 'missing.pdf',
        source: {
          kind: 'active-document',
          documentId: 'project/missing.pdf',
          documentKind: 'pdf',
        },
        error,
      }],
      onRemovePendingAttachment,
      attachmentBlockMessage: error,
    })

    expect(screen.getByRole('alert')).toHaveTextContent(error)
    expect(screen.queryByRole('status')).toBeNull()
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Remove missing.pdf attachment' }))
    expect(onRemovePendingAttachment).toHaveBeenCalledWith('attachment-error')
  })

  it('retains the pending snapshot when assistant connectivity blocks handoff', async () => {
    const onRemovePendingAttachment = vi.fn()
    const snapshot: WritingiAttachmentSnapshot = {
      version: 1,
      id: 'attachment-offline',
      source: {
        kind: 'editor-selection',
        documentId: 'project/draft.md',
        documentKind: 'text',
      },
      label: 'Selection from draft.md',
      text: 'Offline selected text',
    }
    renderChatPanel({
      pendingAttachments: [{ status: 'ready', snapshot }],
      onRemovePendingAttachment,
      unavailableMessage: 'Assistant services are unavailable.',
    })

    expect(await screen.findByText('Selection from draft.md')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled()
    expect(onRemovePendingAttachment).not.toHaveBeenCalled()
    expect(screen.queryByTestId('chat-message-user')).not.toBeInTheDocument()
  })

  it('aborts composer submission when the pre-send hook returns false', async () => {
    const user = userEvent.setup()
    const onBeforeSend = vi.fn(() => false)
    renderChatPanel({ onBeforeSend })

    const input = screen.getByRole('textbox', { name: /chat input/i })
    await user.type(input, 'Please do not send this yet')
    await user.click(screen.getByRole('button', { name: 'Send' }))

    expect(onBeforeSend).toHaveBeenCalledTimes(1)
    expect(onBeforeSend).toHaveBeenCalledWith('Please do not send this yet')
    expect(screen.queryByTestId('chat-message-user')).not.toBeInTheDocument()
    expect(screen.getByTestId('chat-empty-state')).toBeInTheDocument()
  })

  it('blocks overview composer submission when the pre-send hook returns false', async () => {
    const user = userEvent.setup()
    const onBeforeSend = vi.fn(() => false)
    renderChatPanel({
      mode: 'overview',
      onBeforeSend,
    })

    const input = screen.getByRole('textbox', { name: /chat input/i })
    await user.type(input, '/edit improve clarity')
    await user.click(screen.getByRole('button', { name: 'Send' }))

    expect(onBeforeSend).toHaveBeenCalledWith('/edit improve clarity')
    expect(screen.queryByTestId('chat-message-user')).not.toBeInTheDocument()
  })

  it('discovers saved slash commands in the existing Composer input', async () => {
    const user = userEvent.setup()
    renderChatPanel({ slashCommands: [{ id: 'custom:12345678-1234-4234-8234-123456789abc', name: 'translate', prompt: 'Translate.', mode: 'chat' }] })
    const input = screen.getByRole('textbox', { name: /chat input/i })
    await user.type(input, '/')
    expect(await screen.findByRole('option', { name: /\/translate/i })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: /\/edit/i })).toBeInTheDocument()
    await user.click(screen.getByRole('option', { name: /\/translate/i }))
    expect(input).toHaveValue('/translate ')
    expect(screen.getAllByRole('textbox', { name: /chat input/i })).toHaveLength(1)
  })

  it('warns and blocks slash commands without an active editable Document', async () => {
    const user = userEvent.setup()
    renderChatPanel({
      hasActiveEditableDocument: false,
      slashCommands: [{ id: 'custom:12345678-1234-4234-8234-123456789abc', name: 'translate', prompt: 'Translate.', mode: 'chat' }],
    })
    const input = screen.getByRole('textbox', { name: /chat input/i })
    const sendButton = screen.getByRole('button', { name: 'Send' })

    await user.type(input, '/')
    await user.click(await screen.findByRole('option', { name: /\/edit/i }))

    expect(screen.getByRole('status')).toHaveTextContent('Select an editable Document before sending a slash command.')
    expect(sendButton).toBeDisabled()
    await user.keyboard('{Enter}')
    expect(screen.queryByTestId('chat-message-user')).not.toBeInTheDocument()

    await user.clear(input)
    await user.type(input, '/')
    await user.click(await screen.findByRole('option', { name: /\/translate/i }))

    expect(screen.getByRole('status')).toHaveTextContent('Select an editable Document before sending a slash command.')
    expect(sendButton).toBeDisabled()

    await user.clear(input)
    await user.type(input, 'Explain this topic')

    expect(screen.queryByText('Select an editable Document before sending a slash command.')).not.toBeInTheDocument()
    expect(sendButton).toBeEnabled()
  })
})
