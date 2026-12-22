import { DEFAULT_LAYOUT, type CollapsedState, type PanelId, type PanelLayout } from '../types/layout'
import {
  getPanelToggleDisabledState,
  sanitizePanelLayout,
  type PanelVisibilityState,
  visibilityFromLayout,
} from './panel-visibility'

export type ResponsiveWorkspaceMode = 'desktop' | 'two-panel' | 'single-panel'
export type ResponsivePanelVisibility = Record<PanelId, boolean>

export type WorkspacePanelState = {
  layout: PanelLayout
  visibility: PanelVisibilityState
  collapsed: CollapsedState
  toggleDisabled: Record<PanelId, boolean>
  activePanel?: Exclude<PanelId, 'chat'>
  sidePanel?: Exclude<PanelId, 'editor'>
}

type PanelIntent = {
  desktopLayout: PanelLayout
  responsiveVisibility: ResponsivePanelVisibility
}

export type WorkspacePanelControllerState = PanelIntent & {
  mode: ResponsiveWorkspaceMode
  resetIntent?: PanelIntent
  onboardingIntent?: PanelIntent
}

export type WorkspacePanelView = WorkspacePanelState & {
  mode: ResponsiveWorkspaceMode
}

export type WorkspacePanelEvent =
  | { type: 'resize-completed'; layout: Record<string, number> }
  | { type: 'viewport-changed'; viewportWidth: number; focusedPanelId?: PanelId }
  | { type: 'toggle-responsive-panel'; panelId: PanelId }
  | { type: 'reset-layout' }
  | { type: 'show-all-panels' }
  | { type: 'enter-onboarding' }
  | { type: 'leave-onboarding' }

export type WorkspacePanelTransition = {
  state: WorkspacePanelControllerState
  view: WorkspacePanelView
  persistLayout?: PanelLayout
  focusTarget?: PanelId
}

export const SINGLE_PANEL_MAX_WIDTH = 480
export const TWO_PANEL_MAX_WIDTH = 1099

export const getResponsiveWorkspaceMode = (viewportWidth: number): ResponsiveWorkspaceMode => {
  if (viewportWidth <= SINGLE_PANEL_MAX_WIDTH) {
    return 'single-panel'
  }

  if (viewportWidth <= TWO_PANEL_MAX_WIDTH) {
    return 'two-panel'
  }

  return 'desktop'
}

export const getDefaultResponsivePanelVisibility = (
  mode: Exclude<ResponsiveWorkspaceMode, 'desktop'>,
): ResponsivePanelVisibility => (
  mode === 'single-panel'
    ? { explorer: false, editor: true, chat: false }
    : { explorer: true, editor: true, chat: false }
)

const getVisiblePanelIds = (visibility: ResponsivePanelVisibility) =>
  (['explorer', 'editor', 'chat'] as PanelId[]).filter((panelId) => visibility[panelId])

const MAX_VISIBLE_PANELS: Record<ResponsiveWorkspaceMode, number> = {
  desktop: 3,
  'two-panel': 2,
  'single-panel': 1,
}

export const getReducedResponsivePanelVisibility = ({
  mode,
  visibility,
}: {
  mode: Exclude<ResponsiveWorkspaceMode, 'desktop'>
  visibility: ResponsivePanelVisibility
}): ResponsivePanelVisibility => {
  const visiblePanelIds = getVisiblePanelIds(visibility)

  if (mode === 'two-panel') {
    return visiblePanelIds.length <= 2 ? visibility : { ...visibility, chat: false }
  }

  if (visibility.editor) {
    return { explorer: false, editor: true, chat: false }
  }

  if (visibility.explorer) {
    return { explorer: true, editor: false, chat: false }
  }

  // Chat is unavailable at this breakpoint, so retain a usable workspace.
  return { explorer: false, editor: true, chat: false }
}

export const getInitialResponsivePanelVisibility = ({
  mode,
  desktopVisibility,
}: {
  mode: ResponsiveWorkspaceMode
  desktopVisibility: ResponsivePanelVisibility
}): ResponsivePanelVisibility => (
  mode === 'desktop'
    ? getDefaultResponsivePanelVisibility('two-panel')
    : getReducedResponsivePanelVisibility({ mode, visibility: desktopVisibility })
)

export const getResponsivePanelVisibilityForModeChange = ({
  previousMode,
  nextMode,
  desktopVisibility,
  responsiveVisibility,
}: {
  previousMode: ResponsiveWorkspaceMode
  nextMode: ResponsiveWorkspaceMode
  desktopVisibility: ResponsivePanelVisibility
  responsiveVisibility: ResponsivePanelVisibility
}): ResponsivePanelVisibility => {
  if (nextMode === 'desktop') {
    return responsiveVisibility
  }

  if (MAX_VISIBLE_PANELS[nextMode] < MAX_VISIBLE_PANELS[previousMode]) {
    return getReducedResponsivePanelVisibility({
      mode: nextMode,
      visibility: previousMode === 'desktop' ? desktopVisibility : responsiveVisibility,
    })
  }

  return getDefaultResponsivePanelVisibility(nextMode)
}

