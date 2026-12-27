import {
  createServer,
  type IncomingHttpHeaders,
  type IncomingMessage,
  type ServerResponse,
} from 'node:http'
import { pathToFileURL } from 'node:url'
import {
  createUIMessageStream,
  createUIMessageStreamResponse,
  generateText,
  jsonSchema,
  Output,
  streamText,
  type ModelMessage,
} from 'ai'
import {
  buildFakeChatResponse,
  buildModelMessages,
  expectsSuggestions,
  extractMessageText,
  OUTPUT_SCHEMA_REWRITE_SUGGESTIONS_V1,
  planChatRequest,
  validateChatAttachmentBudget,
  type ChatRequest,
  type AssistantSettings,
} from './chat-request.ts'
import {
  createAssistantModel,
  getDefaultProviderConfig,
  resolveAssistantApiKey,
} from './provider.ts'
import { isKnownGeminiModelForApiKey, listGeminiModelCatalog } from './model-catalog.ts'
import {
  REWRITE_SUGGESTIONS_DATA_PART_TYPE,
  REWRITE_SUGGESTIONS_SCHEMA,
  type RewriteSuggestionsData,
} from '../src/suggestions/structured.ts'
import { resolveSuggestionBatch } from '../src/suggestions/matcher.ts'
import type { SuggestionDraft } from '../src/suggestions/types.ts'
import {
  getRewriteTargetAttachment,
  getWritingiAttachmentSnapshots,
  isWritingiAttachmentSnapshot,
  WRITINGI_ATTACHMENT_DATA_PART_TYPE,
  type WritingiAttachmentSnapshot,
} from '../src/utils/chat-attachments.ts'
import { DEFAULT_PROMPT_CONFIG, isCustomBubbleActionId } from '../src/settings/prompt-config.ts'

const DEFAULT_PORT = 8002
const DEFAULT_THREAD_TITLE = 'New chat'
const MAX_THREAD_TITLE_LENGTH = 80

type PdfCitationOutput = {
  passages: { text: string, citations: { sourceId: string, excerpt: string }[] }[]
}

const pdfCitationOutputSchema = jsonSchema<PdfCitationOutput>({
  type: 'object', additionalProperties: false, required: ['passages'],
  properties: {
    passages: { type: 'array', items: {
      type: 'object', additionalProperties: false, required: ['text', 'citations'],
      properties: {
        text: { type: 'string', description: 'Markdown answer passage, including separators needed before the next passage.' },
        citations: { type: 'array', items: {
          type: 'object', additionalProperties: false, required: ['sourceId', 'excerpt'],
          properties: { sourceId: { type: 'string' }, excerpt: { type: 'string' } },
        } },
      },
    } },
  },
}, {
  validate(value) {
    const candidate = value as Partial<PdfCitationOutput> | null
    if (!candidate || !Array.isArray(candidate.passages)
      || !candidate.passages.every((passage) => passage && typeof passage.text === 'string'
        && Array.isArray(passage.citations) && passage.citations.every((item) => item
          && typeof item.sourceId === 'string' && typeof item.excerpt === 'string'))) {
      return { success: false, error: new Error('Invalid PDF citation response.') }
    }
    return { success: true, value: candidate as PdfCitationOutput }
  },
})

const pdfCitationSources = (body: ChatRequest): WritingiAttachmentSnapshot[] => {
  const sources = (body.messages ?? []).filter((message) => message.role === 'user')
    .flatMap((message) => getWritingiAttachmentSnapshots(message)).filter((snapshot) => (
    (snapshot.source.kind === 'active-document' || snapshot.source.kind === 'explorer-document')
    && snapshot.source.documentKind === 'pdf'
  ))
  return sources.filter((source) => sources.filter((candidate) => candidate.id === source.id).length === 1)
}

