import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ProjectFeedbackDialog } from './ProjectFeedbackDialog'
import type { FeedbackEntry } from '../feedback/types'

const ownEntry: FeedbackEntry = {
  id: 'feedback-own',
  description: 'Make export presets easier to discover.',
  createdAt: '2026-09-12T10:00:00.000Z',
  updatedAt: '2026-09-12T10:00:00.000Z',
  authorBrowserId: 'browser-1',
  voterBrowserIds: ['browser-1'],
}

const otherEntry: FeedbackEntry = {
  id: 'feedback-other',
  description: 'Support a project dashboard.',
  createdAt: '2026-09-11T10:00:00.000Z',
  updatedAt: '2026-09-11T10:00:00.000Z',
  authorBrowserId: 'browser-2',
  voterBrowserIds: ['browser-2'],
}

const renderDialog = (overrides: Partial<React.ComponentProps<typeof ProjectFeedbackDialog>> = {}) => {
  const props = {
    isOpen: true,
    isLoading: false,
    browserId: 'browser-1',
    entries: [],
    errorMessage: null,
    onCreateEntry: vi.fn(async () => undefined),
    onUpdateEntry: vi.fn(async () => undefined),
    onDeleteEntry: vi.fn(async () => undefined),
    onToggleUpvote: vi.fn(async () => undefined),
    onDraftChange: vi.fn(),
    onClose: vi.fn(),
    ...overrides,
  }

  render(<ProjectFeedbackDialog {...props} />)
  return props
}

describe('ProjectFeedbackDialog', () => {
  it('keeps the feedback board visible but disables feedback actions while unavailable', () => {
    renderDialog({
      unavailableMessage: 'You are offline. Local work remains available; AI features require a connection.',
    })

    expect(screen.getByRole('dialog', { name: 'Feedback board' })).toBeInTheDocument()
    expect(screen.getByTestId('feedback-availability-notice')).toHaveTextContent('You are offline')
    expect(screen.getByRole('textbox', { name: 'Feedback' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Create feedback' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Close feedback board' })).toBeEnabled()
  })

  it('keeps queued and rejected feedback work visible alongside the board', () => {
    renderDialog({
      pendingMutationCount: 2,
      mutationErrorMessage: 'Could not save project feedback.',
    })

    expect(screen.getByRole('status')).toHaveTextContent('Saving feedback...')
    expect(screen.getByRole('alert')).toHaveTextContent('Could not save project feedback.')
    expect(screen.getByRole('textbox', { name: 'Feedback' })).toBeEnabled()
  })

  it('shows the empty board and validates feedback before creating it', async () => {
    const onCreateEntry = vi.fn(async () => undefined)
    const user = userEvent.setup()
    renderDialog({ onCreateEntry })

    expect(screen.getByText('No feedback has been created for this project yet.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Create feedback' }))

    expect(screen.getByText('Feedback cannot be empty or whitespace-only.')).toBeInTheDocument()
    expect(onCreateEntry).not.toHaveBeenCalled()

    await user.type(screen.getByRole('textbox', { name: 'Feedback' }), 'Add export presets')
    await user.click(screen.getByRole('button', { name: 'Create feedback' }))

    expect(onCreateEntry).toHaveBeenCalledWith({ description: 'Add export presets' })
  })

  it('keeps create feedback visibly pending and reports a rejected request', async () => {
    let rejectCreate: ((error: Error) => void) | undefined
    const onCreateEntry = vi.fn(() => new Promise<void>((_resolve, reject) => {
      rejectCreate = reject
    }))
    const user = userEvent.setup()
    renderDialog({ onCreateEntry })

    await user.type(screen.getByRole('textbox', { name: 'Feedback' }), 'Add export presets')
    await user.click(screen.getByRole('button', { name: 'Create feedback' }))

    expect(screen.getByRole('button', { name: 'Creating...' })).toBeDisabled()
    rejectCreate?.(new Error('Could not save project feedback.'))

    await waitFor(() => {
      expect(screen.getByText('Could not save project feedback.')).toBeInTheDocument()
    })
    expect(screen.getByRole('button', { name: 'Create feedback' })).toBeEnabled()
  })

  it('exposes accessible entry actions and restricts editing and deletion to the author', async () => {
    const onUpdateEntry = vi.fn(async () => undefined)
    const onDeleteEntry = vi.fn(async () => undefined)
    const onToggleUpvote = vi.fn(async () => undefined)
    const user = userEvent.setup()
    renderDialog({
      entries: [ownEntry, otherEntry],
      onUpdateEntry,
      onDeleteEntry,
      onToggleUpvote,
    })

    await user.click(screen.getByRole('button', { name: 'Show existing feedback' }))

    const entries = screen.getByRole('list', { name: 'Project feedback entries' })
    expect(within(entries).getByRole('button', { name: 'Remove upvote for Make export presets easier to discover.' }))
      .toHaveAttribute('aria-pressed', 'true')
    expect(within(entries).getByRole('button', { name: 'Add upvote for Support a project dashboard.' }))
      .toHaveAttribute('aria-pressed', 'false')
    expect(within(entries).getByRole('button', { name: 'Edit feedback: Make export presets easier to discover.' }))
      .toBeEnabled()
    expect(within(entries).getByRole('button', { name: 'Delete Make export presets easier to discover.' }))
      .toBeEnabled()
    expect(within(entries).queryByRole('button', { name: 'Edit feedback: Support a project dashboard.' }))
      .not.toBeInTheDocument()
    expect(within(entries).queryByRole('button', { name: 'Delete Support a project dashboard.' }))
      .not.toBeInTheDocument()

    await user.click(within(entries).getByRole('button', { name: 'Add upvote for Support a project dashboard.' }))
    expect(onToggleUpvote).toHaveBeenCalledWith(otherEntry.id)

    await user.click(within(entries).getByRole('button', { name: 'Edit feedback: Make export presets easier to discover.' }))
    const editInput = screen.getByRole('textbox', { name: 'Edit feedback' })
    await user.clear(editInput)
    await user.type(editInput, 'Make export presets prominent')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(onUpdateEntry).toHaveBeenCalledWith({
      entryId: ownEntry.id,
      description: 'Make export presets prominent',
    })

    await user.click(within(entries).getByRole('button', { name: 'Delete Make export presets easier to discover.' }))
    await user.click(within(entries).getByRole('button', { name: 'Delete' }))
    expect(onDeleteEntry).toHaveBeenCalledWith(ownEntry.id)
  })

  it('shows pending and error feedback when an entry vote is rejected', async () => {
    let rejectVote: ((error: Error) => void) | undefined
    const onToggleUpvote = vi.fn(() => new Promise<void>((_resolve, reject) => {
      rejectVote = reject
    }))
    const user = userEvent.setup()
    renderDialog({ entries: [otherEntry], onToggleUpvote })

    await user.click(screen.getByRole('button', { name: 'Show existing feedback' }))
    const voteButton = screen.getByRole('button', { name: 'Add upvote for Support a project dashboard.' })
    await user.click(voteButton)

    expect(voteButton).toBeDisabled()
    rejectVote?.(new Error('Could not save project feedback.'))

    await waitFor(() => {
      expect(screen.getByText('Could not save project feedback.')).toBeInTheDocument()
    })
    expect(voteButton).toBeEnabled()
  })
})
