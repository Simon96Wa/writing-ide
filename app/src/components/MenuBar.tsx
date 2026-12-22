import type { PanelId } from '../types/layout'

type MenuBarProps = {
  collapsed: { explorer: boolean; editor: boolean; chat: boolean }
  toggleDisabled: Record<PanelId, boolean>
  editorTooltip: string
  chatTooltip: string
  onHomeClick: () => void
  onTogglePanel: (panelId: PanelId) => void
  onOpenHelp: () => void
  isHelpActive: boolean
  onOpenFeedback: () => void
  isFeedbackDisabled: boolean
  feedbackTooltip: string
  isFeedbackOpen: boolean
  onOpenSettings: () => void
  isSettingsOpen: boolean
  onOpenPromptBuilder: () => void
  isPromptBuilderActive: boolean
}

export function MenuBar({
  collapsed,
  toggleDisabled,
  editorTooltip,
  chatTooltip,
  onHomeClick,
  onTogglePanel,
  onOpenHelp,
  isHelpActive,
  onOpenFeedback,
  isFeedbackDisabled,
  feedbackTooltip,
  isFeedbackOpen,
  onOpenSettings,
  isSettingsOpen,
  onOpenPromptBuilder,
  isPromptBuilderActive,
}: MenuBarProps) {
  return (
    <nav className="menu-bar" aria-label="Application menu">
      <button
        type="button"
        className="menu-logo"
        aria-label="Home"
        data-tooltip="Home"
        data-tooltip-placement="right"
        onClick={onHomeClick}
      >
        <img src="/favicon.svg" alt="" aria-hidden="true" className="menu-logo-image" />
      </button>
      <div className="menu-icons">
        <button
          type="button"
          className={`menu-icon ${!collapsed.explorer ? 'is-active' : ''}`}
          aria-label="Explorer"
          data-tooltip="Explorer"
          data-tooltip-placement="right"
          data-menu-panel="explorer"
          disabled={toggleDisabled.explorer}
          onClick={() => onTogglePanel('explorer')}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z"/>
          </svg>
        </button>
        <button
          type="button"
          className={`menu-icon ${!collapsed.editor ? 'is-active' : ''}`}
          aria-label="Editor"
          data-tooltip={editorTooltip}
          data-tooltip-placement="right"
          data-menu-panel="editor"
          disabled={toggleDisabled.editor}
          onClick={() => onTogglePanel('editor')}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
          </svg>
        </button>
        <button
          type="button"
          className={`menu-icon ${!collapsed.chat ? 'is-active' : ''}`}
          aria-label="Chat"
          data-tooltip={chatTooltip}
          data-tooltip-placement="right"
          data-menu-panel="chat"
          disabled={toggleDisabled.chat}
          onClick={() => onTogglePanel('chat')}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
          </svg>
        </button>
      </div>
      <div className="menu-bottom-actions">
        <button
          type="button"
          className={`menu-icon ${isPromptBuilderActive ? 'is-active' : ''}`}
          aria-label="Prompt Builder"
          data-tooltip="Prompt Builder"
          data-tooltip-placement="right"
          onClick={onOpenPromptBuilder}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 3h12l4 4v14H4z" />
            <path d="M8 11h8M8 15h8M8 19h5" />
          </svg>
        </button>
        <button
          type="button"
          className={`menu-icon ${isHelpActive ? 'is-active' : ''}`}
          aria-label="Open example project"
          data-tooltip="Onboarding & Help"
          data-tooltip-placement="right"
          onClick={onOpenHelp}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9.09 9a3 3 0 1 1 5.82 1c0 2-3 3-3 3"/>
            <path d="M12 17h.01"/>
            <circle cx="12" cy="12" r="10"/>
          </svg>
        </button>
        <button
          type="button"
          className={`menu-icon ${isFeedbackOpen ? 'is-active' : ''}`}
          aria-label="Feedback"
          data-tooltip={feedbackTooltip}
          data-tooltip-placement="right"
          disabled={isFeedbackDisabled}
          onClick={onOpenFeedback}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
            <path d="M8 9h8"/>
            <path d="M8 13h5"/>
          </svg>
        </button>
        <button
          type="button"
          className={`menu-icon menu-icon--bottom ${isSettingsOpen ? 'is-active' : ''}`}
          aria-label="Settings"
          data-tooltip="Settings"
          data-tooltip-placement="right"
          onClick={onOpenSettings}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="3"/>
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/>
          </svg>
        </button>
      </div>
    </nav>
  )
}