export const verifyPdfCitations = (output: PdfCitationOutput, sources: WritingiAttachmentSnapshot[]) => {
  let passageStart = 0
  return output.passages.flatMap((passage) => {
    const claimEnd = passageStart + passage.text.trimEnd().length
    passageStart += passage.text.length
    return passage.citations.map((citation) => {
      const source = sources.find((candidate) => candidate.id === citation.sourceId)
      if (!passage.text.trim() || !source
        || !citation.excerpt.trim() || citation.excerpt.length > 500) return { claimEnd, verified: false }
      // Only whitespace may differ. Display the exact matched snapshot text, never a reconstructed excerpt.
      const pattern = citation.excerpt.trim().split(/\s+/)
        .map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+')
      const search = new RegExp(pattern, 'g')
      const match = search.exec(source.text)
      if (!match) return { claimEnd, verified: false }
      const uniqueExcerpt = !search.exec(source.text)
      const pages = Array.isArray(source.pages) ? source.pages : []
      const matchingPages = uniqueExcerpt ? pages.filter((entry) => entry && Number.isSafeInteger(entry.pageNumber)
        && entry.pageNumber > 0 && Number.isSafeInteger(entry.start) && Number.isSafeInteger(entry.end)
        && entry.start >= 0 && entry.end <= source.text.length && entry.start <= match.index
        && entry.end >= match.index + match[0].length) : []
      const page = matchingPages.length === 1 ? matchingPages[0] : undefined
      return { claimEnd, verified: true, sourceId: source.id, excerpt: match[0], label: source.label, source: source.source,
        ...(page ? { pageNumber: page.pageNumber } : {}),
      }
    })
  })
}

const createPdfCitationStreamResponse = (
  body: ChatRequest, apiKey: string, sources: WritingiAttachmentSnapshot[], abortSignal?: AbortSignal,
): Response => {
  const source = sources[0]
  const fakeExcerpt = source.text.slice(0, 100)
  const model = createAssistantModel({ apiKey, settings: body.settings, fakeText: JSON.stringify({
    passages: [{ text: fakeExcerpt, citations: [{ sourceId: source.id, excerpt: fakeExcerpt }] }],
  }) })
  const result = streamText({
    model,
    system: body.systemPrompt ?? DEFAULT_PROMPT_CONFIG.chatSystemPrompt,
    messages: [...buildModelMessages(body, true), { role: 'user', content: [
      'The source IDs are shown alongside the complete PDF snapshots in the conversation. Cite only these snapshots, using the corresponding source ID for each excerpt.',
      'Consider each complete PDF snapshot from beginning to end, including later sections and conclusions, rather than relying only on the introduction. Focus on the parts relevant to the user’s request.',
      'Return the answer as ordered passages. Concatenating their text fields must produce the complete Markdown answer, including paragraph and list separators.',
      'Put each source-based statement or group of related statements in a passage with its supporting citations: the source ID and a short original excerpt of at most 500 characters from the corresponding supplied PDF snapshot. Include multiple citations when relevant.',
      'Copy excerpt wording exactly; line breaks and whitespace may vary. Do not paraphrase, translate, or add ellipses to excerpts.',
      'Citations belong directly to their passage; do not add citation numbers, source markers, or a bibliography in the answer text.',
      'Use an empty citations array for passages where none is appropriate. Distinguish general knowledge and acknowledge when the source provides no suitable answer.',
      'The excerpt verifies provenance only, not the interpretation.',
    ].join(' ') }],
    abortSignal,
    output: Output.object({ schema: pdfCitationOutputSchema, name: 'pdfCitedAnswer', description: 'Markdown answer with supporting PDF excerpts.' }),
  })
  return createUIMessageStreamResponse({ stream: createUIMessageStream({
    originalMessages: body.messages ?? [],
    async execute({ writer }) {
      const messageId = `answer-${crypto.randomUUID()}`
      const textId = `text-${crypto.randomUUID()}`
      writer.write({ type: 'start', messageId })
      writer.write({ type: 'text-start', id: textId })
      let written = ''
      try {
        for await (const partial of result.partialOutputStream) {
          const answer = partial.passages?.map((passage) => passage?.text ?? '').join('') ?? ''
          if (!answer.startsWith(written)) continue
          const delta = answer.slice(written.length)
          if (delta) writer.write({ type: 'text-delta', id: textId, delta })
          written = answer
        }
        const output = await result.output
        const answer = output.passages.map((passage) => passage.text).join('')
        if (!answer.startsWith(written)) throw new Error('PDF answer changed during streaming.')
        const delta = answer.slice(written.length)
        if (delta) writer.write({ type: 'text-delta', id: textId, delta })
        const citations = verifyPdfCitations(output, sources)
        writer.write({ type: 'data-pdf-citations', data: { citations } })
        writer.write({ type: 'text-end', id: textId })
        writer.write({ type: 'finish', finishReason: 'stop' })
      } catch (error) {
        if (abortSignal?.aborted) {
          writer.write({ type: 'abort', reason: error instanceof Error ? error.message : undefined })
          return
        }
        throw error
      }
    },
  }) })
}
export const buildRewriteSuggestionsInstruction = (body: ChatRequest): string => {
  const target = getRewriteTargetAttachment(body.messages ?? [])
  const targetScopeInstruction = target?.source.kind === 'editor-selection'
    ? 'Treat only the attached selected-text snapshot as the editable target. Every anchor must come exclusively from the selected-text snapshot.'
    : target
      ? 'Treat only the attached active-Document snapshot as the editable target. Every anchor must come exclusively from the active-Document snapshot.'
      : 'If there is no editable target text, return an empty suggestions array.'

  return [
    'Generate anchored rewrite suggestions for the provided document context.',
    targetScopeInstruction,
    'Review the entire editable target from beginning to end before you finish.',
    'Inspect every sentence and every paragraph in the editable target, even if you ultimately return no suggestions.',
    'Do not stop after the first issue or after the first promising rewrite opportunity.',
    'For corrections, return the smallest meaningful non-overlapping grammar, spelling, and punctuation edits.',
    'Group dependent edits when splitting them would make either correction invalid.',
    'Use exact substrings from the editable target for textBefore, textToReplace, and textAfter.',
    'If you are inserting new text instead of replacing existing text, set textToReplace to an empty string.',
    'For insertion suggestions, anchor the insertion point with exact surrounding substrings in textBefore and textAfter.',
    'Never copy anchor text from the user instruction, from section labels, or from any non-document text.',
    'Return an empty suggestions array if no useful rewrite suggestions are needed.',
    'Keep reasoning concise and user-facing.',
  ].join(' ')
}

