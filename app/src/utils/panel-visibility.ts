import {
  DEFAULT_LAYOUT,
  normalizeLayout,
  type CollapsedState,
  type PanelId,
  type PanelLayout,
} from '../types/layout'

export type PanelVisibilityState = Record<PanelId, boolean>

export const PANEL_IDS: PanelId[] = ['explorer', 'editor', 'chat']

const visiblePanelIds = (visibility: PanelVisibilityState) =>
  PANEL_IDS.filter((panelId) => visibility[panelId])

const getDefaultVisiblePanelSize = (panelId: PanelId) => DEFAULT_LAYOUT[panelId]

export const visibilityFromCollapsedState = (
  collapsed: CollapsedState,
): PanelVisibilityState => ({
  explorer: !collapsed.explorer,
  editor: !collapsed.editor,
  chat: !collapsed.chat,
})

export const visibilityFromLayout = (layout: PanelLayout): PanelVisibilityState => ({
  explorer: layout.explorer > 0,
  editor: layout.editor > 0,
  chat: layout.chat > 0,
})

export const isPanelVisibilityAllowed = (visibility: PanelVisibilityState) =>
  visiblePanelIds(visibility).length > 0

export const sanitizePanelVisibilityState = (
  visibility: PanelVisibilityState,
): PanelVisibilityState => {
  if (isPanelVisibilityAllowed(visibility)) {
    return visibility
  }

  return {
    ...visibility,
    editor: true,
  }
}

const withVisiblePanelSizes = (
  layout: PanelLayout,
  visibility: PanelVisibilityState,
): PanelLayout => {
  const nextLayout: PanelLayout = {
    explorer: visibility.explorer ? layout.explorer : 0,
    editor: visibility.editor ? layout.editor : 0,
    chat: visibility.chat ? layout.chat : 0,
  }
  const missingVisiblePanels = visiblePanelIds(visibility).filter(
    (panelId) => nextLayout[panelId] <= 0,
  )

  if (!missingVisiblePanels.length) {
    const visibleTotal = visiblePanelIds(visibility).reduce(
      (total, panelId) => total + Math.max(0, nextLayout[panelId]),
      0,
    )

    if (visibleTotal === 100 || visibleTotal <= 0) {
      return nextLayout
    }

    for (const panelId of visiblePanelIds(visibility)) {
      nextLayout[panelId] = (Math.max(0, nextLayout[panelId]) / visibleTotal) * 100
    }

    return nextLayout
  }

  const assignedVisibleTotal = visiblePanelIds(visibility).reduce(
    (total, panelId) => total + Math.max(0, nextLayout[panelId]),
    0,
  )
  const remaining = Math.max(0, 100 - assignedVisibleTotal)

  if (missingVisiblePanels.length === 1 && remaining > 0) {
    nextLayout[missingVisiblePanels[0]] = remaining
    return nextLayout
  }

  const defaultMissingTotal = missingVisiblePanels.reduce(
    (total, panelId) => total + getDefaultVisiblePanelSize(panelId),
    0,
  )

  for (const panelId of missingVisiblePanels) {
    if (remaining > 0 && defaultMissingTotal > 0) {
      nextLayout[panelId] = remaining * (getDefaultVisiblePanelSize(panelId) / defaultMissingTotal)
      continue
    }

    nextLayout[panelId] = getDefaultVisiblePanelSize(panelId)
  }

  return nextLayout
}

export const sanitizePanelLayout = (layout: Partial<PanelLayout>): PanelLayout => {
  const normalized = normalizeLayout(layout)
  const sanitizedVisibility = sanitizePanelVisibilityState(visibilityFromLayout(normalized))
  return withVisiblePanelSizes(normalized, sanitizedVisibility)
}

export const getNextPanelVisibilityState = (
  visibility: PanelVisibilityState,
  panelId: PanelId,
): PanelVisibilityState | null => {
  const nextVisibility = {
    ...visibility,
    [panelId]: !visibility[panelId],
  }

  return isPanelVisibilityAllowed(nextVisibility) ? nextVisibility : null
}

export const getPanelToggleDisabledState = (
  visibility: PanelVisibilityState,
): Record<PanelId, boolean> => ({
  explorer: getNextPanelVisibilityState(visibility, 'explorer') === null,
  editor: getNextPanelVisibilityState(visibility, 'editor') === null,
  chat: getNextPanelVisibilityState(visibility, 'chat') === null,
})
