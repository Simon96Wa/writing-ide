import { createAssistantStream } from 'assistant-stream'
import {
  useAui,
  type ExternalStoreBranchChange,
  type GenericThreadHistoryAdapter,
  type MessageFormatAdapter,
  type MessageFormatItem,
  type RemoteThreadListAdapter,
  type RuntimeAdapters,
  type ThreadMessage,
  type ThreadHistoryAdapter,
} from '@assistant-ui/react'
import { useEffect, useMemo, useRef, useState } from 'react'

const DATABASE_NAME = 'ai-writing-ide-chat'
const DATABASE_VERSION = 3
const THREAD_STORE = 'threads'
const MESSAGE_STORE = 'messages'
const HEAD_STORE = 'heads'
export const DEFAULT_THREAD_TITLE = 'New chat'

type ThreadStatus = 'regular' | 'archived'

export type StoredThread = {
  remoteId: string
  status: ThreadStatus
  title?: string
  custom?: Record<string, unknown>
  createdAt: number
  updatedAt: number
}

export type StoredMessage = {
  key: string
  threadId: string
  id: string
  parentId: string | null
  message: unknown
  runConfig?: unknown
  sequence: number
}

type StoredHead = { threadId: string; headId: string | null }

export type ThreadTitleGenerator = (messages: readonly ThreadMessage[]) => Promise<string | null>

type HttpThreadTitleGeneratorOptions = {
  endpoint: string
  isAvailable: () => boolean
  getRequestBody: () => Promise<Record<string, unknown>> | Record<string, unknown>
  fetch?: typeof globalThis.fetch
}

const normalizeTitle = (value: string) => value.replace(/\s+/g, ' ').trim().slice(0, 80)

/**
 * Title requests are deliberately capability-gated here, before fetch is invoked.
 * This keeps offline and otherwise unavailable sessions entirely local.
 */
export const createHttpThreadTitleGenerator = ({
  endpoint,
  isAvailable,
  getRequestBody,
  fetch: fetchImplementation = globalThis.fetch,
}: HttpThreadTitleGeneratorOptions): ThreadTitleGenerator => async (messages) => {
  if (!isAvailable()) return null

  try {
    const response = await fetchImplementation(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        ...(await getRequestBody()),
        messages,
      }),
    })
    if (!response.ok) return null
    const body: unknown = await response.json()
    const title = isRecord(body) && typeof body.title === 'string' ? normalizeTitle(body.title) : ''
    return title || null
  } catch {
    return null
  }
}

