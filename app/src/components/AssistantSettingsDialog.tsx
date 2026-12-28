import { useEffect, useState, type FormEvent } from 'react'
import type { AssistantSettingsState } from '../settings/store'

type AssistantSettingsDialogProps = {
  isOpen: boolean
  state: AssistantSettingsState
  onClose: () => void
  onKeyReady: () => void
  onSave: (apiKey: string, password: string, replaceExisting: boolean) => Promise<boolean>
  onUnlock: (password: string) => Promise<boolean>
  onMigrate: (password: string) => Promise<boolean>
  onRemove: () => Promise<boolean>
  onRetry: () => Promise<void>
}

export function AssistantSettingsDialog({ isOpen, state, onClose, onKeyReady, onSave, onUnlock, onMigrate, onRemove, onRetry }: AssistantSettingsDialogProps) {
  const [apiKey, setApiKey] = useState('')
  const [password, setPassword] = useState('')
  const [isApiKeyVisible, setIsApiKeyVisible] = useState(false)
  const [mode, setMode] = useState<'default' | 'replace' | 'remove'>('default')

  useEffect(() => {
    setApiKey('')
    setPassword('')
    setIsApiKeyVisible(false)
    setMode('default')
  }, [isOpen])

  if (!isOpen) return null
  const { status, isBusy, hasLegacyKey, errorMessage } = state
  const isSetup = status === 'empty' || mode === 'replace'
  const isMigration = status === 'migration'
  const needsPassword = isSetup || isMigration || status === 'locked'
  const close = () => { if (!isBusy) onClose() }
  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isBusy) return
    const succeeded = mode === 'remove' ? await onRemove()
      : isSetup ? await onSave(apiKey.trim(), password, mode === 'replace')
        : isMigration ? await onMigrate(password) : await onUnlock(password)
    if (!succeeded) return
    if (mode !== 'remove') onKeyReady()
    setPassword('')
    setApiKey('')
    onClose()
  }

  return (
    <div className="settings-dialog-backdrop" role="presentation" onClick={close}>
      <div className="settings-dialog" role="dialog" aria-modal="true" aria-labelledby="assistant-settings-title" onClick={(event) => event.stopPropagation()}>
        <div className="settings-dialog-header">
          <div><p className="panel-kicker">Assistant Settings</p><h2 id="assistant-settings-title">Gemini API key</h2></div>
          <button type="button" className="action-button action-button--ghost" onClick={close} disabled={isBusy} aria-label="Close assistant settings">Close</button>
        </div>
        <form className="settings-dialog-form" onSubmit={handleSubmit}>
          {status === 'loading' ? <p role="status">Loading secure key storage…</p> : null}
          {hasLegacyKey ? <p className="settings-note">Your existing key is still stored unencrypted until migration succeeds. Set an unlock password to protect it.</p> : null}
          {status === 'locked' && mode === 'default' ? <p className="settings-note">Your saved Gemini key is locked. Enter your unlock password to use AI features in this session.</p> : null}
          {status === 'unlocked' && mode === 'default' ? <p role="status">Your Gemini key is unlocked for this session.</p> : null}
          {mode === 'replace' ? <p className="settings-note">Saving replaces the existing key and its unlock password. Your existing key is kept if saving fails.</p> : null}
          {mode === 'remove' ? <p className="settings-note">Remove the saved Gemini key from this browser? You will need to enter a key again to use AI features.</p> : null}
          {isSetup && mode !== 'remove' ? (
            <div className="settings-field">
              <label className="settings-field">
                <span className="settings-field-label">Gemini API key</span>
                <div className="settings-input-row">
                  <input className="settings-input settings-input--with-toggle" type={isApiKeyVisible ? 'text' : 'password'} value={apiKey} onChange={(event) => setApiKey(event.target.value)} autoComplete="off" spellCheck={false} aria-label="Gemini API key" disabled={isBusy} required />
                  <button type="button" className="settings-visibility-toggle" onClick={() => setIsApiKeyVisible((value) => !value)} aria-label={isApiKeyVisible ? 'Hide Gemini API key' : 'Show Gemini API key'} aria-pressed={isApiKeyVisible} disabled={isBusy}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      {isApiKeyVisible ? <>
                        <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" />
                        <circle cx="12" cy="12" r="3" />
                      </> : <>
                        <path d="M17.94 17.94A10.94 10.94 0 0 1 12 19C5.5 19 2 12 2 12a21.8 21.8 0 0 1 5.08-6.29" />
                        <path d="M9.9 4.24A10.93 10.93 0 0 1 12 4c6.5 0 10 8 10 8a22.16 22.16 0 0 1-2.16 3.19" />
                        <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
                        <path d="M2 2l20 20" />
                      </>}
                    </svg>
                  </button>
                </div>
              </label>
              <p className="settings-note">Get a Gemini API key from <a href="https://aistudio.google.com/api-keys" target="_blank" rel="noopener noreferrer">Google AI Studio</a>.</p>
              </div>
          ) : null}
          {needsPassword && mode !== 'remove' ? (
            <label className="settings-field">
              <span className="settings-field-label">{isSetup || isMigration ? 'Set unlock password' : 'Unlock password'}</span>
              <input className="settings-input" type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="off" spellCheck={false} aria-label={isSetup || isMigration ? 'Set unlock password' : 'Unlock password'} disabled={isBusy} required />
            </label>
          ) : null}
          {errorMessage ? <p className="settings-note settings-note--error" role="alert">{errorMessage}</p> : null}
          <p className="settings-note">The key is encrypted locally in this browser. Choose a strong, unique unlock password. Unlock it after reopening Writing IDE. A forgotten password cannot be recovered: replace the saved key instead. Clearing browser data removes the saved key.</p>
          <p className="settings-note">More AI providers and support for local models are planned for the future, but will take some time.</p>
          <div className="settings-dialog-actions">
            {status === 'error' ? <button type="button" className="action-button" onClick={() => { void onRetry() }} disabled={isBusy}>Retry storage</button> : null}
            {(status === 'locked' || status === 'unlocked' || status === 'migration') && mode === 'default' ? <>
              <button type="button" className="action-button action-button--text" onClick={() => { setPassword(''); setMode('replace') }} disabled={isBusy}>Replace key</button>
              <button type="button" className="action-button action-button--text" onClick={() => { setPassword(''); setMode('remove') }} disabled={isBusy}>Remove key</button>
            </> : null}
            <button type="button" className="action-button action-button--text" onClick={close} disabled={isBusy}>Cancel</button>
            {(needsPassword || mode === 'remove') && status !== 'loading' && status !== 'error' ? <button type="submit" className="action-button" disabled={isBusy}>{isBusy ? 'Working…' : mode === 'remove' ? 'Confirm removal' : isSetup ? 'Save encrypted key' : isMigration ? 'Encrypt existing key' : 'Unlock'}</button> : null}
          </div>
        </form>
      </div>
    </div>
  )
}
