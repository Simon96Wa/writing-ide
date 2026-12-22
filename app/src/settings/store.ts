import { DEFAULT_GEMINI_MODEL_ID, normalizeGeminiModelId, type GeminiModelId } from '../assistant/gemini-models'
import { commitEncryptedApiKey, decryptApiKey, deleteEncryptedApiKey, encryptApiKey, readEncryptedApiKey, readPendingApiKey, requireWebCrypto, stageEncryptedApiKey } from './encrypted-api-key'

// Read-only compatibility source until migration has been verified.
export const ASSISTANT_SETTINGS_STORAGE_KEY = 'assistant-settings'
const PREFERENCES_STORAGE_KEY = 'assistant-preferences'
export type AssistantSettings = { apiKey: string; modelId: GeminiModelId }
const DEFAULT_ASSISTANT_SETTINGS: AssistantSettings = { apiKey: '', modelId: DEFAULT_GEMINI_MODEL_ID }
export type AssistantSettingsState = {
  settings: AssistantSettings
  status: 'loading' | 'empty' | 'migration' | 'locked' | 'unlocked' | 'error'
  hasLegacyKey: boolean
  isBusy: boolean
  errorMessage: string | null
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null
const readObject = (key: string): Record<string, unknown> => {
  const raw = localStorage.getItem(key)
  if (!raw) return {}
  try { const value: unknown = JSON.parse(raw); return isObject(value) ? value : {} } catch { return {} }
}
const normalizeAssistantSettings = (value: unknown): AssistantSettings => {
  if (!isObject(value)) return DEFAULT_ASSISTANT_SETTINGS
  const nested = isObject(value.providers) && isObject(value.providers.gemini) ? value.providers.gemini.apiKey : ''
  const apiKey = typeof value.apiKey === 'string' && value.apiKey.trim() ? value.apiKey : typeof nested === 'string' ? nested : ''
  return { apiKey: apiKey.trim(), modelId: normalizeGeminiModelId(value.modelId) }
}
const withoutSecrets = (value: Record<string, unknown>): Record<string, unknown> => {
  const copy = { ...value }
  delete copy.apiKey
  if (isObject(copy.providers) && isObject(copy.providers.gemini)) {
    const gemini = { ...copy.providers.gemini }
    delete gemini.apiKey
    copy.providers = { ...copy.providers, gemini }
  }
  return copy
}

export class AssistantSettingsStore {
  private state: AssistantSettingsState = { settings: DEFAULT_ASSISTANT_SETTINGS, status: 'loading', hasLegacyKey: false, isBusy: false, errorMessage: null }
  private hydration: Promise<void> | null = null
  private listeners = new Set<() => void>()

  getState = (): AssistantSettingsState => this.state
  subscribe = (listener: () => void): (() => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener) } }
  private publish(next: Partial<AssistantSettingsState>) {
    this.state = { ...this.state, ...next }
    this.listeners.forEach((listener) => listener())
  }

  hydrateFromStorage = (): Promise<void> => {
    if (!this.hydration) {
      this.hydration = (async () => {
        try {
          const legacy = readObject(ASSISTANT_SETTINGS_STORAGE_KEY)
          const preferences = { ...withoutSecrets(legacy), ...readObject(PREFERENCES_STORAGE_KEY) }
          const hasLegacyKey = Boolean(normalizeAssistantSettings(legacy).apiKey)
          this.state = { ...this.state, settings: { apiKey: '', modelId: normalizeGeminiModelId(preferences.modelId) }, hasLegacyKey }
          requireWebCrypto()
          const record = await readEncryptedApiKey()
          this.publish({ status: record ? 'locked' : hasLegacyKey ? 'migration' : 'empty', errorMessage: null })
        } catch {
          this.publish({ status: 'error', errorMessage: 'Secure key storage is unavailable. Use HTTPS or localhost, allow browser storage, and try again.' })
        }
      })()
    }
    return this.hydration
  }

  // Model selection never changes the in-memory credential or rewrites legacy plaintext.
  replaceSettings = (nextSettings: AssistantSettings): void => {
    const modelId = normalizeGeminiModelId(nextSettings.modelId)
    try {
      const preferences = { ...withoutSecrets(readObject(ASSISTANT_SETTINGS_STORAGE_KEY)), ...withoutSecrets(readObject(PREFERENCES_STORAGE_KEY)), modelId }
      localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(preferences))
      this.publish({ settings: { ...this.state.settings, modelId } })
    } catch {
      this.publish({ errorMessage: 'Could not save model preferences. Allow browser storage and try again.' })
    }
  }

  private clearLegacy(expectedKey: string) {
    if (!expectedKey) return
    const legacy = readObject(ASSISTANT_SETTINGS_STORAGE_KEY)
    if (normalizeAssistantSettings(legacy).apiKey !== expectedKey) throw new Error('Legacy key changed.')
    const preferences = { ...withoutSecrets(legacy), ...withoutSecrets(readObject(PREFERENCES_STORAGE_KEY)), modelId: this.state.settings.modelId }
    localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(preferences))
    localStorage.removeItem(ASSISTANT_SETTINGS_STORAGE_KEY)
  }

  private async run(operation: () => Promise<void>, failureMessage: string): Promise<boolean> {
    await this.hydrateFromStorage()
    if (this.state.isBusy) return false
    this.publish({ isBusy: true, errorMessage: null })
    try { requireWebCrypto(); await operation(); return true }
    catch {
      // A first save can commit its pending ciphertext before cleanup fails.
      // Expose unlock immediately; keep an already unlocked credential usable.
      try {
        const record = await readEncryptedApiKey()
        const hasLegacyKey = Boolean(normalizeAssistantSettings(readObject(ASSISTANT_SETTINGS_STORAGE_KEY)).apiKey)
        this.publish({ status: this.state.settings.apiKey ? 'unlocked' : record ? 'locked' : hasLegacyKey ? 'migration' : 'empty', hasLegacyKey })
      } catch { /* Preserve the last known state if storage remains unavailable. */ }
      this.publish({ errorMessage: failureMessage })
      return false
    }
    finally { this.publish({ isBusy: false }) }
  }

  saveApiKey = (apiKey: string, password: string, replaceExisting = false): Promise<boolean> => this.run(async () => {
    if (!apiKey.trim() || !password) throw new Error('Key and password required.')
    const legacyKey = normalizeAssistantSettings(readObject(ASSISTANT_SETTINGS_STORAGE_KEY)).apiKey
    const encrypted = await encryptApiKey(apiKey.trim(), password)
    await stageEncryptedApiKey(encrypted, replaceExisting)
    const saved = await readPendingApiKey()
    if (!saved || await decryptApiKey(saved, password) !== apiKey.trim()) throw new Error('Could not verify saved key.')
    this.clearLegacy(legacyKey)
    await commitEncryptedApiKey(encrypted)
    this.publish({ settings: { ...this.state.settings, apiKey: apiKey.trim() }, status: 'unlocked', hasLegacyKey: false })
  }, 'Could not finish saving the encrypted key. Your existing key is preserved. Check browser storage, then retry or unlock the saved key.')

  migrateApiKey = (password: string): Promise<boolean> => this.run(async () => {
    const legacyKey = normalizeAssistantSettings(readObject(ASSISTANT_SETTINGS_STORAGE_KEY)).apiKey
    if (!legacyKey || !password) throw new Error('Migration requires a key and password.')
    const existing = await readEncryptedApiKey()
    let verified = existing
    if (existing) {
      // A prior write may have committed before interruption. Never overwrite it.
      if (await decryptApiKey(existing, password) !== legacyKey) throw new Error('A different encrypted key already exists.')
    } else {
      const encrypted = await encryptApiKey(legacyKey, password)
      await stageEncryptedApiKey(encrypted, false)
      const saved = await readPendingApiKey()
      if (!saved || await decryptApiKey(saved, password) !== legacyKey) throw new Error('Could not verify migration.')
      verified = saved
    }
    this.clearLegacy(legacyKey)
    const pending = await readPendingApiKey()
    if (pending && pending.id === verified?.id) await commitEncryptedApiKey(verified)
    this.publish({ settings: { ...this.state.settings, apiKey: legacyKey }, status: 'unlocked', hasLegacyKey: false })
  }, 'Could not finish migration. A recoverable key remains in browser storage. Check the password and storage permissions, then retry migration or unlock the saved key.')

  unlock = (password: string): Promise<boolean> => this.run(async () => {
    const record = await readEncryptedApiKey()
    if (!record) throw new Error('No saved key.')
    const apiKey = await decryptApiKey(record, password)
    if (!apiKey.trim()) throw new Error('Invalid saved key.')
    // If migration was interrupted, remove plaintext only when it matches this key.
    const legacyKey = normalizeAssistantSettings(readObject(ASSISTANT_SETTINGS_STORAGE_KEY)).apiKey
    if (legacyKey && legacyKey === apiKey) this.clearLegacy(legacyKey)
    const pending = await readPendingApiKey()
    if (pending?.id === record.id) await commitEncryptedApiKey(record)
    this.publish({ settings: { ...this.state.settings, apiKey }, status: 'unlocked', hasLegacyKey: Boolean(legacyKey && legacyKey !== apiKey) })
  }, 'Could not unlock the saved key. Check your password and browser storage. The password may be incorrect or the saved record damaged.')

  removeApiKey = (): Promise<boolean> => this.run(async () => {
    const legacyKey = normalizeAssistantSettings(readObject(ASSISTANT_SETTINGS_STORAGE_KEY)).apiKey
    await deleteEncryptedApiKey()
    this.clearLegacy(legacyKey)
    this.publish({ settings: { ...this.state.settings, apiKey: '' }, status: 'empty', hasLegacyKey: false })
  }, 'Could not remove the saved key. Allow browser storage and try again.')

  retry = (): Promise<void> => { this.hydration = null; return this.hydrateFromStorage() }

  reset(): void {
    this.hydration = null
    this.publish({ settings: DEFAULT_ASSISTANT_SETTINGS, status: 'loading', hasLegacyKey: false, isBusy: false, errorMessage: null })
    try { localStorage.removeItem(ASSISTANT_SETTINGS_STORAGE_KEY) } catch { /* Test cleanup. */ }
  }
}

export const assistantSettingsStore = new AssistantSettingsStore()