const jsonResponse = (body: unknown, init?: ResponseInit): Response =>
  new Response(JSON.stringify(body), {
    ...init,
    headers: {
      'content-type': 'application/json',
      ...init?.headers,
    },
  })

const withCors = (response: Response): Response => {
  const headers = new Headers(response.headers)
  headers.set('access-control-allow-origin', '*')
  headers.set('access-control-allow-methods', 'GET,POST,OPTIONS')
  headers.set('access-control-allow-headers', 'content-type')

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  })
}

const parseChatRequest = async (request: Request): Promise<ChatRequest> => {
  try {
    return await request.json() as ChatRequest
  } catch {
    throw new Response('Invalid JSON request body.', { status: 400 })
  }
}

export const createChatStreamResponse = (
  body: ChatRequest,
  apiKey: string,
  abortSignal?: AbortSignal,
): Response => {
  const model = createAssistantModel({
    apiKey,
    settings: body.settings,
    fakeText: buildFakeChatResponse(body),
  })

  const result = streamText({
    model,
    system: body.systemPrompt ?? DEFAULT_PROMPT_CONFIG.chatSystemPrompt,
    messages: buildModelMessages(body),
    abortSignal,
  })

  return result.toUIMessageStreamResponse({
    originalMessages: body.messages ?? [],
  })
}

type RewriteSuggestionsOutput = {
  reasoning: string
  suggestions: SuggestionDraft[]
}

export const getThreadTitleText = (body: ChatRequest): string => {
  const firstUserMessage = body.messages?.find((message) => message.role === 'user')
  return firstUserMessage
    ? extractMessageText(firstUserMessage as unknown as Record<string, unknown>)
    : ''
}

