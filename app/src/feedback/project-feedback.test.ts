import { describe, expect, it } from 'vitest'
import {
  createFeedbackEntry,
  deleteFeedbackEntry,
  isFeedbackEntryOwner,
  sortFeedbackEntries,
  toggleFeedbackEntryUpvote,
  updateFeedbackEntryDescription,
} from './project-feedback'

describe('createFeedbackEntry', () => {
  it('creates a durable feedback entry with generated metadata', () => {
    const entry = createFeedbackEntry({
      description: '  Remember the last export preset.  ',
      authorBrowserId: 'browser-7',
      now: '2026-05-28T12:30:00.000Z',
      createId: () => 'feedback-7',
    })

    expect(entry).toEqual({
      id: 'feedback-7',
      description: 'Remember the last export preset.',
      createdAt: '2026-05-28T12:30:00.000Z',
      updatedAt: '2026-05-28T12:30:00.000Z',
      authorBrowserId: 'browser-7',
      voterBrowserIds: ['browser-7'],
    })
  })
})
describe('toggleFeedbackEntryUpvote', () => {
  it('adds a browser vote once and resorts the board', () => {
    const entries = [
      {
        id: 'feedback-older',
        description: 'Older item',
        createdAt: '2026-05-28T09:00:00.000Z',
        updatedAt: '2026-05-28T09:00:00.000Z',
        authorBrowserId: 'browser-1',
        voterBrowserIds: ['browser-2'],
      },
      {
        id: 'feedback-newer',
        description: 'Newer item',
        createdAt: '2026-05-28T10:00:00.000Z',
        updatedAt: '2026-05-28T10:00:00.000Z',
        authorBrowserId: 'browser-3',
        voterBrowserIds: [],
      },
    ]

    expect(
      toggleFeedbackEntryUpvote({
        entries,
        entryId: 'feedback-newer',
        browserId: 'browser-9',
      }),
    ).toEqual([
      {
        ...entries[1],
        voterBrowserIds: ['browser-9'],
      },
      entries[0],
    ])
  })

  it('removes an existing vote instead of duplicating it', () => {
    const entries = [
      {
        id: 'feedback-1',
        description: 'First item',
        createdAt: '2026-05-28T09:00:00.000Z',
        updatedAt: '2026-05-28T09:00:00.000Z',
        authorBrowserId: 'browser-1',
        voterBrowserIds: ['browser-7', 'browser-8'],
      },
    ]

    expect(
      toggleFeedbackEntryUpvote({
        entries,
        entryId: 'feedback-1',
        browserId: 'browser-7',
      }),
    ).toEqual([
      {
        ...entries[0],
        voterBrowserIds: ['browser-8'],
      },
    ])
  })
})

describe('isFeedbackEntryOwner', () => {
  it('matches ownership using the author browser id', () => {
    expect(
      isFeedbackEntryOwner({
        entry: {
          id: 'feedback-1',
          description: 'Entry',
          createdAt: '2026-05-28T09:00:00.000Z',
          updatedAt: '2026-05-28T09:00:00.000Z',
          authorBrowserId: 'browser-1',
          voterBrowserIds: ['browser-1'],
        },
        browserId: 'browser-1',
      }),
    ).toBe(true)

    expect(
      isFeedbackEntryOwner({
        entry: {
          id: 'feedback-1',
          description: 'Entry',
          createdAt: '2026-05-28T09:00:00.000Z',
          updatedAt: '2026-05-28T09:00:00.000Z',
          authorBrowserId: 'browser-1',
          voterBrowserIds: ['browser-1'],
        },
        browserId: 'browser-2',
      }),
    ).toBe(false)
  })
})

