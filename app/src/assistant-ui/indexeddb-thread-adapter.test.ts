import { IDBFactory } from 'fake-indexeddb'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { MessageFormatAdapter } from '@assistant-ui/react'
import type { UIMessage } from 'ai'
import {
  DEFAULT_THREAD_TITLE,
  IndexedDbThreadRepository,
  RepositoryHistoryAdapter,
  createHttpThreadTitleGenerator,
  createIndexedDbThreadAdapter,
} from './indexeddb-thread-adapter'
import {
  WRITINGI_ATTACHMENT_DATA_PART_TYPE,
  type WritingiAttachmentSnapshot,
} from '../utils/chat-attachments'

type TestMessage = { id: string; text: string }
type TestStorage = { text: string }

const formatAdapter: MessageFormatAdapter<TestMessage, TestStorage> = {
  format: 'test/v1',
  encode: ({ message }) => ({ text: message.text }),
  decode: ({ id, parent_id, content }) => ({
    parentId: parent_id,
    message: { id, text: content.text },
  }),
  getId: (message) => message.id,
}

const formattedHistory = (repository: IndexedDbThreadRepository, threadId = 'thread-1') => (
  new RepositoryHistoryAdapter(repository, () => threadId, async () => threadId).withFormat(formatAdapter)
)

const uiMessageFormat: MessageFormatAdapter<UIMessage, Omit<UIMessage, 'id'>> = {
  format: 'ai-sdk/v6',
  encode: ({ message: { id: _id, ...message } }) => message,
  decode: ({ id, parent_id, content }) => ({
    parentId: parent_id,
    message: { id, ...content },
  }),
  getId: (message) => message.id,
}

const writeRawMessage = async (record: Record<string, unknown>) => {
  const request = indexedDB.open('ai-writing-ide-chat', 3)
  const database = await new Promise<IDBDatabase>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction('messages', 'readwrite')
    transaction.objectStore('messages').put(record)
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error)
    transaction.onabort = () => reject(transaction.error)
  })
  database.close()
}

const createLegacyChatViewState = async () => {
  const request = indexedDB.open('ai-writing-ide-chat', 2)
  await new Promise<void>((resolve, reject) => {
    request.onupgradeneeded = () => {
      const database = request.result
      database.createObjectStore('threads', { keyPath: 'remoteId' })
      const messages = database.createObjectStore('messages', { keyPath: 'key' })
      messages.createIndex('threadId', 'threadId')
      database.createObjectStore('heads', { keyPath: 'threadId' })
      const viewState = database.createObjectStore('view-state', { keyPath: 'key' })
      viewState.put({ key: 'chat-panel', mode: 'thread', threadId: 'last-opened-thread' })
    }
    request.onsuccess = () => {
      request.result.close()
      resolve()
    }
    request.onerror = () => reject(request.error)
  })
}

