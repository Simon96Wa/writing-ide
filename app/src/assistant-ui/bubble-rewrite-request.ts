import type { AiBubbleMenuCommand } from './ai-bubble-menu-commands'
import type { AssistantSettings } from '../settings/store'
import { DEFAULT_ATTACHMENT_BUDGET, getAttachmentBudgetError } from '../settings/prompt-config'
import type { WritingiAttachmentSnapshot } from '../utils/chat-attachments'
import {
  isRewriteSuggestionsData,
  type RewriteSuggestionsData,
} from '../suggestions/structured'

type BubbleRewriteFetch = (
  input: string,
  init: RequestInit,
) => Promise<Response>

type BubbleRewriteRequestOptions = {
  command: Pick<AiBubbleMenuCommand, 'id' | 'prompt' | 'responseMode' | 'outputSchema'>
  selectedText: string
  selectionDocumentId?: string
  contextScope?: AiBubbleMenuCommand['contextScope']
  activeDocument?: WritingiAttachmentSnapshot
  attachmentBudget?: number
  settings: AssistantSettings
  signal?: AbortSignal
  fetch?: BubbleRewriteFetch
}

const getResponseError = async (response: Response): Promise<string> => {
  try {
    const payload = await response.json() as { detail?: unknown }
    if (typeof payload.detail === 'string' && payload.detail.trim()) {
      return payload.detail
    }
  } catch {
    // Fall back to the status message when the server did not return JSON.
  }

  return response.statusText || 'Bubble Rewrite Request failed.'
}

const throwIfAborted = (signal?: AbortSignal) => {
  if (signal?.aborted) {
    throw new DOMException('Bubble Rewrite Request cancelled.', 'AbortError')
  }
}

export const requestBubbleRewrite = async ({
  command,
  selectedText,
  selectionDocumentId,
  contextScope = 'selection',
  activeDocument,
  attachmentBudget = DEFAULT_ATTACHMENT_BUDGET,
  settings,
  signal,
  fetch: fetchImplementation = globalThis.fetch,
}: BubbleRewriteRequestOptions): Promise<RewriteSuggestionsData> => {
  throwIfAborted(signal)
  if (contextScope === 'active-document') {
    if (!selectionDocumentId || activeDocument?.source.kind !== 'active-document'
      || activeDocument.source.documentKind !== 'text'
      || activeDocument.source.documentId !== selectionDocumentId || !activeDocument.text.trim()) {
      throw new Error('The active Document no longer matches the selected text.')
    }
  } else if (contextScope !== 'selection' || activeDocument) {
    throw new Error('Invalid Bubble action Context Scope.')
  }
  const budgetError = getAttachmentBudgetError(selectedText.length + (activeDocument?.text.length ?? 0), attachmentBudget)
  if (budgetError) throw new Error(budgetError)
  const response = await fetchImplementation('/api/bubble-rewrite', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    signal,
    body: JSON.stringify({
      command: command.id,
      prompt: command.prompt,
      ...(contextScope === 'active-document' ? { contextScope } : {}),
      context: contextScope === 'active-document'
        ? { selectedText, selectionDocumentId, activeDocument }
        : { selectedText },
      attachmentBudget,
      settings,
    }),
  })

  throwIfAborted(signal)

  if (!response.ok) {
    throw new Error(await getResponseError(response))
  }

  const result = await response.json()
  throwIfAborted(signal)
  if (!isRewriteSuggestionsData(result) || result.status !== 'final') {
    throw new Error('Received an invalid Bubble Rewrite Request result.')
  }

  return result
}
