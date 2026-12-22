import type { FeedbackEntry, FeedbackFile } from './types'

export const PROJECT_FEEDBACK_FILE_PATH = '.ai-writing-ide-feedback.json'

export const EMPTY_FEEDBACK_FILE: FeedbackFile = {
  version: 1,
  entries: [],
}

const createFeedbackId = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }

  return `feedback-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

const normalizeVoterBrowserIds = (voterBrowserIds: string[]) => [...new Set(voterBrowserIds)]

const getVoteCount = (entry: FeedbackEntry) => normalizeVoterBrowserIds(entry.voterBrowserIds).length

export const sortFeedbackEntries = (entries: FeedbackEntry[]) =>
  [...entries].sort((left, right) => {
    const voteDelta = getVoteCount(right) - getVoteCount(left)
    if (voteDelta !== 0) {
      return voteDelta
    }

    const createdAtDelta = right.createdAt.localeCompare(left.createdAt)
    if (createdAtDelta !== 0) {
      return createdAtDelta
    }

    return left.id.localeCompare(right.id)
  })

export const createFeedbackEntry = ({
  description,
  authorBrowserId,
  now = new Date().toISOString(),
  createId = createFeedbackId,
}: {
  description: string
  authorBrowserId: string
  now?: string
  createId?: () => string
}): FeedbackEntry => ({
  id: createId(),
  description: description.trim(),
  createdAt: now,
  updatedAt: now,
  authorBrowserId,
  voterBrowserIds: [authorBrowserId],
})

export const parseProjectFeedbackFile = (value: unknown): FeedbackFile => {
  const parsed = value as Partial<FeedbackFile> | null | undefined
  const entries = Array.isArray(parsed?.entries) ? parsed.entries : []

  return {
    version: 1,
    entries: sortFeedbackEntries(
      entries.flatMap((entry) => {
        if (
          !entry
          || typeof entry.id !== 'string'
          || typeof entry.description !== 'string'
          || typeof entry.createdAt !== 'string'
          || typeof entry.updatedAt !== 'string'
          || typeof entry.authorBrowserId !== 'string'
          || !Array.isArray(entry.voterBrowserIds)
        ) {
          return []
        }

        return [{
          id: entry.id,
          description: entry.description,
          createdAt: entry.createdAt,
          updatedAt: entry.updatedAt,
          authorBrowserId: entry.authorBrowserId,
          voterBrowserIds: normalizeVoterBrowserIds(
            entry.voterBrowserIds.filter((candidate): candidate is string => typeof candidate === 'string'),
          ),
        }]
      }),
    ),
  }
}

export const parseProjectFeedbackJson = (raw: string): FeedbackFile =>
  parseProjectFeedbackFile(JSON.parse(raw) as unknown)

export const buildProjectFeedbackFile = (entries: FeedbackEntry[]): FeedbackFile => ({
  version: 1,
  entries: sortFeedbackEntries(
    entries.map((entry) => ({
      ...entry,
      voterBrowserIds: normalizeVoterBrowserIds(entry.voterBrowserIds),
    })),
  ),
})

export const serializeProjectFeedbackFile = (entries: FeedbackEntry[]) =>
  `${JSON.stringify(buildProjectFeedbackFile(entries), null, 2)}\n`

export const toggleFeedbackEntryUpvote = ({
  entries,
  entryId,
  browserId,
}: {
  entries: FeedbackEntry[]
  entryId: string
  browserId: string
}) => {
  let didToggle = false

  const nextEntries = entries.map((entry) => {
    if (entry.id !== entryId) {
      return entry
    }

    const voterBrowserIds = normalizeVoterBrowserIds(entry.voterBrowserIds)
    didToggle = true

    if (voterBrowserIds.includes(browserId)) {
      return {
        ...entry,
        voterBrowserIds: voterBrowserIds.filter((value) => value !== browserId),
      }
    }

    return {
      ...entry,
      voterBrowserIds: [...voterBrowserIds, browserId],
    }
  })

  return didToggle ? sortFeedbackEntries(nextEntries) : entries
}

export const isFeedbackEntryOwner = ({
  entry,
  browserId,
}: {
  entry: FeedbackEntry
  browserId: string
}) => entry.authorBrowserId === browserId

export const updateFeedbackEntryDescription = ({
  entries,
  entryId,
  browserId,
  description,
  now = new Date().toISOString(),
}: {
  entries: FeedbackEntry[]
  entryId: string
  browserId: string
  description: string
  now?: string
}) => {
  const nextDescription = description.trim()
  if (!nextDescription) {
    return entries
  }

  let didUpdate = false

  const nextEntries = entries.map((entry) => {
    if (entry.id !== entryId || !isFeedbackEntryOwner({ entry, browserId })) {
      return entry
    }

    if (entry.description === nextDescription) {
      return entry
    }

    didUpdate = true

    return {
      ...entry,
      description: nextDescription,
      updatedAt: now,
    }
  })

  return didUpdate ? nextEntries : entries
}

export const deleteFeedbackEntry = ({
  entries,
  entryId,
  browserId,
}: {
  entries: FeedbackEntry[]
  entryId: string
  browserId: string
}) => {
  const entry = entries.find((candidate) => candidate.id === entryId)
  if (!entry || !isFeedbackEntryOwner({ entry, browserId })) {
    return entries
  }

  return entries.filter((candidate) => candidate.id !== entryId)
}