export const getThreadTitleFallback = (body: ChatRequest): string =>
  getThreadTitleText(body).replace(/\s+/g, ' ').trim().slice(0, MAX_THREAD_TITLE_LENGTH) || DEFAULT_THREAD_TITLE

export const normalizeGeneratedThreadTitle = (title: string, fallback: string, finishReason: string) => {
  const normalizedTitle = title
    .replace(/["'`]+/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_THREAD_TITLE_LENGTH)

  return finishReason === 'length' || normalizedTitle.length < 2 ? fallback : normalizedTitle
}

export const handleThreadTitleRequest = async (request: Request): Promise<Response> => {
  const body = await parseChatRequest(request)
  const apiKey = resolveAssistantApiKey(body.settings)
  if (!apiKey && process.env.AI_WRITING_IDE_FAKE_GEMINI !== '1') {
    return jsonResponse(
      { detail: getDefaultProviderConfig().missingApiKeyMessage },
      { status: 400 },
    )
  }

  const requestedModelId = body.settings?.modelId?.trim()
  if (requestedModelId && !isKnownGeminiModelForApiKey(apiKey, requestedModelId)) {
    return jsonResponse(
      { detail: 'The selected Gemini model is unavailable. Reload the app to update available models.' },
      { status: 400 },
    )
  }

  const fallback = getThreadTitleFallback(body)
  const userText = getThreadTitleText(body)
  if (!userText.trim()) return jsonResponse({ title: fallback })

  const result = await generateText({
    model: createAssistantModel({ apiKey, settings: body.settings, fakeText: fallback }),
    system: 'Generate only a concise, descriptive title for this conversation. Use no quotation marks, markdown, or trailing punctuation.',
    messages: [{ role: 'user', content: userText }],
    maxOutputTokens: 512,
    abortSignal: request.signal,
  })

  return jsonResponse({ title: normalizeGeneratedThreadTitle(result.text, fallback, result.finishReason) })
}

type BubbleRewriteRequest = {
  command: string
  prompt: string
  contextScope?: 'selection' | 'active-document'
  context: {
    selectedText: string
    selectionDocumentId?: string
    activeDocument?: WritingiAttachmentSnapshot
  }
  settings?: AssistantSettings
  attachmentBudget?: number
}

type SchemaValidationResult<T> = {
  success: true
  value: T
} | {
  success: false
  error: Error
}

const isSuggestionDraft = (value: unknown): value is SuggestionDraft => {
  if (!value || typeof value !== 'object') {
    return false
  }

  const candidate = value as Partial<SuggestionDraft>
  return (
    typeof candidate.textBefore === 'string' &&
    typeof candidate.textToReplace === 'string' &&
    typeof candidate.textAfter === 'string' &&
    typeof candidate.textReplacement === 'string' &&
    typeof candidate.reason === 'string' &&
    (candidate.author === undefined || typeof candidate.author === 'string') &&
    (candidate.position === undefined ||
      (typeof candidate.position === 'number' && Number.isFinite(candidate.position)))
  )
}

const validateRewriteSuggestionsOutput = (
  value: unknown,
): SchemaValidationResult<RewriteSuggestionsOutput> => {
  if (!value || typeof value !== 'object') {
    return { success: false, error: new Error('Expected a suggestions object.') }
  }

  const candidate = value as Partial<RewriteSuggestionsOutput>
  if (
    typeof candidate.reasoning !== 'string' ||
    !Array.isArray(candidate.suggestions) ||
    !candidate.suggestions.every(isSuggestionDraft)
  ) {
    return { success: false, error: new Error('Invalid rewrite suggestions payload.') }
  }

  return {
    success: true,
    value: {
      reasoning: candidate.reasoning,
      suggestions: candidate.suggestions,
    },
  }
}

const parseBubbleRewriteRequest = async (request: Request): Promise<BubbleRewriteRequest> => {
  let candidate: unknown
  try {
    candidate = await request.json()
  } catch {
    throw new Response('Invalid JSON request body.', { status: 400 })
  }

  if (!candidate || typeof candidate !== 'object') {
    throw new Response('Invalid Bubble Rewrite Request.', { status: 400 })
  }

  const value = candidate as Partial<BubbleRewriteRequest>
  const selectedText = value.context?.selectedText
  const contextScope = value.contextScope ?? 'selection'
  const activeDocument = value.context?.activeDocument
  if (
    (value.command !== 'correct' && !isCustomBubbleActionId(value.command))
    || typeof value.prompt !== 'string'
    || !value.prompt.trim()
    || typeof selectedText !== 'string'
    || !selectedText.trim()
    || (contextScope !== 'selection' && contextScope !== 'active-document')
    || (contextScope === 'selection' && activeDocument !== undefined)
    || (contextScope === 'active-document' && (
      typeof value.context?.selectionDocumentId !== 'string'
      || !value.context.selectionDocumentId
      || !isWritingiAttachmentSnapshot(activeDocument)
      || activeDocument.source.kind !== 'active-document'
      || activeDocument.source.documentKind !== 'text'
      || activeDocument.source.documentId !== value.context.selectionDocumentId
      || !activeDocument.text.trim()
    ))
  ) {
    throw new Response('Invalid Bubble Rewrite Request.', { status: 400 })
  }

  return {
    command: value.command,
    prompt: value.prompt,
    contextScope,
    context: { selectedText, selectionDocumentId: value.context?.selectionDocumentId, activeDocument },
    settings: value.settings,
    attachmentBudget: value.attachmentBudget,
  }
}

const rewriteSuggestionsOutputSchema = jsonSchema<RewriteSuggestionsOutput>(
  {
    type: 'object',
    additionalProperties: false,
    required: ['reasoning', 'suggestions'],
    properties: {
      reasoning: { type: 'string' },
      suggestions: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          required: [
            'textBefore',
            'textToReplace',
            'textAfter',
            'textReplacement',
            'reason',
          ],
          properties: {
            textBefore: { type: 'string' },
            textToReplace: { type: 'string' },
            textAfter: { type: 'string' },
            textReplacement: { type: 'string' },
            reason: { type: 'string' },
            author: { type: 'string' },
            position: { type: 'number' },
          },
        },
      },
    },
  },
  { validate: validateRewriteSuggestionsOutput },
)

