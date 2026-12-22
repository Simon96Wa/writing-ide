const DB_NAME = 'ai-writing-ide-workspace'
const DB_VERSION = 2
const STORE_NAME = 'handles'
const DOCUMENT_STORE_NAME = 'documents'
const ROOT_KEY = 'root'
const ROOTS_KEY = 'roots'
const FILES_KEY = 'files'
const FAVORITES_KEY = 'favorites'

export type StoredFileEntryHandle = {
  id: string
  handle: FileSystemFileHandle
}

export type StoredFavoriteHandle = StoredFileEntryHandle

/**
 * The durable identity for one editable filesystem file.  The handle and all
 * metadata that makes the Document restorable deliberately live in this one
 * IndexedDB record; Local Storage only contains derived UI state.
 */
export type StoredDocumentRecord = {
  id: string
  name: string
  handle: FileSystemFileHandle
  isFileEntry: boolean
  favoriteOrder: number | null
  /** Path- and file://-based references accepted during the one-time migration. */
  legacyIds: string[]
}

export type StoredDirectoryHandle = {
  id: string
  handle: FileSystemDirectoryHandle
}

export async function openWorkspaceDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onerror = () => reject(request.error)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME)
      }
      if (!db.objectStoreNames.contains(DOCUMENT_STORE_NAME)) {
        db.createObjectStore(DOCUMENT_STORE_NAME, { keyPath: 'id' })
      }
    }
    request.onsuccess = () => resolve(request.result)
  })
}

/** Reads the retired single-Directory record for the one-time migration only. */
export async function getStoredDirectoryHandle(): Promise<FileSystemDirectoryHandle | null> {
  const db = await openWorkspaceDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly')
    const store = tx.objectStore(STORE_NAME)
    const getRequest = store.get(ROOT_KEY)
    getRequest.onerror = () => reject(getRequest.error)
    getRequest.onsuccess = () => {
      db.close()
      resolve(getRequest.result ?? null)
    }
  })
}

/** Replaces Documents atomically; a failed transaction leaves the prior records intact. */
export async function storeDocumentRecords(records: StoredDocumentRecord[]): Promise<void> {
  const db = await openWorkspaceDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DOCUMENT_STORE_NAME, 'readwrite')
    const store = tx.objectStore(DOCUMENT_STORE_NAME)
    tx.oncomplete = () => {
      db.close()
      resolve()
    }
    tx.onabort = () => {
      db.close()
      reject(tx.error ?? new Error('Could not store Documents.'))
    }
    tx.onerror = () => {
      // onabort owns rejection, which avoids racing a transaction rollback.
    }
    store.clear()
    records.forEach((record) => store.put(record))
  })
}

export async function getStoredDocumentRecords(): Promise<StoredDocumentRecord[]> {
  const db = await openWorkspaceDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DOCUMENT_STORE_NAME, 'readonly')
    const store = tx.objectStore(DOCUMENT_STORE_NAME)
    const request = store.getAll()
    request.onerror = () => {
      db.close()
      reject(request.error)
    }
    request.onsuccess = () => {
      db.close()
      const stored: unknown = request.result
      resolve(Array.isArray(stored)
        ? stored.filter((entry): entry is StoredDocumentRecord => (
          Boolean(entry)
          && typeof entry === 'object'
          && typeof entry.id === 'string'
          && typeof entry.name === 'string'
          && typeof entry.handle === 'object'
          && entry.handle !== null
          && typeof entry.isFileEntry === 'boolean'
          && (typeof entry.favoriteOrder === 'number' || entry.favoriteOrder === null)
          && Array.isArray(entry.legacyIds)
          && entry.legacyIds.every((id: unknown) => typeof id === 'string')
        ))
        : [])
    }
  })
}

/** Removes the retired single-Directory record after its plural replacement is durable. */
export async function clearStoredDirectoryHandle(): Promise<void> {
  const db = await openWorkspaceDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    const store = tx.objectStore(STORE_NAME)
    const deleteRequest = store.delete(ROOT_KEY)
    deleteRequest.onerror = () => reject(deleteRequest.error)
    deleteRequest.onsuccess = () => {
      db.close()
      resolve()
    }
  })
}

export async function storeDirectoryHandles(
  entries: StoredDirectoryHandle[],
): Promise<void> {
  const db = await openWorkspaceDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    const store = tx.objectStore(STORE_NAME)
    const putRequest = store.put(entries, ROOTS_KEY)
    putRequest.onerror = () => reject(putRequest.error)
    putRequest.onsuccess = () => {
      db.close()
      resolve()
    }
  })
}

export async function getStoredDirectoryHandles(): Promise<StoredDirectoryHandle[]> {
  const db = await openWorkspaceDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly')
    const store = tx.objectStore(STORE_NAME)
    const getRequest = store.get(ROOTS_KEY)
    getRequest.onerror = () => reject(getRequest.error)
    getRequest.onsuccess = () => {
      const stored = getRequest.result
      db.close()
      resolve(Array.isArray(stored)
        ? stored.flatMap((entry): StoredDirectoryHandle[] => {
          if (entry && typeof entry === 'object' && 'id' in entry && 'handle' in entry
            && typeof entry.id === 'string' && entry.handle && typeof entry.handle === 'object') {
            return [{ id: entry.id, handle: entry.handle as FileSystemDirectoryHandle }]
          }
          return entry && typeof entry === 'object'
            ? [{ id: '', handle: entry as FileSystemDirectoryHandle }]
            : []
        })
        : [])
    }
  })
}

export async function getStoredFileEntryHandles(): Promise<StoredFileEntryHandle[]> {
  const db = await openWorkspaceDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly')
    const store = tx.objectStore(STORE_NAME)
    const getRequest = store.get(FILES_KEY)
    getRequest.onerror = () => reject(getRequest.error)
    getRequest.onsuccess = () => {
      db.close()
      const stored: unknown = getRequest.result
      resolve(Array.isArray(stored)
        ? stored.filter((entry): entry is StoredFileEntryHandle => (
          Boolean(entry)
          && typeof entry.id === 'string'
          && typeof entry.handle === 'object'
          && entry.handle !== null
        ))
        : [])
    }
  })
}

export async function getStoredFavoriteHandles(): Promise<StoredFavoriteHandle[]> {
  const db = await openWorkspaceDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly')
    const store = tx.objectStore(STORE_NAME)
    const getRequest = store.get(FAVORITES_KEY)
    getRequest.onerror = () => reject(getRequest.error)
    getRequest.onsuccess = () => {
      db.close()
      const stored: unknown = getRequest.result
      resolve(Array.isArray(stored)
        ? stored.filter((entry): entry is StoredFavoriteHandle => (
          Boolean(entry)
          && typeof entry.id === 'string'
          && typeof entry.handle === 'object'
          && entry.handle !== null
        ))
        : [])
    }
  })
}
