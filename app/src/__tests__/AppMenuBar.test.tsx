import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { MenuBar } from '../components/MenuBar'

it('shows the global AI switch in the menu and forwards changes', async () => {
  const onToggleAiFeatures = vi.fn()
  const props = {
    collapsed: { explorer: false, editor: false, chat: false },
    toggleDisabled: { explorer: false, editor: false, chat: false },
    editorTooltip: 'Editor', chatTooltip: 'Chat',
    onHomeClick: vi.fn(), onTogglePanel: vi.fn(), onOpenHelp: vi.fn(),
    isHelpActive: false, onOpenSettings: vi.fn(), isSettingsOpen: false,
    onOpenPromptBuilder: vi.fn(), isPromptBuilderActive: false,
    isAiFeaturesEnabled: false, onToggleAiFeatures,
  }
  const { rerender } = render(<MenuBar {...props} />)
  const toggle = within(screen.getByRole('navigation', { name: 'Application menu' })).getByRole('switch', { name: 'AI Features' })
  expect(toggle).toHaveAttribute('aria-checked', 'false')
  await userEvent.setup().click(toggle)
  expect(onToggleAiFeatures).toHaveBeenCalledOnce()
  rerender(<MenuBar {...props} isAiFeaturesEnabled />)
  expect(toggle).toHaveAttribute('aria-checked', 'true')
})
