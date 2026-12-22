import { describe, expect, it } from 'vitest'
import { DEFAULT_LAYOUT } from '../types/layout'
import {
  createWorkspacePanelController,
  getInitialResponsivePanelVisibility,
  getNextResponsivePanelVisibility,
  getResponsivePanelVisibilityForModeChange,
  getResponsiveWorkspaceMode,
  getWorkspacePanelState,
  transitionWorkspacePanelController,
} from './workspace-panel-state'

describe('workspace panel state', () => {
  it('uses the desktop, two-panel, and editor-first breakpoint contract', () => {
    expect(getResponsiveWorkspaceMode(1100)).toBe('desktop')
    expect(getResponsiveWorkspaceMode(481)).toBe('two-panel')
    expect(getResponsiveWorkspaceMode(480)).toBe('single-panel')
  })

  it('derives desktop layout, menu state, and toggle eligibility from the stored layout', () => {
    expect(getWorkspacePanelState({
      mode: 'desktop',
      desktopLayout: { explorer: 0, editor: 75, chat: 25 },
      responsiveVisibility: { explorer: true, editor: true, chat: false },
    })).toMatchObject({
      layout: { explorer: 0, editor: 75, chat: 25 },
      collapsed: { explorer: true, editor: false, chat: false },
      visibility: { explorer: false, editor: true, chat: true },
      toggleDisabled: { explorer: false, editor: false, chat: false },
    })
  })

  it('preserves the writer’s narrowed desktop working set when entering two-panel mode', () => {
    const desktopVisibility = { explorer: false, editor: true, chat: false }

    expect(getInitialResponsivePanelVisibility({
      mode: 'two-panel',
      desktopVisibility,
    })).toEqual(desktopVisibility)
    expect(getResponsivePanelVisibilityForModeChange({
      previousMode: 'desktop',
      nextMode: 'two-panel',
      desktopVisibility,
      responsiveVisibility: { explorer: true, editor: true, chat: false },
    })).toEqual(desktopVisibility)
  })

  it('keeps the editor plus one side panel in two-panel mode and exposes its derived view', () => {
    const visibility = getNextResponsivePanelVisibility({
      mode: 'two-panel',
      visibility: { explorer: true, editor: true, chat: false },
      panelId: 'chat',
    })

    expect(getWorkspacePanelState({
      mode: 'two-panel',
      desktopLayout: DEFAULT_LAYOUT,
      responsiveVisibility: visibility,
    })).toMatchObject({
      layout: { explorer: 0, editor: 66, chat: 34 },
      collapsed: { explorer: true, editor: false, chat: false },
      visibility: { explorer: false, editor: true, chat: true },
      sidePanel: 'chat',
    })
  })

  it('keeps exactly one non-chat panel visible and disables chat in editor-first mode', () => {
    const visibility = getNextResponsivePanelVisibility({
      mode: 'single-panel',
      visibility: { explorer: false, editor: true, chat: false },
      panelId: 'explorer',
    })

    expect(getWorkspacePanelState({
      mode: 'single-panel',
      desktopLayout: DEFAULT_LAYOUT,
      responsiveVisibility: visibility,
    })).toMatchObject({
      layout: { explorer: 100, editor: 0, chat: 0 },
      collapsed: { explorer: false, editor: true, chat: true },
      visibility: { explorer: true, editor: false, chat: false },
      toggleDisabled: { explorer: false, editor: false, chat: true },
      activePanel: 'explorer',
    })
  })

  it('persists only a completed desktop resize and derives its collapsed view', () => {
    const controller = createWorkspacePanelController({
      viewportWidth: 1280,
      desktopLayout: DEFAULT_LAYOUT,
    })

    const transition = transitionWorkspacePanelController(controller, {
      type: 'resize-completed',
      layout: { explorer: 20, editor: 80, chat: 0 },
    })

    expect(transition.persistLayout).toEqual({ explorer: 20, editor: 80, chat: 0 })
    expect(transition.view.collapsed).toEqual({ explorer: false, editor: false, chat: true })

    const compactTransition = transitionWorkspacePanelController({
      ...transition.state,
      mode: 'two-panel',
    }, {
      type: 'resize-completed',
      layout: { explorer: 20, editor: 80, chat: 0 },
    })
    expect(compactTransition.persistLayout).toBeUndefined()
  })

  it('makes reset and restore persistence decisions without application state', () => {
    const controller = createWorkspacePanelController({
      viewportWidth: 1280,
      desktopLayout: { explorer: 0, editor: 75, chat: 25 },
    })

    const reset = transitionWorkspacePanelController(controller, { type: 'reset-layout' })
    expect(reset.persistLayout).toEqual(DEFAULT_LAYOUT)
    expect(reset.view.collapsed).toEqual({ explorer: false, editor: false, chat: false })

    const restore = transitionWorkspacePanelController(reset.state, { type: 'reset-layout' })
    expect(restore.persistLayout).toEqual({ explorer: 0, editor: 75, chat: 25 })
    expect(restore.view.collapsed).toEqual({ explorer: true, editor: false, chat: false })
  })

  it('keeps desktop intent while a compact menu toggle remains transient', () => {
    const controller = createWorkspacePanelController({
      viewportWidth: 1280,
      desktopLayout: DEFAULT_LAYOUT,
    })
    const compact = transitionWorkspacePanelController(controller, {
      type: 'viewport-changed',
      viewportWidth: 700,
    })
    const toggle = transitionWorkspacePanelController(compact.state, {
      type: 'toggle-responsive-panel',
      panelId: 'chat',
    })

    expect(toggle.persistLayout).toBeUndefined()
    expect(toggle.view.layout).toEqual({ explorer: 0, editor: 66, chat: 34 })
    expect(toggle.state.desktopLayout).toEqual(DEFAULT_LAYOUT)
  })

  it('transfers focus only to an available panel across breakpoint changes', () => {
    const controller = createWorkspacePanelController({
      viewportWidth: 1280,
      desktopLayout: { explorer: 0, editor: 75, chat: 25 },
    })
    const compact = transitionWorkspacePanelController(controller, {
      type: 'viewport-changed',
      viewportWidth: 700,
      focusedPanelId: 'explorer',
    })

    expect(compact.focusTarget).toBe('editor')
    expect(compact.view.visibility).toEqual({ explorer: false, editor: true, chat: true })

    const desktop = transitionWorkspacePanelController(compact.state, {
      type: 'viewport-changed',
      viewportWidth: 1280,
      focusedPanelId: 'explorer',
    })
    expect(desktop.view.visibility).toEqual({ explorer: false, editor: true, chat: true })
    expect(desktop.focusTarget).toBe('editor')
  })
})