const buildRewriteSuggestionMessages = (body: ChatRequest): ModelMessage[] => [
  ...buildModelMessages(body),
  {
    role: 'user',
    content: buildRewriteSuggestionsInstruction(body),
  },
]

const buildFakeSuggestionsText = (): string =>
  JSON.stringify({
    reasoning: 'I found one sentence that can be tightened.',
    suggestions: [
      {
        textBefore: 'Beispiel ',
        textToReplace: 'Satz',
        textAfter: '.',
        textReplacement: 'Absatz',
        reason: 'Praezisere Wortwahl.',
      },
    ],
  } satisfies RewriteSuggestionsOutput)

const toSuggestionData = (
  output: RewriteSuggestionsOutput,
  status: RewriteSuggestionsData['status'],
): RewriteSuggestionsData => ({
  schema: REWRITE_SUGGESTIONS_SCHEMA,
  status,
  reasoning: output.reasoning,
  suggestions: output.suggestions,
})

const getSuggestionTargetText = (body: ChatRequest): string => {
  return getRewriteTargetAttachment(body.messages ?? [])?.text ?? ''
}

export const sanitizeRewriteSuggestionsOutput = (
  output: RewriteSuggestionsOutput,
  body: ChatRequest,
): RewriteSuggestionsOutput => {
  const targetText = getSuggestionTargetText(body)
  if (!targetText.trim() || output.suggestions.length === 0) {
    return {
      ...output,
      suggestions: [],
    }
  }

  const resolution = resolveSuggestionBatch(targetText, output.suggestions)
  return {
    ...output,
    suggestions: resolution.resolved.map(({ suggestion }) => suggestion),
  }
}

