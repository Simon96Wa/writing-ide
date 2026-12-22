import { afterEach, describe, expect, it } from 'vitest'
import {
  AI_FEATURES_ENABLED_STORAGE_KEY,
  loadAiFeaturesEnabled,
  saveAiFeaturesEnabled,
} from './ai-features'

describe('AI features preference', () => {
  afterEach(() => {
    localStorage.removeItem(AI_FEATURES_ENABLED_STORAGE_KEY)
  })

  it('defaults to disabled and persists changes locally', () => {
    expect(loadAiFeaturesEnabled()).toBe(false)

    saveAiFeaturesEnabled(true)
    expect(loadAiFeaturesEnabled()).toBe(true)

    saveAiFeaturesEnabled(false)
    expect(loadAiFeaturesEnabled()).toBe(false)
  })
})
