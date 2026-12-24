import { describe, expect, it } from 'vitest'
import type { UIMessage } from 'ai'
import type { AppendMessage } from '@assistant-ui/react'
import type { AssistantSettings } from '../settings/store'
import {
  createIdeChatTransport,
  planChatOutputContract,
  prepareAssistantRuntimeRequest,
  toTimestampedCreateMessage,
} from './chat-runtime'
import { DEFAULT_PROMPT_CONFIG } from '../settings/prompt-config'
import {
  WRITINGI_ATTACHMENT_DATA_NAME,
  type WritingiAttachmentSnapshot,
} from '../utils/chat-attachments'

const buildMessage = (
  id: string,
  role: UIMessage['role'],
  text: string,
  metadata?: Record<string, unknown>,
): UIMessage => ({
  id,
  role,
  metadata,
  parts: [{ type: 'text', text }],
})

const buildSettings = (): AssistantSettings => ({
  apiKey: 'test-gemini-key',
  modelId: 'gemini-2.5-flash',
})

describe('chat runtime request preparation', () => {
  it('plans plain chat as the default output contract', () => {
    const messages = [buildMessage('user-1', 'user', 'What context is selected?')]

    expect(planChatOutputContract(undefined, messages)).toEqual({
      responseMode: 'chat',
    })
  })

  it('keeps rewrite composer prompts in plain chat unless an explicit contract is supplied', () => {
    const messages = [buildMessage('user-1', 'user', 'Please rewrite this paragraph')]

    expect(planChatOutputContract(undefined, messages)).toEqual({
      responseMode: 'chat',
    })
  })

  it('plans explicit output contract fields into structured suggestions', () => {
    const messages = [buildMessage('user-1', 'user', 'Please rewrite this paragraph')]

    expect(
      planChatOutputContract(
        {
          responseMode: 'suggestions',
          outputSchema: 'rewrite-suggestions-v1',
        },
        messages,
      ),
    ).toEqual({
      responseMode: 'suggestions',
      outputSchema: 'rewrite-suggestions-v1',
    })
  })

  it('plans /edit slash commands into structured suggestions without an explicit body contract', () => {
    const messages = [buildMessage('user-1', 'user', '/edit improve clarity')]

    expect(planChatOutputContract(undefined, messages)).toEqual({
      responseMode: 'suggestions',
      outputSchema: 'rewrite-suggestions-v1',
    })
  })

  it('preserves custom message metadata while adding the client timestamp', () => {
    const created = toTimestampedCreateMessage({
      role: 'user',
      content: [{ type: 'text', text: '/edit improve clarity' }],
      metadata: { custom: { traceId: 'keep-me' } },
      createdAt: new Date('2026-09-09T12:00:00Z'),
      parentId: null,
      sourceId: null,
      runConfig: {},
    } as AppendMessage)

    expect(created.metadata).toEqual({
      custom: {
        traceId: 'keep-me',
        'writingi.clientTimestamp': new Date('2026-09-09T12:00:00Z').getTime(),
      },
    })
  })

  it('converts external Composer attachments into the typed immutable UI-message data part', () => {
    const snapshot: WritingiAttachmentSnapshot = {
      version: 1,
      id: 'attachment-1',
      source: {
        kind: 'active-document',
        documentId: 'project/draft.md',
        documentKind: 'text',
      },
      label: 'draft.md',
      text: '# Frozen draft',
    }

    const created = toTimestampedCreateMessage({
      role: 'user',
      content: [{ type: 'text', text: 'Review this' }],
      attachments: [{
        id: snapshot.id,
        type: 'document',
        name: snapshot.label,
        contentType: 'application/vnd.writingi.snapshot+json',
        content: [{ type: 'data', name: WRITINGI_ATTACHMENT_DATA_NAME, data: snapshot }],
        status: { type: 'complete' },
      }],
      metadata: { custom: {} },
      createdAt: new Date('2026-09-09T12:00:00Z'),
      parentId: null,
      sourceId: null,
      runConfig: {},
    } as AppendMessage)

    expect(created.parts).toEqual([
      { type: 'data-writingi-attachment', data: snapshot },
      { type: 'text', text: 'Review this' },
    ])
    expect(created.metadata).not.toHaveProperty('context')
  })

  it('preserves PDF Highlight identity and page while converting the Composer attachment', () => {
    const snapshot: WritingiAttachmentSnapshot = {
      version: 1,
      id: 'attachment-highlight',
      source: {
        kind: 'pdf-highlight',
        documentId: 'project/research.pdf',
        documentKind: 'pdf',
        highlightId: 'highlight-6',
        pageNumber: 6,
      },
      label: 'research.pdf',
      text: 'Complete frozen evidence',
    }

    const created = toTimestampedCreateMessage({
      role: 'user',
      content: [{ type: 'text', text: 'Review this evidence' }],
      attachments: [{
        id: snapshot.id,
        type: 'document',
        name: snapshot.label,
        contentType: 'application/vnd.writingi.snapshot+json',
        content: [{ type: 'data', name: WRITINGI_ATTACHMENT_DATA_NAME, data: snapshot }],
        status: { type: 'complete' },
      }],
      metadata: { custom: {} },
      createdAt: new Date('2026-09-09T12:00:00Z'),
      parentId: null,
      sourceId: null,
      runConfig: {},
    } as AppendMessage)

    expect(created.parts).toEqual([
      { type: 'data-writingi-attachment', data: snapshot },
      { type: 'text', text: 'Review this evidence' },
    ])
  })

  it('preserves the source snapshot when an attached user message creates an edited Branch', () => {
    const snapshot: WritingiAttachmentSnapshot = {
      version: 1,
      id: 'attachment-branch',
      source: {
        kind: 'editor-selection',
        documentId: 'project/draft.md',
        documentKind: 'text',
      },
      label: 'Selection from draft.md',
      text: 'Frozen selected text',
    }
    const sourceMessage: UIMessage = {
      id: 'user-original',
      role: 'user',
      parts: [
        { type: 'data-writingi-attachment', data: snapshot },
        { type: 'text', text: 'Original prompt' },
      ],
    }

    const created = toTimestampedCreateMessage({
      role: 'user',
      content: [{ type: 'text', text: 'Edited prompt' }],
      attachments: [],
      metadata: { custom: {} },
      createdAt: new Date('2026-09-09T12:00:00Z'),
      parentId: null,
      sourceId: 'user-original',
      runConfig: {},
    } as AppendMessage, sourceMessage)

    expect(created.parts).toEqual([
      { type: 'data-writingi-attachment', data: snapshot },
      { type: 'text', text: 'Edited prompt' },
    ])
  })

  it('preserves the Branch target snapshot when an edited message adds model context', () => {
    const target: WritingiAttachmentSnapshot = {
      version: 1,
      id: 'attachment-target',
      source: {
        kind: 'active-document',
        documentId: 'project/draft.md',
        documentKind: 'text',
      },
      label: 'draft.md',
      text: 'Frozen target',
    }
    const context: WritingiAttachmentSnapshot = {
      ...target,
      id: 'attachment-context',
      source: {
        kind: 'explorer-document',
        documentId: 'project/notes.md',
        documentKind: 'text',
      },
      label: 'notes.md',
      text: 'Frozen context',
    }
    const sourceMessage: UIMessage = {
      id: 'user-original',
      role: 'user',
      parts: [
        { type: 'data-writingi-attachment', data: target },
        { type: 'text', text: 'Original prompt' },
      ],
    }

    const created = toTimestampedCreateMessage({
      role: 'user',
      content: [{ type: 'text', text: 'Edited prompt' }],
      attachments: [{
        id: context.id,
        type: 'document',
        name: context.label,
        contentType: 'application/vnd.writingi.snapshot+json',
        content: [{ type: 'data', name: WRITINGI_ATTACHMENT_DATA_NAME, data: context }],
        status: { type: 'complete' },
      }],
      metadata: { custom: {} },
      createdAt: new Date('2026-09-09T12:00:00Z'),
      parentId: null,
      sourceId: 'user-original',
      runConfig: {},
    } as AppendMessage, sourceMessage)

    expect(created.parts).toEqual([
      { type: 'data-writingi-attachment', data: target },
      { type: 'data-writingi-attachment', data: context },
      { type: 'text', text: 'Edited prompt' },
    ])
  })

  it('builds the assistant runtime request body with settings and output contract', () => {
    const settings = buildSettings()
    const messages = [buildMessage('user-1', 'user', 'Rewrite this paragraph')]

    const prepared = prepareAssistantRuntimeRequest({
      body: {
        settings,
        attachmentBudget: 42,
        responseMode: 'suggestions',
        outputSchema: 'rewrite-suggestions-v1',
        ignored: 'value',
      },
      messages,
    })

    expect(prepared.body.settings).toEqual(settings)
    expect(prepared.body.attachmentBudget).toBe(42)
    expect(prepared.body.responseMode).toBe('suggestions')
    expect(prepared.body.outputSchema).toBe('rewrite-suggestions-v1')
    expect(prepared.body.messages).toHaveLength(1)
    expect(prepared.body.messages).toBe(messages)
    expect(prepared.body).not.toHaveProperty('context')
    expect(prepared.body).not.toHaveProperty('ignored')
  })

  it('keeps a selected-text snapshot on the structured request user message', () => {
    const snapshot: WritingiAttachmentSnapshot = {
      version: 1,
      id: 'attachment-selection',
      source: {
        kind: 'editor-selection',
        documentId: 'draft.md',
        documentKind: 'text',
      },
      label: 'Selection from draft.md',
      text: 'Only this sentence.',
    }
    const messages: UIMessage[] = [{
      id: 'user-1',
      role: 'user',
      parts: [
        { type: 'data-writingi-attachment', data: snapshot },
        { type: 'text', text: 'Correct the selected text' },
      ],
    }]

    const prepared = prepareAssistantRuntimeRequest({
      body: {
        settings: buildSettings(),
        responseMode: 'suggestions',
        outputSchema: 'rewrite-suggestions-v1',
      },
      messages,
    })

    expect(prepared.body.messages[0]?.parts[0]).toEqual({
      type: 'data-writingi-attachment',
      data: snapshot,
    })
  })

  it('normalizes slash-command prompts before sending suggestion requests', () => {
    const settings = buildSettings()
    const messages = [buildMessage('user-1', 'user', '/edit improve clarity')]

    const prepared = prepareAssistantRuntimeRequest({
      body: {
        settings,
      },
      messages,
    })

    expect(prepared.body.responseMode).toBe('suggestions')
    expect(prepared.body.outputSchema).toBe('rewrite-suggestions-v1')
    expect(prepared.body.messages[0]?.parts).toEqual([{ type: 'text', text: `${DEFAULT_PROMPT_CONFIG.editPrompt}\n\nimprove clarity` }])
    expect(prepared.body.messages[0]?.metadata).toBeUndefined()
  })

  it('uses a default suggestion prompt when /edit has no extra instructions', () => {
    const prepared = prepareAssistantRuntimeRequest({
      body: {
        settings: buildSettings(),
      },
      messages: [buildMessage('user-1', 'user', '/edit')],
    })

    expect(prepared.body.responseMode).toBe('suggestions')
    expect(prepared.body.outputSchema).toBe('rewrite-suggestions-v1')
    expect(prepared.body.messages[0]?.parts).toEqual([
      {
        type: 'text',
        text: DEFAULT_PROMPT_CONFIG.editPrompt,
      },
    ])
  })

  it('prepares a saved Chat slash command through the normal Chat path', () => {
    const commands = [{ id: 'custom:12345678-1234-4234-8234-123456789abc', name: 'translate', prompt: 'Translate to French.', mode: 'chat' as const }]
    const prepared = prepareAssistantRuntimeRequest({
      body: { slashCommands: commands },
      messages: [buildMessage('user-1', 'user', '/translate formally')],
    })
    expect(prepared.body.responseMode).toBe('chat')
    expect(prepared.body.outputSchema).toBeUndefined()
    expect(prepared.body.messages[0].parts).toEqual([{ type: 'text', text: 'Translate to French.\n\nformally' }])
  })

  it('prepares a saved Suggestions slash command with the fixed schema', () => {
    const commands = [{ id: 'custom:12345678-1234-4234-8234-123456789abc', name: 'simplify', prompt: 'Use simple language.', mode: 'suggestions' as const }]
    const prepared = prepareAssistantRuntimeRequest({
      body: { slashCommands: commands },
      messages: [buildMessage('user-1', 'user', '/simplify keep the tone')],
    })
    expect(prepared.body.responseMode).toBe('suggestions')
    expect(prepared.body.outputSchema).toBe('rewrite-suggestions-v1')
    expect(prepared.body.messages[0].parts).toEqual([{ type: 'text', text: 'Use simple language.\n\nkeep the tone' }])
  })

  it('uses the saved /edit task prompt while retaining the fixed Suggestions contract', () => {
    const prepared = prepareAssistantRuntimeRequest({
      body: { settings: buildSettings(), editPrompt: 'Use plain language.' },
      messages: [buildMessage('user-1', 'user', '/edit Keep the original tone.')],
    })

    expect(prepared.body).toMatchObject({
      responseMode: 'suggestions',
      outputSchema: 'rewrite-suggestions-v1',
      messages: [{ parts: [{ type: 'text', text: 'Use plain language.\n\nKeep the original tone.' }] }],
    })
    expect(prepared.body).not.toHaveProperty('editPrompt')
  })

  it('merges lazy request settings and output contract into transport send preparation', async () => {
    const settings = buildSettings()
    const transport = createIdeChatTransport('/api/chat', () => ({
      settings,
      responseMode: 'suggestions',
      outputSchema: 'rewrite-suggestions-v1',
      ignored: 'value',
    }))

    const prepared = await (transport as unknown as {
      prepareSendMessagesRequest?: (options: Record<string, unknown>) => Promise<{ body: Record<string, unknown> } | undefined>
    }).prepareSendMessagesRequest?.({
      api: '/api/chat',
      body: undefined,
      credentials: undefined,
      headers: undefined,
      id: 'thread-1',
      messageId: 'message-1',
      messages: [buildMessage('user-1', 'user', 'Rewrite this paragraph')],
      requestMetadata: undefined,
      trigger: 'submit-message',
    })

    expect(prepared?.body).toMatchObject({
      settings,
      responseMode: 'suggestions',
      outputSchema: 'rewrite-suggestions-v1',
      messages: [{ id: 'user-1' }],
    })
    expect(prepared?.body).not.toHaveProperty('context')
    expect(prepared?.body).not.toHaveProperty('ignored')
  })

  it('does not let undefined transport body fields erase lazy request settings', async () => {
    const settings = buildSettings()
    const transport = createIdeChatTransport('/api/chat', () => ({
      settings,
    }))

    const prepared = await (transport as unknown as {
      prepareSendMessagesRequest?: (options: Record<string, unknown>) => Promise<{ body: Record<string, unknown> } | undefined>
    }).prepareSendMessagesRequest?.({
      api: '/api/chat',
      body: {
        settings: undefined,
      },
      credentials: undefined,
      headers: undefined,
      id: 'thread-1',
      messageId: 'message-1',
      messages: [buildMessage('user-1', 'user', 'Use current context')],
      requestMetadata: undefined,
      trigger: 'submit-message',
    })

    expect(prepared?.body.settings).toEqual(settings)
    expect(prepared?.body.responseMode).toBe('chat')
  })

  it('reads lazy request body at send time', async () => {
    const initialSettings = buildSettings()
    const latestSettings: AssistantSettings = {
      apiKey: 'latest-key',
      modelId: 'gemini-2.5-pro',
    }
    let settings = initialSettings
    const transport = createIdeChatTransport('/api/chat', () => ({ settings }))
    settings = latestSettings

    const prepared = await (transport as unknown as {
      prepareSendMessagesRequest?: (options: Record<string, unknown>) => Promise<{ body: Record<string, unknown> } | undefined>
    }).prepareSendMessagesRequest?.({
      api: '/api/chat',
      body: undefined,
      credentials: undefined,
      headers: undefined,
      id: 'thread-1',
      messageId: 'message-1',
      messages: [buildMessage('user-1', 'user', 'Use current context')],
      requestMetadata: undefined,
      trigger: 'submit-message',
    })

    expect(prepared?.body.settings).toEqual(latestSettings)
    expect(prepared?.body.settings).not.toEqual(initialSettings)
    expect(prepared?.body.responseMode).toBe('chat')
  })
})