export type ThreadRepository = {
  listThreads(): Promise<StoredThread[]>
  initializeThread(remoteId: string): Promise<void>
  updateThread(remoteId: string, update: (thread: StoredThread) => void): Promise<void>
  deleteThread(remoteId: string): Promise<void>
  getThread(remoteId: string): Promise<StoredThread | null>
  getSelectedHead(threadId: string): Promise<string | null | undefined>
  setSelectedHead(threadId: string, headId: string | null): Promise<void>
  deleteEntries(threadId: string, messageIds: readonly string[]): Promise<void>
  loadEntries(threadId: string): Promise<StoredMessage[]>
  upsertEntry(threadId: string, id: string, parentId: string | null, content: unknown, format: string): Promise<void>
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

const isStoredThread = (value: unknown): value is StoredThread => (
  isRecord(value)
  && typeof value.remoteId === 'string'
  && (value.status === 'regular' || value.status === 'archived')
  && typeof value.createdAt === 'number'
  && typeof value.updatedAt === 'number'
  && (value.title === undefined || typeof value.title === 'string')
  && (value.custom === undefined || isRecord(value.custom))
)

const isStoredMessage = (value: unknown): value is StoredMessage => (
  isRecord(value)
  && typeof value.key === 'string'
  && typeof value.threadId === 'string'
  && typeof value.id === 'string'
  && (value.parentId === null || typeof value.parentId === 'string')
  && typeof value.sequence === 'number'
)

/** Native IndexedDB repository; it deliberately never reads legacy localStorage keys. */
export class IndexedDbThreadRepository implements ThreadRepository {
  private dbPromise: Promise<IDBDatabase> | null = null

  private open(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise
    const openPromise = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION)
      const fail = (error: Error) => {
        if (this.dbPromise === openPromise) this.dbPromise = null
        reject(error)
      }

      request.onerror = () => fail(request.error ?? new Error('Chat storage is unavailable.'))
      request.onblocked = () => fail(new Error(
        'Chat storage is blocked by another open Writingi window. Close other Writingi tabs or windows and reopen this page.',
      ))
      request.onsuccess = () => {
        const db = request.result
        db.onversionchange = () => {
          db.close()
          if (this.dbPromise === openPromise) this.dbPromise = null
        }
        resolve(db)
      }
      request.onupgradeneeded = () => {
        const db = request.result
        if (!db.objectStoreNames.contains(THREAD_STORE)) db.createObjectStore(THREAD_STORE, { keyPath: 'remoteId' })
        if (!db.objectStoreNames.contains(MESSAGE_STORE)) {
          const messages = db.createObjectStore(MESSAGE_STORE, { keyPath: 'key' })
          messages.createIndex('threadId', 'threadId')
        }
        if (!db.objectStoreNames.contains(HEAD_STORE)) db.createObjectStore(HEAD_STORE, { keyPath: 'threadId' })
        if (db.objectStoreNames.contains('view-state')) db.deleteObjectStore('view-state')
      }
    })
    this.dbPromise = openPromise
    return openPromise
  }

  private async read<T>(storeName: string, operation: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    const db = await this.open()
    return new Promise((resolve, reject) => {
      let settled = false
      const fail = (error: Error) => {
        if (settled) return
        settled = true
        reject(error)
      }
      try {
        const transaction = db.transaction(storeName, 'readonly')
        transaction.onerror = () => fail(transaction.error ?? new Error('Could not read chat storage.'))
        transaction.onabort = () => fail(transaction.error ?? new Error('Could not read chat storage.'))
        const request = operation(transaction.objectStore(storeName))
        request.onerror = () => fail(request.error ?? new Error('Could not read chat storage.'))
        request.onsuccess = () => {
          if (settled) return
          settled = true
          resolve(request.result)
        }
      } catch (error) {
        fail(error instanceof Error ? error : new Error('Could not read chat storage.'))
      }
    })
  }

  async listThreads(): Promise<StoredThread[]> {
    const entries = await this.read(THREAD_STORE, (store) => store.getAll())
    return Array.isArray(entries)
      ? entries.filter(isStoredThread).sort((left, right) => right.updatedAt - left.updatedAt || right.remoteId.localeCompare(left.remoteId))
      : []
  }

  async initializeThread(remoteId: string): Promise<void> {
    const existing = await this.getThread(remoteId)
    if (existing) return
    const now = Date.now()
    await this.write([THREAD_STORE], (transaction) => transaction.objectStore(THREAD_STORE).put({
      remoteId, status: 'regular', title: DEFAULT_THREAD_TITLE, createdAt: now, updatedAt: now,
    } satisfies StoredThread))
  }

  async updateThread(remoteId: string, update: (thread: StoredThread) => void): Promise<void> {
    const existing = await this.getThread(remoteId)
    if (!existing) return
    update(existing)
    await this.write([THREAD_STORE], (transaction) => transaction.objectStore(THREAD_STORE).put(existing))
  }

  async deleteThread(remoteId: string): Promise<void> {
    const messages = await this.messagesFor(remoteId)
    await this.write([THREAD_STORE, MESSAGE_STORE, HEAD_STORE], (transaction) => {
      transaction.objectStore(THREAD_STORE).delete(remoteId)
      transaction.objectStore(HEAD_STORE).delete(remoteId)
      const messageStore = transaction.objectStore(MESSAGE_STORE)
      messages.forEach((message) => messageStore.delete(message.key))
    })
  }

  async getThread(remoteId: string): Promise<StoredThread | null> {
    const result = await this.read(THREAD_STORE, (store) => store.get(remoteId))
    return isStoredThread(result) ? result : null
  }

  async getSelectedHead(threadId: string): Promise<string | null | undefined> {
    const head = await this.read(HEAD_STORE, (store) => store.get(threadId))
    return isRecord(head) && head.threadId === threadId && (head.headId === null || typeof head.headId === 'string')
      ? head.headId
      : undefined
  }

  async setSelectedHead(threadId: string, headId: string | null): Promise<void> {
    await this.write([HEAD_STORE], (transaction) => {
      transaction.objectStore(HEAD_STORE).put({ threadId, headId } satisfies StoredHead)
    })
  }

  async deleteEntries(threadId: string, messageIds: readonly string[]): Promise<void> {
    const ids = new Set(messageIds)
    if (ids.size === 0) return
    const [messages, selectedHead] = await Promise.all([
      this.messagesFor(threadId),
      this.getSelectedHead(threadId),
    ])
    let nextHead = selectedHead
    while (nextHead !== undefined && nextHead !== null && ids.has(nextHead)) {
      nextHead = messages.find((message) => message.id === nextHead)?.parentId ?? null
    }
    const remaining = messages.filter((message) => !ids.has(message.id))
    await this.write([MESSAGE_STORE, HEAD_STORE], (transaction) => {
      const store = transaction.objectStore(MESSAGE_STORE)
      messages.filter((message) => ids.has(message.id)).forEach((message) => store.delete(message.key))
      if (nextHead !== undefined) {
        transaction.objectStore(HEAD_STORE).put({ threadId, headId: nextHead } satisfies StoredHead)
      } else if (remaining.length === 0) {
        transaction.objectStore(HEAD_STORE).put({ threadId, headId: null } satisfies StoredHead)
      }
    })
  }

  async loadEntries(threadId: string) { return this.messagesFor(threadId) }
  async upsertEntry(threadId: string, id: string, parentId: string | null, content: unknown, format: string) {
    const messages = await this.messagesFor(threadId)
    const existing = messages.find((message) => message.id === id)
    const sequence = existing?.sequence ?? (Math.max(-1, ...messages.map((message) => message.sequence)) + 1)
    await this.write(existing ? [THREAD_STORE, MESSAGE_STORE] : [THREAD_STORE, MESSAGE_STORE, HEAD_STORE], (transaction) => {
      transaction.objectStore(MESSAGE_STORE).put({ key: `${threadId}:${id}`, threadId, id, parentId, message: content, runConfig: { format }, sequence })
      if (!existing) transaction.objectStore(HEAD_STORE).put({ threadId, headId: id } satisfies StoredHead)
      const threads = transaction.objectStore(THREAD_STORE)
      const getThread = threads.get(threadId)
      getThread.onsuccess = () => {
        if (isStoredThread(getThread.result)) threads.put({ ...getThread.result, updatedAt: Date.now() })
      }
    })
  }

  private async messagesFor(threadId: string): Promise<StoredMessage[]> {
    const db = await this.open()
    return new Promise((resolve, reject) => {
      let settled = false
      const fail = (error: Error) => {
        if (settled) return
        settled = true
        reject(error)
      }
      try {
        const transaction = db.transaction(MESSAGE_STORE, 'readonly')
        transaction.onerror = () => fail(transaction.error ?? new Error('Could not read chat history.'))
        transaction.onabort = () => fail(transaction.error ?? new Error('Could not read chat history.'))
        const request = transaction.objectStore(MESSAGE_STORE).index('threadId').getAll(threadId)
        request.onerror = () => fail(request.error ?? new Error('Could not read chat history.'))
        request.onsuccess = () => {
          if (settled) return
          settled = true
          resolve(Array.isArray(request.result) ? request.result.filter(isStoredMessage) : [])
        }
      } catch (error) {
        fail(error instanceof Error ? error : new Error('Could not read chat history.'))
      }
    })
  }

  private async write(stores: string[], operation: (transaction: IDBTransaction) => void): Promise<void> {
    const db = await this.open()
    return new Promise((resolve, reject) => {
      let settled = false
      const fail = (error: Error) => {
        if (settled) return
        settled = true
        reject(error)
      }
      try {
        const transaction = db.transaction(stores, 'readwrite')
        transaction.oncomplete = () => {
          if (settled) return
          settled = true
          resolve()
        }
        transaction.onerror = () => fail(transaction.error ?? new Error('Could not save chat storage.'))
        transaction.onabort = () => fail(transaction.error ?? new Error('Could not save chat storage.'))
        operation(transaction)
      } catch (error) {
        fail(error instanceof Error ? error : new Error('Could not save chat storage.'))
      }
    })
  }
}

