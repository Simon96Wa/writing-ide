export type SuggestionCardPlacement = {
  top: number
  left: number
  placement: 'above' | 'below'
}

type SuggestionCardPlacementInput = {
  anchorRect: Pick<DOMRect, 'top' | 'left' | 'right' | 'bottom'>
  surfaceRect: Pick<DOMRect, 'top' | 'left'>
  cardSize: {
    width: number
    height: number
  }
  scroll: {
    top: number
    left: number
  }
  viewport: {
    width: number
    height: number
  }
  offset?: number
  padding?: number
}

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)

export const getSuggestionCardPlacement = ({
  anchorRect,
  surfaceRect,
  cardSize,
  scroll,
  viewport,
  offset = 8,
  padding = 8,
}: SuggestionCardPlacementInput): SuggestionCardPlacement => {
  const anchorTop = anchorRect.top - surfaceRect.top + scroll.top
  const anchorBottom = anchorRect.bottom - surfaceRect.top + scroll.top
  const anchorLeft = anchorRect.left - surfaceRect.left + scroll.left
  const anchorRight = anchorRect.right - surfaceRect.left + scroll.left

  const viewportTop = scroll.top
  const viewportBottom = scroll.top + viewport.height
  const viewportLeft = scroll.left
  const viewportRight = scroll.left + viewport.width

  const preferredBelowTop = anchorBottom + offset
  const preferredAboveTop = anchorTop - offset - cardSize.height
  const canPlaceBelow = preferredBelowTop + cardSize.height <= viewportBottom - padding
  const canPlaceAbove = preferredAboveTop >= viewportTop + padding

  let placement: SuggestionCardPlacement['placement'] = 'below'
  let top = preferredBelowTop

  if (!canPlaceBelow) {
    if (canPlaceAbove) {
      placement = 'above'
      top = preferredAboveTop
    } else {
      const belowOverflow = preferredBelowTop + cardSize.height - (viewportBottom - padding)
      const aboveOverflow = viewportTop + padding - preferredAboveTop

      if (aboveOverflow <= belowOverflow) {
        placement = 'above'
        top = preferredAboveTop
      }
    }
  }

  const minTop = viewportTop + padding
  const maxTop = Math.max(minTop, viewportBottom - cardSize.height - padding)
  const minLeft = viewportLeft + padding
  const maxLeft = Math.max(minLeft, viewportRight - cardSize.width - padding)

  const preferredLeft =
    anchorLeft + cardSize.width <= viewportRight - padding ? anchorLeft : anchorRight - cardSize.width

  return {
    top: clamp(top, minTop, maxTop),
    left: clamp(preferredLeft, minLeft, maxLeft),
    placement,
  }
}