describe('updateFeedbackEntryDescription', () => {
  it('updates only the owned entry description and timestamp', () => {
    const entries = [
      {
        id: 'feedback-1',
        description: 'Original description',
        createdAt: '2026-05-28T09:00:00.000Z',
        updatedAt: '2026-05-28T09:00:00.000Z',
        authorBrowserId: 'browser-1',
        voterBrowserIds: ['browser-1', 'browser-2'],
      },
      {
        id: 'feedback-2',
        description: 'Keep me the same',
        createdAt: '2026-05-28T10:00:00.000Z',
        updatedAt: '2026-05-28T10:00:00.000Z',
        authorBrowserId: 'browser-3',
        voterBrowserIds: ['browser-3'],
      },
    ]

    expect(
      updateFeedbackEntryDescription({
        entries,
        entryId: 'feedback-1',
        browserId: 'browser-1',
        description: '  Updated description  ',
        now: '2026-05-29T11:00:00.000Z',
      }),
    ).toEqual([
      {
        ...entries[0],
        description: 'Updated description',
        updatedAt: '2026-05-29T11:00:00.000Z',
      },
      entries[1],
    ])
  })

  it('returns the original entries for non-owners', () => {
    const entries = [
      {
        id: 'feedback-1',
        description: 'Original description',
        createdAt: '2026-05-28T09:00:00.000Z',
        updatedAt: '2026-05-28T09:00:00.000Z',
        authorBrowserId: 'browser-1',
        voterBrowserIds: ['browser-1'],
      },
    ]

    expect(
      updateFeedbackEntryDescription({
        entries,
        entryId: 'feedback-1',
        browserId: 'browser-2',
        description: 'Updated description',
      }),
    ).toBe(entries)
  })
})

describe('deleteFeedbackEntry', () => {
  it('removes an owned entry permanently', () => {
    const entries = [
      {
        id: 'feedback-1',
        description: 'Delete me',
        createdAt: '2026-05-28T09:00:00.000Z',
        updatedAt: '2026-05-28T09:00:00.000Z',
        authorBrowserId: 'browser-1',
        voterBrowserIds: ['browser-1'],
      },
      {
        id: 'feedback-2',
        description: 'Keep me',
        createdAt: '2026-05-28T10:00:00.000Z',
        updatedAt: '2026-05-28T10:00:00.000Z',
        authorBrowserId: 'browser-2',
        voterBrowserIds: ['browser-2'],
      },
    ]

    expect(
      deleteFeedbackEntry({
        entries,
        entryId: 'feedback-1',
        browserId: 'browser-1',
      }),
    ).toEqual([entries[1]])
  })

  it('keeps the original entries when a different browser tries to delete', () => {
    const entries = [
      {
        id: 'feedback-1',
        description: 'Delete me',
        createdAt: '2026-05-28T09:00:00.000Z',
        updatedAt: '2026-05-28T09:00:00.000Z',
        authorBrowserId: 'browser-1',
        voterBrowserIds: ['browser-1'],
      },
    ]

    expect(
      deleteFeedbackEntry({
        entries,
        entryId: 'feedback-1',
        browserId: 'browser-2',
      }),
    ).toBe(entries)
  })
})

describe('sortFeedbackEntries', () => {
  it('breaks vote ties deterministically by creation time and id', () => {
    const entries = [
      {
        id: 'feedback-b',
        description: 'Entry B',
        createdAt: '2026-05-28T10:00:00.000Z',
        updatedAt: '2026-05-28T10:00:00.000Z',
        authorBrowserId: 'browser-1',
        voterBrowserIds: ['browser-2'],
      },
      {
        id: 'feedback-a',
        description: 'Entry A',
        createdAt: '2026-05-28T10:00:00.000Z',
        updatedAt: '2026-05-28T10:00:00.000Z',
        authorBrowserId: 'browser-3',
        voterBrowserIds: ['browser-4'],
      },
      {
        id: 'feedback-c',
        description: 'Entry C',
        createdAt: '2026-05-28T11:00:00.000Z',
        updatedAt: '2026-05-28T11:00:00.000Z',
        authorBrowserId: 'browser-5',
        voterBrowserIds: ['browser-6'],
      },
    ]

    expect(sortFeedbackEntries(entries).map((entry) => entry.id)).toEqual([
      'feedback-c',
      'feedback-a',
      'feedback-b',
    ])
  })
})
