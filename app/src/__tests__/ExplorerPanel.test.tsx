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
    expect(fileResult).toHaveAttribute('data-tooltip', 'project/notes/chapter/draft.md')
    fireEvent.click(fileResult)
    act(() => vi.advanceTimersByTime(50))
    expect(props.onOpenFile).toHaveBeenCalledWith(draft, 'preview')
    fireEvent.click(fileResult)
    fireEvent.click(fileResult)
    fireEvent.doubleClick(fileResult)
    act(() => vi.advanceTimersByTime(50))
    expect(props.onOpenFile).toHaveBeenCalledTimes(2)
    expect(props.onOpenFile).toHaveBeenLastCalledWith(draft, 'locked')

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

  it('offers both attachment and Favorite controls for a PDF', () => {
    const onToggleFavorite = vi.fn()
    renderExplorer({ onToggleFavorite })

    fireEvent.mouseEnter(screen.getByRole('button', { name: 'reference.pdf' }))

    const checkbox = screen.getByRole('checkbox', { name: 'Attach reference.pdf to chat' })
    expect(checkbox.closest('.explorer-tree-item-content'))
      .toHaveClass('explorer-tree-item-content--checkbox-visible')
    fireEvent.click(screen.getByRole('button', { name: 'Add reference.pdf to Favorites' }))
    expect(onToggleFavorite).toHaveBeenCalledWith(project.children[1])
    fireEvent.contextMenu(screen.getByRole('button', { name: 'reference.pdf' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Add to Favorites' }))
    expect(onToggleFavorite).toHaveBeenCalledTimes(2)
  })

  it('offers Favorites in the context menu of a PDF File Entry', () => {
    const pdf = project.children[1] as FileNode
    const onToggleFavorite = vi.fn()
    renderExplorer({
      tree: deriveExplorerTree(createExplorerWorkingSet({ fileEntries: [pdf] })),
      fileEntryIds: [pdf.id],
      onToggleFavorite,
    })

    fireEvent.contextMenu(screen.getByRole('button', { name: 'reference.pdf' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Add to Favorites' }))
    expect(onToggleFavorite).toHaveBeenCalledWith(pdf)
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
    expect(screen.queryByRole('button', { name: 'New file' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'New folder' })).not.toBeInTheDocument()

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

  it.each([
    { action: 'New file', name: 'chapter', expectedName: 'chapter.md', callback: 'onCreateFile', icon: 'md' },
    { action: 'New folder', name: 'chapter', expectedName: 'chapter', callback: 'onCreateFolder', icon: 'folder' },
  ] as const)('creates a child through the folder hover action $action', async ({ action, name, expectedName, callback, icon }) => {
    const fileEntry: FileNode = { id: 'brief.md', name: 'brief.md', kind: 'file' }
    const existingFile: FileNode = { id: 'project/notes/existing.md', name: 'existing.md', kind: 'file' }
    const notes: DirectoryNode = { id: 'project/notes', name: 'notes', kind: 'directory', children: [existingFile] }
    const directory: DirectoryNode = { ...project, children: [...project.children.slice(0, 2), notes] }
    const createdNode = callback === 'onCreateFile'
      ? { id: `${notes.id}/${expectedName}`, name: expectedName, kind: 'file' as const }
      : { id: `${notes.id}/${expectedName}`, name: expectedName, kind: 'directory' as const, children: [] }
    let finishCreate!: () => void
    const pendingCreate = new Promise<void>((resolve) => { finishCreate = resolve })
    const { props, rerender } = renderExplorer({
      tree: deriveExplorerTree(createExplorerWorkingSet({ directories: [directory], fileEntries: [fileEntry] })),
      directoryIds: [project.id],
      fileEntryIds: [fileEntry.id],
      onCreateFile: vi.fn(async (parentId, fileName): Promise<FileNode> => {
        await pendingCreate
        return { id: `${parentId}/${fileName}`, name: fileName, kind: 'file' }
      }),
      onCreateFolder: vi.fn(async (parentId, folderName): Promise<DirectoryNode> => {
        await pendingCreate
        return { id: `${parentId}/${folderName}`, name: folderName, kind: 'directory', children: [] }
      }),
    })

    expect(screen.getByRole('button', { name: `${action} in project` })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: `${action} in brief.md` })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: `${action} in draft.md` })).not.toBeInTheDocument()

    const folder = screen.getByRole('button', { name: 'notes' })
    const createButton = screen.getByRole('button', { name: `${action} in notes` })
    const row = createButton.closest('.explorer-tree-item-content')
    expect(row).toHaveClass('explorer-tree-item-content--create-hidden')
    fireEvent.mouseEnter(folder)
    expect(row).toHaveClass('explorer-tree-item-content--create-visible')
    fireEvent.mouseLeave(folder)
    expect(row).toHaveClass('explorer-tree-item-content--create-hidden')
    fireEvent.mouseEnter(folder)
    fireEvent.click(createButton)
    act(() => vi.runAllTimers())
    const input = screen.getByRole('textbox', { name: 'Rename item' })
    const placeholderRow = input.closest('li')!
    const existingRow = getTreeRow(existingFile.name)
    expect(placeholderRow.nextElementSibling).toBe(existingRow)
    expect(placeholderRow.firstElementChild).toHaveAttribute('style', existingRow.firstElementChild?.getAttribute('style'))
    expect(placeholderRow.querySelector(`.tree-file-icon-${icon}`)).toBeInTheDocument()
    expect(input).toHaveFocus()
    fireEvent.change(input, { target: { value: name } })
    fireEvent.submit(input.closest('form')!)

    expect(props[callback]).toHaveBeenCalledWith('project/notes', expectedName)
    expect(screen.queryByRole('textbox', { name: 'Rename item' })).not.toBeInTheDocument()
    expect(placeholderRow).toHaveTextContent(name)
    expect(placeholderRow.querySelector(`.tree-file-icon-${icon}`)).toBeInTheDocument()
    expect(placeholderRow.nextElementSibling).toBe(existingRow)
    fireEvent.click(createButton)
    act(() => vi.runAllTimers())
    expect(screen.queryByRole('textbox', { name: 'Rename item' })).not.toBeInTheDocument()
    expect(props[callback]).toHaveBeenCalledTimes(1)

    await act(async () => { finishCreate() })
    rerender(<ExplorerPanel {...props} tree={deriveExplorerTree(createExplorerWorkingSet({
      directories: [{ ...directory, children: [...directory.children.slice(0, 2), { ...notes, children: [createdNode, existingFile] }] }],
      fileEntries: [fileEntry],
    }))} />)
    expect(placeholderRow).not.toBeInTheDocument()
    expect(getTreeRow(expectedName).querySelector(`.tree-file-icon-${icon === 'folder' ? 'folder-open' : icon}`)).toBeInTheDocument()
  })

  it('shows section empty states during onboarding and in a populated workspace', () => {
    const onPickFile = vi.fn()
    const onPickFolder = vi.fn()
    const { props, rerender } = renderExplorer({ tree: null, onPickFile, onPickFolder })

    expect(screen.getByRole('button', { name: 'Favorites' })).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(screen.getByRole('button', { name: 'Favorites' }))
    expect(screen.getByText('No favorites yet.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Open a file' }))
    fireEvent.click(screen.getByRole('button', { name: 'Open a directory' }))
    expect(onPickFile).toHaveBeenCalledTimes(1)
    expect(onPickFolder).toHaveBeenCalledTimes(1)

    const tree = deriveExplorerTree(createExplorerWorkingSet({ directories: [project] }))
    rerender(<ExplorerPanel {...props} tree={tree} directoryIds={[project.id]} />)
    expect(screen.getByRole('button', { name: 'Open a file' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Open a directory' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Open a file' }))
    expect(onPickFile).toHaveBeenCalledTimes(2)

    rerender(<ExplorerPanel {...props} tree={tree} workspaceMode="sample" directoryIds={[project.id]} />)
    fireEvent.click(screen.getByRole('button', { name: 'Open a directory' }))
    expect(onPickFolder).toHaveBeenCalledTimes(2)
  })

  it('dismisses Explorer messages in both empty and populated workspaces', () => {
    const onDismissMessage = vi.fn()
    const { props, rerender } = renderExplorer({ tree: null, message: 'Could not open the selected file.', onDismissMessage })

    expect(screen.getByText('Could not open the selected file.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss warning' }))
    expect(screen.queryByText('Could not open the selected file.')).not.toBeInTheDocument()
    expect(onDismissMessage).toHaveBeenCalledTimes(1)

    rerender(<ExplorerPanel {...props} tree={project} message="Could not refresh the workspace tree." />)
    expect(screen.getByText('Could not refresh the workspace tree.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss warning' }))
    expect(onDismissMessage).toHaveBeenCalledTimes(2)
  })

  it('disables file and directory pickers when browser file access is unsupported', () => {
    const onPickFile = vi.fn()
    const onPickFolder = vi.fn()
    const tree = deriveExplorerTree(createExplorerWorkingSet({ directories: [project] }))
    const { props, rerender } = renderExplorer({ tree: null, fileAccessSupported: false, onPickFile, onPickFolder })

    for (const name of ['Open a file', 'Open a directory', 'Open file', 'Open directory']) {
      expect(screen.getByRole('button', { name })).toBeDisabled()
      fireEvent.click(screen.getByRole('button', { name }))
    }
    expect(screen.getAllByText('Opening files and directories requires a Chromium-based browser.')).toHaveLength(2)
    fireEvent.click(screen.getAllByRole('button', { name: 'Dismiss warning' })[0])
    expect(screen.getAllByText('Opening files and directories requires a Chromium-based browser.')).toHaveLength(1)
    expect(onPickFile).not.toHaveBeenCalled()
    expect(onPickFolder).not.toHaveBeenCalled()

    rerender(<ExplorerPanel {...props} tree={tree} workspaceMode="sample" directoryIds={[project.id]} />)
    for (const name of ['Open a file', 'Open a directory', 'Open file', 'Open another directory']) {
      expect(screen.getByRole('button', { name })).toBeDisabled()
    }
    expect(screen.getByRole('button', { name: 'draft.md' })).toBeInTheDocument()
  })

  it('renders and invokes a representative Favorite shortcut', () => {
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
    expect(screen.getByRole('button', { name: 'Add reference.pdf to Favorites' })).toBeInTheDocument()
  })

  it('surfaces a create failure from the Directories whitespace context menu and cleans up the temporary row', async () => {
    const onCreateFile = vi.fn(async (): Promise<FileNode> => {
      throw new Error('handle unavailable')
    })
    renderExplorer({
      tree: deriveExplorerTree(createExplorerWorkingSet({ directories: [project] })),
      directoryIds: [project.id],
      onCreateFile,
    })

    fireEvent.click(screen.getByRole('button', { name: 'project' }))
    fireEvent.contextMenu(screen.getByTestId('explorer-directory-section-whitespace'))
    fireEvent.click(screen.getByRole('menuitem', { name: 'New file' }))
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

    expect(screen.queryByRole('button', { name: /^New (file|folder) in / })).not.toBeInTheDocument()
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
