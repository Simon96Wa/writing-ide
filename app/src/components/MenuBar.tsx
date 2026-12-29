import { ChatIcon, ExplorerIcon, HelpIcon, PromptBuilderIcon, SettingsIcon } from './WorkspaceIcons'
import type { PanelId } from '../types/layout'
import { AiFeaturesToggle } from './AiFeaturesToggle'

type MenuBarProps = {
  collapsed: { explorer: boolean; editor: boolean; chat: boolean }
  toggleDisabled: Record<PanelId, boolean>
  editorTooltip: string
  chatTooltip: string
  onHomeClick: () => void
  onTogglePanel: (panelId: PanelId) => void
  onOpenHelp: () => void
  isHelpActive: boolean
  onOpenSettings: () => void
  isSettingsOpen: boolean
  onOpenPromptBuilder: () => void
  isPromptBuilderActive: boolean
  isAiFeaturesEnabled: boolean
  onToggleAiFeatures: () => void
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
  onOpenSettings,
  isSettingsOpen,
  onOpenPromptBuilder,
  isPromptBuilderActive,
  isAiFeaturesEnabled,
  onToggleAiFeatures,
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
          <ExplorerIcon />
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
          <ChatIcon />
        </button>
      </div>
      <div className="menu-bottom-actions">
        <AiFeaturesToggle isEnabled={isAiFeaturesEnabled} onToggle={onToggleAiFeatures} />
        <button
          type="button"
          className={`menu-icon ${isPromptBuilderActive ? 'is-active' : ''}`}
          aria-label="Prompt Builder"
          data-tooltip="Prompt Builder"
          data-tooltip-placement="right"
          data-menu-panel="prompt-builder"
          onClick={onOpenPromptBuilder}
        >
          <PromptBuilderIcon />
        </button>
        <button
          type="button"
          className={`menu-icon ${isHelpActive ? 'is-active' : ''}`}
          aria-label="Open example project"
          aria-pressed={isHelpActive}
          data-tooltip="Onboarding & Help"
          data-tooltip-placement="right"
          data-menu-panel="help"
          onClick={onOpenHelp}
        >
          <HelpIcon />
        </button>
        <button
          type="button"
          className={`menu-icon menu-icon--bottom ${isSettingsOpen ? 'is-active' : ''}`}
          aria-label="Settings"
          data-tooltip="Settings"
          data-tooltip-placement="right"
          data-menu-panel="settings"
          onClick={onOpenSettings}
        >
          <SettingsIcon />
        </button>
      </div>
    </nav>
  )
}
