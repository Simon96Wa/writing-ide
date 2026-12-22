import type { UIMessage } from 'ai'
import { collectThreadSuggestionMessages, deriveSuggestionStateFromThread } from './thread-history'
import type { Suggestion, SuggestionDraft, SuggestionOrigin } from './types'

export const DEFAULT_SUGGESTION_AUTHOR = 'Gemini'

type SuggestionBatchDocument = {
  documentId: string | null
  documentName: string | null
}

export type SuggestionState = {
  suggestions: Suggestion[]
  warning: string | null
  activeSourceMessageId: string | null
  staleSourceMessageIds: string[]
  activeBatchDocumentId: string | null
  activeBatchDocumentName: string | null
  activeChatThreadId: string | null
}

type SuggestionListener = () => void

const createDefaultState = (): SuggestionState => ({
  suggestions: [],
  warning: null,
  activeSourceMessageId: null,
  staleSourceMessageIds: [],
  activeBatchDocumentId: null,
  activeBatchDocumentName: null,
  activeChatThreadId: null,
})

let state: SuggestionState = createDefaultState()

const listeners = new Set<SuggestionListener>()

const notify = () => {
  listeners.forEach((listener) => listener())
}

const createSuggestionId = () => {
  const cryptoRef = globalThis.crypto
  if (cryptoRef && typeof cryptoRef.randomUUID === 'function') {
    return cryptoRef.randomUUID()
  }
  return `sg-${Math.random().toString(16).slice(2)}`
}

const appendStaleSourceId = (staleSourceMessageIds: string[], sourceMessageId: string | null) => {
  if (!sourceMessageId || staleSourceMessageIds.includes(sourceMessageId)) {
    return staleSourceMessageIds
  }
  return [...staleSourceMessageIds, sourceMessageId]
}

const setState = (nextState: SuggestionState, options?: { notify?: boolean }) => {
  state = nextState
  if (options?.notify !== false) {
    notify()
  }
}

const normalizeState = (
  nextState: SuggestionState,
  options?: { markActiveBatchAsStale?: boolean },
): SuggestionState => {
  if (nextState.suggestions.length > 0) {
    return nextState
  }

  return {
    ...nextState,
    activeSourceMessageId: null,
    staleSourceMessageIds: options?.markActiveBatchAsStale
      ? appendStaleSourceId(nextState.staleSourceMessageIds, nextState.activeSourceMessageId)
      : nextState.staleSourceMessageIds,
    activeBatchDocumentId: null,
    activeBatchDocumentName: null,
  }
}

const toSuggestions = (
  items: SuggestionDraft[],
  options: {
    batchDocument?: SuggestionBatchDocument
    origin: SuggestionOrigin
    sourceMessageId: string | null
  },
): Suggestion[] => items.map((item) => ({
  ...item,
  author: item.author?.trim() || DEFAULT_SUGGESTION_AUTHOR,
  id: createSuggestionId(),
  status: 'open' as const,
  sourceMessageId: options.sourceMessageId,
  documentId: options.batchDocument?.documentId ?? null,
  documentName: options.batchDocument?.documentName ?? null,
  origin: options.origin,
}))

