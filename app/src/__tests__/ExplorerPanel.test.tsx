import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ExplorerPanel,
  getExplorerItemTooltipPath,
  getExplorerTreeItemTitle,
  getFileExtension,
} from '../components/ExplorerPanel'
import type { DirectoryNode, FileNode } from '../types/file-system'
import { createExplorerWorkingSet, deriveExplorerTree } from '../utils/explorer-working-set'

vi.mock('react-complex-tree/lib/styles.css', () => ({}))

const project: DirectoryNode = {
  id: 'project',
  name: 'project',
  kind: 'directory',
  children: [
    { id: 'project/draft.md', name: 'draft.md', kind: 'file' },
    { id: 'project/reference.pdf', name: 'reference.pdf', kind: 'file' },
    { id: 'project/notes', name: 'notes', kind: 'directory', children: [] },
  ],
}

const renderExplorer = (overrides: Partial<Parameters<typeof ExplorerPanel>[0]> = {}) => {
  const props = {
    tree: project,
    status: 'ready' as const,
    message: null,
    checkedFiles: new Set<string>(),
    activeFileId: null,
    panelSize: 20,
    onPickFolder: vi.fn(),
    onRefreshWorkspace: vi.fn(),
    onToggleChecked: vi.fn(),
    onOpenFile: vi.fn(),
    onCreateFile: vi.fn(async (parentId: string, name: string): Promise<FileNode> => ({
      id: `${parentId}/${name}`,
      name,
      kind: 'file',
    })),
    onCreateFolder: vi.fn(async (parentId: string, name: string): Promise<DirectoryNode> => ({
      id: `${parentId}/${name}`,
      name,
      kind: 'directory',
      children: [],
    })),
    ...overrides,
  }

  return { ...render(<ExplorerPanel {...props} />), props }
}

const getTreeRow = (name: string): HTMLElement => {
  const row = Array.from(document.querySelectorAll<HTMLElement>('[data-item-name]'))
    .find((element) => element.dataset.itemName === name)
  if (!row) throw new Error(`Could not find Explorer row for ${name}`)
  return row
}

