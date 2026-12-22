import { describe, expect, it } from 'vitest'
import { getFloatingPopoverPosition } from './floatingPopoverPosition'

const viewport = { top: 0, right: 500, bottom: 400, left: 0 }

describe('getFloatingPopoverPosition', () => {
  it('keeps an end-aligned menu inside the right viewport edge', () => {
    const position = getFloatingPopoverPosition({
      anchorRect: { top: 40, right: 490, bottom: 70, left: 460 },
      popoverSize: { width: 180, height: 120 },
      viewport,
      placement: 'bottom-start',
      offset: 8,
      padding: 12,
    })

    expect(position.left).toBe(308)
    expect(position.top).toBe(78)
    expect(position.placement).toBe('bottom-start')
  })

  it('opens above its anchor when there is more room above than below', () => {
    const position = getFloatingPopoverPosition({
      anchorRect: { top: 350, right: 180, bottom: 380, left: 150 },
      popoverSize: { width: 180, height: 120 },
      viewport,
      placement: 'bottom-start',
      offset: 8,
      padding: 12,
    })

    expect(position.top).toBe(222)
    expect(position.maxHeight).toBe(330)
    expect(position.placement).toBe('top-start')
  })
})
