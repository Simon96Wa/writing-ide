import { BubbleActionIcon } from './BubbleActionIcon'
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { DEFAULT_PROMPT_CONFIG } from '../settings/prompt-config'
import { promptConfigStore } from '../settings/prompt-config-store'

export function PromptBuilder({ newActionId }: { newActionId?: string } = {}) {
  const { draft, correctDraft, bubbleActionDrafts, status, exchangeMessage } = useSyncExternalStore(promptConfigStore.subscribe, promptConfigStore.getState)
  const [systemOpen, setSystemOpen] = useState(false)
  const [selectedId, setSelectedId] = useState(newActionId ?? 'correct')
  const statusHeader = useRef<HTMLElement>(null)
  const bubbleHeading = useRef<HTMLHeadingElement>(null)
  const nameInput = useRef<HTMLInputElement>(null)
  useLayoutEffect(() => {
    if (newActionId) setSelectedId(newActionId)
  }, [newActionId])
  useLayoutEffect(() => {
    if (newActionId && selectedId === newActionId && bubbleHeading.current && statusHeader.current) {
      nameInput.current?.focus({ preventScroll: true })
      bubbleHeading.current.style.scrollMarginTop = `${statusHeader.current.offsetHeight + 16}px`
      bubbleHeading.current.scrollIntoView?.({ block: 'start' })
    }
  }, [newActionId, selectedId])
  const action = bubbleActionDrafts.find((action) => action.id === selectedId)

  const duplicateName = action && (action.label.trim().toLocaleLowerCase() === 'correct'
    || bubbleActionDrafts.some((other) => other.id !== action.id && other.label.trim().toLocaleLowerCase() === action.label.trim().toLocaleLowerCase()))

  useEffect(() => { void promptConfigStore.hydrate() }, [])

  return (
    <div className="prompt-builder" aria-label="Prompt Builder page">
      <header ref={statusHeader} className="prompt-builder-status">
        <h1>
          <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 3h12l4 4v14H4z" />
            <path d="M8 11h8M8 15h8M8 19h5" />
          </svg>
          Prompt Builder
        </h1>
        <span role="status" aria-label="Prompt save status" className="prompt-builder-badge" data-status={status}>
          {status === 'loading' ? 'Loading' : status === 'pending' ? 'Saving' : status === 'saved' ? 'Saved' : 'Unsaved'}
        </span>
        {status === 'invalid' && <span>Complete the prompts and actions to save.</span>}
        {status === 'error' && !exchangeMessage && <button type="button" className="action-button action-button--text" onClick={promptConfigStore.retry}>Retry save</button>}
        {exchangeMessage && <span role="alert">{exchangeMessage}</span>}
      </header>
      <p>Configure the instructions and system prompts Writingi uses across its AI features. Changes are saved in this browser and can be exported, imported, or reset.</p>
      <div className="prompt-builder-item">
        <button type="button" className="prompt-builder-item-trigger" aria-expanded={systemOpen} aria-controls="prompt-builder-system" data-tooltip="Edit the instructions used for every Chat conversation." onClick={() => setSystemOpen(!systemOpen)}>
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          </svg>
          <span className="prompt-builder-item-title">Chat system prompt{' '}</span>
          <span className="prompt-builder-item-meta">The System Prompt guides every chat interaction.{!draft.trim() ? ' · Needs attention' : ''}</span>
        </button>
        {systemOpen ? <div id="prompt-builder-system" className="prompt-builder-item-editor">
          <p>Replace the shipped text with your own instructions.</p>
          <label htmlFor="chat-system-prompt">Chat system prompt</label>
          <textarea id="chat-system-prompt" className="prompt-builder-system-prompt" value={draft} disabled={status === 'loading'} onChange={(event) => promptConfigStore.edit(event.target.value)} rows={18} aria-invalid={status === 'invalid' && !draft.trim()} />
          <button type="button" className="action-button action-button--text prompt-builder-delete" data-tooltip="Restore the default Chat system prompt." disabled={status === 'loading' || draft === DEFAULT_PROMPT_CONFIG.chatSystemPrompt} onClick={() => promptConfigStore.edit(DEFAULT_PROMPT_CONFIG.chatSystemPrompt)}>Reset system prompt</button>
        </div> : null}
      </div>
      <h2 ref={bubbleHeading}>Bubble Menu</h2>
      <div className="editor-ai-bubble-menu prompt-builder-actions" role="group" aria-label="Bubble Menu actions">
        <span className="chat-model-trigger" aria-hidden="true">
          Model <span className="chat-model-trigger-icon" />
        </span>
        <span className="editor-ai-bubble-menu-command prompt-builder-custom-action">
          <button type="button" aria-pressed={!action} onClick={() => setSelectedId('correct')}>
          <BubbleActionIcon mode="edit-text" />
          Correct
        </button>
        </span>
        {bubbleActionDrafts.map((item) => (
          <span key={item.id} className="editor-ai-bubble-menu-command prompt-builder-custom-action" data-new-action={item.id === newActionId || undefined}>
            <button type="button" data-tooltip={item.label.trim() || 'New action'} aria-pressed={item === action} onClick={() => setSelectedId(item.id)}>
              <BubbleActionIcon mode={item.mode} />
              {item.label.trim() || 'New action'}
            </button>
            <button
              type="button"
              aria-label={`Delete action: ${item.label.trim() || 'New action'}`}
              data-tooltip="Delete action"
              onClick={() => promptConfigStore.removeBubbleAction(item.id)}
            >&times;</button>
          </span>
        ))}
        <button type="button" aria-label="Add action" data-tooltip="Add action" disabled={status === 'loading'} onClick={() => setSelectedId(promptConfigStore.addBubbleAction())}>+</button>
      </div>
      <div className="prompt-builder-item">
        {!action ? <div className="prompt-builder-item-editor">
          <label htmlFor="correct-task-prompt">Correct task prompt</label>
          <textarea id="correct-task-prompt" value={correctDraft} disabled={status === 'loading'} onChange={(event) => promptConfigStore.editTaskPrompt('correct', event.target.value)} rows={4} aria-invalid={status === 'invalid' && !correctDraft.trim()} />
        </div> : (
          <div className="prompt-builder-item-editor">
            <fieldset className="prompt-builder-mode">
              <legend>Action mode</legend>
              <div className="prompt-builder-mode-options">
                <label className="prompt-builder-mode-option">
                  <input type="radio" name={`action-mode-${action.id}`} value="edit-text" checked={action.mode === 'edit-text'} disabled={status === 'loading'} onChange={() => promptConfigStore.editBubbleAction(action.id, { mode: 'edit-text' })} />
                  <span><BubbleActionIcon mode="edit-text" />Edit text<small>Markdown only</small></span>
                </label>
                <label className="prompt-builder-mode-option">
                  <input type="radio" name={`action-mode-${action.id}`} value="send-to-chat" checked={action.mode === 'send-to-chat'} disabled={status === 'loading'} onChange={() => promptConfigStore.editBubbleAction(action.id, { mode: 'send-to-chat' })} />
                  <span><BubbleActionIcon mode="send-to-chat" />Send to chat<small>Markdown and PDFs</small></span>
                </label>
              </div>
            </fieldset>
            <label htmlFor={`action-name-${action.id}`}>Action name</label>
            <input
              ref={nameInput}
              id={`action-name-${action.id}`}
              className="settings-input"
              type="text"
              value={action.label}
              disabled={status === 'loading'}
              aria-invalid={!action.label.trim() || duplicateName}
              onChange={(event) => promptConfigStore.editBubbleAction(action.id, { label: event.target.value })}
            />
            {!action.label.trim() ? <p role="alert">Enter an action name.</p> : duplicateName ? <p role="alert">Action names must be unique and cannot be Correct.</p> : null}
            <label htmlFor={`action-prompt-${action.id}`}>Action prompt</label>
            <textarea
              id={`action-prompt-${action.id}`}
              value={action.prompt}
              rows={5}
              disabled={status === 'loading'}
              aria-invalid={!action.prompt.trim()}
              onChange={(event) => promptConfigStore.editBubbleAction(action.id, { prompt: event.target.value })}
            />
            {!action.prompt.trim() ? <p role="alert">Enter an action prompt.</p> : null}
            <label>
              <input type="checkbox" checked={action.contextScope === 'active-document'} onChange={(event) => promptConfigStore.editBubbleAction(action.id, { contextScope: event.target.checked ? 'active-document' : 'selection' })} />
              Consider whole document
            </label>
            <button type="button" className="action-button action-button--text prompt-builder-delete" onClick={() => promptConfigStore.removeBubbleAction(action.id)}>Delete action</button>
          </div>
        )}
      </div>
      <h2>General</h2>
      <h3>Exchange configuration</h3>
      <p>Download the saved configuration as Markdown, edit it outside Writingi, or import a complete configuration.</p>
      <button type="button" className="action-button action-button--text" data-tooltip="Download your saved configuration as Markdown." disabled={status === 'loading'} onClick={() => {
        const url = URL.createObjectURL(new Blob([promptConfigStore.exportMarkdown()], { type: 'text/markdown;charset=utf-8' }))
        const link = document.createElement('a')
        link.href = url
        link.download = 'writingi-prompt-configuration.md'
        link.click()
        URL.revokeObjectURL(url)
      }}>Export configuration</button>
      <label htmlFor="prompt-config-import">Import configuration</label>
      <input id="prompt-config-import" type="file" accept=".md,text/markdown" data-tooltip="Import and validate a complete Markdown configuration." disabled={status === 'loading'} onChange={(event) => {
        const file = event.target.files?.[0]
        if (file) void promptConfigStore.importFile(file)
        event.target.value = ''
      }} />
      <button type="button" className="action-button action-button--text prompt-builder-delete" data-tooltip="Restore all shipped prompts and settings; remove custom actions and commands." disabled={status === 'loading'} onClick={() => { void promptConfigStore.resetAll() }}>Reset all</button>
    </div>
  )
}
