import { describe, expect, it } from 'vitest'
import {
  parseConfiguredSlashCommand,
  getLastUserMessageText,
  parseSuggestionSlashCommand,
  replaceLastUserMessageText,
} from './suggestion-slash-commands'
import { DEFAULT_PROMPT_CONFIG } from '../settings/prompt-config'

describe('suggestion slash commands', () => {
  it('uses a saved Chat command prompt and only exact leading names', () => {
    const commands = [{ id: 'custom:12345678-1234-4234-8234-123456789abc', name: 'translate', prompt: 'Translate to French.', mode: 'chat' as const }]
    expect(parseConfiguredSlashCommand('/translate politely', 'Edit this.', commands)).toEqual(expect.objectContaining({
      normalizedPrompt: 'Translate to French.\n\npolitely', responseMode: 'chat', commandName: 'translate',
    }))
    expect(parseConfiguredSlashCommand('/translations politely', 'Edit this.', commands)).toBeNull()
    expect(parseConfiguredSlashCommand('/edit politely', 'Edit this.', commands)?.responseMode).toBe('suggestions')
  })
  it('parses /edit with freeform instructions', () => {
    expect(parseSuggestionSlashCommand('/edit improve clarity')).toEqual({
      commandName: 'edit',
      commandText: '/edit',
      instructionText: 'improve clarity',
      normalizedPrompt: `${DEFAULT_PROMPT_CONFIG.editPrompt}\n\nimprove clarity`,
      outputSchema: 'rewrite-suggestions-v1',
      responseMode: 'suggestions',
    })
  })

  it('parses bare /edit and supplies the default suggestion prompt', () => {
    expect(parseSuggestionSlashCommand('/edit')).toEqual({
      commandName: 'edit',
      commandText: '/edit',
      instructionText: '',
      normalizedPrompt: DEFAULT_PROMPT_CONFIG.editPrompt,
      outputSchema: 'rewrite-suggestions-v1',
      responseMode: 'suggestions',
    })
  })

  it('treats unknown slash commands as normal chat prompts', () => {
    expect(parseSuggestionSlashCommand('/correct fix typos')).toBeNull()
    expect(parseSuggestionSlashCommand('Please improve this paragraph')).toBeNull()
  })

  it('reads the latest user text message from a UI message list', () => {
    expect(
      getLastUserMessageText([
        {
          id: 'assistant-1',
          role: 'assistant',
          parts: [{ type: 'text', text: 'Earlier reply' }],
        },
        {
          id: 'user-1',
          role: 'user',
          parts: [{ type: 'text', text: '/edit improve clarity' }],
        },
      ]),
    ).toBe('/edit improve clarity')
  })

  it('rewrites only the last user text message for the outgoing request', () => {
    const nextMessages = replaceLastUserMessageText(
      [
        {
          id: 'user-1',
          role: 'user',
          parts: [{ type: 'text', text: 'First prompt' }],
        },
        {
          id: 'assistant-1',
          role: 'assistant',
          parts: [{ type: 'text', text: 'Earlier reply' }],
        },
        {
          id: 'user-2',
          role: 'user',
          parts: [{ type: 'text', text: '/edit improve clarity' }],
        },
      ],
      'improve clarity',
    )

    expect(nextMessages[0]?.parts).toEqual([{ type: 'text', text: 'First prompt' }])
    expect(nextMessages[2]?.parts).toEqual([{ type: 'text', text: 'improve clarity' }])
  })
})
