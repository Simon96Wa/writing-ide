import { createGoogleGenerativeAI } from '@ai-sdk/google'
import type { LanguageModelV4 } from '@ai-sdk/provider'
import type { AssistantSettings } from './chat-request.ts'
import { createFakeLanguageModel } from './fake-language-model.ts'
import {
  DEFAULT_GEMINI_MODEL_ID,
  isGeminiModelId,
  type GeminiModelId,
} from '../src/assistant/gemini-models.ts'

export type AssistantProviderConfig = {
  id: 'gemini'
  modelId: GeminiModelId
  missingApiKeyMessage: string
}

const resolveDefaultGeminiModelId = (): GeminiModelId => {
  const envModelId = process.env.GEMINI_MODEL?.trim()
  return envModelId && isGeminiModelId(envModelId)
    ? envModelId
    : DEFAULT_GEMINI_MODEL_ID
}

export const getDefaultProviderConfig = (): AssistantProviderConfig => ({
  id: 'gemini',
  modelId: resolveDefaultGeminiModelId(),
  missingApiKeyMessage: 'Gemini API key is required.',
})

export const resolveAssistantApiKey = (
  settings: AssistantSettings | null | undefined,
): string => {
  const flatApiKey = settings?.apiKey?.trim()
  if (flatApiKey) {
    return flatApiKey
  }

  return process.env.GEMINI_API_KEY?.trim() || ''
}

export const resolveAssistantModelId = (
  settings: AssistantSettings | null | undefined,
): GeminiModelId => {
  const requestModelId = settings?.modelId?.trim()
  if (requestModelId && isGeminiModelId(requestModelId)) {
    return requestModelId
  }

  return getDefaultProviderConfig().modelId
}

export const createAssistantModel = ({
  apiKey,
  settings,
  fakeText,
}: {
  apiKey: string
  settings?: AssistantSettings | null
  fakeText: string
}): LanguageModelV4 => {
  if (process.env.AI_WRITING_IDE_FAKE_GEMINI === '1') {
    return createFakeLanguageModel(fakeText)
  }

  return createGoogleGenerativeAI({ apiKey })(resolveAssistantModelId(settings))
}
