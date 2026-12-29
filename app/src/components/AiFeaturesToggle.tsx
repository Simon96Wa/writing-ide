type AiFeaturesToggleProps = {
  isEnabled: boolean
  onToggle: () => void
  showTooltip?: boolean
}

/** The single interaction and visual contract for the global AI setting. */
export function AiFeaturesToggle({ isEnabled, onToggle, showTooltip = true }: AiFeaturesToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      className="editor-toolbar-ai-switch menu-ai-toggle"
      aria-label="AI Features"
      aria-checked={isEnabled}
      data-tooltip={showTooltip ? 'AI Features' : undefined}
      data-tooltip-placement="right"
      onMouseDown={(event) => event.preventDefault()}
      onClick={onToggle}
    >
      <span className="editor-toolbar-ai-switch__label">AI</span>
      <span className="editor-toolbar-ai-switch__track" aria-hidden="true">
        <span className="editor-toolbar-ai-switch__thumb" />
      </span>
    </button>
  )
}