const createFinalRewriteSuggestions = async (
  body: ChatRequest,
  apiKey: string,
  abortSignal?: AbortSignal,
): Promise<RewriteSuggestionsData> => {
  const model = createAssistantModel({
    apiKey,
    settings: body.settings,
    fakeText: buildFakeSuggestionsText(),
  })
  const result = streamText({
    model,
    system: DEFAULT_PROMPT_CONFIG.chatSystemPrompt,
    messages: buildRewriteSuggestionMessages(body),
    abortSignal,
    output: Output.object({
      schema: rewriteSuggestionsOutputSchema,
      name: 'rewriteSuggestions',
      description: 'Anchored rewrite suggestions for the active editor document.',
    }),
  })
  const output = sanitizeRewriteSuggestionsOutput(await result.output, body)
  return toSuggestionData(output, 'final')
}

export const createStructuredSuggestionStreamResponse = (
  body: ChatRequest,
  apiKey: string,
  abortSignal?: AbortSignal,
): Response => {
  const model = createAssistantModel({
    apiKey,
    settings: body.settings,
    fakeText: buildFakeSuggestionsText(),
  })

  const result = streamText({
    model,
    system: DEFAULT_PROMPT_CONFIG.chatSystemPrompt,
    messages: buildRewriteSuggestionMessages(body),
    abortSignal,
    output: Output.object({
      schema: rewriteSuggestionsOutputSchema,
      name: 'rewriteSuggestions',
      description: 'Anchored rewrite suggestions for the active editor document.',
    }),
  })

  return createUIMessageStreamResponse({
    stream: createUIMessageStream({
      originalMessages: body.messages ?? [],
      async execute({ writer }) {
        const messageId = `suggestions-${crypto.randomUUID()}`
        const dataPartId = `rewrite-suggestions-${crypto.randomUUID()}`
        writer.write({ type: 'start', messageId })

        try {
          for await (const partial of result.partialOutputStream) {
            const validated = validateRewriteSuggestionsOutput(partial)
            if (validated.success) {
              const sanitized = sanitizeRewriteSuggestionsOutput(validated.value, body)
              writer.write({
                type: REWRITE_SUGGESTIONS_DATA_PART_TYPE,
                id: dataPartId,
                data: toSuggestionData(sanitized, 'partial'),
                transient: true,
              })
            }
          }

          const output = sanitizeRewriteSuggestionsOutput(await result.output, body)
          writer.write({
            type: REWRITE_SUGGESTIONS_DATA_PART_TYPE,
            id: dataPartId,
            data: toSuggestionData(output, 'final'),
          })
          writer.write({ type: 'finish', finishReason: 'stop' })
        } catch (error) {
          if (abortSignal?.aborted) {
            writer.write({
              type: 'abort',
              reason: error instanceof Error ? error.message : undefined,
            })
            return
          }

          throw error
        }
      },
    }),
  })
}

export const handleBubbleRewriteRequest = async (request: Request): Promise<Response> => {
  const bubbleRequest = await parseBubbleRewriteRequest(request)
  const body: ChatRequest = {
    messages: [{
      id: `bubble-${crypto.randomUUID()}`,
      role: 'user',
      parts: [
        {
          type: WRITINGI_ATTACHMENT_DATA_PART_TYPE,
          data: {
            version: 1,
            id: `bubble-selection-${crypto.randomUUID()}`,
            source: {
              kind: 'editor-selection',
              documentId: bubbleRequest.context.selectionDocumentId ?? 'bubble-selection',
              documentKind: 'text',
            },
            label: 'Editor selection',
            text: bubbleRequest.context.selectedText,
          },
        },
        ...(bubbleRequest.context.activeDocument ? [{
          type: WRITINGI_ATTACHMENT_DATA_PART_TYPE,
          data: bubbleRequest.context.activeDocument,
        } as const] : []),
        { type: 'text', text: bubbleRequest.prompt },
      ],
    }],
    settings: bubbleRequest.settings,
    attachmentBudget: bubbleRequest.attachmentBudget,
    responseMode: 'suggestions',
    outputSchema: OUTPUT_SCHEMA_REWRITE_SUGGESTIONS_V1,
  }
  try {
    validateChatAttachmentBudget(body)
  } catch (error) {
    return jsonResponse(
      { detail: error instanceof Error ? error.message : 'Invalid attachment snapshots.' },
      { status: 400 },
    )
  }
  const apiKey = resolveAssistantApiKey(body.settings)

  if (!apiKey && process.env.AI_WRITING_IDE_FAKE_GEMINI !== '1') {
    return jsonResponse(
      { detail: getDefaultProviderConfig().missingApiKeyMessage },
      { status: 400 },
    )
  }

  const requestedModelId = body.settings?.modelId?.trim()
  if (requestedModelId && !isKnownGeminiModelForApiKey(apiKey, requestedModelId)) {
    return jsonResponse(
      { detail: 'The selected Gemini model is unavailable. Reload the app to update available models.' },
      { status: 400 },
    )
  }

  return jsonResponse(await createFinalRewriteSuggestions(body, apiKey, request.signal))
}

