import { describe, expect, it } from 'vitest'
import type { UIMessage } from 'ai'
import {
  buildFakeChatResponse,
  buildModelMessages,
  planChatRequest,
  validateChatAttachmentBudget,
} from './chat-request.ts'
import { DEFAULT_ATTACHMENT_BUDGET } from '../src/settings/prompt-config.ts'
import {
  WRITINGI_ATTACHMENT_DATA_PART_TYPE,
  type WritingiAttachmentSnapshot,
} from '../src/utils/chat-attachments.ts'
import { resolveAssistantApiKey, resolveAssistantModelId } from './provider.ts'

const buildMessage = (
  id: string,
  role: UIMessage['role'],
  text: string,
): UIMessage => ({
  id,
  role,
  parts: [{ type: 'text', text }],
})

const buildAttachmentSnapshot = (
  id: string,
  label: string,
  text: string,
  kind: 'active-document' | 'editor-selection' = 'active-document',
): WritingiAttachmentSnapshot => ({
  version: 1,
  id,
  source: kind === 'editor-selection'
    ? {
        kind,
        documentId: 'project/draft.md',
        documentKind: 'text',
      }
    : {
        kind,
        documentId: `project/${label}`,
        documentKind: label.endsWith('.pdf') ? 'pdf' : 'text',
      },
  label,
  text,
})

