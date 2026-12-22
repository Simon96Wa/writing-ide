import { describe, expect, it } from 'vitest'
import type { DirectoryNode, FileNode } from '../types/file-system'
import {
  addDirectoryToExplorerWorkingSet,
  addFileEntryToExplorerWorkingSet,
  createExplorerWorkingSet,
  deriveExplorerTree,
  refreshExplorerWorkingSet,
  removeExplorerEntry,
  replaceDirectoryInExplorerWorkingSet,
} from './explorer-working-set'

const directory = (id: string, name = id): DirectoryNode => ({
  id,
  name,
  kind: 'directory',
  children: [],
})

const file = (id: string, name = id): FileNode => ({ id, name, kind: 'file' })

describe('Explorer working set', () => {
  it('derives Files above Directories from restored entries', () => {
    const tree = deriveExplorerTree(createExplorerWorkingSet({
      directories: [directory('drafts', 'Drafts')],
      fileEntries: [file('notes.md', 'Notes.md')],
    }))

    expect(tree?.kind).toBe('directory')
    if (!tree || tree.kind !== 'directory') throw new Error('Expected Explorer root')
    expect(tree.children.map((section) => section.name)).toEqual(['Files', 'Directories'])
    expect(tree.children[0]?.kind === 'directory' && tree.children[0].children.map((entry) => entry.id)).toEqual(['notes.md'])
    expect(tree.children[1]?.kind === 'directory' && tree.children[1].children.map((entry) => entry.id)).toEqual(['drafts'])
  })

  it('replaces one refreshed Directory without losing independent File Entries', () => {
    const workingSet = createExplorerWorkingSet({
      directories: [directory('drafts')],
      fileEntries: [file('notes.md')],
    })

    expect(replaceDirectoryInExplorerWorkingSet(workingSet, directory('drafts', 'Updated drafts'))).toEqual({
      directories: [directory('drafts', 'Updated drafts')],
      fileEntries: [file('notes.md')],
    })
  })

  it('adds and removes independently openable Explorer Entries', () => {
    const withDirectory = addDirectoryToExplorerWorkingSet(
      createExplorerWorkingSet({ fileEntries: [file('notes.md')] }),
      directory('drafts'),
    )

    expect(removeExplorerEntry(withDirectory, 'drafts')).toEqual({
      directories: [],
      fileEntries: [file('notes.md')],
    })
  })

  it('adds a File Entry without replacing an open Directory', () => {
    expect(addFileEntryToExplorerWorkingSet(
      createExplorerWorkingSet({ directories: [directory('drafts')] }),
      file('notes.md'),
    )).toEqual({
      directories: [directory('drafts')],
      fileEntries: [file('notes.md')],
    })
  })

  it('refreshes all entry collections together and leaves unavailable entries pruned', () => {
    const refreshed = refreshExplorerWorkingSet(
      createExplorerWorkingSet({
        directories: [directory('stale')],
        fileEntries: [file('stale.md')],
      }),
      { directories: [directory('current')], fileEntries: [file('current.md')] },
    )

    expect(refreshed).toEqual({
      directories: [directory('current')],
      fileEntries: [file('current.md')],
    })
  })
})
