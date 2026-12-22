export type GeminiModelId = string

export const DEFAULT_GEMINI_MODEL_ID: GeminiModelId = 'gemini-2.5-flash'

export const isGeminiModelId = (value: string): value is GeminiModelId =>
  value.trim().length > 0

export const normalizeGeminiModelId = (value: unknown): GeminiModelId =>
  typeof value === 'string' && isGeminiModelId(value)
    ? value
    : DEFAULT_GEMINI_MODEL_ID
