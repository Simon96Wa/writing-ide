export type AssistantModelOption = {
  id: string
  label: string
  shortLabel: string
  isPreview?: boolean
  isDefault?: boolean
}

export type AssistantModelCatalog = {
  models: AssistantModelOption[]
  defaultModelId: string | null
}

export const ASSISTANT_MODEL_CATALOG_CACHE_STORAGE_KEY = 'assistant-model-catalog-cache-v1'

type CachedCatalogues = Record<string, AssistantModelCatalog>

const getCredentialContextId = (apiKey: string): string => {
  let hash = 2166136261
  for (const character of apiKey) {
    hash ^= character.charCodeAt(0)
    hash = Math.imul(hash, 16777619)
  }
  return `v1-${(hash >>> 0).toString(36)}`
}

const loadCachedCatalogues = (): CachedCatalogues => {
  try {
    const stored = localStorage.getItem(ASSISTANT_MODEL_CATALOG_CACHE_STORAGE_KEY)
    if (!stored) {
      return {}
    }
    const parsed = JSON.parse(stored)
    return typeof parsed === 'object' && parsed !== null ? parsed as CachedCatalogues : {}
  } catch {
    return {}
  }
}

export const loadCachedAssistantModelCatalog = (apiKey: string): AssistantModelCatalog | null =>
  loadCachedCatalogues()[getCredentialContextId(apiKey)] ?? null

export const saveCachedAssistantModelCatalog = (
  apiKey: string,
  catalog: AssistantModelCatalog,
): void => {
  try {
    localStorage.setItem(
      ASSISTANT_MODEL_CATALOG_CACHE_STORAGE_KEY,
      JSON.stringify({
        ...loadCachedCatalogues(),
        [getCredentialContextId(apiKey)]: catalog,
      }),
    )
  } catch {
    // Storage can be unavailable in private browsing contexts.
  }
}

export const loadAssistantModelCatalog = async (apiKey: string): Promise<AssistantModelCatalog> => {
  const response = await fetch('/api/assistant/models', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ settings: { apiKey } }),
  })

  if (!response.ok) {
    throw new Error('Unable to load available Gemini models.')
  }

  return response.json() as Promise<AssistantModelCatalog>
}