export const getNextResponsivePanelVisibility = ({
  mode,
  visibility,
  panelId,
}: {
  mode: Exclude<ResponsiveWorkspaceMode, 'desktop'>
  visibility: ResponsivePanelVisibility
  panelId: PanelId
}): ResponsivePanelVisibility => {
  if (mode === 'single-panel') {
    if (panelId === 'chat') {
      return visibility
    }

    return {
      explorer: panelId === 'explorer',
      editor: panelId === 'editor',
      chat: false,
    }
  }

  const visiblePanelIds = getVisiblePanelIds(visibility)
  if (visibility[panelId]) {
    return visiblePanelIds.length === 1 ? visibility : { ...visibility, [panelId]: false }
  }

  if (visiblePanelIds.length < 2) {
    return { ...visibility, [panelId]: true }
  }

  const panelToReplace = visiblePanelIds.find((visiblePanelId) =>
    visiblePanelId !== panelId && visiblePanelId !== 'editor',
  ) ?? visiblePanelIds.find((visiblePanelId) => visiblePanelId !== panelId)

  return {
    ...visibility,
    [panelToReplace as PanelId]: false,
    [panelId]: true,
  }
}

export const getResponsivePanelLayout = (
  visibility: ResponsivePanelVisibility,
): PanelLayout => {
  const visiblePanelIds = getVisiblePanelIds(visibility)
  const visiblePanelId = visiblePanelIds[0]

  if (visiblePanelIds.length === 1) {
    return {
      explorer: visiblePanelId === 'explorer' ? 100 : 0,
      editor: visiblePanelId === 'editor' ? 100 : 0,
      chat: visiblePanelId === 'chat' ? 100 : 0,
    }
  }

  if (visibility.editor) {
    return visibility.chat
      ? { explorer: 0, editor: 66, chat: 34 }
      : { explorer: 34, editor: 66, chat: 0 }
  }

  return { explorer: 50, editor: 0, chat: 50 }
}

const collapsedFromVisibility = (visibility: PanelVisibilityState): CollapsedState => ({
  explorer: !visibility.explorer,
  editor: !visibility.editor,
  chat: !visibility.chat,
})

const getResponsiveToggleDisabled = ({
  mode,
  visibility,
}: {
  mode: Exclude<ResponsiveWorkspaceMode, 'desktop'>
  visibility: ResponsivePanelVisibility
}): Record<PanelId, boolean> => {
  if (mode === 'single-panel') {
    return { explorer: false, editor: false, chat: true }
  }

  const visiblePanelCount = getVisiblePanelIds(visibility).length
  return {
    explorer: visibility.explorer && visiblePanelCount === 1,
    editor: visibility.editor && visiblePanelCount === 1,
    chat: visibility.chat && visiblePanelCount === 1,
  }
}

const hasSameLayout = (left: PanelLayout, right: PanelLayout) => (
  left.explorer === right.explorer
  && left.editor === right.editor
  && left.chat === right.chat
)

export const getWorkspacePanelState = ({
  mode,
  desktopLayout,
  responsiveVisibility,
}: {
  mode: ResponsiveWorkspaceMode
  desktopLayout: PanelLayout
  responsiveVisibility?: ResponsivePanelVisibility
}): WorkspacePanelState => {
  const desktopVisibility = visibilityFromLayout(desktopLayout)
  if (mode === 'desktop') {
    return {
      layout: desktopLayout,
      visibility: desktopVisibility,
      collapsed: collapsedFromVisibility(desktopVisibility),
      toggleDisabled: getPanelToggleDisabledState(desktopVisibility),
    }
  }

  const responsiveWorkingSet = responsiveVisibility
    ?? getDefaultResponsivePanelVisibility(mode)
  const visibility = mode === 'single-panel'
    ? { ...responsiveWorkingSet, chat: false }
    : responsiveWorkingSet
  return {
    layout: getResponsivePanelLayout(visibility),
    visibility,
    collapsed: collapsedFromVisibility(visibility),
    toggleDisabled: getResponsiveToggleDisabled({ mode, visibility }),
    activePanel: mode === 'single-panel'
      ? (visibility.explorer ? 'explorer' : 'editor')
      : undefined,
    sidePanel: mode === 'two-panel'
      ? (visibility.chat ? 'chat' : visibility.explorer ? 'explorer' : undefined)
      : undefined,
  }
}

