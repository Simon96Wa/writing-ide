export const AI_FEATURES_ENABLED_STORAGE_KEY = 'editor-ai-features-enabled'

export const loadAiFeaturesEnabled = (): boolean => {
  try {
    return localStorage.getItem(AI_FEATURES_ENABLED_STORAGE_KEY) === 'true'
  } catch {
    return false
  }
}

export const saveAiFeaturesEnabled = (enabled: boolean): void => {
  try {
    localStorage.setItem(AI_FEATURES_ENABLED_STORAGE_KEY, String(enabled))
  } catch {
    // Storage can be unavailable in private contexts.
  }
}
