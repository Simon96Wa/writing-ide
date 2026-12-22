import { parseDocument, stringify } from 'yaml'
import { areValidBubbleActions, areValidSlashCommands, getSlashCommandNameError, isCustomBubbleActionId, isValidAttachmentBudget, resolveStoredPromptConfig, type PromptConfig } from './prompt-config'

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

export const exportPromptConfigMarkdown = (config: PromptConfig): string =>
  `---\n${stringify(config, { lineWidth: 0 })}---\n\n# Writingi prompt configuration\n\nEdit the values above, then import this Markdown file in Prompt Builder.\n`

export const parsePromptConfigMarkdown = (markdown: string): PromptConfig => {
  const frontmatter = /^(?:\uFEFF)?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(markdown)
  if (!frontmatter) throw new Error('Expected YAML frontmatter between two --- lines.')
  const document = parseDocument(frontmatter[1], { uniqueKeys: true, strict: true })
  if (document.errors.length) throw new Error(`Invalid YAML: ${document.errors[0].message}`)
  const value: unknown = document.toJS()
  if (!isRecord(value)) throw new Error('Prompt configuration must be a mapping.')
  const unknownField = Object.keys(value).find((key) => !['version', 'chatSystemPrompt', 'editPrompt', 'correctPrompt', 'attachmentBudget', 'bubbleActions', 'slashCommands'].includes(key))
  if (unknownField) throw new Error(`Unknown configuration field: ${unknownField}.`)
  if (value.version !== 1) throw new Error('Unsupported prompt configuration version. Expected version 1.')
  for (const key of ['chatSystemPrompt', 'editPrompt', 'correctPrompt'] as const) {
    if (typeof value[key] !== 'string' || !value[key].trim()) throw new Error(`${key} must be a non-empty string.`)
  }
  if (!isValidAttachmentBudget(value.attachmentBudget)) throw new Error('attachmentBudget must be a positive whole number.')
  if (!Array.isArray(value.bubbleActions)) throw new Error('bubbleActions must be a list.')
  if (!Array.isArray(value.slashCommands)) throw new Error('slashCommands must be a list.')

  const ids = new Set<string>()
  const actionLabels = new Set<string>()
  for (const action of value.bubbleActions) {
    if (!isRecord(action)) throw new Error('Each Bubble action must be a mapping.')
    const unknownActionField = Object.keys(action).find((key) => !['id', 'label', 'prompt', 'mode', 'contextScope'].includes(key))
    if (unknownActionField) throw new Error(`Unknown Bubble action field: ${unknownActionField}.`)
    if (!isCustomBubbleActionId(action.id)) throw new Error('Bubble action IDs must be custom UUIDs.')
    const id = action.id.toLowerCase()
    if (ids.has(id)) throw new Error(`Duplicate custom ID: ${action.id}.`)
    ids.add(id)
    if (typeof action.label !== 'string' || !action.label.trim()) throw new Error('Each Bubble action needs a name.')
    const label = action.label.trim().toLocaleLowerCase()
    if (label === 'correct') throw new Error('Correct is a reserved Bubble action name.')
    if (actionLabels.has(label)) throw new Error(`Duplicate Bubble action name: ${action.label}.`)
    actionLabels.add(label)
    if (typeof action.prompt !== 'string' || !action.prompt.trim()) throw new Error(`Bubble action ${action.label} needs a prompt.`)
    if (action.mode !== 'edit-text' && action.mode !== 'send-to-chat') throw new Error(`Bubble action ${action.label} has an invalid mode.`)
    if (action.contextScope !== 'selection' && action.contextScope !== 'active-document') throw new Error(`Bubble action ${action.label} has an invalid Context Scope.`)
  }
  const commandNames = new Set<string>()
  for (const command of value.slashCommands) {
    if (!isRecord(command)) throw new Error('Each Composer command must be a mapping.')
    const unknownCommandField = Object.keys(command).find((key) => !['id', 'name', 'prompt', 'mode'].includes(key))
    if (unknownCommandField) throw new Error(`Unknown Composer command field: ${unknownCommandField}.`)
    if (!isCustomBubbleActionId(command.id)) throw new Error('Composer command IDs must be custom UUIDs.')
    const id = command.id.toLowerCase()
    if (ids.has(id)) throw new Error(`Duplicate custom ID: ${command.id}.`)
    ids.add(id)
    if (typeof command.name !== 'string') throw new Error('Each Composer command needs a name.')
    const name = command.name.toLowerCase()
    const nameError = getSlashCommandNameError(command.name, [], command.id)
    if (nameError) throw new Error(nameError)
    if (commandNames.has(name)) throw new Error(`Duplicate Composer command name: /${command.name}.`)
    commandNames.add(name)
    if (typeof command.prompt !== 'string' || !command.prompt.trim()) throw new Error(`Composer command /${command.name} needs a prompt.`)
    if (command.mode !== 'chat' && command.mode !== 'suggestions') throw new Error(`Composer command /${command.name} has an invalid mode.`)
  }
  if (!areValidBubbleActions(value.bubbleActions) || !areValidSlashCommands(value.slashCommands)) throw new Error('Invalid custom action or command.')
  const config = resolveStoredPromptConfig(value)
  if (!config) throw new Error('Invalid prompt configuration.')
  return config
}
