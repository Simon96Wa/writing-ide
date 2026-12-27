import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  buildRewriteSuggestionsInstruction,
  handleBubbleRewriteRequest,
  handleAssistantModelsRequest,
  handleChatRequest,
  handleThreadTitleRequest,
  getThreadTitleText,
  normalizeGeneratedThreadTitle,
  sanitizeRewriteSuggestionsOutput,
  verifyPdfCitations,
} from './chat-server.ts'
import { DEFAULT_ATTACHMENT_BUDGET } from '../src/settings/prompt-config.ts'
import * as provider from './provider.ts'
import { createFakeLanguageModel } from './fake-language-model.ts'
import {
  WRITINGI_ATTACHMENT_DATA_PART_TYPE,
} from '../src/utils/chat-attachments.ts'

const buildActiveDocumentMessage = (text: string, id = 'user-rewrite') => ({
  id,
  role: 'user' as const,
  parts: [{
    type: WRITINGI_ATTACHMENT_DATA_PART_TYPE,
    data: {
      version: 1,
      id: `attachment-${id}`,
      source: {
        kind: 'active-document',
        documentId: 'draft.md',
        documentKind: 'text',
      },
      label: 'draft.md',
      text,
    },
  }],
})

describe('AI SDK native chat server', () => {
  afterEach(() => {
    delete process.env.AI_WRITING_IDE_FAKE_GEMINI
    vi.restoreAllMocks()
  })

  it('attributes a follow-up answer to each PDF snapshot in the supplied branch', async () => {
    process.env.AI_WRITING_IDE_FAKE_GEMINI = '1'
    vi.spyOn(provider, 'createAssistantModel').mockReturnValue(createFakeLanguageModel(JSON.stringify({ passages: [{
      text: 'Both sources agree.', citations: [
        { sourceId: 'old-pdf', excerpt: 'Older evidence.' },
        { sourceId: 'new-pdf', excerpt: 'New evidence.' },
        { sourceId: 'other-branch', excerpt: 'Older evidence.' },
      ],
    }] })))
    const snapshot = (id: string, text: string) => ({
      type: WRITINGI_ATTACHMENT_DATA_PART_TYPE,
      data: { version: 1, id, label: `${id}.pdf`, text,
        source: { kind: 'active-document', documentId: `${id}.pdf`, documentKind: 'pdf' } },
    })
    const response = await handleChatRequest(new Request('http://localhost/api/chat', {
      method: 'POST', body: JSON.stringify({ messages: [
        { id: 'one', role: 'user', parts: [snapshot('old-pdf', 'Older evidence.'), { type: 'text', text: 'First question' }] },
        { id: 'answer', role: 'assistant', parts: [{ type: 'text', text: 'First answer' }] },
        { id: 'two', role: 'user', parts: [snapshot('new-pdf', 'New evidence.'), { type: 'text', text: 'Compare them' }] },
        { id: 'followup', role: 'user', parts: [{ type: 'text', text: 'What do both say?' }] },
      ] }),
    }))
    const events = (await response.text()).split('\n\n').filter((event) => event.startsWith('data: {'))
      .map((event) => JSON.parse(event.slice(6)))
    expect(events.find((event) => event.type === 'data-pdf-citations')?.data.citations).toEqual([
      expect.objectContaining({ verified: true, sourceId: 'old-pdf', label: 'old-pdf.pdf', excerpt: 'Older evidence.' }),
      expect.objectContaining({ verified: true, sourceId: 'new-pdf', label: 'new-pdf.pdf', excerpt: 'New evidence.' }),
      expect.objectContaining({ verified: false }),
    ])
    expect(events.find((event) => event.type === 'data-pdf-citations')?.data.citations[0]).not.toHaveProperty('pageNumber')
  })

  it('streams a sourced answer with evidence verified against the submitted PDF snapshot', async () => {
    process.env.AI_WRITING_IDE_FAKE_GEMINI = '1'
    const response = await handleChatRequest(new Request('http://localhost/api/chat', {
      method: 'POST',
      body: JSON.stringify({
        messages: [{ id: 'user-pdf', role: 'user', parts: [
          { type: WRITINGI_ATTACHMENT_DATA_PART_TYPE, data: {
            version: 1, id: 'attachment-pdf', label: 'paper.pdf', text: 'Evidence from page two.',
            source: { kind: 'active-document', documentId: 'paper.pdf', documentKind: 'pdf' },
            pages: [{ pageNumber: 2, start: 0, end: 23 }],
          } },
          { type: 'text', text: 'Summarize this PDF.' },
        ] }],
      }),
    }))
    const events = (await response.text()).split('\n\n')
      .filter((event) => event.startsWith('data: {'))
      .map((event) => JSON.parse(event.replace(/^data: /, '')))
    expect(events.filter((event) => event.type === 'text-delta').map((event) => event.delta).join('')).toContain('Evidence')
    expect(events).toContainEqual(expect.objectContaining({
      type: 'data-pdf-citations',
      data: expect.objectContaining({ citations: [expect.objectContaining({
        verified: true, excerpt: 'Evidence from page two.', pageNumber: 2,
      })] }),
    }))
  })

  it('anchors evidence to its streamed Markdown passage despite PDF whitespace differences', async () => {
    process.env.AI_WRITING_IDE_FAKE_GEMINI = '1'
    const passages = [
      { text: '## Findings\n\n1. **Economic shift:** AI creates dependency.\n\n',
        citations: [{ sourceId: 'pdf-1', excerpt: 'AI creates dependency.' }] },
      { text: '2. **Epistemic shift:** AI generates knowledge.',
        citations: [{ sourceId: 'pdf-1', excerpt: 'AI generates knowledge.' }] },
    ]
    vi.spyOn(provider, 'createAssistantModel').mockReturnValue(createFakeLanguageModel(JSON.stringify({ passages })))
    const text = 'AI creates\n dependency.\n\nAI generates\u00a0knowledge.'
    const pageTwo = text.indexOf('AI generates')
    const response = await handleChatRequest(new Request('http://localhost/api/chat', {
      method: 'POST', body: JSON.stringify({ messages: [{ id: 'pdf-user', role: 'user', parts: [
        { type: WRITINGI_ATTACHMENT_DATA_PART_TYPE, data: {
          version: 1, id: 'pdf-1', label: 'paper.pdf', text,
          source: { kind: 'explorer-document', documentId: 'paper.pdf', documentKind: 'pdf' },
          pages: [{ pageNumber: 1, start: 0, end: pageTwo - 2 }, { pageNumber: 2, start: pageTwo, end: text.length }],
        } },
        { type: 'text', text: 'Summarize with evidence.' },
      ] }] }),
    }))
    const events = (await response.text()).split('\n\n')
      .filter((event) => event.startsWith('data: {')).map((event) => JSON.parse(event.slice(6)))
    expect(events.filter((event) => event.type === 'text-delta').map((event) => event.delta).join(''))
      .toBe(passages.map((passage) => passage.text).join(''))
    expect(events.find((event) => event.type === 'data-pdf-citations')?.data.citations).toEqual([
      expect.objectContaining({ claimEnd: passages[0].text.trimEnd().length, verified: true, excerpt: 'AI creates\n dependency.', pageNumber: 1 }),
      expect.objectContaining({ claimEnd: passages[0].text.length + passages[1].text.length, verified: true, excerpt: 'AI generates\u00a0knowledge.', pageNumber: 2 }),
    ])
    expect(events.some((event) => event.type === 'error')).toBe(false)
  })

  it('marks incorrect source IDs and excerpts unverified and never invents an ambiguous page', () => {
    const source = {
      version: 1 as const, id: 'pdf-1', label: 'paper.pdf', text: 'Same text\n\nSame\ntext',
      source: { kind: 'active-document' as const, documentId: 'paper.pdf', documentKind: 'pdf' as const },
      pages: [{ pageNumber: 1, start: 0, end: 9 }, { pageNumber: 2, start: 11, end: 20 }],
    }
    const citations = verifyPdfCitations({ passages: [
      { text: 'First. ', citations: [{ sourceId: 'another-pdf', excerpt: 'Same text' }] },
      { text: 'Second. ', citations: [{ sourceId: 'pdf-1', excerpt: 'Same.*text' }] },
      { text: 'Third.', citations: [{ sourceId: 'pdf-1', excerpt: 'Same text' }] },
      { text: '', citations: [{ sourceId: 'pdf-1', excerpt: 'Same text' }] },
    ] }, [source])
    expect(citations[0]).toMatchObject({ claimEnd: 6, verified: false })
    expect(citations[1]).toMatchObject({ claimEnd: 14, verified: false })
    expect(citations[2]).toMatchObject({ claimEnd: 21, verified: true, excerpt: 'Same text' })
    expect(citations[2]).not.toHaveProperty('pageNumber')
    expect(citations[3]).toMatchObject({ claimEnd: 21, verified: false })
  })

  it('preserves cancellation for a sourced PDF answer', async () => {
    process.env.AI_WRITING_IDE_FAKE_GEMINI = '1'
    const controller = new AbortController()
    controller.abort()
    const response = await handleChatRequest(new Request('http://localhost/api/chat', {
      method: 'POST', signal: controller.signal,
      body: JSON.stringify({ messages: [{ id: 'pdf', role: 'user', parts: [{
        type: WRITINGI_ATTACHMENT_DATA_PART_TYPE,
        data: { version: 1, id: 'a', label: 'paper.pdf', text: 'Evidence', source: { kind: 'active-document', documentId: 'paper.pdf', documentKind: 'pdf' } },
      }, { type: 'text', text: 'Explain' }] }] }),
    }))
    const stream = await response.text()
    expect(stream).toContain('"type":"abort"')
    expect(stream).not.toContain('"type":"data-pdf-citations"')
  })

  it('returns an AI SDK UI message stream for normal chat', async () => {
    process.env.AI_WRITING_IDE_FAKE_GEMINI = '1'

    const response = await handleChatRequest(new Request('http://localhost/api/chat', {
      method: 'POST',
      body: JSON.stringify({
        messages: [
          {
            id: 'user-1',
            role: 'user',
            parts: [{ type: 'text', text: 'What is selected?' }],
          },
        ],
        responseMode: 'chat',
      }),
    }))

    const streamText = await response.text()
    const streamedDeltas = streamText
      .split('\n\n')
      .filter((event) => event.startsWith('data: {'))
      .map((event) => JSON.parse(event.replace(/^data: /, '')) as { type: string, delta?: string })
      .filter((event) => event.type === 'text-delta')
      .map((event) => event.delta ?? '')
      .join('')

    expect(response.headers.get('content-type')).toContain('text/event-stream')
    expect(response.headers.get('x-vercel-ai-ui-message-stream')).toBe('v1')
    expect(streamText).toContain('"type":"text-start"')
    expect(streamText).toContain('"type":"text-delta"')
    expect(streamedDeltas).toContain('Prompt: What is selected?')
    expect(streamText).toContain('data: [DONE]')
  })

  it('aborts a normal chat stream when the client request is cancelled', async () => {
    process.env.AI_WRITING_IDE_FAKE_GEMINI = '1'
    const controller = new AbortController()
    controller.abort()

    const response = await handleChatRequest(new Request('http://localhost/api/chat', {
      method: 'POST',
      signal: controller.signal,
      body: JSON.stringify({
        messages: [{
          id: 'user-1',
          role: 'user',
          parts: [{ type: 'text', text: 'Stop this normal chat.' }],
        }],
      }),
    }))

    const streamText = await response.text()

    expect(streamText).toContain('"type":"abort"')
    expect(streamText).not.toContain('"type":"text-delta"')
  })

  it('uses and validates the system prompt supplied with a Chat request', async () => {
    process.env.AI_WRITING_IDE_FAKE_GEMINI = '1'
    const request = (systemPrompt: unknown) => new Request('http://localhost/api/chat', {
      method: 'POST',
      body: JSON.stringify({
        messages: [{ id: 'user-1', role: 'user', parts: [{ type: 'text', text: 'Hello' }] }],
        responseMode: 'chat',
        systemPrompt,
      }),
    })

    const response = await handleChatRequest(request('My saved writing instructions'))
    const deltas = (await response.text()).split('\n\n')
      .filter((event) => event.startsWith('data: {'))
      .map((event) => JSON.parse(event.replace(/^data: /, '')) as { type: string, delta?: string })
      .filter((event) => event.type === 'text-delta')
      .map((event) => event.delta ?? '')
      .join('')
    expect(deltas).toContain('SystemPrompt: My saved writing instructions')

    const invalid = await handleChatRequest(request('   '))
    expect(invalid.status).toBe(400)
  })

  it('requires a Gemini API key for real normal chat requests', async () => {
    const response = await handleChatRequest(new Request('http://localhost/api/chat', {
      method: 'POST',
      body: JSON.stringify({
        messages: [buildActiveDocumentMessage('Beispiel Satz.')],
        context: null,
        responseMode: 'chat',
      }),
    }))

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({
      detail: 'Gemini API key is required.',
    })
  })

  it('returns structured suggestion data parts for suggestion requests', async () => {
    process.env.AI_WRITING_IDE_FAKE_GEMINI = '1'

    const response = await handleChatRequest(new Request('http://localhost/api/chat', {
      method: 'POST',
      body: JSON.stringify({
        messages: [buildActiveDocumentMessage('Beispiel Satz.')],
        responseMode: 'suggestions',
        outputSchema: 'rewrite-suggestions-v1',
      }),
    }))

    const streamText = await response.text()
    const events = streamText
      .split('\n\n')
      .filter((event) => event.startsWith('data: {'))
      .map((event) => JSON.parse(event.replace(/^data: /, '')) as {
        type: string
        transient?: boolean
        data?: unknown
      })
    const finalSuggestionEvent = events.find(
      (event) => event.type === 'data-rewrite-suggestions' && event.transient !== true,
    )

    expect(response.headers.get('content-type')).toContain('text/event-stream')
    expect(response.headers.get('x-vercel-ai-ui-message-stream')).toBe('v1')
    expect(events.some((event) => event.type === 'text-delta')).toBe(false)
    expect(finalSuggestionEvent).toMatchObject({
      type: 'data-rewrite-suggestions',
      data: {
        schema: 'rewrite-suggestions-v1',
        status: 'final',
        suggestions: [
          expect.objectContaining({
            textToReplace: 'Satz',
            textReplacement: 'Absatz',
          }),
        ],
      },
    })
    expect(streamText).not.toContain('<suggestions>')
  })

  it('rejects an over-budget attachment request before provider handling', async () => {
    const response = await handleChatRequest(new Request('http://localhost/api/chat', {
      method: 'POST',
      body: JSON.stringify({
        messages: [{
          id: 'user-attachment',
          role: 'user',
          parts: [{
            type: WRITINGI_ATTACHMENT_DATA_PART_TYPE,
            data: {
              version: 1,
              id: 'attachment-large',
              source: {
                kind: 'active-document',
                documentId: 'project/large.md',
                documentKind: 'text',
              },
              label: 'large.md',
              text: 'A'.repeat(DEFAULT_ATTACHMENT_BUDGET + 1),
            },
          }],
        }],
      }),
    }))

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({
      detail: 'Attachment snapshots exceed the 180,000 character limit.',
    })
  })

  it('accepts old attachments while enforcing the latest message budget at the server entry', async () => {
    process.env.AI_WRITING_IDE_FAKE_GEMINI = '1'
    const response = await handleChatRequest(new Request('http://localhost/api/chat', {
      method: 'POST',
      body: JSON.stringify({
        attachmentBudget: 5,
        messages: [
          buildActiveDocumentMessage('Older attachment exceeds this request budget.', 'user-old'),
          { id: 'assistant-1', role: 'assistant', parts: [{ type: 'text', text: 'Earlier answer' }] },
          buildActiveDocumentMessage('12345', 'user-new'),
        ],
      }),
    }))

    expect(response.status).toBe(200)
    await response.text()
  })

  it('rejects an oversized Bubble Rewrite selection before model execution', async () => {
    const response = await handleBubbleRewriteRequest(new Request('http://localhost/api/bubble-rewrite', {
      method: 'POST',
      body: JSON.stringify({
        command: 'correct',
        prompt: 'Correct spelling.',
        context: { selectedText: '123456' },
        attachmentBudget: 5,
      }),
    }))

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({
      detail: 'Attachment snapshots exceed the 5 character limit.',
    })
  })

  it('rejects an invalid attachment budget at the Chat entry', async () => {
    const response = await handleChatRequest(new Request('http://localhost/api/chat', {
      method: 'POST',
      body: JSON.stringify({ attachmentBudget: null, messages: [buildActiveDocumentMessage('Text')] }),
    }))

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({
      detail: 'Attachment character budget must be a positive whole number.',
    })
  })

  it('generates a concise persisted-session title using the selected server model contract', async () => {
    process.env.AI_WRITING_IDE_FAKE_GEMINI = '1'

    const response = await handleThreadTitleRequest(new Request('http://localhost/api/threads/title', {
      method: 'POST',
      body: JSON.stringify({
        messages: [{
          id: 'user-1',
          role: 'user',
          content: [{ type: 'text', text: 'Help me sharpen the introduction to my essay.' }],
        }],
      }),
    }))

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      title: 'Help me sharpen the introduction to my essay.',
    })
  })

  it('selects the user question without attachment snapshots for a title', () => {
    const messageWithAttachment = {
      id: 'user-1',
      role: 'user' as const,
      parts: [
        {
          type: WRITINGI_ATTACHMENT_DATA_PART_TYPE,
          data: {
            version: 1,
            id: 'paper-1',
            source: { kind: 'active-document' as const, documentId: 'paper.pdf', documentKind: 'pdf' as const },
            label: 'paper.pdf',
            text: 'Long PDF snapshot that should not influence the title.',
          },
        },
      ],
    }

    expect(getThreadTitleText({ messages: [messageWithAttachment] })).toBe('')
    expect(getThreadTitleText({
      messages: [{
        ...messageWithAttachment,
        parts: [
          ...messageWithAttachment.parts,
          { type: 'text', text: 'Wie beeinflussen sich die Imaginaries gegenseitig?' },
        ],
      }],
    })).toBe('Wie beeinflussen sich die Imaginaries gegenseitig?')
  })

  it('falls back when a generated title is truncated or only one character long', () => {
    const fallback = 'Wie beeinflussen sich die Imaginaries gegenseitig?'
    expect(normalizeGeneratedThreadTitle('e', fallback, 'stop')).toBe(fallback)
    expect(normalizeGeneratedThreadTitle('Ein unvollständ', fallback, 'length')).toBe(fallback)
  })

  it('requires the same API-key gate for title generation as normal chat', async () => {
    const response = await handleThreadTitleRequest(new Request('http://localhost/api/threads/title', {
      method: 'POST',
      body: JSON.stringify({ messages: [] }),
    }))

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({ detail: 'Gemini API key is required.' })
  })

  it('aborts a suggestion stream when the client request is cancelled', async () => {
    process.env.AI_WRITING_IDE_FAKE_GEMINI = '1'
    const controller = new AbortController()
    controller.abort()

    const response = await handleChatRequest(new Request('http://localhost/api/chat', {
      method: 'POST',
      signal: controller.signal,
      body: JSON.stringify({
        messages: [buildActiveDocumentMessage('Beispiel Satz.')],
        responseMode: 'suggestions',
        outputSchema: 'rewrite-suggestions-v1',
      }),
    }))

    const streamText = await response.text()

    expect(streamText).toContain('"type":"abort"')
    expect(streamText).not.toContain('"type":"error"')
    expect(streamText).not.toContain('"status":"final"')
  })

  it('returns a final selection-only result for an ephemeral Bubble Rewrite Request', async () => {
    process.env.AI_WRITING_IDE_FAKE_GEMINI = '1'

    const response = await handleBubbleRewriteRequest(new Request('http://localhost/api/bubble-rewrite', {
      method: 'POST',
      body: JSON.stringify({
        command: 'correct',
        prompt: 'Correct grammar, spelling, and punctuation.',
        context: { selectedText: 'Beispiel Satz.' },
        settings: { apiKey: 'test-key' },
      }),
    }))

    expect(response.headers.get('content-type')).toContain('application/json')
    await expect(response.json()).resolves.toMatchObject({
      schema: 'rewrite-suggestions-v1',
      status: 'final',
      suggestions: [
        expect.objectContaining({
          textToReplace: 'Satz',
          textReplacement: 'Absatz',
        }),
      ],
    })
  })

  it('accepts a configured Bubble edit command and rejects invalid command identities', async () => {
    process.env.AI_WRITING_IDE_FAKE_GEMINI = '1'
    const body = {
      command: 'custom:12345678-1234-4234-8234-123456789abc',
      prompt: 'Use simpler words.',
      context: { selectedText: 'Beispiel Satz.' },
    }
    const response = await handleBubbleRewriteRequest(new Request('http://localhost/api/bubble-rewrite', {
      method: 'POST', body: JSON.stringify(body),
    }))
    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({ schema: 'rewrite-suggestions-v1', status: 'final' })

    await expect(handleBubbleRewriteRequest(new Request('http://localhost/api/bubble-rewrite', {
      method: 'POST', body: JSON.stringify({ ...body, command: 'unknown-command' }),
    }))).rejects.toMatchObject({ status: 400 })
    await expect(handleBubbleRewriteRequest(new Request('http://localhost/api/bubble-rewrite', {
      method: 'POST', body: JSON.stringify({ ...body, prompt: ' ' }),
    }))).rejects.toMatchObject({ status: 400 })
  })

  it('keeps a scoped Bubble rewrite anchored to its selection and rejects mismatched Document context', async () => {
    process.env.AI_WRITING_IDE_FAKE_GEMINI = '1'
    const body = {
      command: 'custom:12345678-1234-4234-8234-123456789abc',
      prompt: 'Improve the selection.',
      contextScope: 'active-document',
      context: {
        selectedText: 'Beispiel Satz.',
        selectionDocumentId: 'draft.md',
        activeDocument: {
          version: 1, id: 'document-1', label: 'draft.md', text: 'A long unrelated document.',
          source: { kind: 'active-document', documentId: 'draft.md', documentKind: 'text' },
        },
      },
    }
    const post = (payload: unknown) => handleBubbleRewriteRequest(new Request('http://localhost/api/bubble-rewrite', {
      method: 'POST', body: JSON.stringify(payload),
    }))
    const response = await post(body)
    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({ status: 'final', suggestions: [expect.objectContaining({ textToReplace: 'Satz' })] })

    await expect(post({ ...body, contextScope: 'workspace-context' })).rejects.toMatchObject({ status: 400 })
    await expect(post({ ...body, context: { ...body.context, activeDocument: { ...body.context.activeDocument, source: { ...body.context.activeDocument.source, documentId: 'other.md' } } } })).rejects.toMatchObject({ status: 400 })
    await expect(post({ ...body, contextScope: 'selection' })).rejects.toMatchObject({ status: 400 })
    const overBudget = await post({ ...body, attachmentBudget: body.context.selectedText.length })
    expect(overBudget.status).toBe(400)
    await expect(overBudget.json()).resolves.toMatchObject({ detail: expect.stringContaining('character limit') })
  })

  it('returns an empty final result when Correct finds no valid correction', async () => {
    process.env.AI_WRITING_IDE_FAKE_GEMINI = '1'

    const response = await handleBubbleRewriteRequest(new Request('http://localhost/api/bubble-rewrite', {
      method: 'POST',
      body: JSON.stringify({
        command: 'correct',
        prompt: 'Correct grammar, spelling, and punctuation.',
        context: { selectedText: 'Already correct.' },
      }),
    }))

    await expect(response.json()).resolves.toMatchObject({
      schema: 'rewrite-suggestions-v1',
      status: 'final',
      suggestions: [],
    })
  })

  it('does not produce a final Bubble Rewrite result after its request is aborted', async () => {
    process.env.AI_WRITING_IDE_FAKE_GEMINI = '1'
    const controller = new AbortController()
    controller.abort()

    await expect(handleBubbleRewriteRequest(new Request('http://localhost/api/bubble-rewrite', {
      method: 'POST',
      signal: controller.signal,
      body: JSON.stringify({
        command: 'correct',
        prompt: 'Correct grammar, spelling, and punctuation.',
        context: { selectedText: 'Beispiel Satz.' },
      }),
    }))).rejects.toMatchObject({ name: 'AbortError' })
  })

  it('drops malformed suggestions that do not anchor into the selected target text', () => {
    const sanitized = sanitizeRewriteSuggestionsOutput(
      {
        reasoning: 'I rewrote the line.',
        suggestions: [
          {
            textBefore: '# 24.11.2025\n\n',
            textToReplace: 'Tesschreibe eine geschichte.',
            textAfter: '',
            textReplacement: 'Eine neue Geschichte.',
            reason: 'Ersetzt den Auftrag durch Fliesstext.',
          },
        ],
      },
      {
        messages: [buildActiveDocumentMessage('# 24.11.2025\n\nTes')],
        responseMode: 'suggestions',
        outputSchema: 'rewrite-suggestions-v1',
      },
    )

    expect(sanitized.suggestions).toEqual([])
  })

  it('keeps anchored suggestions that resolve inside the active-Document snapshot', () => {
    const sanitized = sanitizeRewriteSuggestionsOutput(
      {
        reasoning: 'I tightened one sentence.',
        suggestions: [
          {
            textBefore: 'Beispiel ',
            textToReplace: 'Satz',
            textAfter: '.',
            textReplacement: 'Absatz',
            reason: 'Praezisere Wortwahl.',
          },
        ],
      },
      {
        messages: [buildActiveDocumentMessage('Beispiel Satz.')],
        responseMode: 'suggestions',
        outputSchema: 'rewrite-suggestions-v1',
      },
    )

    expect(sanitized.suggestions).toHaveLength(1)
    expect(sanitized.suggestions[0]).toMatchObject({
      textToReplace: 'Satz',
      textReplacement: 'Absatz',
    })
  })

  it('returns a policy-filtered Gemini model catalogue without exposing the API key', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      models: [
        { name: 'models/gemini-3.1-flash', displayName: 'Gemini 3.1 Flash', supportedGenerationMethods: ['generateContent'] },
        { name: 'models/gemini-3.1-pro-preview', displayName: 'Gemini 3.1 Pro Preview', supportedGenerationMethods: ['generateContent'] },
      ],
    }))) )

    const response = await handleAssistantModelsRequest(new Request('http://localhost/api/assistant/models', {
      method: 'POST',
      body: JSON.stringify({ settings: { apiKey: 'private-key' } }),
    }))

    const responseText = await response.text()
    expect(response.status).toBe(200)
    expect(JSON.parse(responseText)).toEqual({
      defaultModelId: 'gemini-3.1-flash',
      models: [
        expect.objectContaining({ id: 'gemini-3.1-flash', isDefault: true }),
      ],
    })
    expect(responseText).not.toContain('private-key')
  })

  it('rejects a chat model outside the discovered catalogue', async () => {
    process.env.AI_WRITING_IDE_FAKE_GEMINI = '1'
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      models: [
        { name: 'models/gemini-3.1-flash', displayName: 'Gemini 3.1 Flash', supportedGenerationMethods: ['generateContent'] },
      ],
    }))))

    await handleAssistantModelsRequest(new Request('http://localhost/api/assistant/models', {
      method: 'POST',
      body: JSON.stringify({ settings: { apiKey: 'private-key' } }),
    }))

    const response = await handleChatRequest(new Request('http://localhost/api/chat', {
      method: 'POST',
      body: JSON.stringify({
        messages: [],
        settings: { apiKey: 'private-key', modelId: 'gemini-unknown' },
      }),
    }))

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({
      detail: 'The selected Gemini model is unavailable. Reload the app to update available models.',
    })
  })

  it('keeps anchored insertion suggestions that resolve inside the active-Document snapshot', () => {
    const sanitized = sanitizeRewriteSuggestionsOutput(
      {
        reasoning: 'I added one bullet.',
        suggestions: [
          {
            textBefore: 'Alpha.\n',
            textToReplace: '',
            textAfter: 'Beta.',
            textReplacement: 'Neu.\n',
            reason: 'Ergaenzt einen Uebergang.',
          },
        ],
      },
      {
        messages: [buildActiveDocumentMessage('Alpha.\nBeta.')],
        responseMode: 'suggestions',
        outputSchema: 'rewrite-suggestions-v1',
      },
    )

    expect(sanitized.suggestions).toHaveLength(1)
    expect(sanitized.suggestions[0]).toMatchObject({
      textBefore: 'Alpha.\n',
      textToReplace: '',
      textAfter: 'Beta.',
      textReplacement: 'Neu.\n',
    })
  })

  it('resolves structured suggestions against the latest immutable active-Document snapshot', () => {
    const sanitized = sanitizeRewriteSuggestionsOutput(
      {
        reasoning: 'I tightened the frozen draft.',
        suggestions: [{
          textBefore: '',
          textToReplace: 'Frozen sentence.',
          textAfter: '',
          textReplacement: 'Tighter sentence.',
          reason: 'Clearer.',
        }],
      },
      {
        messages: [{
          id: 'user-attachment',
          role: 'user',
          parts: [{
            type: WRITINGI_ATTACHMENT_DATA_PART_TYPE,
            data: {
              version: 1,
              id: 'attachment-1',
              source: {
                kind: 'active-document',
                documentId: 'project/draft.md',
                documentKind: 'text',
              },
              label: 'draft.md',
              text: 'Frozen sentence.',
            },
          }],
        }],
      },
    )

    expect(sanitized.suggestions).toHaveLength(1)
  })

  it('resolves structured suggestions only inside the selected-text attachment snapshot', () => {
    const body = {
      messages: [{
        id: 'user-selection',
        role: 'user' as const,
        parts: [
          {
            type: WRITINGI_ATTACHMENT_DATA_PART_TYPE,
            data: {
              version: 1,
              id: 'attachment-document',
              source: {
                kind: 'active-document',
                documentId: 'project/draft.md',
                documentKind: 'text',
              },
              label: 'draft.md',
              text: 'Outside sentence. Selected sentence.',
            },
          },
          {
            type: WRITINGI_ATTACHMENT_DATA_PART_TYPE,
            data: {
              version: 1,
              id: 'attachment-selection',
              source: {
                kind: 'editor-selection',
                documentId: 'project/draft.md',
                documentKind: 'text',
              },
              label: 'Selection from draft.md',
              text: 'Selected sentence.',
            },
          },
        ],
      }],
    }

    const sanitized = sanitizeRewriteSuggestionsOutput({
      reasoning: 'I checked both possible anchors.',
      suggestions: [
        {
          textBefore: '',
          textToReplace: 'Selected sentence.',
          textAfter: '',
          textReplacement: 'Rewritten selection.',
          reason: 'Inside the frozen selection.',
        },
        {
          textBefore: '',
          textToReplace: 'Outside sentence.',
          textAfter: '',
          textReplacement: 'Should be rejected.',
          reason: 'Outside the selection.',
        },
      ],
    }, body)

    expect(sanitized.suggestions).toEqual([
      expect.objectContaining({ textToReplace: 'Selected sentence.' }),
    ])
    expect(buildRewriteSuggestionsInstruction(body)).toContain(
      'Treat only the attached selected-text snapshot as the editable target.',
    )
  })

  it('explains how insertion suggestions should be represented in the rewrite prompt', () => {
    const instruction = buildRewriteSuggestionsInstruction({
      messages: [],
      responseMode: 'suggestions',
      outputSchema: 'rewrite-suggestions-v1',
    })

    expect(instruction).toContain(
      'If you are inserting new text instead of replacing existing text, set textToReplace to an empty string.',
    )
    expect(instruction).toContain(
      'For insertion suggestions, anchor the insertion point with exact surrounding substrings in textBefore and textAfter.',
    )
  })

  it('rejects suggestion requests without the rewrite suggestions schema', async () => {
    process.env.AI_WRITING_IDE_FAKE_GEMINI = '1'

    const response = await handleChatRequest(new Request('http://localhost/api/chat', {
      method: 'POST',
      body: JSON.stringify({
        messages: [],
        responseMode: 'suggestions',
      }),
    }))

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({
      detail: 'Suggestion requests require outputSchema="rewrite-suggestions-v1".',
    })
  })

  it('rejects unsupported response modes and schemas at the request entry', async () => {
    process.env.AI_WRITING_IDE_FAKE_GEMINI = '1'
    for (const contract of [
      { responseMode: 'custom', outputSchema: null },
      { responseMode: 'chat', outputSchema: 'rewrite-suggestions-v1' },
      { responseMode: 'chat', outputSchema: 'other-schema' },
    ]) {
      const response = await handleChatRequest(new Request('http://localhost/api/chat', {
        method: 'POST', body: JSON.stringify({ messages: [], ...contract }),
      }))
      expect(response.status).toBe(400)
      await expect(response.json()).resolves.toEqual({ detail: expect.stringMatching(/response mode|output schema/i) })
    }
  })

  it('rejects structured suggestion requests without a target attachment snapshot', async () => {
    const response = await handleChatRequest(new Request('http://localhost/api/chat', {
      method: 'POST',
      body: JSON.stringify({
        messages: [{
          id: 'user-1',
          role: 'user',
          parts: [{ type: 'text', text: 'Improve this.' }],
        }],
        responseMode: 'suggestions',
        outputSchema: 'rewrite-suggestions-v1',
      }),
    }))

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({
      detail: 'Suggestion requests require an active-Document or selected-text attachment.',
    })
  })
})