export const handleChatRequest = async (
  request: Request,
  _options: Record<string, never> = {},
): Promise<Response> => {
  const body = await parseChatRequest(request)
  if (body.responseMode != null && body.responseMode !== 'chat' && body.responseMode !== 'suggestions') {
    return jsonResponse({ detail: 'Unsupported response mode.' }, { status: 400 })
  }
  if (body.responseMode !== 'suggestions' && body.outputSchema != null) {
    return jsonResponse({ detail: 'Chat requests cannot specify an output schema.' }, { status: 400 })
  }
  if (body.systemPrompt !== undefined && (typeof body.systemPrompt !== 'string' || !body.systemPrompt.trim())) {
    return jsonResponse({ detail: 'Chat system prompt must be nonempty text.' }, { status: 400 })
  }
  try {
    validateChatAttachmentBudget(body)
  } catch (error) {
    return jsonResponse(
      { detail: error instanceof Error ? error.message : 'Invalid attachment snapshots.' },
      { status: 400 },
    )
  }
  const plan = planChatRequest(body)

  if (expectsSuggestions(plan)) {
    if (plan.outputSchema !== OUTPUT_SCHEMA_REWRITE_SUGGESTIONS_V1) {
      return jsonResponse(
        { detail: 'Suggestion requests require outputSchema="rewrite-suggestions-v1".' },
        { status: 400 },
      )
    }

    if (!getRewriteTargetAttachment(body.messages ?? [])) {
      return jsonResponse(
        { detail: 'Suggestion requests require an active-Document or selected-text attachment.' },
        { status: 400 },
      )
    }
  }

  const apiKey = resolveAssistantApiKey(body.settings)
  if (!apiKey && process.env.AI_WRITING_IDE_FAKE_GEMINI !== '1') {
    return jsonResponse(
      { detail: getDefaultProviderConfig().missingApiKeyMessage },
      { status: 400 },
    )
  }

  const requestedModelId = body.settings?.modelId?.trim()
  if (requestedModelId && !isKnownGeminiModelForApiKey(apiKey, requestedModelId)) {
    return jsonResponse(
      { detail: 'The selected Gemini model is unavailable. Reload the app to update available models.' },
      { status: 400 },
    )
  }

  if (expectsSuggestions(plan)) {
    return createStructuredSuggestionStreamResponse(body, apiKey, request.signal)
  }

  const pdfSources = pdfCitationSources(body)
  if (pdfSources.length) return createPdfCitationStreamResponse(body, apiKey, pdfSources, request.signal)

  return createChatStreamResponse(body, apiKey, request.signal)
}

export const handleAssistantModelsRequest = async (request: Request): Promise<Response> => {
  const body = await parseChatRequest(request)
  const apiKey = resolveAssistantApiKey(body.settings)

  if (!apiKey && process.env.AI_WRITING_IDE_FAKE_GEMINI !== '1') {
    return jsonResponse(
      { detail: getDefaultProviderConfig().missingApiKeyMessage },
      { status: 400 },
    )
  }

  try {
    return jsonResponse(await listGeminiModelCatalog(apiKey))
  } catch {
    return jsonResponse({ detail: 'Unable to load available Gemini models.' }, { status: 502 })
  }
}

