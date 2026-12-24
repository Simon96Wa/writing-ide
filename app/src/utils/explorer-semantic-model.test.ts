import { describe, expect, it } from 'vitest'
import type { DirectoryNode } from '../types/file-system'
import {
  buildExplorerTreeData,
  buildFilenameWithOriginalExtension,
  createExplorerTreeDataWithPlaceholder,
  isExplorerCreateEligible,
  isExplorerFavoriteEligible,
  isExplorerMutationEligible,
  isCreateTargetInsideDirectory,
  isExplorerMoveEligible,
  migrateExpandedExplorerItemPaths,
  resolveCreateTargetParentId,
  validateExplorerItemName,
  validateExplorerMoveNameAvailable,
  validateSiblingNameAvailable,
} from './explorer-semantic-model'

const project: DirectoryNode = {
  id: 'project',
  name: 'project',
  kind: 'directory',
  children: [
    {
      id: 'project/drafts',
      name: 'drafts',
      kind: 'directory',
      children: [{ id: 'project/drafts/outline.md', name: 'outline.md', kind: 'file' }],
    },
    { id: 'project/readme.md', name: 'readme.md', kind: 'file' },
    { id: 'project/archive', name: 'archive', kind: 'directory', children: [] },
  ],
}

describe('Explorer semantic model', () => {
  it('resolves new item targets from the selected folder or file parent', () => {
    expect(resolveCreateTargetParentId(project, 'project/drafts')).toBe('project/drafts')
    expect(resolveCreateTargetParentId(project, 'project/drafts/outline.md')).toBe('project/drafts')
    expect(resolveCreateTargetParentId(project, null)).toBe('project')
  })

  it('preserves a file extension and prevents rename collisions among siblings', () => {
    expect(buildFilenameWithOriginalExtension('outline.md', 'chapter')).toBe('chapter.md')
    expect(buildFilenameWithOriginalExtension('outline.md', 'chapter.md')).toBe('chapter.md')
    expect(validateSiblingNameAvailable(project, 'project/readme.md', 'archive')).toBe(
      'A file or folder named "archive" already exists.',
    )
    expect(validateSiblingNameAvailable(project, 'project/readme.md', 'chapter.md')).toBeNull()
  })

  it('rejects names the workspace cannot safely create or rename', () => {
    expect(validateExplorerItemName('  ')).toBe('Name cannot be empty.')
    expect(validateExplorerItemName('draft:one')).toBe('Name cannot contain ":".')
    expect(validateExplorerItemName('.draft')).toBe('Name cannot start with ".".')
  })

  it('allows moves only between eligible Explorer items', () => {
    expect(isExplorerMoveEligible({
      tree: project,
      sourceId: 'project/readme.md',
      targetParentId: 'project/archive',
      directoryEntryIds: new Set(['project']),
      canMove: true,
    })).toBe(true)

    expect(isExplorerMoveEligible({
      tree: project,
      sourceId: 'project/drafts',
      targetParentId: 'project/drafts/outline.md',
      directoryEntryIds: new Set(),
      canMove: true,
    })).toBe(false)

    expect(isExplorerMoveEligible({
      tree: project,
      sourceId: 'project/readme.md',
      targetParentId: 'project/archive',
      directoryEntryIds: new Set(),
      canMove: false,
    })).toBe(false)

    expect(isExplorerMoveEligible({
      tree: project,
      sourceId: 'project/readme.md',
      targetParentId: 'project/archive',
      directoryEntryIds: new Set(),
      fileEntryIds: new Set(['project/readme.md']),
      canMove: true,
    })).toBe(false)
  })

  it('rejects a move that would collide with a sibling in the destination folder', () => {
    const projectWithConflict: DirectoryNode = {
      ...project,
      children: project.children.map((child) => child.id === 'project/archive'
        ? {
            ...child,
            children: [{
              id: 'project/archive/readme.md',
              name: 'readme.md',
              kind: 'file' as const,
            }],
          }
        : child),
    }

    expect(validateExplorerMoveNameAvailable(
      projectWithConflict,
      'project/readme.md',
      'project/archive',
    )).toBe('A file or folder named "readme.md" already exists.')
    expect(validateExplorerMoveNameAvailable(
      project,
      'project/readme.md',
      'project/archive',
    )).toBeNull()
  })

  it('migrates expanded folder paths without changing unrelated path prefixes', () => {
    expect(migrateExpandedExplorerItemPaths(
      [
        'project',
        'project/drafts',
        'project/drafts/chapters',
        'project/drafts-old',
      ],
      'project/drafts',
      'project/ideas',
    )).toEqual([
      'project',
      'project/ideas',
      'project/ideas/chapters',
      'project/drafts-old',
    ])
  })

  it('limits creation to opened Directory entries rather than File entries', () => {
    expect(isCreateTargetInsideDirectory(project, 'project/drafts', new Set(['project']))).toBe(true)
    expect(isCreateTargetInsideDirectory(project, 'project/readme.md', new Set(['project']))).toBe(true)
    expect(isCreateTargetInsideDirectory(project, 'project', new Set())).toBe(false)
  })

  it('builds renderer-independent rows and adds a create placeholder to its target folder', () => {
    const treeData = createExplorerTreeDataWithPlaceholder(
      buildExplorerTreeData(project),
      { id: '__explorer-create__:file:project/drafts', kind: 'file', parentId: 'project/drafts' },
    )

    expect(treeData.items['project/drafts']).toMatchObject({
      children: ['__explorer-create__:file:project/drafts', 'project/drafts/outline.md'],
      isFolder: true,
    })
    expect(treeData.items['__explorer-create__:file:project/drafts']).toMatchObject({
      data: { id: '__explorer-create__:file:project/drafts', name: '', kind: 'file' },
      isFolder: false,
      canRename: true,
      canMove: false,
    })
  })

  it('allows mutations only for writable items inside an opened Directory', () => {
    const directoryEntryIds = new Set(['project'])

    expect(isExplorerCreateEligible({
      tree: project,
      targetParentId: 'project/drafts',
      directoryEntryIds,
      canCreate: true,
    })).toBe(true)
    expect(isExplorerCreateEligible({
      tree: project,
      targetParentId: 'project/readme.md',
      directoryEntryIds,
      canCreate: true,
    })).toBe(false)
    expect(isExplorerMutationEligible({
      tree: project,
      itemId: 'project/readme.md',
      directoryEntryIds,
      canMutate: true,
    })).toBe(true)
    expect(isExplorerMutationEligible({
      tree: project,
      itemId: 'project',
      directoryEntryIds,
      canMutate: true,
    })).toBe(false)
    expect(isExplorerMutationEligible({
      tree: project,
      itemId: 'project/drafts',
      directoryEntryIds,
      canMutate: false,
    })).toBe(false)
    expect(isExplorerMutationEligible({
      tree: project,
      itemId: 'project/readme.md',
      directoryEntryIds: new Set(),
      fileEntryIds: new Set(['project/readme.md']),
      canMutate: true,
    })).toBe(false)
  })

  it('limits Favorites to supported files, never folders, placeholders, or sample entries', () => {
    expect(isExplorerFavoriteEligible({
      name: 'readme.md',
      isFolder: false,
      canFavorite: true,
    })).toBe(true)
    expect(isExplorerFavoriteEligible({
      name: 'reference.pdf',
      isFolder: false,
      canFavorite: true,
    })).toBe(true)
    expect(isExplorerFavoriteEligible({ name: 'image.png', isFolder: false, canFavorite: true })).toBe(false)
    expect(isExplorerFavoriteEligible({
      name: 'drafts',
      isFolder: true,
      canFavorite: true,
    })).toBe(false)
    expect(isExplorerFavoriteEligible({
      name: 'draft.md',
      isFolder: false,
      isPlaceholder: true,
      canFavorite: true,
    })).toBe(false)
    expect(isExplorerFavoriteEligible({
      name: 'draft.md',
      isFolder: false,
      canFavorite: false,
    })).toBe(false)
  })
})