describe('ExplorerPanel adapter', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('uses presentation helpers at the real-tree rendering boundary', () => {
    expect(getFileExtension('draft.md')).toBe('md')
    expect(getFileExtension('reference.pdf')).toBe('pdf')
    expect(getFileExtension('notes')).toBe('folder')
    expect(getExplorerTreeItemTitle({
      index: 'project/draft.md',
      isFolder: false,
      data: { id: 'project/draft.md', name: 'draft.md', kind: 'file' },
    })).toBe('draft')
    expect(getExplorerItemTooltipPath('project/draft.md', project)).toBe('project/draft.md')
    expect(getExplorerItemTooltipPath('document:draft', {
      ...project,
      children: [
        { id: 'project/draft.md', name: 'draft.md', kind: 'file', documentId: 'document:draft' },
        ...project.children.slice(1),
      ],
    })).toBe('project/draft.md')
  })

  it('renders accessible Explorer rows and routes a representative file open to the adapter', () => {
    const { props } = renderExplorer()

    expect(screen.getByRole('tree', { name: 'Explorer' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'project' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'draft.md' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'draft.md' }))
    act(() => vi.advanceTimersByTime(50))

    expect(props.onOpenFile).toHaveBeenCalledWith(
      { id: 'project/draft.md', name: 'draft.md', kind: 'file' },
      'preview',
    )
  })

  it('keeps Document attachment controls accessible outside the tree interaction button', () => {
    const { props } = renderExplorer()
    const checkbox = screen.getByRole('checkbox', { name: 'Attach draft.md to chat' })

    expect(checkbox.closest('button')).toBeNull()
    fireEvent.click(checkbox)

    expect(props.onToggleChecked).toHaveBeenCalledWith('project/draft.md', true)
  })

  it('searches collapsed descendants and restores the tree or reveals an activated folder', () => {
    const draft: FileNode = { id: 'project/notes/chapter/draft.md', name: 'draft.md', kind: 'file' }
    const nestedTree: DirectoryNode = {
      id: 'project', name: 'project', kind: 'directory', children: [{
        id: 'project/notes', name: 'notes', kind: 'directory', children: [{
          id: 'project/notes/chapter', name: 'chapter', kind: 'directory', children: [draft],
        }],
      }],
    }
    localStorage.setItem('explorer-open-folders', JSON.stringify({
      '__explorer-entries__:project': ['project'],
    }))
    const { props } = renderExplorer({
      tree: deriveExplorerTree(createExplorerWorkingSet({ directories: [nestedTree] })),
      directoryIds: [nestedTree.id],
    })
    const notes = screen.getByRole('button', { name: 'notes' })
    expect(notes.closest('li')).not.toHaveClass('rct-tree-item-li-expanded')

    const search = screen.getByRole('searchbox', { name: 'Search files and folders' })
    fireEvent.change(search, { target: { value: 'DRAFT' } })
    expect(screen.queryByRole('tree', { name: 'Directories' })).not.toBeInTheDocument()
    const fileResult = screen.getByRole('button', { name: 'Open draft.md in project/notes/chapter' })
    expect(fileResult).toHaveTextContent('project/notes/chapter')
    fireEvent.click(fileResult)
    expect(props.onOpenFile).toHaveBeenCalledWith(draft, 'preview')

    fireEvent.keyDown(search, { key: 'Escape' })
    expect(screen.getByRole('tree', { name: 'Directories' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'notes' }).closest('li'))
      .not.toHaveClass('rct-tree-item-li-expanded')

    fireEvent.change(search, { target: { value: 'CHAPTER' } })
    fireEvent.click(screen.getByRole('button', { name: 'Reveal chapter in project/notes' }))
    expect(screen.getByRole('searchbox', { name: 'Search files and folders' })).toHaveValue('')
    expect(screen.getByRole('button', { name: 'notes' }).closest('li'))
      .toHaveClass('rct-tree-item-li-expanded')
    expect(screen.getByRole('button', { name: 'chapter' }).closest('li'))
      .toHaveClass('rct-tree-item-li-focused')

    fireEvent.change(search, { target: { value: 'missing' } })
    expect(screen.getByText('No matching files or folders.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }))
    expect(screen.getByRole('tree', { name: 'Directories' })).toBeInTheDocument()
  })

  it('shows a PDF attachment checkbox on hover without offering a Favorite control', () => {
    renderExplorer()

    fireEvent.mouseEnter(screen.getByRole('button', { name: 'reference.pdf' }))

    const checkbox = screen.getByRole('checkbox', { name: 'Attach reference.pdf to chat' })
    expect(checkbox.closest('.explorer-tree-item-content'))
      .toHaveClass('explorer-tree-item-content--checkbox-visible')
    expect(screen.queryByRole('button', { name: /reference\.pdf.*Favorites/ })).not.toBeInTheDocument()
  })

  it('delegates folder attachment cascade to the existing checked-tree boundary', () => {
    const { props } = renderExplorer()

    fireEvent.click(screen.getByRole('checkbox', { name: 'Attach project to chat' }))

    expect(props.onToggleChecked).toHaveBeenCalledTimes(2)
    expect(props.onToggleChecked).toHaveBeenCalledWith('project/reference.pdf', true)
    expect(props.onToggleChecked).toHaveBeenCalledWith('project/draft.md', true)
  })

  it('keeps only the active document bold after selecting a file and switching tabs', () => {
    const style = document.createElement('style')
    style.textContent = readFileSync(resolve(process.cwd(), 'src/styles/explorer.css'), 'utf8')
    document.head.append(style)

    try {
      const { props, rerender } = renderExplorer({ activeFileId: 'project/draft.md' })
      const draft = screen.getByRole('button', { name: 'draft.md' })

      fireEvent.click(draft)
      act(() => vi.advanceTimersByTime(50))
      rerender(<ExplorerPanel {...props} activeFileId="project/reference.pdf" />)

      expect(draft.closest('li')).toHaveAttribute('data-selected', 'true')
      expect(draft.closest('.rct-tree-item-title-container')).not.toHaveClass('rct-tree-item-title-container-active')
      expect(getComputedStyle(draft).fontWeight).not.toBe('700')
      const reference = screen.getByRole('button', { name: 'reference.pdf' })
      expect(reference.closest('.rct-tree-item-title-container')).toHaveClass('rct-tree-item-title-container-active')
      expect(getComputedStyle(reference).fontWeight).toBe('700')
      expect(screen.queryByRole('img', { name: 'Active file' })).not.toBeInTheDocument()
      expect(document.querySelector('.tree-pin-spacer')).not.toBeInTheDocument()
    } finally {
      style.remove()
    }
  })

  it('renders Files above Directories and routes their distinct picker controls', () => {
    const fileEntry: FileNode = { id: 'brief.md', name: 'brief.md', kind: 'file' }
    const directory: DirectoryNode = { id: 'research', name: 'research', kind: 'directory', children: [] }
    const onPickFile = vi.fn()
    const onPickFolder = vi.fn()

    renderExplorer({
      tree: {
        id: '__explorer-entries__',
        name: 'Explorer Entries',
        kind: 'directory',
        children: [
          { id: '__explorer-files__', name: 'Files', kind: 'directory', children: [fileEntry] },
          { id: '__explorer-directories__', name: 'Directories', kind: 'directory', children: [directory] },
        ],
      },
      fileEntryIds: [fileEntry.id],
      directoryIds: [directory.id],
      onPickFile,
      onPickFolder,
    })

    const files = screen.getByRole('tree', { name: 'Files' })
    const directories = screen.getByRole('tree', { name: 'Directories' })
    expect(files.compareDocumentPosition(directories) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Open file' }))
    fireEvent.click(screen.getByRole('button', { name: 'Open another directory' }))
    expect(onPickFile).toHaveBeenCalledOnce()
    expect(onPickFolder).toHaveBeenCalledOnce()
  })

  it('closes a File Entry through its hover control', () => {
    const fileEntry: FileNode = { id: 'brief.md', name: 'brief.md', kind: 'file' }
    const onCloseFileEntry = vi.fn()
    renderExplorer({
      tree: {
        id: '__explorer-entries__',
        name: 'Explorer Entries',
        kind: 'directory',
        children: [{ id: '__explorer-files__', name: 'Files', kind: 'directory', children: [fileEntry] }],
      },
      fileEntryIds: [fileEntry.id],
      onCloseFileEntry,
    })

    fireEvent.mouseEnter(screen.getByRole('button', { name: 'brief.md' }))
    expect(screen.getByRole('button', { name: 'Close brief.md' }).closest('.explorer-tree-item-content'))
      .toHaveClass('explorer-tree-item-content--close-visible')
    fireEvent.click(screen.getByRole('button', { name: 'Close brief.md' }))

    expect(onCloseFileEntry).toHaveBeenCalledWith(fileEntry.id)
  })

  it('renders and invokes a representative Favorite shortcut without offering one for PDFs', () => {
    const favorite = project.children[0] as FileNode
    const onOpenFavorite = vi.fn()
    const onToggleFavorite = vi.fn()
    renderExplorer({ favorites: [favorite], onOpenFavorite, onToggleFavorite })

    const favorites = document.querySelector<HTMLElement>('section.explorer-section--favorites')
    if (!favorites) throw new Error('Could not find Favorites section')
    expect(favorites.compareDocumentPosition(screen.getByRole('tree', { name: 'Explorer' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'draft' }))
    expect(onOpenFavorite).toHaveBeenCalledWith(favorite)
    fireEvent.doubleClick(screen.getByRole('button', { name: 'draft' }))
    expect(onOpenFavorite).toHaveBeenLastCalledWith(favorite, 'locked')
    fireEvent.click(screen.getByRole('button', { name: 'Remove draft.md from Favorites' }))
    expect(onToggleFavorite).toHaveBeenCalledWith(favorite)
    expect(screen.queryByRole('button', { name: /reference\.pdf.*Favorites/ })).not.toBeInTheDocument()
  })

  it('surfaces a local create failure and cleans up the temporary row', async () => {
    const onCreateFile = vi.fn(async (): Promise<FileNode> => {
      throw new Error('handle unavailable')
    })
    renderExplorer({ onCreateFile })

    fireEvent.click(screen.getByRole('button', { name: 'New file' }))
    act(() => vi.runAllTimers())
    const input = screen.getByRole('textbox', { name: 'Rename item' })
    fireEvent.change(input, { target: { value: 'draft' } })
    fireEvent.submit(input.closest('form')!)
    await act(async () => { await Promise.resolve() })

    expect(onCreateFile).toHaveBeenCalledWith('project', 'draft.md')
    expect(screen.getByRole('status')).toHaveTextContent('Could not create the new file.')
    expect(screen.queryByRole('textbox', { name: 'Rename item' })).not.toBeInTheDocument()
  })

  it('keeps sample Explorer rendering read-only without exposing mutation controls', () => {
    renderExplorer({ workspaceMode: 'sample' })

    expect(screen.queryByRole('button', { name: 'New file' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'New folder' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Refresh explorer' })).not.toBeInTheDocument()
    fireEvent.contextMenu(getTreeRow('draft.md'))
    expect(screen.queryByRole('menu', { name: 'Explorer item actions' })).not.toBeInTheDocument()
  })

  it('retains Explorer chrome while initial local workspace restoration is pending', () => {
    renderExplorer({ isInitialWorkspaceRestorePending: true })

    expect(screen.getByTestId('panel-explorer')).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByRole('status', { name: 'Restoring workspace' })).toBeInTheDocument()
    expect(screen.getByTestId('explorer-restoration-placeholder')).toBeInTheDocument()
    expect(within(screen.getByLabelText('Explorer actions')).getByText('Explorer')).toBeInTheDocument()
  })

  it('retains persisted collapsed sections while Explorer Entries are restored', () => {
    const fileEntry: FileNode = { id: 'brief.md', name: 'brief.md', kind: 'file' }
    const directory: DirectoryNode = { id: 'research', name: 'research', kind: 'directory', children: [] }
    const restoredTree: DirectoryNode = {
      id: '__explorer-entries__',
      name: 'Explorer Entries',
      kind: 'directory',
      children: [
        { id: '__explorer-files__', name: 'Files', kind: 'directory', children: [fileEntry] },
        { id: '__explorer-directories__', name: 'Directories', kind: 'directory', children: [directory] },
      ],
    }
    localStorage.setItem('explorer-section-state', JSON.stringify({
      favorites: true,
      files: false,
      directories: false,
    }))

    const { props, rerender } = renderExplorer({
      tree: null,
      isInitialWorkspaceRestorePending: true,
      fileEntryIds: [],
      directoryIds: [],
    })

    rerender(
      <ExplorerPanel
        {...props}
        tree={restoredTree}
        fileEntryIds={[fileEntry.id]}
        directoryIds={[directory.id]}
        isInitialWorkspaceRestorePending
      />,
    )
    rerender(
      <ExplorerPanel
        {...props}
        tree={restoredTree}
        fileEntryIds={[fileEntry.id]}
        directoryIds={[directory.id]}
        isInitialWorkspaceRestorePending={false}
      />,
    )

    expect(screen.getByRole('button', { name: 'Files' })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByRole('button', { name: 'Directories' })).toHaveAttribute('aria-expanded', 'false')
    expect(localStorage.getItem('explorer-section-state')).toBe(JSON.stringify({
      favorites: true,
      files: false,
      directories: false,
    }))
  })
})
