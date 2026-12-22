import { describe, expect, it } from 'vitest'
import { getSuggestionCardPlacement } from '../components/suggestionCardPlacement'

describe('getSuggestionCardPlacement', () => {
  it('flips the card above the anchor when there is not enough room below', () => {
    const result = getSuggestionCardPlacement({
      anchorRect: { top: 150, left: 80, right: 120, bottom: 170 },
      surfaceRect: { top: 0, left: 0 },
      cardSize: { width: 220, height: 80 },
      scroll: { top: 0, left: 0 },
      viewport: { width: 320, height: 180 },
    })

    expect(result).toEqual({
      top: 62,
      left: 80,
      placement: 'above',
    })
  })

  it('shifts the card left when it would overflow the visible viewport on the right', () => {
    const result = getSuggestionCardPlacement({
      anchorRect: { top: 60, left: 260, right: 300, bottom: 80 },
      surfaceRect: { top: 0, left: 0 },
      cardSize: { width: 220, height: 80 },
      scroll: { top: 0, left: 0 },
      viewport: { width: 320, height: 240 },
    })

    expect(result).toEqual({
      top: 88,
      left: 80,
      placement: 'below',
    })
  })

  it('clamps the card inside the visible viewport when neither side has enough space', () => {
    const result = getSuggestionCardPlacement({
      anchorRect: { top: 70, left: 4, right: 32, bottom: 90 },
      surfaceRect: { top: 0, left: 0 },
      cardSize: { width: 220, height: 140 },
      scroll: { top: 0, left: 0 },
      viewport: { width: 200, height: 160 },
    })

    expect(result).toEqual({
      top: 8,
      left: 8,
      placement: 'above',
    })
  })
})
