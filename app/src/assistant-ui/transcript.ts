export type SuggestionBatchState = 'fresh' | 'stale'

export const getSuggestionStatusLabel = (count: number, state: SuggestionBatchState) => {
  const noun = count === 1 ? 'suggestion' : 'suggestions'
  return state === 'stale'
    ? `${count} ${noun} stale.`
    : `${count} ${noun} generated.`
}