describe('IndexedDB assistant-ui thread adapter', () => {
  beforeEach(() => {
    vi.stubGlobal('indexedDB', new IDBFactory())
    localStorage.clear()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('round-trips AI SDK formatted appends through encode and decode', async () => {
    const repository = new IndexedDbThreadRepository()
    await repository.initializeThread('thread-1')
    const history = formattedHistory(repository)

    await history.append({ parentId: null, message: { id: 'user-1', text: 'Stored prompt' } })
    await history.append({ parentId: 'user-1', message: { id: 'assistant-1', text: 'Stored reply' } })

    await expect(history.load()).resolves.toEqual({
      headId: 'assistant-1',
      messages: [
        { parentId: null, message: { id: 'user-1', text: 'Stored prompt' } },
        { parentId: 'user-1', message: { id: 'assistant-1', text: 'Stored reply' } },
      ],
    })
    await expect(repository.loadEntries('thread-1')).resolves.toEqual(expect.arrayContaining([
      expect.objectContaining({ id: 'user-1', message: { text: 'Stored prompt' }, runConfig: { format: 'test/v1' } }),
      expect.objectContaining({ id: 'assistant-1', message: { text: 'Stored reply' }, runConfig: { format: 'test/v1' } }),
    ]))
  })

  it('updates an existing formatted message without replacing the selected branch', async () => {
    const repository = new IndexedDbThreadRepository()
    await repository.initializeThread('thread-1')
    const history = formattedHistory(repository)

    await history.append({ parentId: null, message: { id: 'user-1', text: 'Prompt' } })
    await history.append({ parentId: 'user-1', message: { id: 'assistant-1', text: 'Draft reply' } })
    await history.append({ parentId: 'user-1', message: { id: 'assistant-2', text: 'Alternate reply' } })
    await repository.setSelectedHead('thread-1', 'assistant-1')
    await history.update?.({ parentId: 'user-1', message: { id: 'assistant-1', text: 'Final reply' } }, 'assistant-1')

    await expect(history.load()).resolves.toMatchObject({
      headId: 'assistant-1',
      messages: expect.arrayContaining([
        { parentId: 'user-1', message: { id: 'assistant-1', text: 'Final reply' } },
      ]),
    })
  })

  it('deletes formatted messages and falls back to the selected message parent', async () => {
    const repository = new IndexedDbThreadRepository()
    await repository.initializeThread('thread-1')
    const history = formattedHistory(repository)
    const root = { parentId: null, message: { id: 'user-1', text: 'Prompt' } }
    const reply = { parentId: 'user-1', message: { id: 'assistant-1', text: 'Reply' } }

    await history.append(root)
    await history.append(reply)
    await history.delete?.([reply])

    await expect(history.load()).resolves.toEqual({
      headId: 'user-1',
      messages: [root],
    })
  })

  it('persists an explicit branch selection through the AI SDK callback and restores it offline', async () => {
    const fetchRequest = vi.fn()
    vi.stubGlobal('fetch', fetchRequest)
    localStorage.setItem('writing-ide-chat-threads', 'legacy chat must stay untouched')
    const repository = new IndexedDbThreadRepository()
    await repository.initializeThread('thread-1')
    const history = formattedHistory(repository)
    await history.append({ parentId: null, message: { id: 'user-1', text: 'Prompt' } })
    await history.append({ parentId: 'user-1', message: { id: 'assistant-original', text: 'Original' } })
    await history.append({ parentId: 'user-1', message: { id: 'assistant-alternate', text: 'Alternate' } })

    const adapter = createIndexedDbThreadAdapter({ repository })
    await adapter.unstable_onBranchChange('thread-1', {
      headId: 'assistant-original',
      visibleMessageIds: ['user-1', 'assistant-original'],
    })

    const reloaded = formattedHistory(new IndexedDbThreadRepository())
    await expect(reloaded.load()).resolves.toMatchObject({
      headId: 'assistant-original',
      messages: [
        { parentId: null, message: { id: 'user-1', text: 'Prompt' } },
        { parentId: 'user-1', message: { id: 'assistant-original', text: 'Original' } },
        { parentId: 'user-1', message: { id: 'assistant-alternate', text: 'Alternate' } },
      ],
    })
    expect(fetchRequest).not.toHaveBeenCalled()
    expect(localStorage.getItem('writing-ide-chat-threads')).toBe('legacy chat must stay untouched')
  })

  it('skips malformed, orphaned, and incompatible IndexedDB records', async () => {
    const repository = new IndexedDbThreadRepository()
    await repository.initializeThread('thread-1')
    const history = formattedHistory(repository)
    await history.append({ parentId: null, message: { id: 'valid', text: 'Readable' } })
    await writeRawMessage({
      key: 'thread-1:orphan', threadId: 'thread-1', id: 'orphan', parentId: 'missing',
      message: { text: 'Hidden' }, runConfig: { format: 'test/v1' }, sequence: 1,
    })
    await writeRawMessage({
      key: 'thread-1:wrong-format', threadId: 'thread-1', id: 'wrong-format', parentId: 'valid',
      message: { text: 'Hidden' }, runConfig: { format: 'other/v1' }, sequence: 2,
    })
    await writeRawMessage({
      key: 'thread-1:invalid-content', threadId: 'thread-1', id: 'invalid-content', parentId: 'valid',
      message: 'not an object', runConfig: { format: 'test/v1' }, sequence: 3,
    })

    await expect(history.load()).resolves.toEqual({
      headId: 'valid',
      messages: [{ parentId: null, message: { id: 'valid', text: 'Readable' } }],
    })
  })

  it('keeps branch selection usable when IndexedDB is unavailable', async () => {
    const unavailable = new Error('IndexedDB is unavailable.')
    vi.stubGlobal('indexedDB', { open: vi.fn(() => { throw unavailable }) })
    const adapter = createIndexedDbThreadAdapter()

    await expect(adapter.list()).rejects.toThrow('IndexedDB is unavailable.')
    await expect(adapter.unstable_onBranchChange('thread-1', {
      headId: 'assistant-1',
      visibleMessageIds: ['assistant-1'],
    })).resolves.toBeUndefined()
  })

  it('round-trips a complete attachment data part through the existing AI SDK withFormat history', async () => {
    const repository = new IndexedDbThreadRepository()
    await repository.initializeThread('thread-attachment')
    const history = new RepositoryHistoryAdapter(
      repository,
      () => 'thread-attachment',
      async () => 'thread-attachment',
    ).withFormat(uiMessageFormat)
    const snapshot: WritingiAttachmentSnapshot = {
      version: 1,
      id: 'attachment-1',
      source: {
        kind: 'editor-selection',
        documentId: 'project/draft.md',
        documentKind: 'text',
      },
      label: 'Selection from draft.md',
      text: 'Complete frozen selection',
    }
    const message: UIMessage = {
      id: 'user-attachment',
      role: 'user',
      parts: [
        { type: WRITINGI_ATTACHMENT_DATA_PART_TYPE, data: snapshot },
        { type: 'text', text: 'Review this' },
      ],
    }

    await history.append({ parentId: null, message })

    await expect(history.load()).resolves.toEqual({
      headId: 'user-attachment',
      messages: [{ parentId: null, message }],
    })
  })

  it('round-trips sent PDF Highlight identity, page, and text without its originating PDF', async () => {
    const repository = new IndexedDbThreadRepository()
    await repository.initializeThread('thread-highlight')
    const history = new RepositoryHistoryAdapter(
      repository,
      () => 'thread-highlight',
      async () => 'thread-highlight',
    ).withFormat(uiMessageFormat)
    const snapshot: WritingiAttachmentSnapshot = {
      version: 1,
      id: 'attachment-highlight',
      source: {
        kind: 'pdf-highlight',
        documentId: 'project/research.pdf',
        documentKind: 'pdf',
        highlightId: 'highlight-9',
        pageNumber: 9,
      },
      label: 'research.pdf',
      text: 'Complete frozen Highlight evidence',
    }
    const message: UIMessage = {
      id: 'user-highlight',
      role: 'user',
      parts: [
        { type: WRITINGI_ATTACHMENT_DATA_PART_TYPE, data: snapshot },
        { type: 'text', text: 'Explain this evidence' },
      ],
    }

    await history.append({ parentId: null, message })

    await expect(history.load()).resolves.toEqual({
      headId: 'user-highlight',
      messages: [{ parentId: null, message }],
    })
  })

  it('removes the retired persisted chat-view store during upgrade', async () => {
    await createLegacyChatViewState()

    await new IndexedDbThreadRepository().listThreads()

    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('ai-writing-ide-chat')
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    expect(database.objectStoreNames.contains('view-state')).toBe(false)
    database.close()
  })

  it('archives and permanently deletes only the targeted IndexedDB thread graph', async () => {
    const repository = new IndexedDbThreadRepository()
    const adapter = createIndexedDbThreadAdapter({ repository })
    await adapter.initialize('thread-1')
    await adapter.initialize('thread-2')
    await formattedHistory(repository, 'thread-1').append({ parentId: null, message: { id: 'message-1', text: 'One' } })
    await formattedHistory(repository, 'thread-2').append({ parentId: null, message: { id: 'message-2', text: 'Two' } })

    await adapter.archive('thread-1')
    await expect(repository.getThread('thread-1')).resolves.toMatchObject({ status: 'archived' })
    await adapter.unarchive('thread-1')
    await adapter.delete('thread-1')

    await expect(repository.getThread('thread-1')).resolves.toBeNull()
    await expect(formattedHistory(repository, 'thread-1').load()).resolves.toEqual({ messages: [] })
    await expect(formattedHistory(repository, 'thread-2').load()).resolves.toMatchObject({ headId: 'message-2' })
  })

  it('persists generated titles and retains the fallback while title generation is offline', async () => {
    const repository = new IndexedDbThreadRepository()
    const adapter = createIndexedDbThreadAdapter({ repository, generateTitle: async () => 'A focused draft review' })
    await adapter.initialize('thread-1')
    const titleStream = await adapter.generateTitle('thread-1', [] as never)
    await titleStream.pipeTo(new WritableStream())
    await expect(repository.getThread('thread-1')).resolves.toMatchObject({ title: 'A focused draft review' })

    const fetchTitle = vi.fn()
    const offline = createIndexedDbThreadAdapter({
      repository,
      generateTitle: createHttpThreadTitleGenerator({
        endpoint: '/api/threads/title',
        isAvailable: () => false,
        getRequestBody: () => ({}),
        fetch: fetchTitle,
      }),
    })
    await offline.initialize('thread-2')
    const offlineTitleStream = await offline.generateTitle('thread-2', [] as never)
    await offlineTitleStream.pipeTo(new WritableStream())
    await expect(repository.getThread('thread-2')).resolves.toMatchObject({ title: DEFAULT_THREAD_TITLE })
    expect(fetchTitle).not.toHaveBeenCalled()
  })

  it('rejects a blocked database upgrade instead of leaving chat hydration pending', async () => {
    const request = {
      error: null,
      onblocked: null as ((event: Event) => void) | null,
      onerror: null,
      onsuccess: null,
      onupgradeneeded: null,
    } as unknown as IDBOpenDBRequest
    vi.stubGlobal('indexedDB', { open: vi.fn(() => request) })
    const loading = new IndexedDbThreadRepository().listThreads()
    request.onblocked?.(new Event('blocked') as IDBVersionChangeEvent)

    await expect(loading).rejects.toThrow(/blocked by another open Writingi window/i)
  })
})
