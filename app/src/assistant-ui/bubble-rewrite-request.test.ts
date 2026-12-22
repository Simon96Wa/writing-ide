import { describe, expect, it, vi } from 'vitest'
import { requestBubbleRewrite } from './bubble-rewrite-request'

describe('Bubble Rewrite Request', () => {
  it('sends the complete matching Document as context while keeping the selection as target and counting both texts', async () => {
    const activeDocument = {
      version: 1 as const, id: 'document-1',
      source: { kind: 'active-document' as const, documentId: 'draft.md', documentKind: 'text' as const },
      label: 'draft.md', text: 'The complete draft.',
    }
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      schema: 'rewrite-suggestions-v1', status: 'final', reasoning: '', suggestions: [],
    })))
    const options = {
      command: { id: 'custom:12345678-1234-4234-8234-123456789abc', prompt: 'Simplify.', responseMode: 'suggestions' as const, outputSchema: 'rewrite-suggestions-v1' as const },
      selectedText: 'draft', selectionDocumentId: 'draft.md', contextScope: 'active-document' as const,
      activeDocument, attachmentBudget: 23, settings: { apiKey: 'test-key', modelId: 'gemini-3.1-flash' }, fetch: fetchMock,
    }

    await expect(requestBubbleRewrite(options)).rejects.toThrow('23 character limit')
    expect(fetchMock).not.toHaveBeenCalled()

    await requestBubbleRewrite({ ...options, attachmentBudget: 24 })
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({
      contextScope: 'active-document',
      context: { selectedText: 'draft', selectionDocumentId: 'draft.md', activeDocument },
    })
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).context.selectedText).toBe('draft')
  })
  it('rejects a selection over the configured budget before fetching', async () => {
    const fetchMock = vi.fn()
    await expect(requestBubbleRewrite({
      command: {
        id: 'correct', prompt: 'Correct spelling.', responseMode: 'suggestions', outputSchema: 'rewrite-suggestions-v1',
      },
      selectedText: '123456',
      attachmentBudget: 5,
      settings: { apiKey: 'test-key', modelId: 'gemini-3.1-flash' },
      fetch: fetchMock,
    })).rejects.toThrow('Attachment snapshots exceed the 5 character limit.')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('sends only the immutable selection snapshot and returns the final structured result', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      schema: 'rewrite-suggestions-v1',
      status: 'final',
      reasoning: 'Corrected two typos.',
      suggestions: [
        {
          textBefore: '',
          textToReplace: 'teh',
          textAfter: ' cat',
          textReplacement: 'the',
          reason: 'Spelling',
        },
        {
          textBefore: 'teh ',
          textToReplace: 'cat',
          textAfter: '',
          textReplacement: 'Cat',
          reason: 'Capitalization',
        },
      ],
    })))

    await expect(requestBubbleRewrite({
      command: {
        id: 'correct',
        prompt: 'Correct grammar, spelling, and punctuation.',
        responseMode: 'suggestions',
        outputSchema: 'rewrite-suggestions-v1',
      },
      selectedText: 'teh cat',
      settings: { apiKey: 'test-key', modelId: 'gemini-3.1-flash' },
      fetch: fetchMock,
    })).resolves.toMatchObject({
      status: 'final',
      suggestions: [
        expect.objectContaining({ textReplacement: 'the' }),
        expect.objectContaining({ textReplacement: 'Cat' }),
      ],
    })

    expect(fetchMock).toHaveBeenCalledWith('/api/bubble-rewrite', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        command: 'correct',
        prompt: 'Correct grammar, spelling, and punctuation.',
        context: { selectedText: 'teh cat' },
        attachmentBudget: 180000,
        settings: { apiKey: 'test-key', modelId: 'gemini-3.1-flash' },
      }),
    })
  })

  it('rejects malformed final results before they can become suggestions', async () => {
    await expect(requestBubbleRewrite({
      command: {
        id: 'correct',
        prompt: 'Correct grammar, spelling, and punctuation.',
        responseMode: 'suggestions',
        outputSchema: 'rewrite-suggestions-v1',
      },
      selectedText: 'teh cat',
      settings: { apiKey: 'test-key', modelId: 'gemini-3.1-flash' },
      fetch: vi.fn().mockResolvedValue(new Response(JSON.stringify({
        schema: 'rewrite-suggestions-v1',
        status: 'final',
        reasoning: 'Missing required suggestions.',
      }))),
    })).rejects.toThrow('invalid Bubble Rewrite Request result')
  })

  it('forwards a request-local abort signal to the Bubble Rewrite endpoint', async () => {
    const controller = new AbortController()
    const fetchMock = vi.fn().mockRejectedValue(new DOMException('Cancelled', 'AbortError'))

    const request = requestBubbleRewrite({
      command: {
        id: 'correct',
        prompt: 'Correct grammar, spelling, and punctuation.',
        responseMode: 'suggestions',
        outputSchema: 'rewrite-suggestions-v1',
      },
      selectedText: 'teh cat',
      settings: { apiKey: 'test-key', modelId: 'gemini-3.1-flash' },
      signal: controller.signal,
      fetch: fetchMock,
    })
    controller.abort()

    await expect(request).rejects.toMatchObject({ name: 'AbortError' })
    expect(fetchMock).toHaveBeenCalledWith('/api/bubble-rewrite', expect.objectContaining({
      signal: controller.signal,
    }))
  })

  it('does not return a final result when cancellation wins a late response', async () => {
    const controller = new AbortController()
    let resolveFetch: ((response: Response) => void) | undefined
    const request = requestBubbleRewrite({
      command: {
        id: 'correct',
        prompt: 'Correct grammar, spelling, and punctuation.',
        responseMode: 'suggestions',
        outputSchema: 'rewrite-suggestions-v1',
      },
      selectedText: 'teh cat',
      settings: { apiKey: 'test-key', modelId: 'gemini-3.1-flash' },
      signal: controller.signal,
      fetch: vi.fn(() => new Promise<Response>((resolve) => {
        resolveFetch = resolve
      })),
    })

    controller.abort()
    resolveFetch?.(new Response(JSON.stringify({
      schema: 'rewrite-suggestions-v1',
      status: 'final',
      reasoning: 'Late result',
      suggestions: [],
    })))

    await expect(request).rejects.toMatchObject({ name: 'AbortError' })
  })
})
