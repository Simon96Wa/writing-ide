import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ExplorerPanel, loadOpenFolders, saveOpenFolders } from '../components/ExplorerPanel'
import type { DirectoryNode, TreeNode } from '../types/file-system'

const explorerTree: DirectoryNode = {
  id: 'project',
  name: 'project',
  kind: 'directory',
  children: [
    { id: 'project/first.md', name: 'first.md', kind: 'file' },
    { id: 'project/second.md', name: 'second.md', kind: 'file' },
  ],
}

const explorerProps = {
  tree: explorerTree,
  status: 'ready' as const,
  message: null,
  checkedFiles: new Set<string>(),
  panelSize: 20,
  onPickFolder: vi.fn(),
  onRefreshWorkspace: vi.fn(),
  onToggleChecked: vi.fn(),
  onOpenFile: vi.fn(),
  onCreateFile: vi.fn(),
  onCreateFolder: vi.fn(),
}

const getExplorerButton = (name: string): HTMLButtonElement => {
  const button = screen.getByRole('button', { name })
  if (!(button instanceof HTMLButtonElement)) {
    throw new Error(`Could not find Explorer button for ${name}`)
  }
  return button
}

describe('Explorer React Complex Tree adapter contracts', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('keeps library-controlled focus separate from the active file across an Explorer rerender', () => {
    const { rerender } = render(<ExplorerPanel {...explorerProps} activeFileId={null} />)
    const workspaceRoot = getExplorerButton('project')

    fireEvent.focus(workspaceRoot)
    fireEvent.keyDown(workspaceRoot, { key: 'ArrowDown' })

    expect(getExplorerButton('first.md')).toHaveAttribute('data-rct-item-focus', 'true')

    rerender(<ExplorerPanel {...explorerProps} activeFileId="project/second.md" />)

    expect(getExplorerButton('first.md')).toHaveAttribute('data-rct-item-focus', 'true')
    expect(getExplorerButton('second.md')).toHaveAttribute('data-rct-item-focus', 'false')
  })

  it('routes the native inline-rename callback to the Explorer workspace adapter', async () => {
    const onRenameItem = vi.fn(async (node: TreeNode, name: string) => ({
      ...node,
      id: `project/${name}`,
      name,
    }))

    render(<ExplorerPanel {...explorerProps} activeFileId={null} onRenameItem={onRenameItem} />)

    const file = getExplorerButton('first.md')
    fireEvent.click(file)
    fireEvent.keyDown(file, { key: 'F2' })
    fireEvent.keyUp(file, { key: 'F2' })

    const renameInput = await screen.findByRole('textbox', { name: 'Rename item' })
    fireEvent.change(renameInput, { target: { value: 'renamed' } })
    fireEvent.submit(renameInput.closest('form')!)

    await waitFor(() => {
      expect(onRenameItem).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'project/first.md' }),
        'renamed.md',
      )
    })
  })

  it('keeps an expanded folder and its descendants open after native inline rename', async () => {
    const tree: DirectoryNode = {
      id: 'project',
      name: 'project',
      kind: 'directory',
      children: [{
        id: 'project/drafts',
        name: 'drafts',
        kind: 'directory',
        children: [{
          id: 'project/drafts/chapters',
          name: 'chapters',
          kind: 'directory',
          children: [],
        }],
      }],
    }
    saveOpenFolders('project', ['project', 'project/drafts', 'project/drafts/chapters'])
    const onRenameItem = vi.fn(async (node: TreeNode, name: string) => ({
      ...node,
      id: `project/${name}`,
      name,
    }))

    render(<ExplorerPanel {...explorerProps} tree={tree} activeFileId={null} onRenameItem={onRenameItem} />)

    const folder = getExplorerButton('drafts')
    fireEvent.focus(folder)
    fireEvent.keyDown(folder, { key: 'F2' })
    fireEvent.keyUp(folder, { key: 'F2' })
    const renameInput = await screen.findByRole('textbox', { name: 'Rename item' })
    fireEvent.change(renameInput, { target: { value: 'ideas' } })
    fireEvent.submit(renameInput.closest('form')!)

    await waitFor(() => {
      expect(loadOpenFolders('project')).toEqual([
        'project',
        'project/ideas',
        'project/ideas/chapters',
      ])
    })
  })

  it('routes native React Complex Tree drag-and-drop through the Explorer workspace adapter', async () => {
    vi.useFakeTimers()
    const tree: DirectoryNode = {
      id: 'project',
      name: 'project',
      kind: 'directory',
      children: [
        { id: 'project/file.md', name: 'file.md', kind: 'file' },
        { id: 'project/archive', name: 'archive', kind: 'directory', children: [] },
      ],
    }
    const onMoveItem = vi.fn(async (node: TreeNode, targetParentId: string) => ({
      ...node,
      id: `${targetParentId}/${node.name}`,
    }))

    render(<ExplorerPanel {...explorerProps} tree={tree} activeFileId={null} onMoveItem={onMoveItem} />)

    const file = getExplorerButton('file.md')
    act(() => {
      fireEvent.focus(file)
      fireEvent.click(file)
    })
    act(() => {
      fireEvent.keyDown(file, { key: 'Control', code: 'ControlLeft', ctrlKey: true })
      fireEvent.keyDown(file, { key: 'Shift', code: 'ShiftLeft', ctrlKey: true, shiftKey: true })
      fireEvent.keyDown(file, { key: 'd', code: 'KeyD', ctrlKey: true, shiftKey: true })
      fireEvent.keyUp(file, { key: 'd', code: 'KeyD', ctrlKey: true, shiftKey: true })
      fireEvent.keyUp(file, { key: 'Shift', code: 'ShiftLeft', ctrlKey: true })
      fireEvent.keyUp(file, { key: 'Control', code: 'ControlLeft' })
    })
    act(() => {
      vi.runAllTimers()
    })
    await act(async () => {
      await Promise.resolve()
    })
    act(() => {
      fireEvent.keyDown(file, { key: 'ArrowDown', code: 'ArrowDown' })
    })
    await act(async () => {
      await Promise.resolve()
    })
    act(() => {
      fireEvent.keyDown(file, { key: 'Enter', code: 'Enter' })
      fireEvent.keyUp(file, { key: 'Enter', code: 'Enter' })
      vi.runAllTimers()
    })

    expect(onMoveItem).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'project/file.md' }),
      'project/archive',
    )
  })

  it('keeps an active Document draggable when it has multiple Explorer views', () => {
    const tree: DirectoryNode = {
      id: 'project',
      name: 'project',
      kind: 'directory',
      children: [
        { id: 'project/file.md', name: 'file.md', kind: 'file', documentId: 'document:shared' },
        { id: 'project/duplicate.md', name: 'duplicate.md', kind: 'file', documentId: 'document:shared' },
        { id: 'project/archive', name: 'archive', kind: 'directory', children: [] },
      ],
    }
    render(
      <ExplorerPanel
        {...explorerProps}
        tree={tree}
        activeFileId="document:shared"
      />,
    )

    const file = getExplorerButton('file.md')
    expect(file).toHaveAttribute('draggable', 'true')
    expect(file.closest('.rct-tree-item-title-container')).toHaveClass(
      'rct-tree-item-title-container-active',
    )
  })
})