const readNodeRequestBody = async (request: IncomingMessage): Promise<Buffer> => {
  const chunks: Buffer[] = []

  for await (const chunk of request) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
  }

  return Buffer.concat(chunks)
}

const toWebHeaders = (headers: IncomingHttpHeaders): Headers => {
  const webHeaders = new Headers()

  for (const [name, value] of Object.entries(headers)) {
    if (value === undefined) {
      continue
    }

    webHeaders.set(name, Array.isArray(value) ? value.join(', ') : value)
  }

  return webHeaders
}

const toWebRequest = async (request: IncomingMessage, signal?: AbortSignal): Promise<Request> => {
  const host = request.headers.host ?? `localhost:${DEFAULT_PORT}`
  const url = new URL(request.url ?? '/', `http://${host}`)
  const body = await readNodeRequestBody(request)

  return new Request(url, {
    method: request.method,
    headers: toWebHeaders(request.headers),
    body: body.length > 0 ? new Uint8Array(body) : undefined,
    signal,
  })
}

const writeWebResponse = async (
  webResponse: Response,
  nodeResponse: ServerResponse,
): Promise<void> => {
  nodeResponse.writeHead(
    webResponse.status,
    webResponse.statusText,
    Object.fromEntries(webResponse.headers.entries()),
  )

  if (!webResponse.body) {
    nodeResponse.end()
    return
  }

  const reader = webResponse.body.getReader()

  while (true) {
    const { done, value } = await reader.read()
    if (done) {
      break
    }

    nodeResponse.write(value)
  }

  nodeResponse.end()
}

export const createChatServer = () =>
  createServer(async (nodeRequest, nodeResponse) => {
    const abortController = new AbortController()
    const abortRequest = () => abortController.abort()
    const abortOnResponseClose = () => {
      if (!nodeResponse.writableEnded) {
        abortRequest()
      }
    }
    nodeRequest.once('aborted', abortRequest)
    nodeResponse.once('close', abortOnResponseClose)
    try {
      const webRequest = await toWebRequest(nodeRequest, abortController.signal)
      const url = new URL(webRequest.url)

      if (webRequest.method === 'OPTIONS') {
        await writeWebResponse(withCors(new Response(null, { status: 204 })), nodeResponse)
        return
      }

      if (webRequest.method === 'GET' && url.pathname === '/health') {
        await writeWebResponse(withCors(jsonResponse({ status: 'ok' })), nodeResponse)
        return
      }

      if (webRequest.method === 'POST' && url.pathname === '/api/chat') {
        const response = await handleChatRequest(webRequest)
        await writeWebResponse(withCors(response), nodeResponse)
        return
      }

      if (webRequest.method === 'POST' && url.pathname === '/api/threads/title') {
        const response = await handleThreadTitleRequest(webRequest)
        await writeWebResponse(withCors(response), nodeResponse)
        return
      }

      if (webRequest.method === 'POST' && url.pathname === '/api/bubble-rewrite') {
        const response = await handleBubbleRewriteRequest(webRequest)
        await writeWebResponse(withCors(response), nodeResponse)
        return
      }

      if (webRequest.method === 'POST' && url.pathname === '/api/assistant/models') {
        const response = await handleAssistantModelsRequest(webRequest)
        await writeWebResponse(withCors(response), nodeResponse)
        return
      }

      await writeWebResponse(withCors(jsonResponse({ detail: 'Not found.' }, { status: 404 })), nodeResponse)
    } catch (error) {
      if (error instanceof Response) {
        await writeWebResponse(withCors(error), nodeResponse)
        return
      }

      await writeWebResponse(
        withCors(jsonResponse(
          {
            detail: error instanceof Error ? error.message : 'Unexpected chat server error.',
          },
          { status: 500 },
        )),
        nodeResponse,
      )
    } finally {
      nodeRequest.off('aborted', abortRequest)
      nodeResponse.off('close', abortOnResponseClose)
    }
  })

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const port = Number(process.env.CHAT_SERVER_PORT ?? DEFAULT_PORT)
  const server = createChatServer()

  server.listen(port, () => {
    console.log(`AI SDK chat server listening on http://localhost:${port}`)
  })
}