export const suggestionStore = {
  getState: () => state,
  subscribe: (listener: SuggestionListener) => {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },
  restoreFromThread: (
    messages: UIMessage[],
    options?: { notify?: boolean; threadId?: string | null },
  ) => {
    const restored = deriveSuggestionStateFromThread(messages)
    const threadId = options?.threadId ?? null
    const latestByDocument = new Map<string | null, ReturnType<typeof collectThreadSuggestionMessages>[number]>()
    collectThreadSuggestionMessages(messages).forEach((message) => {
      latestByDocument.set(message.documentId, message)
    })
    const suggestions = [...latestByDocument.values()].flatMap((message) => toSuggestions(
      message.suggestions,
      {
        batchDocument: { documentId: message.documentId, documentName: message.documentName },
        origin: { type: 'chat', threadId },
        sourceMessageId: message.messageId,
      },
    ))

    setState(
      {
        ...state,
        ...restored,
        suggestions: [
          ...state.suggestions.filter((suggestion) => !(
            suggestion.origin.type === 'chat'
            && suggestion.origin.threadId === state.activeChatThreadId
          )),
          ...suggestions,
        ],
        activeChatThreadId: threadId,
      },
      { notify: options?.notify ?? false },
    )
  },
  clear: () => {
    setState(createDefaultState())
  },
  reset: () => {
    setState(createDefaultState(), { notify: false })
    listeners.clear()
  },
  addSuggestions: (items: SuggestionDraft[], batchDocument?: SuggestionBatchDocument) => {
    if (!items.length) return
    const next = toSuggestions(items, {
      batchDocument,
      origin: { type: 'bubble' },
      sourceMessageId: null,
    })
    setState({
      ...state,
      suggestions: [...state.suggestions, ...next],
      warning: null,
      activeBatchDocumentId: batchDocument?.documentId ?? state.activeBatchDocumentId,
      activeBatchDocumentName: batchDocument?.documentName ?? state.activeBatchDocumentName,
    })
  },
  replaceSuggestions: (
    sourceMessageId: string,
    items: SuggestionDraft[],
    batchDocument?: SuggestionBatchDocument,
    options?: { threadId?: string | null },
  ) => {
    const origin = { type: 'chat' as const, threadId: options?.threadId ?? null }
    const next = toSuggestions(items, { batchDocument, origin, sourceMessageId })
    const staleSourceMessageIds = [...state.staleSourceMessageIds]
    if (
      state.activeSourceMessageId &&
      state.activeSourceMessageId !== sourceMessageId &&
      !staleSourceMessageIds.includes(state.activeSourceMessageId)
    ) {
      staleSourceMessageIds.push(state.activeSourceMessageId)
    }
    setState(
      normalizeState({
        ...state,
        suggestions: [
          ...state.suggestions.filter((suggestion) => !(
            suggestion.origin.type === 'chat'
            && suggestion.origin.threadId === origin.threadId
            && suggestion.documentId === (batchDocument?.documentId ?? null)
          )),
          ...next,
        ],
        warning: null,
        activeSourceMessageId: items.length ? sourceMessageId : null,
        staleSourceMessageIds,
        activeBatchDocumentId: items.length ? (batchDocument?.documentId ?? null) : null,
        activeBatchDocumentName: items.length ? (batchDocument?.documentName ?? null) : null,
        activeChatThreadId: origin.threadId,
      }),
    )
  },
  removeSuggestions: (ids: string[]) => {
    if (!ids.length) return
    const idSet = new Set(ids)
    const nextSuggestions = state.suggestions.filter((item) => !idSet.has(item.id))
    if (nextSuggestions.length === state.suggestions.length) return
    setState(
      normalizeState({
        ...state,
        suggestions: nextSuggestions,
      }),
    )
  },
  discardSuggestions: (ids: string[]) => {
    if (!ids.length) return
    const idSet = new Set(ids)
    const discarded = state.suggestions.filter((item) => idSet.has(item.id))
    if (!discarded.length) return
    const nextSuggestions = state.suggestions.filter((item) => !idSet.has(item.id))
    const discardedActiveSource = discarded.some(
      (item) => item.sourceMessageId !== null && item.sourceMessageId === state.activeSourceMessageId,
    )
    const hasRemainingFromActiveSource = nextSuggestions.some(
      (item) => item.sourceMessageId !== null && item.sourceMessageId === state.activeSourceMessageId,
    )
    setState(
      normalizeState(
        {
          ...state,
          suggestions: nextSuggestions,
          activeSourceMessageId:
            discardedActiveSource && !hasRemainingFromActiveSource ? null : state.activeSourceMessageId,
          staleSourceMessageIds:
            discardedActiveSource && !hasRemainingFromActiveSource
              ? appendStaleSourceId(state.staleSourceMessageIds, state.activeSourceMessageId)
              : state.staleSourceMessageIds,
        },
        {
          markActiveBatchAsStale: discardedActiveSource && !hasRemainingFromActiveSource,
        },
      ),
    )
  },
  discardActiveBatch: () => {
    if (!state.suggestions.length) return
    setState({
      ...createDefaultState(),
      staleSourceMessageIds: appendStaleSourceId(
        state.staleSourceMessageIds,
        state.activeSourceMessageId,
      ),
    })
  },
  assignActiveBatchDocument: (batchDocument: SuggestionBatchDocument) => {
    if (!state.suggestions.length) return
    if (
      state.activeBatchDocumentId === batchDocument.documentId &&
      state.activeBatchDocumentName === batchDocument.documentName
    ) {
      return
    }
    setState({
      ...state,
      activeBatchDocumentId: batchDocument.documentId,
      activeBatchDocumentName: batchDocument.documentName,
    })
  },
  discardChatSuggestionsForActiveThread: () => {
    const discarded = state.suggestions.filter((suggestion) => (
      suggestion.origin.type === 'chat'
      && suggestion.origin.threadId === state.activeChatThreadId
    ))
    if (!discarded.length) return
    const suggestions = state.suggestions.filter((suggestion) => !discarded.includes(suggestion))
    setState(normalizeState({
      ...state,
      suggestions,
      staleSourceMessageIds: discarded.reduce(
        (stale, suggestion) => appendStaleSourceId(stale, suggestion.sourceMessageId),
        state.staleSourceMessageIds,
      ),
    }))
  },
  getSuggestionsForDocument: (documentId: string | null) => state.suggestions.filter(
    (suggestion) => suggestion.documentId === documentId,
  ),
  discardBubbleSuggestionsForDocument: (documentId: string | null) => {
    const suggestions = state.suggestions.filter((suggestion) => !(
      suggestion.origin.type === 'bubble' && suggestion.documentId === documentId
    ))
    if (suggestions.length === state.suggestions.length) return
    setState(normalizeState({ ...state, suggestions }))
  },
  updateSuggestionReplacement: (id: string, textReplacement: string) => {
    const nextSuggestions = state.suggestions.map((item) =>
      item.id === id ? { ...item, textReplacement } : item,
    )
    const didChange = nextSuggestions.some(
      (item, index) => item.textReplacement !== state.suggestions[index]?.textReplacement,
    )
    if (!didChange) return
    setState({ ...state, suggestions: nextSuggestions })
  },
  updateSuggestionTextToReplace: (id: string, textToReplace: string) => {
    const nextSuggestions = state.suggestions.map((item) =>
      item.id === id ? { ...item, textToReplace } : item,
    )
    const didChange = nextSuggestions.some(
      (item, index) => item.textToReplace !== state.suggestions[index]?.textToReplace,
    )
    if (!didChange) return
    setState({ ...state, suggestions: nextSuggestions })
  },
  setWarning: (warning: string | null) => {
    if (state.warning === warning) return
    setState({ ...state, warning })
  },
  clearWarning: () => {
    if (!state.warning) return
    setState({ ...state, warning: null })
  },
}
