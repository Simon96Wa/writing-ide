import { useEffect, useState, useSyncExternalStore } from 'react'
import { promptConfigStore } from '../settings/prompt-config-store'
import { DEFAULT_PROMPT_CONFIG, getSlashCommandNameError } from '../settings/prompt-config'

export function PromptBuilder() {
  const { draft, editDraft, correctDraft, budgetDraft, bubbleActionDrafts, slashCommandDrafts, status, exchangeMessage } = useSyncExternalStore(promptConfigStore.subscribe, promptConfigStore.getState)
  const [expandedItem, setExpandedItem] = useState<string | null>(null)
  const validBudget = /^[0-9]+$/.test(budgetDraft) && Number.isSafeInteger(Number(budgetDraft)) && Number(budgetDraft) > 0
  const toggleItem = (id: string) => setExpandedItem((current) => current === id ? null : id)

  useEffect(() => { void promptConfigStore.hydrate() }, [])

  return (
    <div className="prompt-builder" aria-label="Prompt Builder page">
      <h1>Prompt Builder</h1>
      <p>Configure the instructions and system prompts Writingi uses across its AI features. Changes are saved in this browser and can be exported, imported, or reset.</p>
      <div className="prompt-builder-status" role="status" aria-label="Prompt save status">
        {status === 'loading' ? 'Loading…'
          : status === 'pending' ? 'Saving…'
            : status === 'saved' ? 'Saved'
              : status === 'invalid' ? validBudget ? 'Complete the prompts, actions, and commands to save.' : 'Enter a positive whole number for the attachment budget.'
                : 'Could not save. Your last saved prompt is still active.'}
        {status === 'error' && !exchangeMessage ? <button type="button" className="action-button action-button--text" data-tooltip="Try to save your current changes again." onClick={promptConfigStore.retry}>Retry save</button> : null}
        {exchangeMessage ? <span role="alert">{exchangeMessage}</span> : null}
      </div>
      <h2>Chat</h2>
      <p>The system prompt guides every Chat interaction. Commands are available when you type / in the Chat Composer.</p>
      <div className="prompt-builder-item">
        <button type="button" className="prompt-builder-item-trigger" aria-expanded={expandedItem === 'system'} aria-controls="prompt-builder-system" data-tooltip="Edit the instructions used for every Chat conversation." onClick={() => toggleItem('system')}>
          <span className="prompt-builder-item-title">Chat system prompt{' '}</span>
          <span className="prompt-builder-item-meta">Applies to every Chat conversation{!draft.trim() ? ' · Needs attention' : ''}</span>
        </button>
        {expandedItem === 'system' ? <div id="prompt-builder-system" className="prompt-builder-item-editor">
          <p>Replace the shipped text with your own instructions.</p>
          <label htmlFor="chat-system-prompt">Chat system prompt</label>
          <textarea id="chat-system-prompt" className="prompt-builder-system-prompt" value={draft} disabled={status === 'loading'} onChange={(event) => promptConfigStore.edit(event.target.value)} rows={18} aria-invalid={status === 'invalid' && !draft.trim()} />
        </div> : null}
      </div>
      <h3>Commands in Chat</h3>
      <div className="prompt-builder-item">
        <button type="button" className="prompt-builder-item-trigger" aria-expanded={expandedItem === 'edit'} aria-controls="prompt-builder-edit" data-tooltip="Edit the built-in /edit task instruction." onClick={() => toggleItem('edit')}>
          <span className="prompt-builder-item-title">/edit{' '}</span>
          <span className="prompt-builder-item-meta">Built-in · Suggestions{!editDraft.trim() ? ' · Needs attention' : ''}</span>
          <span className="prompt-builder-item-preview" aria-hidden="true">{editDraft}</span>
        </button>
        {expandedItem === 'edit' ? <div id="prompt-builder-edit" className="prompt-builder-item-editor">
          <p>Name: /edit · Result: Suggestions. These properties are fixed.</p>
          <label htmlFor="edit-task-prompt">/edit task prompt</label>
          <textarea id="edit-task-prompt" value={editDraft} disabled={status === 'loading'} onChange={(event) => promptConfigStore.editTaskPrompt('edit', event.target.value)} rows={4} aria-invalid={status === 'invalid' && !editDraft.trim()} />
          <button type="button" className="action-button action-button--text" data-tooltip="Restore the shipped /edit instruction." disabled={status === 'loading' || editDraft === DEFAULT_PROMPT_CONFIG.editPrompt} onClick={() => promptConfigStore.editTaskPrompt('edit', DEFAULT_PROMPT_CONFIG.editPrompt)}>Restore default</button>
        </div> : null}
      </div>
      {slashCommandDrafts.map((command) => {
        const nameError = getSlashCommandNameError(command.name, slashCommandDrafts, command.id)
        return (
          <div key={command.id} className="prompt-builder-item">
            <button type="button" className="prompt-builder-item-trigger" aria-expanded={expandedItem === command.id} aria-controls={`prompt-builder-${command.id}`} data-tooltip="Edit this Chat command's name, prompt, and result mode." onClick={() => toggleItem(command.id)}>
              <span className="prompt-builder-item-title">{command.name ? `/${command.name}` : 'New command'}{' '}</span>
              <span className="prompt-builder-item-meta">Custom · {command.mode === 'chat' ? 'Chat answer' : 'Suggestions'}{nameError || !command.prompt.trim() ? ' · Needs attention' : ''}</span>
              {command.prompt ? <span className="prompt-builder-item-preview" aria-hidden="true">{command.prompt}</span> : null}
            </button>
            {expandedItem === command.id ? <div id={`prompt-builder-${command.id}`} className="prompt-builder-item-editor">
              <label htmlFor={`slash-name-${command.id}`}>Command name</label>
              <input id={`slash-name-${command.id}`} className="settings-input" type="text" value={command.name} disabled={status === 'loading'} aria-invalid={Boolean(nameError)} onChange={(event) => promptConfigStore.editSlashCommand(command.id, { name: event.target.value })} />
              {nameError ? <p role="alert">{nameError}</p> : null}
              <label htmlFor={`slash-prompt-${command.id}`}>Command prompt</label>
              <textarea id={`slash-prompt-${command.id}`} value={command.prompt} rows={4} disabled={status === 'loading'} aria-invalid={!command.prompt.trim()} onChange={(event) => promptConfigStore.editSlashCommand(command.id, { prompt: event.target.value })} />
              {!command.prompt.trim() ? <p role="alert">Enter a command prompt.</p> : null}
              <fieldset className="prompt-builder-mode">
                <legend>Result mode</legend>
                <div className="prompt-builder-mode-options">
                  <label className="prompt-builder-mode-option" data-tooltip="Return a regular answer in the Chat Thread.">
                    <input type="radio" name={`slash-mode-${command.id}`} value="chat" checked={command.mode === 'chat'} disabled={status === 'loading'} onChange={() => promptConfigStore.editSlashCommand(command.id, { mode: 'chat' })} />
                    <span>Chat answer</span>
                  </label>
                  <label className="prompt-builder-mode-option" data-tooltip="Return reviewable text change proposals.">
                    <input type="radio" name={`slash-mode-${command.id}`} value="suggestions" checked={command.mode === 'suggestions'} disabled={status === 'loading'} onChange={() => promptConfigStore.editSlashCommand(command.id, { mode: 'suggestions' })} />
                    <span>Suggestions</span>
                  </label>
                </div>
              </fieldset>
              <button type="button" className="action-button action-button--text prompt-builder-delete" data-tooltip="Remove this custom Chat command." onClick={() => promptConfigStore.removeSlashCommand(command.id)}>Delete command</button>
            </div> : null}
          </div>
        )
      })}
      <button type="button" className="action-button" data-tooltip="Create a Chat command that returns a regular answer." disabled={status === 'loading'} onClick={() => setExpandedItem(promptConfigStore.addSlashCommand('chat'))}>Add Chat answer command</button>
      <button type="button" className="action-button" data-tooltip="Create a Chat command that returns reviewable text change proposals." disabled={status === 'loading'} onClick={() => setExpandedItem(promptConfigStore.addSlashCommand('suggestions'))}>Add Suggestions command</button>
      <h2>Selected text</h2>
      <p>Bubble Menu actions work on selected text. Custom actions also receive the active Document as context. Edit text returns reviewable Suggestions; Send to chat starts a new Chat Thread.</p>
      <div className="prompt-builder-item">
        <button type="button" className="prompt-builder-item-trigger" aria-expanded={expandedItem === 'correct'} aria-controls="prompt-builder-correct" data-tooltip="Edit the built-in Correct instruction for selected text." onClick={() => toggleItem('correct')}>
          <span className="prompt-builder-item-title">Correct{' '}</span>
          <span className="prompt-builder-item-meta">Built-in · Edit text · Suggestions{!correctDraft.trim() ? ' · Needs attention' : ''}</span>
          <span className="prompt-builder-item-preview" aria-hidden="true">{correctDraft}</span>
        </button>
        {expandedItem === 'correct' ? <div id="prompt-builder-correct" className="prompt-builder-item-editor">
          <p>Name: Correct · Result: Suggestions. These properties are fixed.</p>
          <label htmlFor="correct-task-prompt">Correct task prompt</label>
          <textarea id="correct-task-prompt" value={correctDraft} disabled={status === 'loading'} onChange={(event) => promptConfigStore.editTaskPrompt('correct', event.target.value)} rows={4} aria-invalid={status === 'invalid' && !correctDraft.trim()} />
          <button type="button" className="action-button action-button--text" data-tooltip="Restore the shipped Correct instruction." disabled={status === 'loading' || correctDraft === DEFAULT_PROMPT_CONFIG.correctPrompt} onClick={() => promptConfigStore.editTaskPrompt('correct', DEFAULT_PROMPT_CONFIG.correctPrompt)}>Restore default</button>
        </div> : null}
      </div>
      {bubbleActionDrafts.map((action) => {
        const duplicateName = bubbleActionDrafts.some((other) => other.id !== action.id && other.label.trim().toLocaleLowerCase() === action.label.trim().toLocaleLowerCase())
          || action.label.trim().toLocaleLowerCase() === 'correct'
        return (
          <div key={action.id} className="prompt-builder-item">
            <button type="button" className="prompt-builder-item-trigger" aria-expanded={expandedItem === action.id} aria-controls={`prompt-builder-${action.id}`} data-tooltip="Edit this selection action's name, prompt, and mode." onClick={() => toggleItem(action.id)}>
              <span className="prompt-builder-item-title">{action.label.trim() || 'New action'}{' '}</span>
              <span className="prompt-builder-item-meta">Custom · {action.mode === 'edit-text' ? 'Edit text · Suggestions' : 'Send to chat'}{!action.label.trim() || duplicateName || !action.prompt.trim() ? ' · Needs attention' : ''}</span>
              {action.prompt ? <span className="prompt-builder-item-preview" aria-hidden="true">{action.prompt}</span> : null}
            </button>
            {expandedItem === action.id ? <div id={`prompt-builder-${action.id}`} className="prompt-builder-item-editor">
              <label htmlFor={`action-name-${action.id}`}>Action name</label>
              <input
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
              <fieldset className="prompt-builder-mode">
                <legend>Action mode</legend>
                <div className="prompt-builder-mode-options">
                  <label className="prompt-builder-mode-option" data-tooltip="Suggest edits to the selected Markdown text using the active Document as context.">
                    <input type="radio" name={`action-mode-${action.id}`} value="edit-text" checked={action.mode === 'edit-text'} disabled={status === 'loading'} onChange={() => promptConfigStore.editBubbleAction(action.id, { mode: 'edit-text' })} />
                    <span>Edit text</span>
                  </label>
                  <label className="prompt-builder-mode-option" data-tooltip="Start a new Chat Thread with the selection and active Document.">
                    <input type="radio" name={`action-mode-${action.id}`} value="send-to-chat" checked={action.mode === 'send-to-chat'} disabled={status === 'loading'} onChange={() => promptConfigStore.editBubbleAction(action.id, { mode: 'send-to-chat' })} />
                    <span>Send to chat</span>
                  </label>
                </div>
              </fieldset>
              <button type="button" className="action-button action-button--text prompt-builder-delete" data-tooltip="Remove this custom selection action." onClick={() => promptConfigStore.removeBubbleAction(action.id)}>Delete action</button>
            </div> : null}
          </div>
        )
      })}
      <button type="button" className="action-button" data-tooltip="Create an action that suggests edits to selected Markdown text using the active Document as context." disabled={status === 'loading'} onClick={() => setExpandedItem(promptConfigStore.addBubbleAction('edit-text'))}>Add Edit text action</button>
      <button type="button" className="action-button" data-tooltip="Create an action that starts a Chat Thread with the selection and active Document." disabled={status === 'loading'} onClick={() => setExpandedItem(promptConfigStore.addBubbleAction('send-to-chat'))}>Add Send to chat action</button>
      <h2>General</h2>
      <h3>Attachments</h3>
      <p>Set the maximum number of attachment characters for each new Chat message or Bubble Rewrite Request.</p>
      <label htmlFor="attachment-budget">Attachment character budget</label>
      <input
        id="attachment-budget"
        className="settings-input"
        data-tooltip="Maximum attachment characters allowed in each new request."
        type="number"
        min="1"
        step="1"
        value={budgetDraft}
        disabled={status === 'loading'}
        onChange={(event) => promptConfigStore.editAttachmentBudget(event.target.value)}
        aria-invalid={status === 'invalid' && !validBudget}
      />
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