describe('chat request mapping', () => {
  it('includes a chat selection as context for the user prompt', () => {
    const snapshot: WritingiAttachmentSnapshot = {
      version: 1, id: 'selection-1', source: { kind: 'chat-selection' },
      label: 'Selection from chat', text: 'Quoted passage',
    }
    expect(buildModelMessages({ messages: [{
      id: 'user-1', role: 'user', parts: [
        { type: WRITINGI_ATTACHMENT_DATA_PART_TYPE, data: snapshot },
        { type: 'text', text: 'Explain this' },
      ],
    }] })).toEqual([{ role: 'user', content: '## Attached source: Selection from chat\nQuoted passage\n\n## Prompt\nExplain this' }])
  })
  it('plans normal chat as the default server contract', () => {
    expect(planChatRequest({ messages: [] })).toEqual({
      responseMode: 'chat',
      outputSchema: null,
      source: 'request',
    })
  })

  it('maps ordinary chat history to AI SDK model messages', () => {
    expect(
      buildModelMessages({
        messages: [
          buildMessage('assistant-1', 'assistant', 'Earlier answer'),
          buildMessage('user-1', 'user', 'Use this context'),
        ],
      }),
    ).toEqual([
      {
        role: 'assistant',
        content: 'Earlier answer',
      },
      {
        role: 'user',
        content: 'Use this context',
      },
    ])
  })

  it('maps every historical attachment beside its user prompt in chronological branch order', () => {
    const firstSnapshot = buildAttachmentSnapshot('attachment-1', 'draft.md', '# Frozen first draft')
    const secondSnapshot = buildAttachmentSnapshot(
      'attachment-2',
      'Selection from draft.md',
      'Frozen selected passage',
      'editor-selection',
    )

    expect(buildModelMessages({
      messages: [
        {
          id: 'user-1',
          role: 'user',
          parts: [
            { type: WRITINGI_ATTACHMENT_DATA_PART_TYPE, data: firstSnapshot },
            { type: 'text', text: 'Review this draft' },
          ],
        },
        buildMessage('assistant-1', 'assistant', 'Earlier answer'),
        {
          id: 'user-2',
          role: 'user',
          parts: [
            { type: 'text', text: 'Compare the evidence' },
            { type: WRITINGI_ATTACHMENT_DATA_PART_TYPE, data: secondSnapshot },
          ],
        },
        {
          id: 'user-3',
          role: 'user',
          parts: [{ type: WRITINGI_ATTACHMENT_DATA_PART_TYPE, data: secondSnapshot }],
        },
      ],
    })).toEqual([
      {
        role: 'user',
        content: '## Attached source: draft.md\n# Frozen first draft\n\n## Prompt\nReview this draft',
      },
      { role: 'assistant', content: 'Earlier answer' },
      {
        role: 'user',
        content: '## Attached source: Selection from draft.md\nFrozen selected passage\n\n## Prompt\nCompare the evidence',
      },
      {
        role: 'user',
        content: '## Attached source: Selection from draft.md\nFrozen selected passage',
      },
    ])
  })

  it('maps a persisted PDF Highlight with its physical page into a later follow-up request', () => {
    const highlightSnapshot: WritingiAttachmentSnapshot = {
      version: 1,
      id: 'attachment-highlight',
      source: {
        kind: 'pdf-highlight',
        documentId: 'project/research.pdf',
        documentKind: 'pdf',
        highlightId: 'highlight-7',
        pageNumber: 7,
      },
      label: 'research.pdf',
      text: 'Frozen evidence from the closed PDF.',
    }

    expect(buildModelMessages({
      messages: [
        {
          id: 'user-evidence',
          role: 'user',
          parts: [
            { type: WRITINGI_ATTACHMENT_DATA_PART_TYPE, data: highlightSnapshot },
            { type: 'text', text: 'Review this evidence' },
          ],
        },
        buildMessage('assistant-1', 'assistant', 'Initial review'),
        buildMessage('user-follow-up', 'user', 'What follows from it?'),
      ],
    })).toEqual([
      {
        role: 'user',
        content: '## Attached PDF Highlight: research.pdf, page 7\nFrozen evidence from the closed PDF.\n\n## Prompt\nReview this evidence',
      },
      { role: 'assistant', content: 'Initial review' },
      { role: 'user', content: 'What follows from it?' },
    ])
  })

  it('counts only the latest user message against its requested budget without truncating history', () => {
    const oversized = buildAttachmentSnapshot(
      'attachment-large',
      'large.md',
      'A'.repeat(DEFAULT_ATTACHMENT_BUDGET + 1),
    )
    const request = {
      attachmentBudget: 5,
      messages: [{
        id: 'user-1',
        role: 'user' as const,
        parts: [{ type: WRITINGI_ATTACHMENT_DATA_PART_TYPE, data: oversized }],
      }, {
        id: 'user-2',
        role: 'user' as const,
        parts: [{ type: WRITINGI_ATTACHMENT_DATA_PART_TYPE, data: buildAttachmentSnapshot('small', 'small.md', '12345') }],
      }],
    }

    expect(() => validateChatAttachmentBudget(request)).not.toThrow()
    request.messages[1].parts[0].data.text = '123456'
    expect(() => validateChatAttachmentBudget(request)).toThrow('Attachment snapshots exceed the 5 character limit.')
    expect(oversized.text).toHaveLength(DEFAULT_ATTACHMENT_BUDGET + 1)
  })

  it('resolves assistant API keys from request settings before environment', () => {
    process.env.GEMINI_API_KEY = 'env-key'

    expect(resolveAssistantApiKey({
      apiKey: ' request-key ',
    })).toBe('request-key')
  })

  it('ignores obsolete nested gemini request settings', () => {
    process.env.GEMINI_API_KEY = 'env-key'

    expect(resolveAssistantApiKey({
      providers: {
        gemini: {
          apiKey: ' obsolete-request-key ',
        },
      },
    } as Parameters<typeof resolveAssistantApiKey>[0])).toBe('env-key')
  })

  it('resolves assistant model ids from request settings before the server default', () => {
    process.env.GEMINI_MODEL = 'gemini-2.5-flash'

    expect(resolveAssistantModelId({
      modelId: 'gemini-2.5-pro',
    })).toBe('gemini-2.5-pro')
  })

  it('preserves a runtime model id for server-side catalogue validation', () => {
    process.env.GEMINI_MODEL = 'gemini-2.5-pro'

    expect(resolveAssistantModelId({
      modelId: 'gemini-3-preview',
    })).toBe('gemini-3-preview')
  })

  it('builds fake chat text from the same mapped request contract', () => {
    const fakeText = buildFakeChatResponse({
      messages: [buildMessage('user-1', 'user', 'Summarize this')],
    }, 'System prompt')

    expect(fakeText).toContain('Prompt: Summarize this')
    expect(fakeText).toContain('ResponseMode: chat')
  })
})
