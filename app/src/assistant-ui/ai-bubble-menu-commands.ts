import { REWRITE_SUGGESTIONS_SCHEMA } from '../suggestions/structured'
import { DEFAULT_PROMPT_CONFIG } from '../settings/prompt-config'

export type AiBubbleMenuCommand = {
  id: string
  label: string
  contextScope: 'selection' | 'active-document'
  prompt: string
  responseMode: 'suggestions'
  outputSchema: typeof REWRITE_SUGGESTIONS_SCHEMA
}

export const AI_BUBBLE_MENU_COMMANDS = [
  {
    id: 'correct',
    label: 'Correct',
    contextScope: 'selection',
    prompt: DEFAULT_PROMPT_CONFIG.correctPrompt,
    responseMode: 'suggestions',
    outputSchema: REWRITE_SUGGESTIONS_SCHEMA,
  },
] as const satisfies readonly AiBubbleMenuCommand[]
