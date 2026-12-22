import { describe, expect, it } from 'vitest'
import { normalizeGeminiModelCatalog } from './model-catalog.ts'

describe('Gemini model catalogue', () => {
  it('keeps only stable Flash and Pro text models and selects the newest Flash model', () => {
    expect(normalizeGeminiModelCatalog([
      { name: 'models/gemini-2.5-flash', displayName: 'Gemini 2.5 Flash', supportedGenerationMethods: ['generateContent'] },
      { name: 'models/gemini-3.1-flash', displayName: 'Gemini 3.1 Flash', supportedGenerationMethods: ['generateContent'] },
      { name: 'models/gemini-3.2-pro-preview', displayName: 'Gemini 3.2 Pro Preview', supportedGenerationMethods: ['generateContent'] },
      { name: 'models/gemini-3.1-flash-image', displayName: 'Gemini 3.1 Flash Image', supportedGenerationMethods: ['generateContent'] },
      { name: 'models/gemini-3.1-flash-lite', displayName: 'Gemini 3.1 Flash Lite', supportedGenerationMethods: ['generateContent'] },
      { name: 'models/gemini-2.5-computer-use-preview', displayName: 'Gemini Computer Use', supportedGenerationMethods: ['generateContent'] },
      { name: 'models/gemini-3.1-thinking', displayName: 'Gemini Thinking', supportedGenerationMethods: ['generateContent'] },
      { name: 'models/text-embedding-004', displayName: 'Embedding', supportedGenerationMethods: ['embedContent'] },
    ])).toEqual({
      models: [
        expect.objectContaining({ id: 'gemini-3.1-flash', isDefault: true, isPreview: false }),
        expect.objectContaining({ id: 'gemini-2.5-flash', isDefault: false, isPreview: false }),
      ],
      defaultModelId: 'gemini-3.1-flash',
    })
  })
})
