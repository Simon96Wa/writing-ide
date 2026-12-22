import { describe, expect, it } from 'vitest'
import { createExplorerCheckedTreeState } from './explorer-checked-tree-state'
import type { ExplorerTreeItem } from './explorer-semantic-model'

const PLACEHOLDER_ID = '__explorer-create__:file:project/src'

const createItems = (): Record<string, ExplorerTreeItem> => ({
  project: {
    id: 'project',
    isFolder: true,
    children: ['project/src', 'project/README.md'],
    data: { id: 'project', name: 'project', kind: 'directory' },
  },
  'project/src': {
    id: 'project/src',
    isFolder: true,
    children: ['project/src/index.md', PLACEHOLDER_ID],
    data: { id: 'project/src', name: 'src', kind: 'directory' },
  },
  'project/src/index.md': {
    id: 'project/src/index.md',
    isFolder: false,
    data: { id: 'project/src/index.md', name: 'index.md', kind: 'file' },
  },
  'project/README.md': {
    id: 'project/README.md',
    isFolder: false,
    data: { id: 'project/README.md', name: 'README.md', kind: 'file' },
  },
  [PLACEHOLDER_ID]: {
    id: PLACEHOLDER_ID,
    isFolder: false,
    data: { id: PLACEHOLDER_ID, name: '', kind: 'file' },
  },
})

describe('createExplorerCheckedTreeState', () => {
  it('returns only the toggled folder\'s persisted file descendants', () => {
    const checkedTreeState = createExplorerCheckedTreeState({
      items: createItems(),
      checkedItems: new Set(),
    })

    expect(checkedTreeState.getToggleTargetIds('project/src')).toEqual(['project/src/index.md'])
  })

  it('derives partial folder state recursively from checked descendants', () => {
    const checkedTreeState = createExplorerCheckedTreeState({
      items: createItems(),
      checkedItems: new Set(['project/src/index.md']),
    })

    expect(checkedTreeState.getItemState('project')).toMatchObject({
      isChecked: false,
      isIndeterminate: true,
      showCheckbox: true,
    })
  })

  it('marks a folder checked when every descendant file is checked without storing its folder id', () => {
    const checkedTreeState = createExplorerCheckedTreeState({
      items: createItems(),
      checkedItems: new Set(['project/src/index.md']),
    })

    expect(checkedTreeState.getItemState('project/src')).toMatchObject({
      isChecked: true,
      isIndeterminate: false,
    })
    expect(checkedTreeState.getToggleTargetIds('project')).toEqual([
      'project/README.md',
      'project/src/index.md',
    ])
  })

  it('does not let an empty folder block its parent from being checked or unchecked', () => {
    const items = createItems()
    items['project/empty'] = {
      id: 'project/empty',
      isFolder: true,
      children: [],
      data: { id: 'project/empty', name: 'empty', kind: 'directory' },
    }
    items.project.children = ['project/src', 'project/empty', 'project/README.md']
    const checkedTreeState = createExplorerCheckedTreeState({
      items,
      checkedItems: new Set(['project/src/index.md', 'project/README.md']),
    })

    expect(checkedTreeState.getItemState('project')).toMatchObject({
      isChecked: true,
      isIndeterminate: false,
    })
    expect(checkedTreeState.getToggleTargetIds('project')).toEqual([
      'project/README.md',
      'project/src/index.md',
    ])
  })

  it('keeps checked-file behavior independent from active-row presentation', () => {
    const checkedTreeState = createExplorerCheckedTreeState({
      items: createItems(),
      checkedItems: new Set(['project/README.md']),
    })

    expect(checkedTreeState.getItemState('project/README.md')).toEqual({
      isChecked: true,
      isIndeterminate: false,
      showCheckbox: true,
    })
    expect(checkedTreeState.getToggleTargetIds('project/README.md')).toEqual(['project/README.md'])
    expect(checkedTreeState.getItemState('project')).toMatchObject({
      isChecked: false,
      isIndeterminate: true,
    })
  })

  it('uses canonical Document identity for checked selection', () => {
    const items = createItems()
    items['project/README.md'] = {
      ...items['project/README.md'],
      data: {
        ...items['project/README.md'].data,
        documentId: 'document:readme',
      },
    }
    const checkedTreeState = createExplorerCheckedTreeState({
      items,
      checkedItems: new Set(['document:readme']),
    })

    expect(checkedTreeState.getItemState('project/README.md')).toMatchObject({
      isChecked: true,
    })
    expect(checkedTreeState.getToggleTargetIds('project/README.md')).toEqual(['document:readme'])
  })

  it('ignores placeholder items when deriving checked state', () => {
    const checkedTreeState = createExplorerCheckedTreeState({
      items: createItems(),
      checkedItems: new Set(['project/src', 'project/src/index.md']),
    })

    expect(checkedTreeState.getItemState('project/src')).toEqual({
      isChecked: true,
      isIndeterminate: false,
      showCheckbox: true,
    })
    expect(checkedTreeState.getItemState(PLACEHOLDER_ID)).toEqual({
      isChecked: false,
      isIndeterminate: false,
      showCheckbox: false,
    })
  })
})