export class RepositoryHistoryAdapter implements ThreadHistoryAdapter {
  private readonly repository: ThreadRepository
  private readonly getThreadId: () => string | undefined
  private readonly initializeThread: () => Promise<string>
  private readonly onThreadActivity?: () => void

  constructor(
    repository: ThreadRepository,
    getThreadId: () => string | undefined,
    initializeThread: () => Promise<string>,
    onThreadActivity?: () => void,
  ) {
    this.repository = repository
    this.getThreadId = getThreadId
    this.initializeThread = initializeThread
    this.onThreadActivity = onThreadActivity
  }
  // Required legacy adapter face. AI SDK runtimes persist exclusively through
  // `withFormat`, so these methods intentionally do not create a second format.
  async load() { return { messages: [] } }
  async append() {}
  withFormat<TMessage, TStorageFormat extends Record<string, unknown>>(
    formatAdapter: MessageFormatAdapter<TMessage, TStorageFormat>,
  ): GenericThreadHistoryAdapter<TMessage> {
    const threadId = () => this.getThreadId()
    const initializeThread = () => this.initializeThread()
    const repository = this.repository
    const onThreadActivity = this.onThreadActivity
    return {
      async load() {
        const id = threadId()
        if (!id) return { messages: [] }
        const [entries, selectedHead] = await Promise.all([
          repository.loadEntries(id),
          repository.getSelectedHead(id),
        ])
        const accepted = new Set<string>()
        const messages = [...entries].sort((left, right) => left.sequence - right.sequence).flatMap((entry) => {
          if (accepted.has(entry.id) || (entry.parentId !== null && !accepted.has(entry.parentId))) return []
          const format = isRecord(entry.runConfig) && typeof entry.runConfig.format === 'string' ? entry.runConfig.format : ''
          if (format !== formatAdapter.format || !isRecord(entry.message)) return []
          try {
            const decoded = formatAdapter.decode({ id: entry.id, parent_id: entry.parentId, format, content: entry.message as TStorageFormat })
            accepted.add(entry.id)
            return [decoded]
          } catch { return [] }
        })
        return {
          ...(selectedHead === null || (selectedHead !== undefined && accepted.has(selectedHead))
            ? { headId: selectedHead }
            : {}),
          messages,
        }
      },
      async append(item: MessageFormatItem<TMessage>) {
        const id = await initializeThread()
        const content = formatAdapter.encode(item)
        await repository.upsertEntry(id, formatAdapter.getId(item.message), item.parentId, content, formatAdapter.format)
        onThreadActivity?.()
      },
      async update(item: MessageFormatItem<TMessage>) {
        const id = threadId(); if (!id) return
        await repository.upsertEntry(id, formatAdapter.getId(item.message), item.parentId, formatAdapter.encode(item), formatAdapter.format)
      },
      async delete(items: MessageFormatItem<TMessage>[]) {
        const id = threadId(); if (!id) return
        await repository.deleteEntries(id, items.map((item) => formatAdapter.getId(item.message)))
      },
    }
  }
}

