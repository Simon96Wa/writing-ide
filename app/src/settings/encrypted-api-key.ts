// PBKDF2-SHA-256 uses 600,000 iterations (OWASP's PBKDF2 work factor).
// Only versioned ciphertext envelopes are persisted; CryptoKeys are non-extractable.
type EncryptedApiKey = {
  version: 1
  id: string
  iterations: number
  salt: ArrayBuffer
  iv: ArrayBuffer
  ciphertext: ArrayBuffer
}

const DATABASE_NAME = 'ai-writing-ide-assistant-credentials'
const STORE_NAME = 'credentials'
const ITERATIONS = 600_000

export const requireWebCrypto = () => {
  if (globalThis.isSecureContext === false || !globalThis.crypto?.subtle) {
    throw new Error('Secure key storage requires HTTPS or localhost and a browser with Web Crypto support.')
  }
}

const deriveKey = async (password: string, salt: ArrayBuffer, iterations: number) => {
  requireWebCrypto()
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' }, material,
    { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'],
  )
}

export const encryptApiKey = async (apiKey: string, password: string): Promise<EncryptedApiKey> => {
  requireWebCrypto()
  const salt = crypto.getRandomValues(new Uint8Array(16)).buffer
  const iv = crypto.getRandomValues(new Uint8Array(12)).buffer
  const key = await deriveKey(password, salt, ITERATIONS)
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, tagLength: 128 }, key, new TextEncoder().encode(apiKey))
  return { version: 1, id: crypto.randomUUID(), iterations: ITERATIONS, salt, iv, ciphertext }
}

export const decryptApiKey = async (record: EncryptedApiKey, password: string): Promise<string> => {
  if (record.version !== 1 || typeof record.id !== 'string' || !Number.isInteger(record.iterations)
    || record.iterations < ITERATIONS || record.iterations > 2_000_000
    || record.salt?.byteLength !== 16 || record.iv?.byteLength !== 12
    || !(record.ciphertext?.byteLength > 16)) throw new Error('Invalid encrypted key record.')
  const key = await deriveKey(password, record.salt, record.iterations)
  const plaintext = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: record.iv, tagLength: 128 }, key, record.ciphertext)
  return new TextDecoder().decode(plaintext)
}

// Resolve on transaction completion, never on an individual write's success.
const transact = <T>(mode: IDBTransactionMode, operation: (store: IDBObjectStore, result: (value: T) => void) => void): Promise<T> => new Promise((resolve, reject) => {
  const opening = indexedDB.open(DATABASE_NAME, 1)
  let blocked = false
  opening.onupgradeneeded = () => opening.result.createObjectStore(STORE_NAME)
  opening.onerror = () => reject(new Error('Encrypted key storage is unavailable.'))
  opening.onblocked = () => { blocked = true; reject(new Error('Encrypted key storage is blocked by another window.')) }
  opening.onsuccess = () => {
    const db = opening.result
    if (blocked) { db.close(); return }
    try {
      const transaction = db.transaction(STORE_NAME, mode, { durability: 'strict' })
      let value: T
      transaction.oncomplete = () => { db.close(); resolve(value) }
      transaction.onabort = () => { db.close(); reject(new Error('Encrypted key storage operation failed.')) }
      try { operation(transaction.objectStore(STORE_NAME), (result) => { value = result }) }
      catch { transaction.abort() }
    } catch { db.close(); reject(new Error('Encrypted key storage is unavailable.')) }
  }
})

const readRecord = (slot: 'active' | 'pending') => transact<EncryptedApiKey | null>('readonly', (store, result) => {
  const request = store.get(slot)
  request.onsuccess = () => result(request.result ?? null)
})
export const readEncryptedApiKey = async () => await readRecord('active') ?? await readRecord('pending')
export const readPendingApiKey = () => readRecord('pending')

// Staging keeps the active key recoverable until read/decrypt verification and
// legacy cleanup finish. An interrupted first save can unlock the pending key.
export const stageEncryptedApiKey = (record: EncryptedApiKey, replace: boolean) => transact<void>('readwrite', (store) => {
  const existing = store.get('active')
  existing.onsuccess = () => {
    if (existing.result && !replace) { store.transaction.abort(); return }
    if (replace) store.put(record, 'pending')
    else store.add(record, 'pending')
  }
})
export const commitEncryptedApiKey = (record: EncryptedApiKey) => transact<void>('readwrite', (store) => {
  const pending = store.get('pending')
  pending.onsuccess = () => {
    if (pending.result?.id !== record.id) { store.transaction.abort(); return }
    store.put(record, 'active')
    store.delete('pending')
  }
})
export const deleteEncryptedApiKey = () => transact<void>('readwrite', (store) => { store.clear() })
