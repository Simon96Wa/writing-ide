import { beforeEach, describe, expect, it, vi } from 'vitest'
import { BrowserWorkspaceFileAccess } from '../utils/browser-file-access'
import { buildDirectoryTree, DIRECTORY_SCAN_CONCURRENCY } from '../utils/file-tree'
import {
  ExplorerEntryUnavailableError,
  FavoriteUnavailableError,
  WorkspaceAccessAbortedError,
  WorkspaceAccessUnsupportedError,
} from '../utils/file-access'
import type { StoredDocumentRecord } from '../workspace-db'

type DirectoryEntry = [string, FileSystemHandle]
type StoredFileEntryHandle = { id: string; handle: FileSystemFileHandle }

const createFileHandle = (
  name: string,
  content = '',
): FileSystemFileHandle => {
  let currentContent = content
  const write = vi.fn(async (nextContent: string) => {
    currentContent = nextContent
  })
  const close = vi.fn(async () => undefined)

  return {
    kind: 'file',
    name,
    getFile: async () => new File([currentContent], name, { type: 'text/plain' }),
    createWritable: vi.fn(async () => ({ write, close })),
    isSameEntry: async () => false,
  } as unknown as FileSystemFileHandle
}

const createRetryingFileHandle = (
  name: string,
  content = '',
): FileSystemFileHandle => {
  let didFail = false

  return {
    kind: 'file',
    name,
    getFile: async () => {
      if (!didFail) {
        didFail = true
        throw new Error('Temporary read failure')
      }

      return new File([content], name, { type: 'text/plain' })
    },
    createWritable: vi.fn(async () => ({
      write: vi.fn(async () => undefined),
      close: vi.fn(async () => undefined),
    })),
    isSameEntry: async () => false,
  } as unknown as FileSystemFileHandle
}

const createDirectoryHandle = (
  name: string,
  entries: DirectoryEntry[],
): FileSystemDirectoryHandle => {
  const entryMap = new Map(entries)

  const handle = {
    kind: 'directory',
    name,
    isSameEntry: async (other: FileSystemHandle) => other === handle,
    entries: async function* () {
      for (const entry of entryMap.entries()) {
        yield entry
      }
    },
    getFileHandle: vi.fn(async (fileName: string, options?: { create?: boolean }) => {
      const existing = entryMap.get(fileName)
      if (existing?.kind === 'file') {
        return existing as FileSystemFileHandle
      }
      if (!options?.create) {
        throw new Error(`Missing file: ${fileName}`)
      }
      const nextFile = createFileHandle(fileName)
      entryMap.set(fileName, nextFile)
      return nextFile
    }),
    getDirectoryHandle: vi.fn(async (directoryName: string, options?: { create?: boolean }) => {
      const existing = entryMap.get(directoryName)
      if (existing?.kind === 'directory') {
        return existing as FileSystemDirectoryHandle
      }
      if (!options?.create) {
        throw new Error(`Missing directory: ${directoryName}`)
      }
      const nextDirectory = createDirectoryHandle(directoryName, [])
      entryMap.set(directoryName, nextDirectory)
      return nextDirectory
    }),
    removeEntry: vi.fn(async (entryName: string, options?: { recursive?: boolean }) => {
      const existing = entryMap.get(entryName)
      if (!existing) {
        throw new Error(`Missing entry: ${entryName}`)
      }
      if (existing.kind === 'directory' && !options?.recursive) {
        throw new Error(`Directory delete must be recursive: ${entryName}`)
      }
      entryMap.delete(entryName)
    }),
  }

  return handle as unknown as FileSystemDirectoryHandle
}

const {
  mockStoreHandle,
  mockClearStoredDirectoryHandle,
  mockGetStoredDirectoryHandle,
  mockStoreHandles,
  mockGetStoredDirectoryHandles,
  mockGetStoredFileEntries,
  mockGetStoredFavorites,
  mockStoreDocuments,
  mockGetStoredDocuments,
} = vi.hoisted(() => ({
  mockStoreHandle: vi.fn(async () => undefined),
  mockClearStoredDirectoryHandle: vi.fn(async () => undefined),
  mockGetStoredDirectoryHandle: vi.fn<() => Promise<FileSystemDirectoryHandle | null>>(async () => null),
  mockStoreHandles: vi.fn(async () => undefined),
  mockGetStoredDirectoryHandles: vi.fn<() => Promise<FileSystemDirectoryHandle[]>>(async () => []),
  mockGetStoredFileEntries: vi.fn<() => Promise<StoredFileEntryHandle[]>>(async () => []),
  mockGetStoredFavorites: vi.fn<() => Promise<StoredFileEntryHandle[]>>(async () => []),
  mockStoreDocuments: vi.fn(async () => undefined),
  mockGetStoredDocuments: vi.fn<() => Promise<StoredDocumentRecord[]>>(async () => []),
}))

vi.mock('../workspace-db', () => ({
  storeDirectoryHandle: mockStoreHandle,
  clearStoredDirectoryHandle: mockClearStoredDirectoryHandle,
  getStoredDirectoryHandle: mockGetStoredDirectoryHandle,
  storeDirectoryHandles: mockStoreHandles,
  getStoredDirectoryHandles: mockGetStoredDirectoryHandles,
  getStoredFileEntryHandles: mockGetStoredFileEntries,
  getStoredFavoriteHandles: mockGetStoredFavorites,
  storeDocumentRecords: mockStoreDocuments,
  getStoredDocumentRecords: mockGetStoredDocuments,
}))

