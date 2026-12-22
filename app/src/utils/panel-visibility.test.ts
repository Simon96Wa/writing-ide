import { describe, expect, it } from 'vitest'
import { DEFAULT_LAYOUT } from '../types/layout'
import {
  getNextPanelVisibilityState,
  getPanelToggleDisabledState,
  isPanelVisibilityAllowed,
  sanitizePanelLayout,
  sanitizePanelVisibilityState,
  type PanelVisibilityState,
} from './panel-visibility'

describe('panel visibility rules', () => {
  it('allows every non-empty panel combination', () => {
    const allowedStates: PanelVisibilityState[] = [
      { explorer: true, editor: true, chat: true },
      { explorer: true, editor: true, chat: false },
      { explorer: true, editor: false, chat: true },
      { explorer: false, editor: true, chat: true },
      { explorer: false, editor: true, chat: false },
      { explorer: true, editor: false, chat: false },
      { explorer: false, editor: false, chat: true },
    ]
    const blockedStates: PanelVisibilityState[] = [
      { explorer: false, editor: false, chat: false },
    ]

    for (const state of allowedStates) {
      expect(isPanelVisibilityAllowed(state)).toBe(true)
    }

    for (const state of blockedStates) {
      expect(isPanelVisibilityAllowed(state)).toBe(false)
    }
  })

  it('repairs only an empty visibility state by reopening the editor', () => {
    expect(
      sanitizePanelVisibilityState({ explorer: true, editor: false, chat: false }),
    ).toEqual({ explorer: true, editor: false, chat: false })
    expect(
      sanitizePanelVisibilityState({ explorer: false, editor: false, chat: true }),
    ).toEqual({ explorer: false, editor: false, chat: true })
    expect(
      sanitizePanelVisibilityState({ explorer: false, editor: false, chat: false }),
    ).toEqual({ explorer: false, editor: true, chat: false })
  })

  it('blocks only the transition that would hide the final panel', () => {
    expect(
      getPanelToggleDisabledState({ explorer: true, editor: false, chat: true }),
    ).toEqual({ explorer: false, editor: false, chat: false })
    expect(
      getPanelToggleDisabledState({ explorer: false, editor: true, chat: false }),
    ).toEqual({ explorer: false, editor: true, chat: false })
    expect(
      getPanelToggleDisabledState({ explorer: true, editor: true, chat: true }),
    ).toEqual({ explorer: false, editor: false, chat: false })
  })

  it('returns null only when a toggle would leave no visible panel', () => {
    expect(
      getNextPanelVisibilityState({ explorer: true, editor: false, chat: true }, 'chat'),
    ).toEqual({ explorer: true, editor: false, chat: false })
    expect(
      getNextPanelVisibilityState({ explorer: false, editor: true, chat: false }, 'editor'),
    ).toBeNull()
    expect(
      getNextPanelVisibilityState({ explorer: false, editor: true, chat: true }, 'chat'),
    ).toEqual({ explorer: false, editor: true, chat: false })
  })

  it('sanitizes invalid stored layouts before the app restores them', () => {
    expect(
      sanitizePanelLayout({ explorer: 22, editor: 0, chat: 0 }),
    ).toEqual({ explorer: 100, editor: 0, chat: 0 })
    expect(
      sanitizePanelLayout({ explorer: 0, editor: 0, chat: 22 }),
    ).toEqual({ explorer: 0, editor: 0, chat: 100 })
    expect(
      sanitizePanelLayout({ explorer: 0, editor: 0, chat: 0 }),
    ).toEqual({ explorer: 0, editor: 100, chat: 0 })
    expect(
      sanitizePanelLayout(DEFAULT_LAYOUT),
    ).toEqual(DEFAULT_LAYOUT)
  })
})
