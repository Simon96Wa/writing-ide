import { describe, expect, it } from 'vitest'
import { getSuggestionStatusLabel } from './transcript'

describe('assistant transcript status label', () => {
  it('builds localized status labels for fresh and stale batches', () => {
    expect(getSuggestionStatusLabel(1, 'fresh')).toBe('1 suggestion generated.')
    expect(getSuggestionStatusLabel(2, 'stale')).toBe('2 suggestions stale.')
  })
})