const getDefaultPanelIntent = (mode: ResponsiveWorkspaceMode): PanelIntent => ({
  desktopLayout: sanitizePanelLayout(DEFAULT_LAYOUT),
  responsiveVisibility: mode === 'single-panel'
    ? getDefaultResponsivePanelVisibility('single-panel')
    : getDefaultResponsivePanelVisibility('two-panel'),
})

const isDefaultDesktopLayout = (layout: PanelLayout) => (
  layout.explorer === DEFAULT_LAYOUT.explorer
  && layout.editor === DEFAULT_LAYOUT.editor
  && layout.chat === DEFAULT_LAYOUT.chat
)

export const getWorkspacePanelView = (
  state: WorkspacePanelControllerState,
): WorkspacePanelView => ({
  ...getWorkspacePanelState({
    mode: state.mode,
    desktopLayout: state.desktopLayout,
    responsiveVisibility: state.responsiveVisibility,
  }),
  mode: state.mode,
})

export const createWorkspacePanelController = ({
  viewportWidth,
  desktopLayout,
}: {
  viewportWidth: number
  desktopLayout: PanelLayout
}): WorkspacePanelControllerState => {
  const mode = getResponsiveWorkspaceMode(viewportWidth)
  const normalizedLayout = sanitizePanelLayout(desktopLayout)
  const desktopVisibility = visibilityFromLayout(normalizedLayout)
  return {
    mode,
    desktopLayout: normalizedLayout,
    responsiveVisibility: mode === 'desktop'
      ? getDefaultResponsivePanelVisibility('two-panel')
      : getReducedResponsivePanelVisibility({ mode, visibility: desktopVisibility }),
  }
}

const getFocusableVisiblePanel = (view: WorkspacePanelView) => (
  (['editor', 'explorer', 'chat'] as PanelId[]).find((panelId) => view.visibility[panelId])
)

const createTransition = (
  state: WorkspacePanelControllerState,
  options: Omit<WorkspacePanelTransition, 'state' | 'view'> = {},
): WorkspacePanelTransition => ({ state, view: getWorkspacePanelView(state), ...options })

export const transitionWorkspacePanelController = (
  state: WorkspacePanelControllerState,
  event: WorkspacePanelEvent,
): WorkspacePanelTransition => {
  switch (event.type) {
    case 'resize-completed': {
      if (state.mode !== 'desktop') return createTransition(state)
      const desktopLayout = sanitizePanelLayout(event.layout)
      if (hasSameLayout(state.desktopLayout, desktopLayout)) return createTransition(state)
      return createTransition({ ...state, desktopLayout }, { persistLayout: desktopLayout })
    }
    case 'viewport-changed': {
      const mode = getResponsiveWorkspaceMode(event.viewportWidth)
      if (mode === state.mode) return createTransition(state)
      const responsiveVisibility = getResponsivePanelVisibilityForModeChange({
        previousMode: state.mode,
        nextMode: mode,
        desktopVisibility: visibilityFromLayout(state.desktopLayout),
        responsiveVisibility: state.responsiveVisibility,
      })
      const nextState = { ...state, mode, responsiveVisibility }
      const view = getWorkspacePanelView(nextState)
      const focusTarget = event.focusedPanelId && !view.visibility[event.focusedPanelId]
        ? getFocusableVisiblePanel(view)
        : undefined
      return { state: nextState, view, focusTarget }
    }
    case 'toggle-responsive-panel': {
      if (state.mode === 'desktop') return createTransition(state)
      return createTransition({
        ...state,
        responsiveVisibility: getNextResponsivePanelVisibility({
          mode: state.mode,
          visibility: state.responsiveVisibility,
          panelId: event.panelId,
        }),
      })
    }
    case 'reset-layout': {
      const shouldRestore = isDefaultDesktopLayout(state.desktopLayout) && state.resetIntent
      const intent = shouldRestore ? state.resetIntent : getDefaultPanelIntent(state.mode)
      const resetIntent = shouldRestore
        ? state.resetIntent
        : { desktopLayout: state.desktopLayout, responsiveVisibility: state.responsiveVisibility }
      const nextState = { ...state, ...intent, resetIntent }
      return createTransition(nextState, { persistLayout: nextState.desktopLayout })
    }
    case 'show-all-panels': {
      const nextState = { ...state, ...getDefaultPanelIntent(state.mode) }
      return createTransition(nextState, { persistLayout: nextState.desktopLayout })
    }
    case 'enter-onboarding': {
      if (state.onboardingIntent) return createTransition(state)
      return createTransition({
        ...state,
        ...getDefaultPanelIntent(state.mode),
        onboardingIntent: {
          desktopLayout: state.desktopLayout,
          responsiveVisibility: state.responsiveVisibility,
        },
      })
    }
    case 'leave-onboarding': {
      if (!state.onboardingIntent) return createTransition(state)
      const { onboardingIntent, ...nextState } = state
      return createTransition({ ...nextState, ...onboardingIntent })
    }
  }
}
