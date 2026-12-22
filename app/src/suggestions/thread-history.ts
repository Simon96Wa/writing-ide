import type { UIMessage } from 'ai'
import {
  getRewriteTargetAttachment,
  getWritingiAttachmentDocumentName,
} from '../utils/chat-attachments'
import type { SuggestionDraft } from './types'
import { getRewriteSuggestionsDataFromPart } from './structured'

export type ThreadSuggestionMessage = {
  messageId: string
  suggestions: SuggestionDraft[]
  documentId: string | null
  documentName: string | null
}

export type ThreadSuggestionRestoreState = {
  suggestions: SuggestionDraft[]
  activeSourceMessageId: string | null
  staleSourceMessageIds: string[]
  activeBatchDocumentId: string | null
  activeBatchDocumentName: string | null
}

const getSuggestionBatchDocument = (messages: UIMessage[], assistantIndex: number) => {
  for (let index = assistantIndex - 1; index >= 0; index -= 1) {
    const message = messages[index]
    if (message?.role !== 'user') {
      continue
    }

    const target = getRewriteTargetAttachment([message])
    return {
      documentId: target?.source.documentId ?? null,
      documentName: target ? getWritingiAttachmentDocumentName(target) : null,
    }
  }

  return {
    documentId: null,
    documentName: null,
  }
}

export const getLatestFinalRewriteSuggestions = (message: UIMessage) => {
  let latest = null

  for (const part of message.parts) {
    const data = getRewriteSuggestionsDataFromPart(part)
    if (data?.status === 'final') {
      latest = data
    }
  }

  return latest
}

export const collectThreadSuggestionMessages = (
  messages: UIMessage[],
): ThreadSuggestionMessage[] =>
  messages.flatMap((message, index) => {
    if (message.role !== 'assistant') {
      return []
    }

    const suggestionsData = getLatestFinalRewriteSuggestions(message)
    if (!suggestionsData) {
      return []
    }

    const batchDocument = getSuggestionBatchDocument(messages, index)
    return [
      {
        messageId: message.id,
        suggestions: suggestionsData.suggestions,
        documentId: batchDocument.documentId,
        documentName: batchDocument.documentName,
      },
    ]
  })

export const deriveSuggestionStateFromThread = (
  messages: UIMessage[],
): ThreadSuggestionRestoreState => {
  const suggestionMessages = collectThreadSuggestionMessages(messages)
  const latest = suggestionMessages.at(-1) ?? null

  if (!latest) {
    return {
      suggestions: [],
      activeSourceMessageId: null,
      staleSourceMessageIds: [],
      activeBatchDocumentId: null,
      activeBatchDocumentName: null,
    }
  }

  return {
    suggestions: latest.suggestions,
    activeSourceMessageId: latest.suggestions.length ? latest.messageId : null,
    staleSourceMessageIds: suggestionMessages.slice(0, -1).map((message) => message.messageId),
    activeBatchDocumentId: latest.suggestions.length ? latest.documentId : null,
    activeBatchDocumentName: latest.suggestions.length ? latest.documentName : null,
  }
}
