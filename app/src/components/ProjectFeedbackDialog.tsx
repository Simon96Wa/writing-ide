import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import type { FeedbackEntry } from '../feedback/types'

type ProjectFeedbackDialogProps = {
  isOpen: boolean
  isLoading: boolean
  browserId: string
  entries: FeedbackEntry[]
  errorMessage: string | null
  mutationErrorMessage?: string | null
  pendingMutationCount?: number
  unavailableMessage?: string | null
  onCreateEntry: (values: { description: string }) => Promise<void>
  onUpdateEntry: (values: { entryId: string; description: string }) => Promise<void>
  onDeleteEntry: (entryId: string) => Promise<void>
  onToggleUpvote: (entryId: string) => Promise<void>
  onDraftChange: (hasDraft: boolean) => void
  onClose: () => void
}

const FEEDBACK_PREVIEW_LINE_COUNT = 3

const getFeedbackLabelSnippet = (description: string) =>
  description.replace(/\s+/g, ' ').trim().slice(0, 48) || 'this feedback'

const hasExpandedLineBreakPreview = (description: string) =>
  description.split(/\r?\n/).length > FEEDBACK_PREVIEW_LINE_COUNT

function ThumbsUpIcon({ isFilled }: { isFilled: boolean }) {
  if (isFilled) {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="16"
        height="16"
        fill="currentColor"
        viewBox="0 0 16 16"
        aria-hidden="true"
        focusable="false"
      >
        <path d="M6.956 1.745C7.021.81 7.908.087 8.864.325l.261.066c.463.116.874.456 1.012.965.22.816.533 2.511.062 4.51a10 10 0 0 1 .443-.051c.713-.065 1.669-.072 2.516.21.518.173.994.681 1.2 1.273.184.532.16 1.162-.234 1.733q.086.18.138.363c.077.27.113.567.113.856s-.036.586-.113.856c-.039.135-.09.273-.16.404.169.387.107.819-.003 1.148a3.2 3.2 0 0 1-.488.901c.054.152.076.312.076.465 0 .305-.089.625-.253.912C13.1 15.522 12.437 16 11.5 16H8c-.605 0-1.07-.081-1.466-.218a4.8 4.8 0 0 1-.97-.484l-.048-.03c-.504-.307-.999-.609-2.068-.722C2.682 14.464 2 13.846 2 13V9c0-.85.685-1.432 1.357-1.615.849-.232 1.574-.787 2.132-1.41.56-.627.914-1.28 1.039-1.639.199-.575.356-1.539.428-2.59z" />
      </svg>
    )
  }

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="16"
      height="16"
      fill="currentColor"
      viewBox="0 0 16 16"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M8.864.046C7.908-.193 7.02.53 6.956 1.466c-.072 1.051-.23 2.016-.428 2.59-.125.36-.479 1.013-1.04 1.639-.557.623-1.282 1.178-2.131 1.41C2.685 7.288 2 7.87 2 8.72v4.001c0 .845.682 1.464 1.448 1.545 1.07.114 1.564.415 2.068.723l.048.03c.272.165.578.348.97.484.397.136.861.217 1.466.217h3.5c.937 0 1.599-.477 1.934-1.064a1.86 1.86 0 0 0 .254-.912c0-.152-.023-.312-.077-.464.201-.263.38-.578.488-.901.11-.33.172-.762.004-1.149.069-.13.12-.269.159-.403.077-.27.113-.568.113-.857 0-.288-.036-.585-.113-.856a2 2 0 0 0-.138-.362 1.9 1.9 0 0 0 .234-1.734c-.206-.592-.682-1.1-1.2-1.272-.847-.282-1.803-.276-2.516-.211a10 10 0 0 0-.443.05 9.4 9.4 0 0 0-.062-4.509A1.38 1.38 0 0 0 9.125.111zM11.5 14.721H8c-.51 0-.863-.069-1.14-.164-.281-.097-.506-.228-.776-.393l-.04-.024c-.555-.339-1.198-.731-2.49-.868-.333-.036-.554-.29-.554-.55V8.72c0-.254.226-.543.62-.65 1.095-.3 1.977-.996 2.614-1.708.635-.71 1.064-1.475 1.238-1.978.243-.7.407-1.768.482-2.85.025-.362.36-.594.667-.518l.262.066c.16.04.258.143.288.255a8.34 8.34 0 0 1-.145 4.725.5.5 0 0 0 .595.644l.003-.001.014-.003.058-.014a9 9 0 0 1 1.036-.157c.663-.06 1.457-.054 2.11.164.175.058.45.3.57.65.107.308.087.67-.266 1.022l-.353.353.353.354c.043.043.105.141.154.315.048.167.075.37.075.581 0 .212-.027.414-.075.582-.05.174-.111.272-.154.315l-.353.353.353.354c.047.047.109.177.005.488a2.2 2.2 0 0 1-.505.805l-.353.353.353.354c.006.005.041.05.041.17a.9.9 0 0 1-.121.416c-.165.288-.503.56-1.066.56z" />
    </svg>
  )
}

function TrashIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
      <path
        d="M14 3a.7.7 0 0 1-.037.225l-1.684 10.104A2 2 0 0 1 10.305 15H5.694a2 2 0 0 1-1.973-1.671L2.037 3.225A.7.7 0 0 1 2 3c0-1.105 2.686-2 6-2s6 .895 6 2M3.215 4.207l1.493 8.957a1 1 0 0 0 .986.836h4.612a1 1 0 0 0 .986-.836l1.493-8.957C11.69 4.689 9.954 5 8 5s-3.69-.311-4.785-.793"
        fill="currentColor"
      />
    </svg>
  )
}

const formatCreatedAt = (createdAt: string) => {
  const timestamp = Date.parse(createdAt)
  if (Number.isNaN(timestamp)) {
    return 'Unknown date'
  }

  return new Intl.DateTimeFormat('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(timestamp))
}

export function ProjectFeedbackDialog({
  isOpen,
  isLoading,
  browserId,
  entries,
  errorMessage,
  mutationErrorMessage = null,
  pendingMutationCount = 0,
  unavailableMessage = null,
  onCreateEntry,
  onUpdateEntry,
  onDeleteEntry,
  onToggleUpvote,
  onDraftChange,
  onClose,
}: ProjectFeedbackDialogProps) {
  const [expandedEntryIds, setExpandedEntryIds] = useState<Set<string>>(() => new Set())
  const [description, setDescription] = useState('')
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isExistingFeedbackVisible, setIsExistingFeedbackVisible] = useState(false)
  const [voteError, setVoteError] = useState<string | null>(null)
  const [pendingVoteEntryId, setPendingVoteEntryId] = useState<string | null>(null)
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null)
  const [editDescription, setEditDescription] = useState('')
  const [entryActionError, setEntryActionError] = useState<string | null>(null)
  const [entryActionErrorEntryId, setEntryActionErrorEntryId] = useState<string | null>(null)
  const [pendingEditEntryId, setPendingEditEntryId] = useState<string | null>(null)
  const [pendingDeleteEntryId, setPendingDeleteEntryId] = useState<string | null>(null)
  const [confirmingDeleteEntryId, setConfirmingDeleteEntryId] = useState<string | null>(null)
  const [expandableEntryIds, setExpandableEntryIds] = useState<Set<string>>(() => new Set())
  const previewRefs = useRef<Record<string, HTMLElement | null>>({})
  const feedbackListRef = useRef<HTMLDivElement | null>(null)

  const editingEntry = useMemo(
    () => entries.find((entry) => entry.id === editingEntryId) ?? null,
    [editingEntryId, entries],
  )

  useEffect(() => {
    if (!isOpen) {
      setExpandedEntryIds(new Set())
      setDescription('')
      setSubmitError(null)
      setIsSubmitting(false)
      setIsExistingFeedbackVisible(false)
      setVoteError(null)
      setPendingVoteEntryId(null)
      setEditingEntryId(null)
      setEditDescription('')
      setEntryActionError(null)
      setEntryActionErrorEntryId(null)
      setPendingEditEntryId(null)
      setPendingDeleteEntryId(null)
      setConfirmingDeleteEntryId(null)
      setExpandableEntryIds(new Set())
      return
    }

    setExpandedEntryIds(new Set())
  }, [entries, isOpen])

  useEffect(() => {
    if (!confirmingDeleteEntryId) {
      return
    }

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target
      if (!(target instanceof HTMLElement)) {
        return
      }

      const activeCard = feedbackListRef.current?.querySelector<HTMLElement>(
        `[data-feedback-entry-id="${confirmingDeleteEntryId}"]`,
      )

      if (activeCard?.contains(target)) {
        return
      }

      setConfirmingDeleteEntryId(null)
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setConfirmingDeleteEntryId(null)
      }
    }

    window.addEventListener('pointerdown', handlePointerDown)
    window.addEventListener('keydown', handleKeyDown)

    return () => {
      window.removeEventListener('pointerdown', handlePointerDown)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [confirmingDeleteEntryId])

  useEffect(() => {
    const hasCreateDraft = description.length > 0
    const hasEditDraft = editingEntry ? editDescription !== editingEntry.description : false

    onDraftChange(hasCreateDraft || hasEditDraft)
  }, [description, editDescription, editingEntry, onDraftChange])

  useEffect(() => {
    if (!isOpen || !isExistingFeedbackVisible) {
      setExpandableEntryIds(new Set())
      return
    }

    const nextExpandableEntryIds = new Set<string>()

    for (const entry of entries) {
      const preview = previewRefs.current[entry.id]
      const hasMeasuredOverflow = preview
        ? preview.scrollHeight > preview.clientHeight + 1
        : false

      if (hasMeasuredOverflow || hasExpandedLineBreakPreview(entry.description)) {
        nextExpandableEntryIds.add(entry.id)
      }
    }

    setExpandableEntryIds(nextExpandableEntryIds)
  }, [entries, isExistingFeedbackVisible, isOpen])

  const createdAtLabels = useMemo(
    () =>
      new Map(
        entries.map((entry) => [entry.id, formatCreatedAt(entry.createdAt)]),
      ),
    [entries],
  )

  if (!isOpen) {
    return null
  }

  const toggleEntry = (entryId: string) => {
    setExpandedEntryIds((current) => {
      const next = new Set(current)
      if (next.has(entryId)) {
        next.delete(entryId)
      } else {
        next.add(entryId)
      }
      return next
    })
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!description.trim()) {
      setSubmitError('Feedback cannot be empty or whitespace-only.')
      return
    }

    setIsSubmitting(true)
    setSubmitError(null)

    try {
      await onCreateEntry({ description })
      setDescription('')
      setIsExistingFeedbackVisible(true)
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : 'Could not save project feedback.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleToggleUpvote = async (entryId: string) => {
    setPendingVoteEntryId(entryId)
    setVoteError(null)

    try {
      await onToggleUpvote(entryId)
    } catch (error) {
      setVoteError(
        error instanceof Error
          ? error.message
          : 'Could not save project feedback.',
      )
    } finally {
      setPendingVoteEntryId(null)
    }
  }

  const handleStartEditing = (entry: FeedbackEntry) => {
    setEditingEntryId(entry.id)
    setEditDescription(entry.description)
    setConfirmingDeleteEntryId(null)
    setEntryActionError(null)
    setEntryActionErrorEntryId(null)
  }

  const handleCancelEditing = () => {
    setEditingEntryId(null)
    setEditDescription('')
    setEntryActionError(null)
    setEntryActionErrorEntryId(null)
    setPendingEditEntryId(null)
  }

  const handleSaveEdit = async (entryId: string) => {
    const nextDescription = editDescription.trim()

    if (!nextDescription) {
      setEntryActionError('Feedback cannot be empty or whitespace-only.')
      setEntryActionErrorEntryId(entryId)
      return
    }

    if (editingEntry && editingEntry.description === nextDescription) {
      handleCancelEditing()
      return
    }

    setPendingEditEntryId(entryId)
    setEntryActionError(null)
    setEntryActionErrorEntryId(null)

    try {
      await onUpdateEntry({ entryId, description: nextDescription })
      setEditingEntryId(null)
      setEditDescription('')
    } catch (error) {
      setEntryActionError(
        error instanceof Error
          ? error.message
          : 'Could not save project feedback.',
      )
      setEntryActionErrorEntryId(entryId)
    } finally {
      setPendingEditEntryId(null)
    }
  }

  const handleDeleteEntry = async (entryId: string) => {
    setPendingDeleteEntryId(entryId)
    setEntryActionError(null)
    setEntryActionErrorEntryId(null)

    try {
      await onDeleteEntry(entryId)

      if (editingEntryId === entryId) {
        setEditingEntryId(null)
        setEditDescription('')
      }
      setConfirmingDeleteEntryId(null)
    } catch (error) {
      setEntryActionError(
        error instanceof Error
          ? error.message
          : 'Could not save project feedback.',
      )
      setEntryActionErrorEntryId(entryId)
    } finally {
      setPendingDeleteEntryId(null)
    }
  }

  return (
    <div className="settings-dialog-backdrop" role="presentation" onClick={onClose}>
      <div
        className="settings-dialog feedback-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="project-feedback-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="settings-dialog-header">
          <div>
            <p className="panel-kicker">Project Feedback</p>
            <h2 id="project-feedback-title">Feedback board</h2>
            <p className="settings-note feedback-intro">
              Found a bug, have an idea for a new feature, or any other feedback? Share it here and it might
              become part of the next iteration.
            </p>
          </div>
          <button
            type="button"
            className="action-button action-button--ghost"
            onClick={onClose}
            aria-label="Close feedback board"
          >
            Close
          </button>
        </div>
        <div className="settings-dialog-form feedback-dialog-body">
          {unavailableMessage ? (
            <div className="panel-warning" role="status" data-testid="feedback-availability-notice">
              {unavailableMessage}
            </div>
          ) : null}
          <fieldset className="feedback-dialog-content" disabled={Boolean(unavailableMessage)}>
          {isLoading ? (
            <div className="panel-message">Loading project feedback...</div>
          ) : null}
          {!isLoading && errorMessage ? (
            <div className="panel-message">{errorMessage}</div>
          ) : null}
          {!isLoading && !errorMessage ? (
            <>
              {pendingMutationCount > 0 ? (
                <div className="panel-message" role="status">Saving feedback...</div>
              ) : null}
              {mutationErrorMessage ? <div className="panel-message" role="alert">{mutationErrorMessage}</div> : null}
              <form className="feedback-form" onSubmit={handleSubmit}>
                <div className="settings-field">
                  <textarea
                    id="feedback-description"
                    className="settings-input feedback-textarea"
                    aria-label="Feedback"
                    placeholder="Share your feedback..."
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    disabled={isSubmitting}
                  />
                </div>
                {submitError ? <div className="panel-message">{submitError}</div> : null}
                <div className="settings-dialog-actions">
                  <p className="feedback-submit-disclaimer">
                    <span className="feedback-submit-disclaimer-icon" aria-hidden="true">
                      i
                    </span>
                    Feedback is posted publicly in this project, but anonymized.
                  </p>
                  <button
                    type="submit"
                    className="action-button feedback-submit-button"
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? 'Creating...' : 'Create feedback'}
                  </button>
                </div>
              </form>
              {entries.length === 0 ? (
                <div className="panel-empty">
                  No feedback has been created for this project yet.
                </div>
              ) : (
                <section className="feedback-existing-section" aria-label="Existing feedback">
                  <button
                    type="button"
                    className="action-button action-button--text feedback-existing-toggle"
                    onClick={() => setIsExistingFeedbackVisible((current) => !current)}
                    aria-expanded={isExistingFeedbackVisible}
                    aria-controls="project-feedback-existing-list"
                  >
                    {isExistingFeedbackVisible ? 'Hide existing feedback' : 'Show existing feedback'}
                  </button>
                  {voteError ? <div className="panel-message">{voteError}</div> : null}
                  {isExistingFeedbackVisible ? (
                    <div
                      id="project-feedback-existing-list"
                      className="feedback-list"
                      ref={feedbackListRef}
                      role="list"
                      aria-label="Project feedback entries"
                    >
                      {entries.map((entry) => {
                        const isExpanded = expandedEntryIds.has(entry.id)
                        const voteCount = entry.voterBrowserIds.length
                        const isUpvotedByCurrentBrowser = entry.voterBrowserIds.includes(browserId)
                        const isVotePending = pendingVoteEntryId === entry.id
                        const isOwnedByCurrentBrowser = entry.authorBrowserId === browserId
                        const isEditing = editingEntryId === entry.id
                        const isEditPending = pendingEditEntryId === entry.id
                        const isDeletePending = pendingDeleteEntryId === entry.id
                        const isConfirmingDelete = confirmingDeleteEntryId === entry.id
                        const isEntryActionPending = isEditPending || isDeletePending
                        const isExpandable = expandableEntryIds.has(entry.id)
                        const entryLabelSnippet = getFeedbackLabelSnippet(entry.description)

                        return (
                          <article
                            key={entry.id}
                            className="feedback-card"
                            data-feedback-entry-id={entry.id}
                            role="listitem"
                          >
                            <div className="feedback-card-header">
                              <div className="feedback-card-main">
                                {isEditing ? (
                                  <div className="feedback-edit-form">
                                    <div className="settings-field">
                                      <textarea
                                        className="settings-input feedback-textarea feedback-textarea--inline"
                                        aria-label="Edit feedback"
                                        value={editDescription}
                                        onChange={(event) => setEditDescription(event.target.value)}
                                        disabled={isEntryActionPending}
                                      />
                                    </div>
                                    <div className="feedback-entry-actions">
                                      <button
                                        type="button"
                                        className="action-button"
                                        onClick={() => void handleSaveEdit(entry.id)}
                                        disabled={isEntryActionPending}
                                      >
                                        {isEditPending ? 'Saving...' : 'Save changes'}
                                      </button>
                                      <button
                                        type="button"
                                        className="action-button action-button--ghost"
                                        onClick={handleCancelEditing}
                                        disabled={isEntryActionPending}
                                      >
                                        Cancel
                                      </button>
                                    </div>
                                  </div>
                                ) : isExpandable ? (
                                  <button
                                    type="button"
                                    className="feedback-card-toggle"
                                    onClick={() => toggleEntry(entry.id)}
                                    aria-expanded={isExpanded}
                                    aria-controls={`feedback-entry-${entry.id}`}
                                    aria-label={`${isExpanded ? 'Hide' : 'Show'} details for ${entryLabelSnippet}`}
                                  >
                                    <span
                                      ref={(element) => {
                                        previewRefs.current[entry.id] = element
                                      }}
                                      className={`feedback-card-preview${isExpanded ? ' is-expanded' : ''}`}
                                    >
                                      {entry.description}
                                    </span>
                                    <span className="feedback-card-caret" aria-hidden="true">
                                      {isExpanded ? 'Hide details' : 'Show details'}
                                    </span>
                                  </button>
                                ) : (
                                  <p
                                    ref={(element) => {
                                      previewRefs.current[entry.id] = element
                                    }}
                                    className="feedback-card-preview is-static"
                                  >
                                    {entry.description}
                                  </p>
                                )}
                                <div className="feedback-card-meta-row">
                                  <span className="feedback-card-meta" aria-label={`${voteCount} upvotes`}>
                                    {voteCount}
                                  </span>
                                  <button
                                    type="button"
                                    className={`feedback-like-button${isUpvotedByCurrentBrowser ? ' is-active' : ''}`}
                                    aria-pressed={isUpvotedByCurrentBrowser}
                                    aria-label={`${isUpvotedByCurrentBrowser ? 'Remove' : 'Add'} upvote for ${entryLabelSnippet}`}
                                    disabled={isVotePending || isEntryActionPending}
                                    onClick={() => void handleToggleUpvote(entry.id)}
                                  >
                                    <ThumbsUpIcon isFilled={isUpvotedByCurrentBrowser} />
                                  </button>
                                  {isOwnedByCurrentBrowser && !isEditing ? (
                                    <div className="feedback-owner-actions">
                                      <button
                                        type="button"
                                        className="action-button action-button--text feedback-owner-button"
                                        aria-label={`Edit feedback: ${entryLabelSnippet}`}
                                        disabled={isEntryActionPending}
                                        onClick={() => handleStartEditing(entry)}
                                      >
                                        Edit
                                      </button>
                                      <div className={`feedback-delete-actions${isConfirmingDelete ? ' is-confirming' : ''}`}>
                                        <button
                                          type="button"
                                          className="feedback-delete-icon"
                                          aria-label={`Delete ${entryLabelSnippet}`}
                                          data-tooltip="Delete"
                                          disabled={isEntryActionPending}
                                          onClick={() => {
                                            setConfirmingDeleteEntryId((currentId) => (
                                              currentId === entry.id ? null : entry.id
                                            ))
                                            setEntryActionError(null)
                                            setEntryActionErrorEntryId(null)
                                          }}
                                        >
                                          <TrashIcon />
                                        </button>
                                        <button
                                          type="button"
                                          className="feedback-delete-cta"
                                          hidden={!isConfirmingDelete}
                                          aria-hidden={!isConfirmingDelete}
                                          tabIndex={isConfirmingDelete ? 0 : -1}
                                          disabled={isEntryActionPending}
                                          onClick={() => void handleDeleteEntry(entry.id)}
                                        >
                                          <TrashIcon />
                                          {isDeletePending ? 'Deleting...' : 'Delete'}
                                        </button>
                                      </div>
                                    </div>
                                  ) : null}
                                </div>
                                {entryActionError && entryActionErrorEntryId === entry.id ? (
                                  <div className="panel-message">{entryActionError}</div>
                                ) : null}
                              </div>
                            </div>
                            {isExpanded ? (
                              <div
                                id={`feedback-entry-${entry.id}`}
                                className="feedback-card-content"
                              >
                                <p className="feedback-card-timestamp">
                                  Created {createdAtLabels.get(entry.id) ?? 'Unknown date'}
                                </p>
                              </div>
                            ) : null}
                          </article>
                        )
                      })}
                    </div>
                  ) : null}
                </section>
              )}
            </>
          ) : null}
          </fieldset>
        </div>
      </div>
    </div>
  )
}
