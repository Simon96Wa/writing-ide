import type { ModelMessage, UIMessage } from 'ai'
import { DEFAULT_PROMPT_CONFIG, getAttachmentBudgetError } from '../src/settings/prompt-config.ts'
import {
  getWritingiAttachmentSnapshots,
} from '../src/utils/chat-attachments.ts'

export const RESPONSE_MODE_CHAT = 'chat'
export const RESPONSE_MODE_SUGGESTIONS = 'suggestions'
export const OUTPUT_SCHEMA_REWRITE_SUGGESTIONS_V1 = 'rewrite-suggestions-v1'

export type AssistantSettings = {
  apiKey?: string
  modelId?: string
}

export type ChatResponseMode = typeof RESPONSE_MODE_CHAT | typeof RESPONSE_MODE_SUGGESTIONS
export type ChatOutputSchema = typeof OUTPUT_SCHEMA_REWRITE_SUGGESTIONS_V1

export type ChatRequest = {
  messages?: UIMessage[]
  systemPrompt?: string
  attachmentBudget?: number
  settings?: AssistantSettings | null
  responseMode?: ChatResponseMode | null
  outputSchema?: ChatOutputSchema | string | null
}

export type ChatRequestPlan = {
  responseMode: ChatResponseMode
  outputSchema: string | null
  source: 'request'
}

export const planChatRequest = (request: ChatRequest): ChatRequestPlan => {
  if (request.responseMode != null || request.outputSchema != null) {
    return {
      responseMode: request.responseMode ?? RESPONSE_MODE_CHAT,
      outputSchema: request.outputSchema ?? null,
      source: 'request',
    }
  }

  return {
    responseMode: RESPONSE_MODE_CHAT,
    outputSchema: null,
    source: 'request',
  }
}

export const expectsSuggestions = (plan: ChatRequestPlan): boolean =>
  plan.responseMode === RESPONSE_MODE_SUGGESTIONS

export const extractMessageText = (message: Record<string, unknown>): string => {
  const content = message.content
  if (typeof content === 'string' && content.trim()) {
    return content
  }

  const parts = Array.isArray(message.parts)
    ? message.parts
    : Array.isArray(content)
      ? content
      : undefined
  if (!Array.isArray(parts)) {
    return ''
  }

  return parts
    .map((part) => {
      if (
        typeof part === 'object' &&
        part !== null &&
        'type' in part &&
        part.type === 'text' &&
        'text' in part &&
        typeof part.text === 'string'
      ) {
        return part.text
      }

      return ''
    })
    .filter(Boolean)
    .join('\n')
}

const formatMessageWithAttachments = (message: UIMessage, prompt: string, includePdfSourceIds: boolean): string => {
  const attachments = getWritingiAttachmentSnapshots(message)
  if (!attachments.length) return prompt

  return [
    ...attachments.map((attachment) => (
      attachment.source.kind === 'pdf-highlight'
        ? `## Attached PDF Highlight: ${attachment.label}, page ${attachment.source.pageNumber}\n${attachment.text}`
        : `## Attached source: ${attachment.label}${includePdfSourceIds && (attachment.source.kind === 'active-document' || attachment.source.kind === 'explorer-document') && attachment.source.documentKind === 'pdf' ? ` (source ID: ${JSON.stringify(attachment.id)})` : ''}\n${attachment.text}`
    )),
    ...(prompt ? [`## Prompt\n${prompt}`] : []),
  ].join('\n\n')
}

export const validateChatAttachmentBudget = (request: ChatRequest): void => {
  const budget = request.attachmentBudget === undefined
    ? DEFAULT_PROMPT_CONFIG.attachmentBudget
    : request.attachmentBudget
  const latestUserMessage = request.messages?.findLast((message) => message.role === 'user')
  const total = getWritingiAttachmentSnapshots(latestUserMessage)
    .reduce((sum, snapshot) => sum + snapshot.text.length, 0)
  const error = getAttachmentBudgetError(total, budget)
  if (error) throw new Error(error)
}

export const buildModelMessages = (request: ChatRequest, includePdfSourceIds = false): ModelMessage[] => {
  const messages: ModelMessage[] = []

  for (const message of request.messages ?? []) {
    const text = extractMessageText(message as unknown as Record<string, unknown>)
    const content = message.role === 'user'
      ? formatMessageWithAttachments(message, text, includePdfSourceIds)
      : text
    if (!content) {
      continue
    }

    const role = message.role === 'assistant'
      ? 'assistant'
      : message.role === 'system'
        ? 'system'
        : 'user'

    messages.push({
      role,
      content,
    })
  }

  if (messages.length === 0) {
    messages.push({
      role: 'user',
      content: 'Hello',
    })
  }

  return messages
}

export const buildFakeChatResponse = (
  request: ChatRequest,
  systemPrompt = request.systemPrompt ?? DEFAULT_PROMPT_CONFIG.chatSystemPrompt,
): string => {
  const lastMessage = request.messages?.at(-1)
  const prompt = lastMessage
    ? extractMessageText(lastMessage as unknown as Record<string, unknown>)
    : 'none'
  const requestPlan = planChatRequest(request)

  return [
    `[SystemPrompt: ${systemPrompt.slice(0, 50)}...]`,
    `Prompt: ${prompt || 'none'}`,
    `ResponseMode: ${requestPlan.responseMode}`,
    `OutputSchema: ${requestPlan.outputSchema || 'none'}`,
    `RequestPlanSource: ${requestPlan.source}`,
  ].join('\n')
}