export type IndexedDbThreadAdapter = RemoteThreadListAdapter & {
  unstable_onBranchChange(
    threadId: string | undefined,
    event: ExternalStoreBranchChange,
  ): Promise<void>
}

const useRepositoryAdapters = (repository: ThreadRepository, onThreadActivity?: () => void): RuntimeAdapters => {
  const aui = useAui()
  const auiRef = useRef(aui)
  useEffect(() => { auiRef.current = aui })
  const [history] = useState(() => new RepositoryHistoryAdapter(
    repository,
    () => auiRef.current.threadListItem.getState().remoteId,
    async () => (await auiRef.current.threadListItem.initialize()).remoteId,
    onThreadActivity,
  ))
  return useMemo(() => ({ history }), [history])
}

export const createIndexedDbThreadAdapter = ({
  repository = new IndexedDbThreadRepository(),
  generateTitle,
  onThreadActivity,
  onThreadListErrorChange,
}: {
  repository?: ThreadRepository
  generateTitle?: ThreadTitleGenerator
  onThreadActivity?: () => void
  onThreadListErrorChange?: (error: Error | null) => void
} = {}): IndexedDbThreadAdapter => {
  const useAdapters = () => useRepositoryAdapters(repository, onThreadActivity)
  return {
    async unstable_onBranchChange(threadId, { headId }) {
      if (!threadId) return
      try {
        await repository.setSelectedHead(threadId, headId)
      } catch {
        // The in-memory selection remains usable when IndexedDB is unavailable.
      }
    },
    unstable_useAdapters: useAdapters,
    async list() {
      onThreadListErrorChange?.(null)
      try {
        const threads = await repository.listThreads()
        return {
          threads: threads.map(({ remoteId, status, title, custom, createdAt, updatedAt }) => ({
            remoteId,
            status,
            title: title ?? DEFAULT_THREAD_TITLE,
            custom: { ...custom, createdAt },
            lastMessageAt: new Date(updatedAt),
          })),
        }
      } catch (error) {
        const reportedError = error instanceof Error ? error : new Error('Could not read chat storage.')
        onThreadListErrorChange?.(reportedError)
        throw reportedError
      }
    },
    async initialize(threadId) { await repository.initializeThread(threadId); return { remoteId: threadId, externalId: undefined } },
    async rename(remoteId, title) { await repository.updateThread(remoteId, (thread) => { thread.title = title }) },
    async updateCustom(remoteId, custom) { await repository.updateThread(remoteId, (thread) => { thread.custom = custom }) },
    async archive(remoteId) { await repository.updateThread(remoteId, (thread) => { thread.status = 'archived' }) },
    async unarchive(remoteId) { await repository.updateThread(remoteId, (thread) => { thread.status = 'regular' }) },
    async delete(remoteId) { await repository.deleteThread(remoteId) },
    async fetch(remoteId) {
      const thread = await repository.getThread(remoteId)
      if (!thread) throw new Error(`Stored IndexedDB thread "${remoteId}" was not found.`)
      return {
        remoteId,
        status: thread.status,
        title: thread.title ?? DEFAULT_THREAD_TITLE,
        custom: { ...thread.custom, createdAt: thread.createdAt },
        lastMessageAt: new Date(thread.updatedAt),
      }
    },
    async generateTitle(remoteId, messages) {
      return createAssistantStream(async (controller) => {
        const title = await generateTitle?.(messages)
        if (!title) return
        const normalizedTitle = normalizeTitle(title)
        if (!normalizedTitle) return
        await repository.updateThread(remoteId, (thread) => { thread.title = normalizedTitle })
        controller.appendText(normalizedTitle)
      })
    },
  }
}
