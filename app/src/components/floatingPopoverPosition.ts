export type FloatingPopoverPlacement = 'bottom-start' | 'bottom-end' | 'top-start' | 'top-end'

export type FloatingPopoverRect = {
  top: number
  right: number
  bottom: number
  left: number
}

export type FloatingPopoverSize = {
  width: number
  height: number
}

export type FloatingPopoverViewport = {
  top: number
  right: number
  bottom: number
  left: number
}

export type FloatingPopoverPosition = {
  top: number
  left: number
  maxHeight: number
  placement: FloatingPopoverPlacement
}

type GetFloatingPopoverPositionOptions = {
  anchorRect: FloatingPopoverRect
  popoverSize: FloatingPopoverSize
  viewport: FloatingPopoverViewport
  placement: FloatingPopoverPlacement
  offset: number
  padding: number
}

/**
 * Keeps a portalled popover inside the visual viewport. CSS cannot solve this
 * consistently because any scroll or clipped ancestor wins over z-index.
 */
export function getFloatingPopoverPosition({
  anchorRect,
  popoverSize,
  viewport,
  placement,
  offset,
  padding,
}: GetFloatingPopoverPositionOptions): FloatingPopoverPosition {
  const prefersTop = placement.startsWith('top')
  const alignsEnd = placement.endsWith('end')
  const viewportTop = viewport.top + padding
  const viewportBottom = viewport.bottom - padding
  const viewportLeft = viewport.left + padding
  const viewportRight = viewport.right - padding
  const roomAbove = Math.max(0, anchorRect.top - offset - viewportTop)
  const roomBelow = Math.max(0, viewportBottom - anchorRect.bottom - offset)

  let opensAbove = prefersTop
  if (prefersTop && popoverSize.height > roomAbove && roomBelow > roomAbove) {
    opensAbove = false
  } else if (!prefersTop && popoverSize.height > roomBelow && roomAbove > roomBelow) {
    opensAbove = true
  }

  const availableHeight = opensAbove ? roomAbove : roomBelow
  const top = opensAbove
    ? Math.max(viewportTop, anchorRect.top - offset - popoverSize.height)
    : Math.min(anchorRect.bottom + offset, Math.max(viewportTop, viewportBottom - Math.min(popoverSize.height, availableHeight)))
  const preferredLeft = alignsEnd ? anchorRect.right - popoverSize.width : anchorRect.left
  const left = Math.min(
    Math.max(viewportLeft, preferredLeft),
    Math.max(viewportLeft, viewportRight - popoverSize.width),
  )
  const resolvedPlacement = `${opensAbove ? 'top' : 'bottom'}-${alignsEnd ? 'end' : 'start'}` as FloatingPopoverPlacement

  return {
    top,
    left,
    maxHeight: availableHeight,
    placement: resolvedPlacement,
  }
}
