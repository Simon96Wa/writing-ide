import {
  createFeedbackEntry,
  deleteFeedbackEntry,
  EMPTY_FEEDBACK_FILE,
  isFeedbackEntryOwner,
  toggleFeedbackEntryUpvote,
  updateFeedbackEntryDescription,
} from './project-feedback'
import type { ProjectFeedbackStore } from './project-feedback-store'
import type { FeedbackEntry, FeedbackFile } from './types'

export type ProjectFeedbackAvailability = {
  isAvailable: boolean
  unavailableMessage: string | null
}

export type ProjectFeedbackWorkflowState = {
  status: 'idle' | 'loading' | 'ready' | 'error'
  errorMessage: string | null
  mutationErrorMessage: string | null
  pendingMutationCount: number
  file: FeedbackFile
}

export type ProjectFeedbackWorkflow = {
  getState: () => ProjectFeedbackWorkflowState
  subscribe: (listener: () => void) => () => void
  load: () => Promise<void>
  cancelLoad: () => void
  create: (values: { description: string }) => Promise<void>
  toggleUpvote: (entryId: string) => Promise<void>
  update: (values: { entryId: string; description: string }) => Promise<void>
  delete: (entryId: string) => Promise<void>
}

const unavailableError = (availability: ProjectFeedbackAvailability) =>
  new Error(availability.unavailableMessage ?? 'Project feedback is unavailable.')

export const createProjectFeedbackWorkflow = ({
  store,
  browserId,
  getAvailability,
}: {
  store: ProjectFeedbackStore
  browserId: string
  getAvailability: () => ProjectFeedbackAvailability
}): ProjectFeedbackWorkflow => {
  let state: ProjectFeedbackWorkflowState = {
    status: 'idle',
    errorMessage: null,
    mutationErrorMessage: null,
    pendingMutationCount: 0,
    file: EMPTY_FEEDBACK_FILE,
  }
  const listeners = new Set<() => void>()
  let loadGeneration = 0
  let confirmedFile = EMPTY_FEEDBACK_FILE
  let pendingMutations: Array<(entries: FeedbackEntry[]) => FeedbackEntry[]> = []
  let mutationQueue = Promise.resolve()

  const setState = (nextState: ProjectFeedbackWorkflowState) => {
    state = nextState
    listeners.forEach((listener) => listener())
  }

  const ensureAvailable = () => {
    const availability = getAvailability()
    if (!availability.isAvailable) {
      throw unavailableError(availability)
    }
  }

  const optimisticFile = (): FeedbackFile => ({
    ...confirmedFile,
    entries: pendingMutations.reduce(
      (entries, applyMutation) => applyMutation(entries),
      confirmedFile.entries,
    ),
  })

  const publishMutationState = ({ mutationErrorMessage = state.mutationErrorMessage }: {
    mutationErrorMessage?: string | null
  } = {}) => {
    setState({
      status: 'ready',
      errorMessage: null,
      mutationErrorMessage,
      pendingMutationCount: pendingMutations.length,
      file: optimisticFile(),
    })
  }

  const queueMutation = (applyMutation: (entries: FeedbackEntry[]) => FeedbackEntry[]) => {
    ensureAvailable()
    loadGeneration += 1
    pendingMutations = [...pendingMutations, applyMutation]
    publishMutationState({ mutationErrorMessage: null })

    const mutation = mutationQueue.then(async () => {
      ensureAvailable()
      const latestFile = await store.load()
      confirmedFile = latestFile
      const nextEntries = applyMutation(latestFile.entries)
      const savedFile = nextEntries === latestFile.entries
        ? latestFile
        : await store.save(nextEntries)
      confirmedFile = savedFile
      pendingMutations = pendingMutations.filter((candidate) => candidate !== applyMutation)
      publishMutationState()
    })

    mutationQueue = mutation.catch(() => undefined)

    return mutation.catch((error: unknown) => {
      pendingMutations = pendingMutations.filter((candidate) => candidate !== applyMutation)
      const message = error instanceof Error && error.message !== 'Could not save project feedback.'
        && !getAvailability().isAvailable
        ? error.message
        : 'Could not save project feedback.'
      publishMutationState({ mutationErrorMessage: message })
      throw new Error(message)
    })
  }

  return {
    getState: () => state,

    subscribe: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },

    load: async () => {
      if (!getAvailability().isAvailable) {
        return
      }

      const generation = ++loadGeneration
      setState({ ...state, status: 'loading', errorMessage: null, mutationErrorMessage: null })

      try {
        const file = await store.load()
        if (generation !== loadGeneration) {
          return
        }
        confirmedFile = file
        setState({
          status: 'ready',
          errorMessage: null,
          mutationErrorMessage: null,
          pendingMutationCount: pendingMutations.length,
          file: optimisticFile(),
        })
      } catch {
        if (generation !== loadGeneration) {
          return
        }
        confirmedFile = EMPTY_FEEDBACK_FILE
        setState({
          status: 'error',
          errorMessage: 'Could not load project feedback.',
          mutationErrorMessage: null,
          pendingMutationCount: pendingMutations.length,
          file: optimisticFile(),
        })
      }
    },

    cancelLoad: () => {
      loadGeneration += 1
    },

    create: async ({ description }) => {
      ensureAvailable()
      const entry = createFeedbackEntry({ description, authorBrowserId: browserId })
      await queueMutation((entries) => [...entries, entry])
    },

    toggleUpvote: async (entryId) => {
      ensureAvailable()
      const previousState = state
      const nextEntries = toggleFeedbackEntryUpvote({
        entries: previousState.file.entries,
        entryId,
        browserId,
      })

      if (nextEntries === previousState.file.entries) {
        return
      }

      await queueMutation((entries) => toggleFeedbackEntryUpvote({ entries, entryId, browserId }))
    },

    update: async ({ entryId, description }) => {
      ensureAvailable()
      const updatedAt = new Date().toISOString()
      const applyMutation = (entries: FeedbackEntry[]) => updateFeedbackEntryDescription({
        entries,
        entryId,
        browserId,
        description,
        now: updatedAt,
      })
      const nextEntries = applyMutation(state.file.entries)

      if (nextEntries === state.file.entries) {
        const entry = state.file.entries.find((candidate) => candidate.id === entryId)
        if (entry && !isFeedbackEntryOwner({ entry, browserId })) {
          throw new Error('Only the feedback author can edit this entry.')
        }
        return
      }

      await queueMutation(applyMutation)
    },

    delete: async (entryId) => {
      ensureAvailable()
      const nextEntries = deleteFeedbackEntry({ entries: state.file.entries, entryId, browserId })

      if (nextEntries === state.file.entries) {
        const entry = state.file.entries.find((candidate) => candidate.id === entryId)
        if (entry && !isFeedbackEntryOwner({ entry, browserId })) {
          throw new Error('Only the feedback author can delete this entry.')
        }
        return
      }

      await queueMutation((entries) => deleteFeedbackEntry({ entries, entryId, browserId }))
    },
  }
}
