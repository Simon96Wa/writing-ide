import { createHash } from 'node:crypto'

export type AssistantModelOption = {
  id: string
  label: string
  shortLabel: string
  isPreview: boolean
  isDefault: boolean
}

export type AssistantModelCatalog = {
  models: AssistantModelOption[]
  defaultModelId: string | null
}

type GeminiModel = {
  name?: string
  displayName?: string
  supportedGenerationMethods?: string[]
}

const SPECIALIST_MODEL_PATTERN = /(?:image|embedding|audio|speech|tts|live|robotics|veo|imagen|aqa|lite|computer|research)/i
const PREVIEW_MODEL_PATTERN = /(?:preview|experimental|(?:^|[-_])exp(?:[-_]|$))/i
const WRITING_MODEL_PATTERN = /(?:^|-)flash(?:-|$)|(?:^|-)pro(?:-|$)/i
const knownModelIdsByCredential = new Map<string, Set<string>>()

const credentialFingerprint = (apiKey: string) =>
  createHash('sha256').update(apiKey).digest('hex')

const compareVersions = (left: string, right: string): number => {
  const toVersion = (value: string) => value.match(/\d+/g)?.map(Number) ?? []
  const leftParts = toVersion(left)
  const rightParts = toVersion(right)
  const length = Math.max(leftParts.length, rightParts.length)

  for (let index = 0; index < length; index += 1) {
    const difference = (rightParts[index] ?? 0) - (leftParts[index] ?? 0)
    if (difference !== 0) {
      return difference
    }
  }

  return left.localeCompare(right)
}

const toShortLabel = (label: string) => label.replace(/^Gemini\s+/i, '')

export const normalizeGeminiModelCatalog = (models: GeminiModel[]): AssistantModelCatalog => {
  const eligibleModels = models
    .flatMap((model) => {
      const id = model.name?.replace(/^models\//, '')
      if (
        !id?.startsWith('gemini-')
        || !model.supportedGenerationMethods?.includes('generateContent')
        || SPECIALIST_MODEL_PATTERN.test(id)
        || !WRITING_MODEL_PATTERN.test(id)
      ) {
        return []
      }

      const label = model.displayName?.trim() || id
      const isPreview = PREVIEW_MODEL_PATTERN.test(id)
      if (isPreview) {
        return []
      }
      return [{
        id,
        label,
        shortLabel: toShortLabel(label),
        isPreview,
        isDefault: false,
      }]
    })
    .sort((left, right) => {
      if (left.isPreview !== right.isPreview) {
        return Number(left.isPreview) - Number(right.isPreview)
      }
      return compareVersions(left.id, right.id)
    })

  const defaultModel = eligibleModels
    .filter((model) => !model.isPreview && /(?:^|-)flash(?:-|$)/i.test(model.id))
    .sort((left, right) => compareVersions(left.id, right.id))[0]

  const defaultModelId = defaultModel?.id ?? null
  return {
    models: eligibleModels.map((model) => ({
      ...model,
      isDefault: model.id === defaultModelId,
    })),
    defaultModelId,
  }
}

export const listGeminiModelCatalog = async (
  apiKey: string,
  fetcher: typeof fetch = fetch,
): Promise<AssistantModelCatalog> => {
  const response = await fetcher('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000', {
    headers: { 'x-goog-api-key': apiKey },
  })

  if (!response.ok) {
    throw new Error('Unable to load available Gemini models.')
  }

  const body = await response.json() as { models?: GeminiModel[] }
  const catalog = normalizeGeminiModelCatalog(body.models ?? [])
  knownModelIdsByCredential.set(
    credentialFingerprint(apiKey),
    new Set(catalog.models.map((model) => model.id)),
  )
  return catalog
}

export const isKnownGeminiModelForApiKey = (apiKey: string, modelId: string): boolean =>
  knownModelIdsByCredential.get(credentialFingerprint(apiKey))?.has(modelId) ?? false
