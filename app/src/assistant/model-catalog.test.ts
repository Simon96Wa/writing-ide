import { beforeEach, describe, expect, it } from 'vitest'
import {
  ASSISTANT_MODEL_CATALOG_CACHE_STORAGE_KEY,
  loadCachedAssistantModelCatalog,
  saveCachedAssistantModelCatalog,
} from './model-catalog'

describe('assistant model catalogue cache', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('restores a catalogue for the same API-key context without storing the key', () => {
    const catalog = {
      defaultModelId: 'gemini-3.1-flash',
      models: [{
        id: 'gemini-3.1-flash',
        label: 'Gemini 3.1 Flash',
        shortLabel: '3.1 Flash',
        isDefault: true,
        isPreview: false,
      }],
    }

    saveCachedAssistantModelCatalog('api-key-a', catalog)

    expect(loadCachedAssistantModelCatalog('api-key-a')).toEqual(catalog)
    expect(loadCachedAssistantModelCatalog('api-key-b')).toBeNull()
    expect(localStorage.getItem(ASSISTANT_MODEL_CATALOG_CACHE_STORAGE_KEY)).not.toContain('api-key-a')
  })
})
