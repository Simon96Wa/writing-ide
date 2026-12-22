import { describe, expect, it, vi } from 'vitest'
import { createProjectFeedbackWorkflow } from './project-feedback-workflow'
import type { ProjectFeedbackStore } from './project-feedback-store'

const createDeferred = <Value,>() => {
  let resolve: (value: Value) => void = () => undefined
  let reject: (reason?: unknown) => void = () => undefined
  const promise = new Promise<Value>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })

  return { promise, resolve, reject }
}

const createStore = (overrides: Partial<ProjectFeedbackStore> = {}): ProjectFeedbackStore => ({
  load: vi.fn(async () => ({
    version: 1 as const,
    entries: [{
      id: 'feedback-1',
      description: 'Shared feedback',
      createdAt: '2026-09-12T10:00:00.000Z',
      updatedAt: '2026-09-12T10:00:00.000Z',
      authorBrowserId: 'browser-2',
      voterBrowserIds: ['browser-2'],
    }],
  })),
  save: vi.fn(async (entries) => ({ version: 1 as const, entries })),
  ...overrides,
})

describe('Project Feedback workflow', () => {
  it('loads the server-scoped board and exposes its ready state', async () => {
    const store = createStore()
    const workflow = createProjectFeedbackWorkflow({
      store,
      browserId: 'browser-1',
      getAvailability: () => ({ isAvailable: true, unavailableMessage: null }),
    })

    await workflow.load()

    expect(store.load).toHaveBeenCalledOnce()
    expect(workflow.getState()).toEqual({
      status: 'ready',
      errorMessage: null,
      mutationErrorMessage: null,
      pendingMutationCount: 0,
      file: {
        version: 1,
        entries: [{
          id: 'feedback-1',
          description: 'Shared feedback',
          createdAt: '2026-09-12T10:00:00.000Z',
          updatedAt: '2026-09-12T10:00:00.000Z',
          authorBrowserId: 'browser-2',
          voterBrowserIds: ['browser-2'],
        }],
      },
    })
  })

  it('exposes an empty error state when loading the server-scoped board fails', async () => {
    const store = createStore({ load: vi.fn(async () => { throw new Error('server unavailable') }) })
    const workflow = createProjectFeedbackWorkflow({
      store,
      browserId: 'browser-1',
      getAvailability: () => ({ isAvailable: true, unavailableMessage: null }),
    })

    await workflow.load()

    expect(workflow.getState()).toEqual({
      status: 'error',
      errorMessage: 'Could not load project feedback.',
      mutationErrorMessage: null,
      pendingMutationCount: 0,
      file: { version: 1, entries: [] },
    })
  })

  it('merges a new entry into the latest server board before saving it', async () => {
    const store = createStore()
    const workflow = createProjectFeedbackWorkflow({
      store,
      browserId: 'browser-1',
      getAvailability: () => ({ isAvailable: true, unavailableMessage: null }),
    })

    await workflow.create({ description: '  Add export presets.  ' })

    expect(store.save).toHaveBeenCalledWith([
      expect.objectContaining({ id: 'feedback-1' }),
      expect.objectContaining({
        description: 'Add export presets.',
        authorBrowserId: 'browser-1',
        voterBrowserIds: ['browser-1'],
      }),
    ])
  })

  it('reports a failed create while retaining the latest server board', async () => {
    const store = createStore({ save: vi.fn(async () => { throw new Error('save failed') }) })
    const workflow = createProjectFeedbackWorkflow({
      store,
      browserId: 'browser-1',
      getAvailability: () => ({ isAvailable: true, unavailableMessage: null }),
    })

    await expect(workflow.create({ description: 'Add export presets.' }))
      .rejects.toThrow('Could not save project feedback.')

    expect(workflow.getState()).toEqual({
      status: 'ready',
      errorMessage: null,
      mutationErrorMessage: 'Could not save project feedback.',
      pendingMutationCount: 0,
      file: {
        version: 1,
        entries: [expect.objectContaining({ id: 'feedback-1' })],
      },
    })
  })

  it('merges an upvote into the latest board and exposes the saved result', async () => {
    const savedFile = {
      version: 1 as const,
      entries: [{
        id: 'feedback-1',
        description: 'Shared feedback',
        createdAt: '2026-09-12T10:00:00.000Z',
        updatedAt: '2026-09-12T10:00:00.000Z',
        authorBrowserId: 'browser-2',
        voterBrowserIds: ['browser-2', 'browser-1'],
      }],
    }
    const store = createStore({ save: vi.fn(async () => savedFile) })
    const workflow = createProjectFeedbackWorkflow({
      store,
      browserId: 'browser-1',
      getAvailability: () => ({ isAvailable: true, unavailableMessage: null }),
    })
    await workflow.load()

    await workflow.toggleUpvote('feedback-1')

    expect(store.save).toHaveBeenCalledWith([expect.objectContaining({
      id: 'feedback-1',
      voterBrowserIds: ['browser-2', 'browser-1'],
    })])
    expect(workflow.getState().file).toEqual(savedFile)
  })

  it('persists owned edits and deletions through the latest server board', async () => {
    const entry = {
      id: 'feedback-1',
      description: 'Shared feedback',
      createdAt: '2026-09-12T10:00:00.000Z',
      updatedAt: '2026-09-12T10:00:00.000Z',
      authorBrowserId: 'browser-1',
      voterBrowserIds: ['browser-1'],
    }
    const store = createStore({
      load: vi.fn(async () => ({ version: 1 as const, entries: [entry] })),
      save: vi.fn(async (entries) => ({ version: 1 as const, entries })),
    })
    const workflow = createProjectFeedbackWorkflow({
      store,
      browserId: 'browser-1',
      getAvailability: () => ({ isAvailable: true, unavailableMessage: null }),
    })
    await workflow.load()

    await workflow.update({ entryId: entry.id, description: 'Updated feedback' })
    await workflow.delete(entry.id)

    expect(store.save).toHaveBeenNthCalledWith(1, [expect.objectContaining({
      id: entry.id,
      description: 'Updated feedback',
    })])
    expect(store.save).toHaveBeenNthCalledWith(2, [])
  })

  it('reports a failed edit without replacing the current board', async () => {
    const entry = {
      id: 'feedback-1',
      description: 'Shared feedback',
      createdAt: '2026-09-12T10:00:00.000Z',
      updatedAt: '2026-09-12T10:00:00.000Z',
      authorBrowserId: 'browser-1',
      voterBrowserIds: ['browser-1'],
    }
    const store = createStore({
      load: vi.fn(async () => ({ version: 1 as const, entries: [entry] })),
      save: vi.fn(async () => { throw new Error('save failed') }),
    })
    const workflow = createProjectFeedbackWorkflow({
      store,
      browserId: 'browser-1',
      getAvailability: () => ({ isAvailable: true, unavailableMessage: null }),
    })
    await workflow.load()

    await expect(workflow.update({ entryId: entry.id, description: 'Updated feedback' }))
      .rejects.toThrow('Could not save project feedback.')

    expect(workflow.getState().file.entries).toEqual([entry])
  })

  it('reports a failed delete without removing the current entry', async () => {
    const entry = {
      id: 'feedback-1',
      description: 'Shared feedback',
      createdAt: '2026-09-12T10:00:00.000Z',
      updatedAt: '2026-09-12T10:00:00.000Z',
      authorBrowserId: 'browser-1',
      voterBrowserIds: ['browser-1'],
    }
    const store = createStore({
      load: vi.fn(async () => ({ version: 1 as const, entries: [entry] })),
      save: vi.fn(async () => { throw new Error('save failed') }),
    })
    const workflow = createProjectFeedbackWorkflow({
      store,
      browserId: 'browser-1',
      getAvailability: () => ({ isAvailable: true, unavailableMessage: null }),
    })
    await workflow.load()

    await expect(workflow.delete(entry.id)).rejects.toThrow('Could not save project feedback.')

    expect(workflow.getState().file.entries).toEqual([entry])
  })

  it('rolls an optimistic upvote back when saving fails', async () => {
    const store = createStore({ save: vi.fn(async () => { throw new Error('save failed') }) })
    const workflow = createProjectFeedbackWorkflow({
      store,
      browserId: 'browser-1',
      getAvailability: () => ({ isAvailable: true, unavailableMessage: null }),
    })
    await workflow.load()

    await expect(workflow.toggleUpvote('feedback-1')).rejects.toThrow('Could not save project feedback.')

    expect(workflow.getState().file.entries[0]?.voterBrowserIds).toEqual(['browser-2'])
  })

  it('serializes create, vote, edit, and delete mutations against the latest settled board', async () => {
    const entry = {
      id: 'feedback-1',
      description: 'Shared feedback',
      createdAt: '2026-09-12T10:00:00.000Z',
      updatedAt: '2026-09-12T10:00:00.000Z',
      authorBrowserId: 'browser-1',
      voterBrowserIds: ['browser-1'],
    }
    let board = { version: 1 as const, entries: [entry] }
    const store = createStore({
      load: vi.fn(async () => board),
      save: vi.fn(async (entries) => {
        board = { version: 1, entries }
        return board
      }),
    })
    const workflow = createProjectFeedbackWorkflow({
      store,
      browserId: 'browser-1',
      getAvailability: () => ({ isAvailable: true, unavailableMessage: null }),
    })
    await workflow.load()

    const create = workflow.create({ description: 'Add export presets.' })
    const vote = workflow.toggleUpvote(entry.id)
    const edit = workflow.update({ entryId: entry.id, description: 'Updated feedback' })
    const remove = workflow.delete(entry.id)

    expect(workflow.getState()).toMatchObject({
      pendingMutationCount: 4,
      file: { entries: [expect.objectContaining({ description: 'Add export presets.' })] },
    })

    await Promise.all([create, vote, edit, remove])

    expect(store.save).toHaveBeenNthCalledWith(1, expect.arrayContaining([
      expect.objectContaining({ description: 'Shared feedback' }),
      expect.objectContaining({ description: 'Add export presets.' }),
    ]))
    expect(store.save).toHaveBeenNthCalledWith(2, expect.arrayContaining([
      expect.objectContaining({ voterBrowserIds: [] }),
      expect.objectContaining({ description: 'Add export presets.' }),
    ]))
    expect(store.save).toHaveBeenNthCalledWith(3, expect.arrayContaining([
      expect.objectContaining({ description: 'Updated feedback' }),
      expect.objectContaining({ description: 'Add export presets.' }),
    ]))
    expect(store.save).toHaveBeenNthCalledWith(4, [expect.objectContaining({ description: 'Add export presets.' })])
    expect(workflow.getState()).toMatchObject({
      pendingMutationCount: 0,
      file: { entries: [expect.objectContaining({ description: 'Add export presets.' })] },
    })
  })

  it('does not roll a later optimistic mutation back when an earlier save fails', async () => {
    const firstSaveStarted = createDeferred<void>()
    const firstSave = createDeferred<never>()
    const initialBoard = {
      version: 1 as const,
      entries: [{
        id: 'feedback-1',
        description: 'Shared feedback',
        createdAt: '2026-09-12T10:00:00.000Z',
        updatedAt: '2026-09-12T10:00:00.000Z',
        authorBrowserId: 'browser-2',
        voterBrowserIds: ['browser-2'],
      }],
    }
    let saveCount = 0
    const store = createStore({
      load: vi.fn(async () => initialBoard),
      save: vi.fn(async (entries) => {
        saveCount += 1
        if (saveCount === 1) {
          firstSaveStarted.resolve()
          return firstSave.promise
        }
        return { version: 1 as const, entries }
      }),
    })
    const workflow = createProjectFeedbackWorkflow({
      store,
      browserId: 'browser-1',
      getAvailability: () => ({ isAvailable: true, unavailableMessage: null }),
    })
    await workflow.load()

    const firstVote = workflow.toggleUpvote('feedback-1')
    await firstSaveStarted.promise
    const secondVote = workflow.toggleUpvote('feedback-1')

    expect(workflow.getState()).toMatchObject({
      pendingMutationCount: 2,
      file: { entries: [expect.objectContaining({ voterBrowserIds: ['browser-2'] })] },
    })

    firstSave.reject(new Error('save failed'))

    await expect(firstVote).rejects.toThrow('Could not save project feedback.')
    await secondVote

    expect(store.save).toHaveBeenNthCalledWith(2, [expect.objectContaining({
      voterBrowserIds: ['browser-2', 'browser-1'],
    })])
    expect(workflow.getState()).toMatchObject({
      mutationErrorMessage: 'Could not save project feedback.',
      pendingMutationCount: 0,
      file: { entries: [expect.objectContaining({ voterBrowserIds: ['browser-2', 'browser-1'] })] },
    })
  })

  it('does not request the server while feedback is unavailable', async () => {
    const store = createStore()
    const workflow = createProjectFeedbackWorkflow({
      store,
      browserId: 'browser-1',
      getAvailability: () => ({ isAvailable: false, unavailableMessage: 'You are offline.' }),
    })

    await expect(workflow.create({ description: 'Offline feedback' })).rejects.toThrow('You are offline.')

    expect(store.load).not.toHaveBeenCalled()
    expect(store.save).not.toHaveBeenCalled()
  })
})
