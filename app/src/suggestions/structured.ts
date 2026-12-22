import type { SuggestionDraft } from './types'

export const REWRITE_SUGGESTIONS_DATA_NAME = 'rewrite-suggestions'
export const REWRITE_SUGGESTIONS_DATA_PART_TYPE = `data-${REWRITE_SUGGESTIONS_DATA_NAME}` as const
export const REWRITE_SUGGESTIONS_SCHEMA = 'rewrite-suggestions-v1'

export type RewriteSuggestionsStatus = 'partial' | 'final'

export type RewriteSuggestionsData = {
  schema: typeof REWRITE_SUGGESTIONS_SCHEMA
  status: RewriteSuggestionsStatus
  reasoning: string
  suggestions: SuggestionDraft[]
}

type StructuredDataPart = {
  type: string
  id?: string
  data?: unknown
}

const isSuggestionDraft = (value: unknown): value is SuggestionDraft => {
  if (!value || typeof value !== 'object') {
    return false
  }

  const candidate = value as Partial<SuggestionDraft>
  return (
    typeof candidate.textBefore === 'string' &&
    typeof candidate.textToReplace === 'string' &&
    typeof candidate.textAfter === 'string' &&
    typeof candidate.textReplacement === 'string' &&
    typeof candidate.reason === 'string' &&
    (candidate.author === undefined || typeof candidate.author === 'string') &&
    (candidate.position === undefined ||
      (typeof candidate.position === 'number' && Number.isFinite(candidate.position)))
  )
}

export const isRewriteSuggestionsData = (value: unknown): value is RewriteSuggestionsData => {
  if (!value || typeof value !== 'object') {
    return false
  }

  const candidate = value as Partial<RewriteSuggestionsData>
  return (
    candidate.schema === REWRITE_SUGGESTIONS_SCHEMA &&
    (candidate.status === 'partial' || candidate.status === 'final') &&
    typeof candidate.reasoning === 'string' &&
    Array.isArray(candidate.suggestions) &&
    candidate.suggestions.every(isSuggestionDraft)
  )
}

export const getRewriteSuggestionsDataFromPart = (
  part: StructuredDataPart,
): RewriteSuggestionsData | null => {
  if (part.type !== REWRITE_SUGGESTIONS_DATA_PART_TYPE) {
    return null
  }

  return isRewriteSuggestionsData(part.data) ? part.data : null
}
