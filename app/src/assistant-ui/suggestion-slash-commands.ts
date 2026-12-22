import type { UIMessage } from 'ai'
import { REWRITE_SUGGESTIONS_SCHEMA } from '../suggestions/structured'
import { DEFAULT_PROMPT_CONFIG, type SlashCommand } from '../settings/prompt-config'

export type SuggestionSlashCommandName = 'edit'

export type SuggestionSlashCommand = {
  commandName: SuggestionSlashCommandName
  commandText: `/${SuggestionSlashCommandName}`
  instructionText: string
  normalizedPrompt: string
  outputSchema: typeof REWRITE_SUGGESTIONS_SCHEMA
  responseMode: 'suggestions'
}

const SUGGESTION_SLASH_COMMAND_PATTERN = /^\/([a-z][a-z0-9-]*)(?:\s+([\s\S]*))?$/i

export const parseSuggestionSlashCommand = (
  prompt: string,
  editPrompt = DEFAULT_PROMPT_CONFIG.editPrompt,
): SuggestionSlashCommand | null => {
  const trimmedPrompt = prompt.trim()
  if (!trimmedPrompt.startsWith('/')) {
    return null
  }

  const match = SUGGESTION_SLASH_COMMAND_PATTERN.exec(trimmedPrompt)
  if (!match) {
    return null
  }

  const commandName = match[1]?.toLowerCase()
  if (commandName !== 'edit') {
    return null
  }
  const instructionText = match[2]?.trim() ?? ''

  return {
    commandName,
    commandText: `/${commandName}`,
    instructionText,
    normalizedPrompt: instructionText ? `${editPrompt}\n\n${instructionText}` : editPrompt,
    outputSchema: REWRITE_SUGGESTIONS_SCHEMA,
    responseMode: 'suggestions',
  }
}

export const parseConfiguredSlashCommand = (
  prompt: string,
  editPrompt = DEFAULT_PROMPT_CONFIG.editPrompt,
  commands: readonly SlashCommand[] = [],
) => {
  const builtIn = parseSuggestionSlashCommand(prompt, editPrompt)
  if (builtIn) return builtIn
  const match = SUGGESTION_SLASH_COMMAND_PATTERN.exec(prompt.trim())
  if (!match) return null
  const command = commands.find(({ name }) => name.toLowerCase() === match[1]?.toLowerCase())
  if (!command) return null
  const instructionText = match[2]?.trim() ?? ''
  return {
    commandName: command.name,
    commandText: `/${command.name}`,
    instructionText,
    normalizedPrompt: instructionText ? `${command.prompt}\n\n${instructionText}` : command.prompt,
    responseMode: command.mode,
    outputSchema: (command.mode === 'suggestions' ? REWRITE_SUGGESTIONS_SCHEMA : undefined) as typeof REWRITE_SUGGESTIONS_SCHEMA | undefined,
  }
}

const getMessageTextParts = (message: UIMessage): string[] =>
  message.parts.flatMap((part) =>
    part.type === 'text' && typeof part.text === 'string' ? [part.text] : [],
  )

export const getLastUserMessageText = (messages: UIMessage[]): string | null => {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index]
    if (message?.role !== 'user') {
      continue
    }

    const text = getMessageTextParts(message).join('\n').trim()
    return text || null
  }

  return null
}

export const replaceLastUserMessageText = (
  messages: UIMessage[],
  nextText: string,
): UIMessage[] => {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index]
    if (message?.role !== 'user') {
      continue
    }

    const nextParts: UIMessage['parts'] = []
    let hasReplacedText = false

    for (const part of message.parts) {
      if (part.type === 'text' && !hasReplacedText) {
        nextParts.push({ ...part, text: nextText })
        hasReplacedText = true
        continue
      }

      if (part.type === 'text') {
        continue
      }

      nextParts.push(part)
    }

    if (!hasReplacedText) {
      nextParts.unshift({ type: 'text', text: nextText } as UIMessage['parts'][number])
    }

    const nextMessages = [...messages]
    nextMessages[index] = {
      ...message,
      parts: nextParts,
    }
    return nextMessages
  }

  return messages
}
