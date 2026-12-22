import {
  DEFAULT_THREAD_TITLE,
  type StoredMessage,
  type StoredThread,
  type ThreadRepository,
} from '../indexeddb-thread-adapter'

/** Fast test double for runtime tests that do not exercise IndexedDB itself. */
export class InMemoryThreadRepository implements ThreadRepository {
  private readonly threads = new Map<string, StoredThread>()
  private readonly messages = new Map<string, StoredMessage[]>()
  private readonly heads = new Map<string, string | null>()

  async listThreads() {
    return [...this.threads.values()].sort((left, right) => (
      right.updatedAt - left.updatedAt || right.remoteId.localeCompare(left.remoteId)
    ))
  }

  async initializeThread(remoteId: string) {
    if (this.threads.has(remoteId)) return
    const now = Date.now()
    this.threads.set(remoteId, {
      remoteId,
      status: 'regular',
      title: DEFAULT_THREAD_TITLE,
      createdAt: now,
      updatedAt: now,
    })
  }

  async updateThread(remoteId: string, update: (thread: StoredThread) => void) {
    const thread = this.threads.get(remoteId)
    if (thread) update(thread)
  }

  async deleteThread(remoteId: string) {
    this.threads.delete(remoteId)
    this.messages.delete(remoteId)
    this.heads.delete(remoteId)
  }

  async getThread(remoteId: string) {
    return this.threads.get(remoteId) ?? null
  }

  async getSelectedHead(threadId: string) {
    return this.heads.has(threadId) ? this.heads.get(threadId) : undefined
  }

  async setSelectedHead(threadId: string, headId: string | null) {
    this.heads.set(threadId, headId)
  }

  async loadEntries(threadId: string) {
    return this.messages.get(threadId) ?? []
  }

  async upsertEntry(
    threadId: string,
    id: string,
    parentId: string | null,
    content: unknown,
    format: string,
  ) {
    const messages = this.messages.get(threadId) ?? []
    const existing = messages.findIndex((entry) => entry.id === id)
    const value: StoredMessage = {
      key: `${threadId}:${id}`,
      threadId,
      id,
      parentId,
      message: content,
      runConfig: { format },
      sequence: existing === -1 ? messages.length : messages[existing]!.sequence,
    }
    if (existing === -1) {
      messages.push(value)
      this.heads.set(threadId, id)
    } else {
      messages[existing] = value
    }
    this.messages.set(threadId, messages)
    const thread = this.threads.get(threadId)
    if (thread) thread.updatedAt = Date.now()
  }

  async deleteEntries(threadId: string, messageIds: readonly string[]) {
    const ids = new Set(messageIds)
    const messages = this.messages.get(threadId) ?? []
    let nextHead = this.heads.has(threadId) ? this.heads.get(threadId) : undefined
    while (nextHead !== undefined && nextHead !== null && ids.has(nextHead)) {
      nextHead = messages.find((message) => message.id === nextHead)?.parentId ?? null
    }
    this.messages.set(threadId, messages.filter((message) => !ids.has(message.id)))
    if (nextHead !== undefined) this.heads.set(threadId, nextHead)
  }
}