describe('BrowserWorkspaceFileAccess', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    mockStoreHandle.mockResolvedValue(undefined)
    mockClearStoredDirectoryHandle.mockResolvedValue(undefined)
    mockGetStoredDirectoryHandle.mockResolvedValue(null)
    mockStoreHandles.mockResolvedValue(undefined)
    mockGetStoredDirectoryHandles.mockResolvedValue([])
    mockGetStoredFileEntries.mockResolvedValue([])
    mockGetStoredFavorites.mockResolvedValue([])
    mockStoreDocuments.mockResolvedValue(undefined)
    mockStoreDocuments.mockClear()
    mockGetStoredDocuments.mockResolvedValue([])
  })

  it('throws when the browser does not support directory picking', async () => {
    const access = new BrowserWorkspaceFileAccess()

    await expect(access.pickWorkspace()).rejects.toBeInstanceOf(WorkspaceAccessUnsupportedError)
  })

  it('stores the picked directory handle and returns a serializable tree snapshot', async () => {
    const directoryHandle = createDirectoryHandle('project', [
      ['readme.md', createFileHandle('readme.md', '# readme')],
    ])
    Object.defineProperty(window, 'showDirectoryPicker', {
      value: vi.fn().mockResolvedValue(directoryHandle),
      writable: true,
    })

    const access = new BrowserWorkspaceFileAccess()
    const snapshot = await access.pickWorkspace()

    expect(snapshot).toEqual({
      directoryName: 'project',
      tree: {
        id: 'project',
        name: 'project',
        kind: 'directory',
        children: [
          { id: 'project/readme.md', name: 'readme.md', kind: 'file' },
        ],
      },
    })
    expect(mockStoreHandles).toHaveBeenCalledWith([{ id: 'project', handle: directoryHandle }])
    await expect(access.readFile('project/readme.md')).resolves.toBe('# readme')
  })

  it('reads binary files through the stored handle map', async () => {
    const directoryHandle = createDirectoryHandle('project', [
      ['research.pdf', createFileHandle('research.pdf', 'pdf-bytes')],
    ])
    Object.defineProperty(window, 'showDirectoryPicker', {
      value: vi.fn().mockResolvedValue(directoryHandle),
      writable: true,
    })

    const access = new BrowserWorkspaceFileAccess()
    await access.pickWorkspace()

    await expect(access.readBinaryFile?.('project/research.pdf')).resolves.toBeInstanceOf(File)
  })

  it('translates picker aborts into an app-level aborted error', async () => {
    Object.defineProperty(window, 'showDirectoryPicker', {
      value: vi.fn().mockRejectedValue(new DOMException('cancelled', 'AbortError')),
      writable: true,
    })

    const access = new BrowserWorkspaceFileAccess()

    await expect(access.pickWorkspace()).rejects.toBeInstanceOf(WorkspaceAccessAbortedError)
  })

  it('opens an individual Markdown file through the file picker and keeps its source writable', async () => {
    const fileHandle = createFileHandle('draft.md', 'Before')
    Object.defineProperty(window, 'showOpenFilePicker', {
      value: vi.fn().mockResolvedValue([fileHandle]),
      writable: true,
    })

    const access = new BrowserWorkspaceFileAccess()
    const result = await access.pickFile()

    expect(result).toMatchObject({
      file: { name: 'draft.md', kind: 'file' },
      isExisting: false,
    })
    expect(result.file.id).toMatch(/^document:/)
    expect(result.file.documentId).toBe(result.file.id)
    expect(mockStoreDocuments).toHaveBeenLastCalledWith([
      expect.objectContaining({ id: result.file.id, handle: fileHandle }),
    ])
    await access.writeFile(result.file.id, 'After')
    await expect(access.readFile(result.file.id)).resolves.toBe('After')
  })

  it('opens an individual PDF through the file picker and preserves its binary handle', async () => {
    const fileHandle = createFileHandle('research.pdf', '%PDF-1.7')
    const picker = vi.fn().mockResolvedValue([fileHandle])
    Object.defineProperty(window, 'showOpenFilePicker', {
      value: picker,
      writable: true,
    })

    const access = new BrowserWorkspaceFileAccess()
    const result = await access.pickFile()

    expect(result.file).toMatchObject({ name: 'research.pdf', kind: 'file' })
    await expect(access.readBinaryFile?.(result.file.id)).resolves.toBeInstanceOf(File)
    expect(picker).toHaveBeenCalledWith(expect.objectContaining({
      types: [expect.objectContaining({
        accept: expect.objectContaining({ 'application/pdf': ['.pdf'] }),
      })],
    }))
  })

  it('writes serialized PDF bytes through the binary handle boundary', async () => {
    const fileHandle = createFileHandle('research.pdf', '%PDF-1.7')
    Object.defineProperty(window, 'showOpenFilePicker', {
      value: vi.fn().mockResolvedValue([fileHandle]),
      writable: true,
    })
    const access = new BrowserWorkspaceFileAccess()
    const result = await access.pickFile()
    const bytes = new Uint8Array([37, 80, 68, 70, 45, 49, 46, 55])

    await access.writeBinaryFile?.(result.file.id, bytes)

    expect(new Uint8Array(await (await access.readBinaryFile(result.file.id)).arrayBuffer())).toEqual(bytes)
  })

  it('resolves a PDF from an open Directory to a handle-backed Document', async () => {
    const directoryHandle = createDirectoryHandle('project', [
      ['research.pdf', createFileHandle('research.pdf', '%PDF-1.7')],
    ])
    Object.defineProperty(window, 'showDirectoryPicker', {
      value: vi.fn().mockResolvedValue(directoryHandle),
      writable: true,
    })

    const access = new BrowserWorkspaceFileAccess()
    await access.pickWorkspace()

    await expect(access.resolveDocument('project/research.pdf')).resolves.toMatchObject({
      id: expect.stringMatching(/^document:/),
      name: 'research.pdf',
    })
  })

  it('gives a File Entry and its Favorite one persisted handle-backed Document identity', async () => {
    const fileHandle = createFileHandle('draft.md', 'Before')
    const access = new BrowserWorkspaceFileAccess()

    const opened = await access.openFileHandle(fileHandle)
    const favorite = await access.addFavorite(opened.file.id)

    expect(opened.file.id).toMatch(/^document:/)
    expect(favorite.id).toBe(opened.file.id)
    expect(mockStoreDocuments).toHaveBeenLastCalledWith([
      expect.objectContaining({
        id: opened.file.id,
        name: 'draft.md',
        handle: fileHandle,
        isFileEntry: true,
        favoriteOrder: 0,
      }),
    ])
  })

  it('migrates matching legacy File Entry and Favorite references once, retaining Favorite order', async () => {
    const fileEntryHandle = createFileHandle('draft.md')
    const favoriteHandle = createFileHandle('draft.md')
    fileEntryHandle.isSameEntry = vi.fn(async (other) => other === favoriteHandle)
    favoriteHandle.isSameEntry = vi.fn(async (other) => other === fileEntryHandle)
    fileEntryHandle.queryPermission = vi.fn().mockResolvedValue('granted')
    favoriteHandle.queryPermission = vi.fn().mockResolvedValue('granted')
    mockGetStoredFileEntries.mockResolvedValue([{ id: 'file://draft.md', handle: fileEntryHandle }])
    mockGetStoredFavorites.mockResolvedValue([{ id: 'drafts/draft.md', handle: favoriteHandle }])

    const access = new BrowserWorkspaceFileAccess()
    const [fileEntry] = await access.restoreFileEntries()
    const [favorite] = await access.restoreFavorites()

    expect(fileEntry.id).toBe(favorite.id)
    expect(await access.resolveDocumentId('file://draft.md')).toBe(fileEntry.id)
    expect(await access.resolveDocumentId('drafts/draft.md')).toBe(fileEntry.id)
    expect(mockStoreDocuments).toHaveBeenCalledTimes(1)
    expect(mockStoreDocuments).toHaveBeenCalledWith([
      expect.objectContaining({
        id: fileEntry.id,
        isFileEntry: true,
        favoriteOrder: 0,
        legacyIds: ['file://draft.md', 'drafts/draft.md'],
      }),
    ])

    await access.restoreFileEntries()
    await access.restoreFavorites()
    expect(mockStoreDocuments).toHaveBeenCalledTimes(1)
  })

  it('keeps no in-memory Document when legacy migration persistence fails', async () => {
    const legacyHandle = createFileHandle('draft.md')
    mockGetStoredFileEntries.mockResolvedValue([{ id: 'file://draft.md', handle: legacyHandle }])
    mockStoreDocuments.mockRejectedValueOnce(new Error('IndexedDB is unavailable'))
    const access = new BrowserWorkspaceFileAccess()

    await expect(access.restoreFileEntries()).rejects.toThrow('IndexedDB is unavailable')
    expect(mockStoreDocuments).toHaveBeenCalledWith([
      expect.objectContaining({ legacyIds: ['file://draft.md'] }),
    ])
  })

  it('does not restore a permission-denied Document as a different File Entry', async () => {
    const deniedHandle = createFileHandle('draft.md')
    deniedHandle.queryPermission = vi.fn().mockResolvedValue('denied')
    deniedHandle.requestPermission = vi.fn().mockResolvedValue('denied')
    mockGetStoredDocuments.mockResolvedValue([{
      id: 'document:existing',
      name: 'draft.md',
      handle: deniedHandle,
      isFileEntry: true,
      favoriteOrder: null,
      legacyIds: ['file://draft.md'],
    }])

    const access = new BrowserWorkspaceFileAccess()

    await expect(access.restoreFileEntries()).resolves.toEqual([])
    await expect(access.resolveDocumentId('file://draft.md')).resolves.toBe('document:existing')
    expect(mockStoreDocuments).not.toHaveBeenCalled()
  })

  it('keeps persisted File Entries and Favorites visible when permission needs renewal after reload', async () => {
    const handle = createFileHandle('draft.md')
    handle.queryPermission = vi.fn(async ({ mode }: { mode?: 'read' | 'readwrite' } = {}) => (
      mode === 'read' ? 'prompt' : 'denied'
    ))
    mockGetStoredDocuments.mockResolvedValue([{
      id: 'document:draft',
      name: 'draft.md',
      handle,
      isFileEntry: true,
      favoriteOrder: 0,
      legacyIds: [],
    }])

    const access = new BrowserWorkspaceFileAccess()

    await expect(access.restoreFileEntries()).resolves.toEqual([
      { id: 'document:draft', name: 'draft.md', kind: 'file', documentId: 'document:draft' },
    ])
    await expect(access.restoreFavorites()).resolves.toEqual([
      { id: 'document:draft', name: 'draft.md', kind: 'file', documentId: 'document:draft' },
    ])
    expect(handle.queryPermission).toHaveBeenCalledWith({ mode: 'read' })
    expect(handle.queryPermission).not.toHaveBeenCalledWith({ mode: 'readwrite' })
    expect(mockStoreDocuments).not.toHaveBeenCalled()
  })

  it('does not retain a Document when storing its handle-backed identity fails', async () => {
    const fileHandle = createFileHandle('draft.md', 'Before')
    mockStoreDocuments.mockRejectedValueOnce(new Error('IndexedDB is unavailable'))

    const access = new BrowserWorkspaceFileAccess()

    await expect(access.openFileHandle(fileHandle)).rejects.toThrow('IndexedDB is unavailable')
    expect(mockStoreDocuments).toHaveBeenCalledTimes(1)
  })

  it('returns a new File Entry only after its handle is stored', async () => {
    const fileHandle = createFileHandle('draft.md', 'Before')
    let resolveStore: (() => void) | undefined
    mockStoreDocuments.mockImplementationOnce(() => new Promise<undefined>((resolve) => {
      resolveStore = () => resolve(undefined)
    }))
    const access = new BrowserWorkspaceFileAccess()
    const opening = access.openFileHandle(fileHandle)
    let didResolve = false
    void opening.then(() => { didResolve = true })

    await vi.waitFor(() => expect(resolveStore).toBeTypeOf('function'))
    expect(didResolve).toBe(false)

    resolveStore?.()
    await expect(opening).resolves.toMatchObject({
      file: { id: expect.stringMatching(/^document:/), name: 'draft.md', kind: 'file' },
      isExisting: false,
    })
  })

  it('opens a launched Markdown file through the File Entry workflow', async () => {
    const fileHandle = createFileHandle('launched.md', 'From the operating system')
    const access = new BrowserWorkspaceFileAccess()

    const opened = await access.openFileHandle?.(fileHandle)
    expect(opened).toMatchObject({
      file: { id: expect.stringMatching(/^document:/), name: 'launched.md', kind: 'file' },
      isExisting: false,
    })
    await expect(access.readFile(opened?.file.id ?? '')).resolves.toBe('From the operating system')
  })

  it('focuses a launched file already represented by an opened Directory', async () => {
    const fileHandle = createFileHandle('outline.md', 'Existing document')
    fileHandle.isSameEntry = vi.fn(async (other) => other === fileHandle)
    const directoryHandle = createDirectoryHandle('drafts', [['outline.md', fileHandle]])
    Object.defineProperty(window, 'showDirectoryPicker', {
      value: vi.fn().mockResolvedValue(directoryHandle),
      writable: true,
    })
    const access = new BrowserWorkspaceFileAccess()
    await access.pickWorkspace()
    const opened = await access.openFileHandle?.(fileHandle)
    expect(opened).toMatchObject({
      file: { id: expect.stringMatching(/^document:/), name: 'outline.md', kind: 'file' },
      isExisting: true,
    })
    const tree = await access.buildTree()
    expect(tree.children[0]).toMatchObject({ documentId: opened?.file.id })
  })

  it('keeps a Directory Favorite out of Files when the Favorite is opened', async () => {
    const fileHandle = createFileHandle('outline.md', 'Existing document')
    const directoryHandle = createDirectoryHandle('drafts', [['outline.md', fileHandle]])
    Object.defineProperty(window, 'showDirectoryPicker', {
      value: vi.fn().mockResolvedValue(directoryHandle),
      writable: true,
    })

    const access = new BrowserWorkspaceFileAccess()
    await access.pickWorkspace()
    const favorite = await access.addFavorite('drafts/outline.md')

    await expect(access.openFavorite(favorite.id)).resolves.toMatchObject({
      file: { id: favorite.id, name: 'outline.md' },
      isExisting: true,
    })
    await expect(access.restoreFileEntries()).resolves.toEqual([])
  })

  it.each(['outline.md', 'reference.pdf'])('retains the Document identity when a Directory %s is repeatedly favorited', async (name) => {
    const fileHandle = createFileHandle(name, 'Document')
    fileHandle.queryPermission = vi.fn().mockResolvedValue('granted')
    const directoryHandle = createDirectoryHandle('drafts', [[name, fileHandle]])
    Object.defineProperty(window, 'showDirectoryPicker', {
      value: vi.fn().mockResolvedValue(directoryHandle),
      writable: true,
    })

    const access = new BrowserWorkspaceFileAccess()
    const { tree } = await access.pickWorkspace()
    const path = `drafts/${name}`
    const document = await access.resolveDocument(path)
    expect(tree.children[0]).toMatchObject({ documentId: document.id })

    expect((await access.addFavorite(document.id)).id).toBe(document.id)
    await access.removeFavorite(document.id)
    expect(await access.restoreFavorites()).toEqual([])
    expect((await access.resolveDocument(path)).id).toBe(document.id)
    expect((await access.addFavorite(document.id)).id).toBe(document.id)
    expect(await access.restoreFavorites()).toMatchObject([{ id: document.id }])
    expect(tree.children[0]).toMatchObject({ documentId: document.id })
    await expect(access.readBinaryFile(document.id)).resolves.toMatchObject({ name })
  })

  it('retains every Document when a Directory checkbox resolves multiple files together', async () => {
    const firstHandle = createFileHandle('first.md', 'First')
    const secondHandle = createFileHandle('second.md', 'Second')
    const directoryHandle = createDirectoryHandle('drafts', [
      ['first.md', firstHandle],
      ['second.md', secondHandle],
    ])
    Object.defineProperty(window, 'showDirectoryPicker', {
      value: vi.fn().mockResolvedValue(directoryHandle),
      writable: true,
    })

    const access = new BrowserWorkspaceFileAccess()
    await access.pickWorkspace()
    const [first, second] = await Promise.all([
      access.resolveDocument('drafts/first.md'),
      access.resolveDocument('drafts/second.md'),
    ])

    expect(first.id).not.toBe(second.id)
    await expect(access.resolveDocumentId('drafts/first.md')).resolves.toBe(first.id)
    await expect(access.resolveDocumentId('drafts/second.md')).resolves.toBe(second.id)
    await expect(access.buildTree()).resolves.toMatchObject({
      children: expect.arrayContaining([
        expect.objectContaining({ id: 'drafts/first.md', documentId: first.id }),
        expect.objectContaining({ id: 'drafts/second.md', documentId: second.id }),
      ]),
    })
  })

  it('focuses a launched file already represented by a File Entry', async () => {
    const openedHandle = createFileHandle('draft.md', 'Existing document')
    const launchedHandle = createFileHandle('draft.md', 'Existing document')
    openedHandle.isSameEntry = vi.fn(async (other) => other === launchedHandle)
    const access = new BrowserWorkspaceFileAccess()

    const opened = await access.openFileHandle(openedHandle)

    await expect(access.openFileHandle(launchedHandle)).resolves.toMatchObject({
      file: { id: opened.file.id, name: 'draft.md', kind: 'file' },
      isExisting: true,
    })
  })

  it('restores permitted individual File Entries without reading their content into storage', async () => {
    const fileHandle = createFileHandle('draft.txt', 'Restored')
    fileHandle.queryPermission = vi.fn().mockResolvedValue('granted')
    fileHandle.requestPermission = vi.fn().mockResolvedValue('granted')
    mockGetStoredFileEntries.mockResolvedValue([{ id: 'file://draft.txt', handle: fileHandle }])

    const access = new BrowserWorkspaceFileAccess()

    const restored = await access.restoreFileEntries()
    expect(restored).toMatchObject([
      { id: expect.stringMatching(/^document:/), name: 'draft.txt', kind: 'file' },
    ])
    await expect(access.readFile(restored[0].id)).resolves.toBe('Restored')
  })

  it('removes an individual File Entry when its handle can no longer read the file', async () => {
    const fileHandle = createFileHandle('draft.md')
    fileHandle.getFile = vi.fn(async () => {
      throw new DOMException('The file no longer exists.', 'NotFoundError')
    })
    const access = new BrowserWorkspaceFileAccess()

    const opened = await access.openFileHandle(fileHandle)

    await expect(access.readFile(opened.file.id)).rejects.toBeInstanceOf(ExplorerEntryUnavailableError)
    expect(mockStoreDocuments).toHaveBeenLastCalledWith([])
  })

  it('identifies a removed file inside a Directory after refreshing its handles', async () => {
    const fileHandle = createFileHandle('outline.md')
    const directoryHandle = createDirectoryHandle('drafts', [['outline.md', fileHandle]])
    Object.defineProperty(window, 'showDirectoryPicker', {
      value: vi.fn().mockResolvedValue(directoryHandle),
      writable: true,
    })
    const access = new BrowserWorkspaceFileAccess()
    await access.pickWorkspace()
    fileHandle.getFile = vi.fn(async () => {
      throw new DOMException('The file no longer exists.', 'NotFoundError')
    })
    directoryHandle.entries = async function* (): AsyncGenerator<
      [string, FileSystemFileHandle | FileSystemDirectoryHandle],
      undefined,
      void
    > {
      return undefined
    }

    await expect(access.readFile('drafts/outline.md')).rejects.toBeInstanceOf(ExplorerEntryUnavailableError)
    expect(access.hasNode('drafts/outline.md')).toBe(false)
  })

  it.each(['draft.md', 'reference.pdf'])('keeps a %s Favorite independently after its File Entry closes and opens it again', async (name) => {
    const fileHandle = createFileHandle(name, 'Favorite document')
    fileHandle.queryPermission = vi.fn().mockResolvedValue('granted')
    const access = new BrowserWorkspaceFileAccess()

    const opened = await access.openFileHandle(fileHandle)
    await expect(access.addFavorite(opened.file.id)).resolves.toMatchObject({
      id: opened.file.id, name, kind: 'file',
    })
    await access.removeFileEntry(opened.file.id)

    await expect(access.openFavorite(opened.file.id)).resolves.toMatchObject({
      file: { id: opened.file.id, name, kind: 'file' },
      isExisting: false,
    })
    expect(mockStoreDocuments).toHaveBeenLastCalledWith([
      expect.objectContaining({ id: opened.file.id, handle: fileHandle, isFileEntry: true, favoriteOrder: 0 }),
    ])
  })

  it('removes a Favorite when its handle can no longer read the file', async () => {
    const fileHandle = createFileHandle('draft.md')
    fileHandle.getFile = vi.fn(async () => {
      throw new DOMException('The file no longer exists.', 'NotFoundError')
    })
    const access = new BrowserWorkspaceFileAccess()

    const opened = await access.openFileHandle(fileHandle)
    await access.addFavorite(opened.file.id)
    await access.removeFileEntry(opened.file.id)

    await expect(access.openFavorite(opened.file.id)).rejects.toBeInstanceOf(FavoriteUnavailableError)
    expect(mockStoreDocuments).toHaveBeenLastCalledWith([])
  })

  it('keeps a Favorite id when reopening it after its source Directory closes', async () => {
    const fileHandle = createFileHandle('draft.md', 'Favorite document')
    const directoryHandle = createDirectoryHandle('drafts', [['draft.md', fileHandle]])
    Object.defineProperty(window, 'showDirectoryPicker', {
      value: vi.fn().mockResolvedValue(directoryHandle),
      writable: true,
    })
    const access = new BrowserWorkspaceFileAccess()

    await access.pickWorkspace()
    const favorite = await access.addFavorite('drafts/draft.md')
    await access.removeWorkspace('drafts')

    await expect(access.openFavorite(favorite.id)).resolves.toMatchObject({
      file: { id: favorite.id, name: 'draft.md', kind: 'file' },
      isExisting: false,
    })
    await expect(access.readFile(favorite.id)).resolves.toBe('Favorite document')
  })

  it('keeps one Document id when a Favorite outlives its Directory and is reopened as a File Entry', async () => {
    const fileHandle = createFileHandle('draft.md', 'Favorite document')
    let recognisesSameEntry = false
    fileHandle.isSameEntry = vi.fn(async (other) => recognisesSameEntry && other === fileHandle)
    const directoryHandle = createDirectoryHandle('drafts', [['draft.md', fileHandle]])
    Object.defineProperty(window, 'showDirectoryPicker', {
      value: vi.fn().mockResolvedValue(directoryHandle),
      writable: true,
    })
    const access = new BrowserWorkspaceFileAccess()

    await access.pickWorkspace()
    const favorite = await access.addFavorite('drafts/draft.md')
    await access.removeWorkspace('drafts')
    recognisesSameEntry = true
    const reopened = await access.openFileHandle(fileHandle)

    expect(reopened.file.id).toBe(favorite.id)
    await expect(access.openFavorite(favorite.id)).resolves.toMatchObject({
      file: { id: favorite.id, name: 'draft.md', kind: 'file' },
      isExisting: true,
    })
    await expect(access.readFile(favorite.id)).resolves.toBe('Favorite document')
  })

  it('restores permitted Favorites in their stored creation order', async () => {
    const first = createFileHandle('first.md')
    const second = createFileHandle('second.txt')
    first.queryPermission = vi.fn().mockResolvedValue('granted')
    second.queryPermission = vi.fn().mockResolvedValue('granted')
    mockGetStoredFavorites.mockResolvedValue([
      { id: 'favorites/first.md', handle: first },
      { id: 'favorites/second.txt', handle: second },
    ])

    await expect(new BrowserWorkspaceFileAccess().restoreFavorites()).resolves.toMatchObject([
      { id: expect.stringMatching(/^document:/), name: 'first.md', kind: 'file' },
      { id: expect.stringMatching(/^document:/), name: 'second.txt', kind: 'file' },
    ])
  })

  it('keeps file handles from each opened directory available', async () => {
    const firstDirectory = createDirectoryHandle('drafts', [
      ['intro.md', createFileHandle('intro.md', 'First')],
    ])
    const secondDirectory = createDirectoryHandle('research', [
      ['sources.md', createFileHandle('sources.md', 'Second')],
    ])
    Object.defineProperty(window, 'showDirectoryPicker', {
      value: vi.fn()
        .mockResolvedValueOnce(firstDirectory)
        .mockResolvedValueOnce(secondDirectory),
      writable: true,
    })

    const access = new BrowserWorkspaceFileAccess()
    await access.pickWorkspace()
    await access.pickAdditionalWorkspace()

    await expect(access.readFile('drafts/intro.md')).resolves.toBe('First')
    await expect(access.readFile('research/sources.md')).resolves.toBe('Second')
  })

  it('adds a Directory after a File Entry without losing either handle', async () => {
    const fileHandle = createFileHandle('brief.md', 'Brief')
    const directoryHandle = createDirectoryHandle('research', [
      ['sources.md', createFileHandle('sources.md', 'Sources')],
    ])
    Object.defineProperty(window, 'showDirectoryPicker', {
      value: vi.fn().mockResolvedValue(directoryHandle),
      writable: true,
    })

    const access = new BrowserWorkspaceFileAccess()
    const opened = await access.openFileHandle(fileHandle)
    const workspace = await access.pickAdditionalWorkspace()

    expect(workspace.tree).toEqual({
      id: 'research',
      name: 'research',
      kind: 'directory',
      children: [{ id: 'research/sources.md', name: 'sources.md', kind: 'file' }],
    })
    await expect(access.readFile(opened.file.id)).resolves.toBe('Brief')
    await expect(access.readFile('research/sources.md')).resolves.toBe('Sources')
    expect(mockStoreHandles).toHaveBeenCalledWith([{ id: 'research', handle: directoryHandle }])
    expect(mockStoreDocuments).toHaveBeenCalledWith([
      expect.objectContaining({ id: opened.file.id, handle: fileHandle, isFileEntry: true }),
    ])
  })

  it('keeps same-named Directories open when their handles refer to different entries', async () => {
    const firstDirectory = createDirectoryHandle('notes', [
      ['first.md', createFileHandle('first.md', 'First')],
    ])
    const secondDirectory = createDirectoryHandle('notes', [
      ['second.md', createFileHandle('second.md', 'Second')],
    ])
    firstDirectory.isSameEntry = vi.fn(async (other) => other === firstDirectory)
    secondDirectory.isSameEntry = vi.fn(async (other) => other === secondDirectory)
    Object.defineProperty(window, 'showDirectoryPicker', {
      value: vi.fn()
        .mockResolvedValueOnce(firstDirectory)
        .mockResolvedValueOnce(secondDirectory),
      writable: true,
    })

    const access = new BrowserWorkspaceFileAccess()
    const firstSnapshot = await access.pickWorkspace()
    const secondSnapshot = await access.pickAdditionalWorkspace()

    expect(firstSnapshot.tree.name).toBe('notes')
    expect(secondSnapshot.tree.name).toBe('notes')
    expect(secondSnapshot.tree.id).not.toBe(firstSnapshot.tree.id)
    await expect(access.readFile(`${firstSnapshot.tree.id}/first.md`)).resolves.toBe('First')
    await expect(access.readFile(`${secondSnapshot.tree.id}/second.md`)).resolves.toBe('Second')
  })

  it('refreshes every open Directory without replacing the collection', async () => {
    const firstDirectory = createDirectoryHandle('drafts', [
      ['outline.md', createFileHandle('outline.md', 'Outline')],
    ])
    const secondDirectory = createDirectoryHandle('research', [
      ['sources.md', createFileHandle('sources.md', 'Sources')],
    ])
    Object.defineProperty(window, 'showDirectoryPicker', {
      value: vi.fn()
        .mockResolvedValueOnce(firstDirectory)
        .mockResolvedValueOnce(secondDirectory),
      writable: true,
    })
    const access = new BrowserWorkspaceFileAccess()
    await access.pickWorkspace()
    await access.pickAdditionalWorkspace()
    await firstDirectory.getFileHandle('chapter.md', { create: true })

    const refreshed = await access.refreshWorkspaces()

    expect(refreshed.workspaces.map((workspace) => workspace.directoryName)).toEqual(['drafts', 'research'])
    expect(refreshed.workspaces[0].tree.children.map((child) => child.name)).toContain('chapter.md')
    await expect(access.readFile('drafts/chapter.md')).resolves.toBe('')
    await expect(access.readFile('research/sources.md')).resolves.toBe('Sources')
  })

  it('refreshes Favorites, File Entries, and Directories together', async () => {
    const fileHandle = createFileHandle('stale.md')
    const directoryHandle = createDirectoryHandle('drafts', [
      ['outline.md', createFileHandle('outline.md', 'Outline')],
    ])
    Object.defineProperty(window, 'showDirectoryPicker', {
      value: vi.fn().mockResolvedValue(directoryHandle),
      writable: true,
    })
    const access = new BrowserWorkspaceFileAccess()
    await access.pickWorkspace()
    const opened = await access.openFileHandle(fileHandle)
    await access.addFavorite(opened.file.id)
    fileHandle.getFile = vi.fn(async () => {
      throw new DOMException('The file no longer exists.', 'NotFoundError')
    })
    directoryHandle.entries = async function* () {
      throw new DOMException('The directory no longer exists.', 'NotFoundError')
    }

    await expect(access.refreshExplorerEntries()).resolves.toEqual({
      workspaces: [],
      fileEntries: [],
      favorites: [],
    })
    expect(mockStoreHandles).toHaveBeenLastCalledWith([])
    expect(mockStoreDocuments).toHaveBeenLastCalledWith([])
  })

  it('removes an unavailable Directory when refreshing Explorer Entries', async () => {
    const directoryHandle = createDirectoryHandle('drafts', [
      ['outline.md', createFileHandle('outline.md', 'Outline')],
    ])
    Object.defineProperty(window, 'showDirectoryPicker', {
      value: vi.fn().mockResolvedValue(directoryHandle),
      writable: true,
    })
    const access = new BrowserWorkspaceFileAccess()
    await access.pickWorkspace()
    directoryHandle.entries = async function* () {
      throw new DOMException('The directory no longer exists.', 'NotFoundError')
    }

    await expect(access.refreshWorkspaces()).resolves.toEqual({ workspaces: [] })
    expect(mockStoreHandles).toHaveBeenLastCalledWith([])
  })

  it('restores a stored workspace when permission is granted', async () => {
    const directoryHandle = createDirectoryHandle('project', [
      ['draft.md', createFileHandle('draft.md', 'Hello')],
    ])
    directoryHandle.queryPermission = vi.fn().mockResolvedValue('granted')
    directoryHandle.requestPermission = vi.fn().mockResolvedValue('granted')
    mockGetStoredDirectoryHandle.mockResolvedValue(directoryHandle)
    mockStoreHandles.mockClear()
    mockClearStoredDirectoryHandle.mockClear()

    const access = new BrowserWorkspaceFileAccess()
    const snapshot = await access.restoreWorkspace()

    expect(snapshot?.directoryName).toBe('project')
    expect(access.hasNode('project/draft.md')).toBe(true)
    await expect(access.readFile('project/draft.md')).resolves.toBe('Hello')
    expect(mockStoreHandles).toHaveBeenCalledWith([{ id: 'project', handle: directoryHandle }])
    expect(mockClearStoredDirectoryHandle).toHaveBeenCalledTimes(1)
    expect(mockStoreHandles.mock.invocationCallOrder[0]).toBeLessThan(
      mockClearStoredDirectoryHandle.mock.invocationCallOrder[0],
    )
  })

  it('restores persisted Directory Entry ids for same-named Directories', async () => {
    const firstDirectory = createDirectoryHandle('notes', [
      ['first.md', createFileHandle('first.md', 'First')],
    ])
    const secondDirectory = createDirectoryHandle('notes', [
      ['second.md', createFileHandle('second.md', 'Second')],
    ])
    firstDirectory.queryPermission = vi.fn().mockResolvedValue('granted')
    secondDirectory.queryPermission = vi.fn().mockResolvedValue('granted')
    mockGetStoredDirectoryHandles.mockResolvedValue([
      { id: 'notes', handle: firstDirectory },
      { id: 'notes-2', handle: secondDirectory },
    ] as unknown as FileSystemDirectoryHandle[])

    const access = new BrowserWorkspaceFileAccess()
    const restored = await access.restoreWorkspaces()

    expect(restored.workspaces.map((workspace) => workspace.tree.id)).toEqual(['notes', 'notes-2'])
    await expect(access.readFile('notes-2/second.md')).resolves.toBe('Second')
  })

  it('restores eligible Directories concurrently with a ceiling and skips unavailable entries', async () => {
    let activeScans = 0
    let maximumActiveScans = 0
    let releaseScans!: () => void
    const scansReleased = new Promise<void>((resolve) => {
      releaseScans = resolve
    })
    const directories = Array.from({ length: DIRECTORY_SCAN_CONCURRENCY + 1 }, (_, index) => {
      const directory = createDirectoryHandle(`directory-${index}`, [
        [`draft-${index}.md`, createFileHandle(`draft-${index}.md`)],
      ])
      const entries = directory.entries.bind(directory) as () => AsyncIterable<[
        string,
        FileSystemFileHandle | FileSystemDirectoryHandle,
      ]>
      directory.queryPermission = vi.fn().mockResolvedValue('granted')
      directory.entries = (async function* () {
        activeScans += 1
        maximumActiveScans = Math.max(maximumActiveScans, activeScans)
        await scansReleased
        yield* entries()
        activeScans -= 1
      }) as unknown as typeof directory.entries
      return { id: `directory-${index}`, handle: directory }
    })
    const unavailable = createDirectoryHandle('unavailable', [])
    unavailable.queryPermission = vi.fn().mockResolvedValue('granted')
    unavailable.entries = async function* () {
      throw new DOMException('The directory no longer exists.', 'NotFoundError')
    }
    mockGetStoredDirectoryHandles.mockResolvedValue([
      directories[0],
      { id: 'unavailable', handle: unavailable },
      ...directories.slice(1),
    ] as unknown as FileSystemDirectoryHandle[])

    const restoredPromise = new BrowserWorkspaceFileAccess().restoreWorkspaces()

    await vi.waitFor(() => expect(activeScans).toBe(DIRECTORY_SCAN_CONCURRENCY))
    expect(maximumActiveScans).toBe(DIRECTORY_SCAN_CONCURRENCY)
    releaseScans()

    await expect(restoredPromise).resolves.toMatchObject({
      workspaces: directories.map(({ id }) => expect.objectContaining({ tree: expect.objectContaining({ id }) })),
    })
  })

  it('scans sibling Folders concurrently with a ceiling while preserving Explorer order', async () => {
    let activeScans = 0
    let maximumActiveScans = 0
    let releaseScans!: () => void
    const scansReleased = new Promise<void>((resolve) => {
      releaseScans = resolve
    })
    const folders = Array.from({ length: DIRECTORY_SCAN_CONCURRENCY + 1 }, (_, index) => {
      const folder = createDirectoryHandle(`folder-${index}`, [
        [`draft-${index}.md`, createFileHandle(`draft-${index}.md`)],
      ])
      const entries = folder.entries.bind(folder) as () => AsyncIterable<[
        string,
        FileSystemFileHandle | FileSystemDirectoryHandle,
      ]>
      folder.entries = (async function* () {
        activeScans += 1
        maximumActiveScans = Math.max(maximumActiveScans, activeScans)
        await scansReleased
        yield* entries()
        activeScans -= 1
      }) as unknown as typeof folder.entries
      return [folder.name, folder] as DirectoryEntry
    })
    const root = createDirectoryHandle('project', [
      ['z-last.md', createFileHandle('z-last.md')],
      ...folders.reverse(),
    ])

    const treePromise = buildDirectoryTree(root)

    await vi.waitFor(() => expect(activeScans).toBe(DIRECTORY_SCAN_CONCURRENCY))
    expect(maximumActiveScans).toBe(DIRECTORY_SCAN_CONCURRENCY)
    releaseScans()

    await expect(treePromise).resolves.toMatchObject({
      tree: {
        children: [
          ...Array.from({ length: DIRECTORY_SCAN_CONCURRENCY + 1 }, (_, index) => (
            expect.objectContaining({ name: `folder-${index}` })
          )),
          expect.objectContaining({ name: 'z-last.md' }),
        ],
      },
    })
  })

  it('loads IndexedDB Documents once when File Entries and Favorites restore together', async () => {
    const handle = createFileHandle('draft.md')
    handle.queryPermission = vi.fn().mockResolvedValue('granted')
    let resolveDocuments!: (documents: StoredDocumentRecord[]) => void
    mockGetStoredDocuments.mockClear()
    mockGetStoredDocuments.mockImplementation(() => new Promise((resolve) => {
      resolveDocuments = resolve
    }))
    const access = new BrowserWorkspaceFileAccess()

    const restored = Promise.all([access.restoreFileEntries(), access.restoreFavorites()])

    await vi.waitFor(() => expect(mockGetStoredDocuments).toHaveBeenCalledTimes(1))
    resolveDocuments([{
      id: 'document:draft',
      name: 'draft.md',
      handle,
      isFileEntry: true,
      favoriteOrder: 0,
      legacyIds: [],
    }])

    await expect(restored).resolves.toEqual([
      [{ id: 'document:draft', name: 'draft.md', kind: 'file', documentId: 'document:draft' }],
      [{ id: 'document:draft', name: 'draft.md', kind: 'file', documentId: 'document:draft' }],
    ])
  })

  it('returns null when restore permission is denied', async () => {
    const directoryHandle = createDirectoryHandle('project', [])
    directoryHandle.queryPermission = vi.fn().mockResolvedValue('denied')
    directoryHandle.requestPermission = vi.fn().mockResolvedValue('denied')
    mockGetStoredDirectoryHandle.mockResolvedValue(directoryHandle)

    const access = new BrowserWorkspaceFileAccess()

    await expect(access.restoreWorkspace()).resolves.toBeNull()
  })

  it('writes file content through the stored handle map', async () => {
    const fileHandle = createFileHandle('draft.md', 'Before')
    const directoryHandle = createDirectoryHandle('project', [
      ['draft.md', fileHandle],
    ])
    Object.defineProperty(window, 'showDirectoryPicker', {
      value: vi.fn().mockResolvedValue(directoryHandle),
      writable: true,
    })

    const access = new BrowserWorkspaceFileAccess()
    await access.pickWorkspace()
    await access.writeFile('project/draft.md', 'After')

    await expect(access.readFile('project/draft.md')).resolves.toBe('After')
  })

  it('retries reading a file after refreshing workspace handles', async () => {
    const directoryHandle = createDirectoryHandle('project', [
      ['Learnings SLB.md', createRetryingFileHandle('Learnings SLB.md', 'Recovered content')],
    ])
    Object.defineProperty(window, 'showDirectoryPicker', {
      value: vi.fn().mockResolvedValue(directoryHandle),
      writable: true,
    })

    const access = new BrowserWorkspaceFileAccess()
    await access.pickWorkspace()

    await expect(access.readFile('project/Learnings SLB.md')).resolves.toBe('Recovered content')
  })

  it('keeps readFile usable when passed as an unbound callback', async () => {
    const directoryHandle = createDirectoryHandle('project', [
      ['notes.md', createFileHandle('notes.md', 'Callback content')],
    ])
    Object.defineProperty(window, 'showDirectoryPicker', {
      value: vi.fn().mockResolvedValue(directoryHandle),
      writable: true,
    })

    const access = new BrowserWorkspaceFileAccess()
    await access.pickWorkspace()

    const detachedReadFile = access.readFile
    await expect(detachedReadFile('project/notes.md')).resolves.toBe('Callback content')
  })

  it('creates a file through the workspace abstraction and refreshes node lookup', async () => {
    const directoryHandle = createDirectoryHandle('project', [
      ['drafts', createDirectoryHandle('drafts', [])],
    ])
    Object.defineProperty(window, 'showDirectoryPicker', {
      value: vi.fn().mockResolvedValue(directoryHandle),
      writable: true,
    })

    const access = new BrowserWorkspaceFileAccess()
    await access.pickWorkspace()

    await expect(access.createFile('project/drafts', 'chapter-1.md')).resolves.toEqual({
      id: 'project/drafts/chapter-1.md',
      name: 'chapter-1.md',
      kind: 'file',
    })
    expect(access.hasNode('project/drafts/chapter-1.md')).toBe(true)
    await expect(access.readFile('project/drafts/chapter-1.md')).resolves.toBe('')
  })

  it('creates a folder through the workspace abstraction and refreshes node lookup', async () => {
    const directoryHandle = createDirectoryHandle('project', [])
    Object.defineProperty(window, 'showDirectoryPicker', {
      value: vi.fn().mockResolvedValue(directoryHandle),
      writable: true,
    })

    const access = new BrowserWorkspaceFileAccess()
    await access.pickWorkspace()

    await expect(access.createFolder('project', 'notes')).resolves.toEqual({
      id: 'project/notes',
      name: 'notes',
      kind: 'directory',
      children: [],
    })
    expect(access.hasNode('project/notes')).toBe(true)
  })

  it('deletes a file through the workspace abstraction and refreshes node lookup', async () => {
    const directoryHandle = createDirectoryHandle('project', [
      ['drafts', createDirectoryHandle('drafts', [
        ['chapter-1.md', createFileHandle('chapter-1.md', 'Draft')],
      ])],
    ])
    Object.defineProperty(window, 'showDirectoryPicker', {
      value: vi.fn().mockResolvedValue(directoryHandle),
      writable: true,
    })

    const access = new BrowserWorkspaceFileAccess()
    await access.pickWorkspace()

    await access.deleteFile('project/drafts/chapter-1.md')

    expect(access.hasNode('project/drafts/chapter-1.md')).toBe(false)
    await expect(access.readFile('project/drafts/chapter-1.md')).rejects.toThrow(
      'File not found in workspace: project/drafts/chapter-1.md',
    )
  })

  it('renames a file through the workspace abstraction and preserves its content', async () => {
    const directoryHandle = createDirectoryHandle('project', [
      ['drafts', createDirectoryHandle('drafts', [
        ['chapter-1.md', createFileHandle('chapter-1.md', 'Draft content')],
      ])],
    ])
    Object.defineProperty(window, 'showDirectoryPicker', {
      value: vi.fn().mockResolvedValue(directoryHandle),
      writable: true,
    })

    const access = new BrowserWorkspaceFileAccess()
    await access.pickWorkspace()

    await expect(access.renameFile('project/drafts/chapter-1.md', 'intro.md')).resolves.toEqual({
      id: 'project/drafts/intro.md',
      name: 'intro.md',
      kind: 'file',
    })

    expect(access.hasNode('project/drafts/chapter-1.md')).toBe(false)
    expect(access.hasNode('project/drafts/intro.md')).toBe(true)
    await expect(access.readFile('project/drafts/intro.md')).resolves.toBe('Draft content')
  })

  it('retains one Favorite Document through a file rename', async () => {
    const directoryHandle = createDirectoryHandle('project', [
      ['drafts', createDirectoryHandle('drafts', [
        ['chapter-1.md', createFileHandle('chapter-1.md', 'Draft content')],
      ])],
    ])
    Object.defineProperty(window, 'showDirectoryPicker', {
      value: vi.fn().mockResolvedValue(directoryHandle),
      writable: true,
    })

    const access = new BrowserWorkspaceFileAccess()
    await access.pickWorkspace()
    const document = await access.resolveDocument('project/drafts/chapter-1.md')
    await access.addFavorite('project/drafts/chapter-1.md')
    await access.openFavorite(document.id)

    await expect(access.renameFile('project/drafts/chapter-1.md', 'intro.md')).resolves.toMatchObject({
      id: 'project/drafts/intro.md',
      documentId: document.id,
      name: 'intro.md',
    })

    await expect(access.resolveDocument('project/drafts/intro.md')).resolves.toMatchObject({
      id: document.id,
      name: 'intro.md',
    })
    await expect(access.readFile(document.id)).resolves.toBe('Draft content')
    await expect(access.openFavorite(document.id)).resolves.toMatchObject({
      file: { id: document.id, name: 'intro.md' },
      isExisting: true,
    })
  })

  it('rejects file rename when a sibling already has the target name', async () => {
    const directoryHandle = createDirectoryHandle('project', [
      ['drafts', createDirectoryHandle('drafts', [
        ['chapter-1.md', createFileHandle('chapter-1.md', 'Draft')],
        ['intro.md', createFileHandle('intro.md', 'Intro')],
      ])],
    ])
    Object.defineProperty(window, 'showDirectoryPicker', {
      value: vi.fn().mockResolvedValue(directoryHandle),
      writable: true,
    })

    const access = new BrowserWorkspaceFileAccess()
    await access.pickWorkspace()
    const document = await access.resolveDocument('project/drafts/chapter-1.md')
    await access.addFavorite('project/drafts/chapter-1.md')
    await access.openFavorite(document.id)

    await expect(access.renameFile('project/drafts/chapter-1.md', 'intro.md')).rejects.toThrow(
      'A file or folder named "intro.md" already exists.',
    )
    await expect(access.readFile('project/drafts/chapter-1.md')).resolves.toBe('Draft')
    await expect(access.readFile('project/drafts/intro.md')).resolves.toBe('Intro')
    await expect(access.resolveDocument('project/drafts/chapter-1.md')).resolves.toMatchObject({
      id: document.id,
      name: 'chapter-1.md',
    })
    await expect(access.openFavorite(document.id)).resolves.toMatchObject({
      file: { id: document.id, name: 'chapter-1.md' },
      isExisting: true,
    })
  })

  it('renames a folder recursively through the workspace abstraction', async () => {
    const directoryHandle = createDirectoryHandle('project', [
      ['drafts', createDirectoryHandle('drafts', [
        ['chapter-1.md', createFileHandle('chapter-1.md', 'Draft')],
        ['notes', createDirectoryHandle('notes', [
          ['source.md', createFileHandle('source.md', 'Source')],
        ])],
      ])],
    ])
    Object.defineProperty(window, 'showDirectoryPicker', {
      value: vi.fn().mockResolvedValue(directoryHandle),
      writable: true,
    })

    const access = new BrowserWorkspaceFileAccess()
    await access.pickWorkspace()

    await expect(access.renameFolder('project/drafts', 'chapters')).resolves.toMatchObject({
      id: 'project/chapters',
      name: 'chapters',
      kind: 'directory',
    })

    expect(access.hasNode('project/drafts')).toBe(false)
    expect(access.hasNode('project/drafts/chapter-1.md')).toBe(false)
    expect(access.hasNode('project/chapters')).toBe(true)
    expect(access.hasNode('project/chapters/chapter-1.md')).toBe(true)
    expect(access.hasNode('project/chapters/notes/source.md')).toBe(true)
    await expect(access.readFile('project/chapters/chapter-1.md')).resolves.toBe('Draft')
    await expect(access.readFile('project/chapters/notes/source.md')).resolves.toBe('Source')
  })

  it('moves a file into another folder through the workspace abstraction', async () => {
    const directoryHandle = createDirectoryHandle('project', [
      ['drafts', createDirectoryHandle('drafts', [
        ['chapter-1.md', createFileHandle('chapter-1.md', 'Draft content')],
      ])],
      ['archive', createDirectoryHandle('archive', [])],
    ])
    Object.defineProperty(window, 'showDirectoryPicker', {
      value: vi.fn().mockResolvedValue(directoryHandle),
      writable: true,
    })

    const access = new BrowserWorkspaceFileAccess()
    await access.pickWorkspace()

    await expect(access.moveFile('project/drafts/chapter-1.md', 'project/archive')).resolves.toEqual({
      id: 'project/archive/chapter-1.md',
      name: 'chapter-1.md',
      kind: 'file',
    })

    expect(access.hasNode('project/drafts/chapter-1.md')).toBe(false)
    expect(access.hasNode('project/archive/chapter-1.md')).toBe(true)
    await expect(access.readFile('project/archive/chapter-1.md')).resolves.toBe('Draft content')
  })

  it('moves a folder recursively into another folder through the workspace abstraction', async () => {
    const directoryHandle = createDirectoryHandle('project', [
      ['drafts', createDirectoryHandle('drafts', [
        ['chapter-1.md', createFileHandle('chapter-1.md', 'Draft')],
        ['notes', createDirectoryHandle('notes', [
          ['source.md', createFileHandle('source.md', 'Source')],
        ])],
      ])],
      ['archive', createDirectoryHandle('archive', [])],
    ])
    Object.defineProperty(window, 'showDirectoryPicker', {
      value: vi.fn().mockResolvedValue(directoryHandle),
      writable: true,
    })

    const access = new BrowserWorkspaceFileAccess()
    await access.pickWorkspace()

    await expect(access.moveFolder('project/drafts', 'project/archive')).resolves.toMatchObject({
      id: 'project/archive/drafts',
      name: 'drafts',
      kind: 'directory',
    })

    expect(access.hasNode('project/drafts')).toBe(false)
    expect(access.hasNode('project/archive/drafts')).toBe(true)
    expect(access.hasNode('project/archive/drafts/chapter-1.md')).toBe(true)
    expect(access.hasNode('project/archive/drafts/notes/source.md')).toBe(true)
    await expect(access.readFile('project/archive/drafts/chapter-1.md')).resolves.toBe('Draft')
    await expect(access.readFile('project/archive/drafts/notes/source.md')).resolves.toBe('Source')
  })

  it('moves a file into the root of another open Directory', async () => {
    const draftsDirectory = createDirectoryHandle('drafts', [
      ['chapter-1.md', createFileHandle('chapter-1.md', 'Draft content')],
    ])
    const researchDirectory = createDirectoryHandle('research', [])
    Object.defineProperty(window, 'showDirectoryPicker', {
      value: vi.fn()
        .mockResolvedValueOnce(draftsDirectory)
        .mockResolvedValueOnce(researchDirectory),
      writable: true,
    })

    const access = new BrowserWorkspaceFileAccess()
    await access.pickWorkspace()
    await access.pickAdditionalWorkspace()

    await expect(access.moveFile('drafts/chapter-1.md', 'research')).resolves.toEqual({
      id: 'research/chapter-1.md',
      name: 'chapter-1.md',
      kind: 'file',
    })

    expect(access.hasNode('drafts/chapter-1.md')).toBe(false)
    expect(access.hasNode('research/chapter-1.md')).toBe(true)
    await expect(access.readFile('research/chapter-1.md')).resolves.toBe('Draft content')
  })

  it('retains a Document identity when moving a Favorite between open Directories', async () => {
    const draftsDirectory = createDirectoryHandle('drafts', [
      ['chapter-1.md', createFileHandle('chapter-1.md', 'Draft content')],
    ])
    const researchDirectory = createDirectoryHandle('research', [])
    Object.defineProperty(window, 'showDirectoryPicker', {
      value: vi.fn()
        .mockResolvedValueOnce(draftsDirectory)
        .mockResolvedValueOnce(researchDirectory),
      writable: true,
    })

    const access = new BrowserWorkspaceFileAccess()
    await access.pickWorkspace()
    await access.pickAdditionalWorkspace()
    const document = await access.resolveDocument('drafts/chapter-1.md')
    await access.addFavorite('drafts/chapter-1.md')
    await access.openFavorite(document.id)

    await expect(access.moveFile('drafts/chapter-1.md', 'research')).resolves.toMatchObject({
      id: 'research/chapter-1.md',
      documentId: document.id,
    })

    await expect(access.resolveDocument('research/chapter-1.md')).resolves.toMatchObject({
      id: document.id,
      name: 'chapter-1.md',
    })
    await expect(access.openFavorite(document.id)).resolves.toMatchObject({
      file: { id: document.id, name: 'chapter-1.md' },
      isExisting: true,
    })
  })

  it('moves a folder recursively into the root of another open Directory', async () => {
    const draftsDirectory = createDirectoryHandle('drafts', [
      ['chapters', createDirectoryHandle('chapters', [
        ['chapter-1.md', createFileHandle('chapter-1.md', 'Draft content')],
      ])],
    ])
    const researchDirectory = createDirectoryHandle('research', [])
    Object.defineProperty(window, 'showDirectoryPicker', {
      value: vi.fn()
        .mockResolvedValueOnce(draftsDirectory)
        .mockResolvedValueOnce(researchDirectory),
      writable: true,
    })

    const access = new BrowserWorkspaceFileAccess()
    await access.pickWorkspace()
    await access.pickAdditionalWorkspace()

    await expect(access.moveFolder('drafts/chapters', 'research')).resolves.toMatchObject({
      id: 'research/chapters',
      name: 'chapters',
      kind: 'directory',
    })

    expect(access.hasNode('drafts/chapters/chapter-1.md')).toBe(false)
    expect(access.hasNode('research/chapters/chapter-1.md')).toBe(true)
    await expect(access.readFile('research/chapters/chapter-1.md')).resolves.toBe('Draft content')
  })

  it('rejects moving a folder into one of its descendants', async () => {
    const directoryHandle = createDirectoryHandle('project', [
      ['drafts', createDirectoryHandle('drafts', [
        ['notes', createDirectoryHandle('notes', [])],
      ])],
    ])
    Object.defineProperty(window, 'showDirectoryPicker', {
      value: vi.fn().mockResolvedValue(directoryHandle),
      writable: true,
    })

    const access = new BrowserWorkspaceFileAccess()
    await access.pickWorkspace()

    await expect(access.moveFolder('project/drafts', 'project/drafts/notes')).rejects.toThrow(
      'Cannot move a folder into itself or one of its descendants.',
    )
    expect(access.hasNode('project/drafts')).toBe(true)
    expect(access.hasNode('project/drafts/notes')).toBe(true)
  })

  it('rejects file move when the target folder already has the same name', async () => {
    const directoryHandle = createDirectoryHandle('project', [
      ['drafts', createDirectoryHandle('drafts', [
        ['chapter-1.md', createFileHandle('chapter-1.md', 'Draft')],
      ])],
      ['archive', createDirectoryHandle('archive', [
        ['chapter-1.md', createFileHandle('chapter-1.md', 'Archived')],
      ])],
    ])
    Object.defineProperty(window, 'showDirectoryPicker', {
      value: vi.fn().mockResolvedValue(directoryHandle),
      writable: true,
    })

    const access = new BrowserWorkspaceFileAccess()
    await access.pickWorkspace()

    await expect(access.moveFile('project/drafts/chapter-1.md', 'project/archive')).rejects.toThrow(
      'A file or folder named "chapter-1.md" already exists.',
    )
    await expect(access.readFile('project/drafts/chapter-1.md')).resolves.toBe('Draft')
    await expect(access.readFile('project/archive/chapter-1.md')).resolves.toBe('Archived')
  })

  it('deletes a folder recursively through the workspace abstraction and refreshes node lookup', async () => {
    const directoryHandle = createDirectoryHandle('project', [
      ['drafts', createDirectoryHandle('drafts', [
        ['chapter-1.md', createFileHandle('chapter-1.md', 'Draft')],
      ])],
      ['keep.md', createFileHandle('keep.md', 'Keep')],
    ])
    Object.defineProperty(window, 'showDirectoryPicker', {
      value: vi.fn().mockResolvedValue(directoryHandle),
      writable: true,
    })

    const access = new BrowserWorkspaceFileAccess()
    await access.pickWorkspace()

    await access.deleteFolder('project/drafts')

    expect(access.hasNode('project/drafts')).toBe(false)
    expect(access.hasNode('project/drafts/chapter-1.md')).toBe(false)
    expect(access.hasNode('project/keep.md')).toBe(true)
    await expect(access.readFile('project/keep.md')).resolves.toBe('Keep')
  })
})
