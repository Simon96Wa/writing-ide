import { webcrypto } from 'node:crypto'
import { IDBFactory, IDBObjectStore } from 'fake-indexeddb'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ASSISTANT_SETTINGS_STORAGE_KEY, AssistantSettingsStore } from './store'

// The Settings Store owns the credential lifecycle and its persistence boundary.
describe('assistant settings store', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.stubGlobal('indexedDB', new IDBFactory())
    vi.stubGlobal('crypto', webcrypto)
  })
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals() })

  it('saves locally and requires only the password to unlock a fresh session', async () => {
    const request = vi.spyOn(globalThis, 'fetch')
    const store = new AssistantSettingsStore()
    await store.hydrateFromStorage()
    expect(await store.saveApiKey('private-gemini-key', 'a long unlock password')).toBe(true)
    expect(store.getState().settings.apiKey).toBe('private-gemini-key')
    expect(JSON.stringify(localStorage)).not.toContain('private-gemini-key')
    expect(JSON.stringify(localStorage)).not.toContain('a long unlock password')

    const reopened = new AssistantSettingsStore()
    await reopened.hydrateFromStorage()
    expect(reopened.getState().status).toBe('locked')
    expect(reopened.getState().settings.apiKey).toBe('')
    expect(await reopened.unlock('wrong password')).toBe(false)
    expect(reopened.getState().settings.apiKey).toBe('')
    expect(await reopened.unlock('a long unlock password')).toBe(true)
    expect(reopened.getState().settings.apiKey).toBe('private-gemini-key')
    expect(request).not.toHaveBeenCalled()
  })

  it.each([
    { apiKey: 'flat-key', providers: { gemini: { apiKey: 'obsolete-key' } } },
    { providers: { gemini: { apiKey: 'nested-key' } } },
  ])('keeps legacy plaintext recoverable until verified migration and cleanup succeed: %j', async (legacy) => {
    const original = JSON.stringify({ ...legacy, modelId: 'gemini-3.1-flash', otherPreference: 'preserved' })
    localStorage.setItem(ASSISTANT_SETTINGS_STORAGE_KEY, original)
    const store = new AssistantSettingsStore()
    await store.hydrateFromStorage()
    expect(store.getState().status).toBe('migration')
    expect(store.getState().settings.apiKey).toBe('')
    store.replaceSettings({ apiKey: 'must-not-be-used', modelId: 'gemini-2.5-pro' })
    expect(localStorage.getItem(ASSISTANT_SETTINGS_STORAGE_KEY)).toBe(original)

    const remove = vi.spyOn(Storage.prototype, 'removeItem').mockImplementationOnce(() => { throw new Error('Blocked') })
    expect(await store.migrateApiKey('migration password')).toBe(false)
    expect(localStorage.getItem(ASSISTANT_SETTINGS_STORAGE_KEY)).toBe(original)
    expect(store.getState().settings.apiKey).toBe('')
    expect(store.getState().status).toBe('locked')
    remove.mockRestore()

    const reopened = new AssistantSettingsStore()
    await reopened.hydrateFromStorage()
    expect(await reopened.migrateApiKey('different password')).toBe(false)
    expect(localStorage.getItem(ASSISTANT_SETTINGS_STORAGE_KEY)).toBe(original)
    expect(await reopened.migrateApiKey('migration password')).toBe(true)
    expect(reopened.getState().settings).toEqual({ apiKey: 'apiKey' in legacy ? legacy.apiKey : 'nested-key', modelId: 'gemini-2.5-pro' })
    expect(localStorage.getItem(ASSISTANT_SETTINGS_STORAGE_KEY)).toBeNull()
    expect(JSON.stringify(localStorage)).not.toContain('obsolete-key')
    expect(JSON.stringify(localStorage)).toContain('preserved')
  })

  it('preserves the active encrypted key when replacement verification fails', async () => {
    const store = new AssistantSettingsStore()
    await store.saveApiKey('original-key', 'original password')
    const originalGet = IDBObjectStore.prototype.get
    const get = vi.spyOn(IDBObjectStore.prototype, 'get')
      .mockImplementationOnce(originalGet)
      .mockImplementationOnce(() => { throw new Error('Read failed') })
    expect(await store.saveApiKey('replacement-key', 'new password', true)).toBe(false)
    get.mockRestore()
    expect(store.getState().settings.apiKey).toBe('original-key')
    const reopened = new AssistantSettingsStore()
    await reopened.hydrateFromStorage()
    expect(await reopened.unlock('original password')).toBe(true)
    expect(reopened.getState().settings.apiKey).toBe('original-key')
    expect(await reopened.saveApiKey('replacement-key', 'new password', true)).toBe(true)
    const replaced = new AssistantSettingsStore()
    await replaced.hydrateFromStorage()
    expect(await replaced.unlock('new password')).toBe(true)
    expect(replaced.getState().settings.apiKey).toBe('replacement-key')
    expect(await replaced.removeApiKey()).toBe(true)
    const removed = new AssistantSettingsStore()
    await removed.hydrateFromStorage()
    expect(removed.getState().status).toBe('empty')
  })

  it('keeps the only legacy credential when encrypted-storage removal fails', async () => {
    const original = JSON.stringify({ apiKey: 'legacy-key', modelId: 'gemini-3.1-flash' })
    localStorage.setItem(ASSISTANT_SETTINGS_STORAGE_KEY, original)
    const store = new AssistantSettingsStore()
    await store.hydrateFromStorage()
    const clear = vi.spyOn(IDBObjectStore.prototype, 'clear').mockImplementationOnce(() => { throw new Error('Storage failed') })
    expect(await store.removeApiKey()).toBe(false)
    expect(localStorage.getItem(ASSISTANT_SETTINGS_STORAGE_KEY)).toBe(original)
    clear.mockRestore()
    expect(await store.migrateApiKey('unlock password')).toBe(true)
  })

  it('fails closed when browser storage or Web Crypto is unavailable', async () => {
    vi.stubGlobal('indexedDB', { open: () => { throw new Error('Unavailable') } })
    const store = new AssistantSettingsStore()
    await store.hydrateFromStorage()
    expect(store.getState().status).toBe('error')
    expect(await store.saveApiKey('secret', 'secret password')).toBe(false)
    expect(store.getState().settings.apiKey).toBe('')
    expect(store.getState().errorMessage).not.toContain('secret')
    expect(JSON.stringify(localStorage)).not.toContain('secret')
    vi.stubGlobal('indexedDB', new IDBFactory())
    vi.stubGlobal('isSecureContext', false)
    await store.retry()
    expect(store.getState().status).toBe('error')
  })
})
