import type { SuggestionDraft } from './types'

export type AnchoredMatch = {
  start: number
  end: number
}

export type ResolvedSuggestionMatch<T extends SuggestionDraft = SuggestionDraft> = {
  suggestion: T
  start: number
  end: number
}

export type SuggestionBatchResolution<T extends SuggestionDraft = SuggestionDraft> = {
  resolved: ResolvedSuggestionMatch<T>[]
  missing: T[]
  ambiguous: T[]
}

type NormalizedMap = {
  text: string
  map: number[]
}

type CandidateMatch = AnchoredMatch & {
  beforeScore: number
  afterScore: number
  fullHintCount: number
  contextScore: number
  positionDistance: number | null
}

const HTML_ENTITIES = [
  ['&nbsp;', '\u00A0'],
  ['&#160;', '\u00A0'],
  ['&#xa0;', '\u00A0'],
  ['&gt;', '>'],
  ['&#62;', '>'],
  ['&#x3e;', '>'],
  ['&lt;', '<'],
  ['&#60;', '<'],
  ['&#x3c;', '<'],
  ['&amp;', '&'],
  ['&#38;', '&'],
  ['&#x26;', '&'],
] as const

const stripListMarkers = (value: string): string =>
  value.replace(/(^|\n)\s*[-*+]\s+/g, '$1')

const stripMarkdownHeadingMarkers = (value: string): string =>
  value.replace(/(^|\n)\s{0,3}#{1,6}[ \t]+/g, '$1')

const stripMarkdownInlineFormatting = (value: string): string => {
  let next = value

  while (true) {
    const stripped = next
      .replace(/(\*\*|__)(?=\S)([^\n]*?\S)\1/g, '$2')
      .replace(/(\*|_)(?=\S)([^\n]*?\S)\1/g, '$2')
      .replace(/~~(?=\S)([^\n]*?\S)~~/g, '$1')
      .replace(/`([^`\n]+)`/g, '$1')

    if (stripped === next) {
      return stripped
    }

    next = stripped
  }
}

const normalizeWithMap = (text: string): NormalizedMap => {
  let normalized = ''
  const map: number[] = []
  let inWhitespace = false

  for (let index = 0; index < text.length; index += 1) {
    const entity = HTML_ENTITIES.find(([encoded]) =>
      text.slice(index, index + encoded.length).toLowerCase() === encoded,
    )
    const char = entity ? entity[1] : text[index]

    if (/\s/.test(char)) {
      if (inWhitespace) {
        if (entity) {
          index += entity[0].length - 1
        }
        continue
      }
      normalized += ' '
      map.push(index)
      inWhitespace = true
      if (entity) {
        index += entity[0].length - 1
      }
      continue
    }

    normalized += char
    map.push(index)
    inWhitespace = false
    if (entity) {
      index += entity[0].length - 1
    }
  }

  return { text: normalized, map }
}

const normalize = (text: string): string => normalizeWithMap(text).text

const normalizeForSuggestion = (text: string): string =>
  normalize(stripMarkdownInlineFormatting(stripMarkdownHeadingMarkers(stripListMarkers(text))))

const normalizeBoundarySpacing = (
  before: string,
  replace: string,
  after: string,
): { before: string; replace: string; after: string } => {
  const nextBefore = before
  let nextReplace = replace
  let nextAfter = after

  if (nextBefore.endsWith(' ') && nextReplace.startsWith(' ')) {
    nextReplace = nextReplace.slice(1)
  }
  if (nextReplace.endsWith(' ') && nextAfter.startsWith(' ')) {
    nextAfter = nextAfter.slice(1)
  }

  return { before: nextBefore, replace: nextReplace, after: nextAfter }
}

const getSuffixMatchLength = (source: string, suffix: string): number => {
  const maxLength = Math.min(source.length, suffix.length)
  let matched = 0

  for (let offset = 1; offset <= maxLength; offset += 1) {
    if (source[source.length - offset] !== suffix[suffix.length - offset]) {
      break
    }
    matched = offset
  }

  return matched
}

const getPrefixMatchLength = (source: string, prefix: string): number => {
  const maxLength = Math.min(source.length, prefix.length)
  let matched = 0

  for (let offset = 0; offset < maxLength; offset += 1) {
    if (source[offset] !== prefix[offset]) {
      break
    }
    matched = offset + 1
  }

  return matched
}

const overlapsRange = (left: AnchoredMatch, right: AnchoredMatch): boolean =>
  left.start < right.end && right.start < left.end

const compareCandidates = (left: CandidateMatch, right: CandidateMatch): number => {
  if (left.fullHintCount !== right.fullHintCount) {
    return right.fullHintCount - left.fullHintCount
  }
  if (left.contextScore !== right.contextScore) {
    return right.contextScore - left.contextScore
  }
  if (left.positionDistance !== null && right.positionDistance !== null) {
    if (left.positionDistance !== right.positionDistance) {
      return left.positionDistance - right.positionDistance
    }
  }
  return 0
}

const getPositionDistance = (
  suggestion: SuggestionDraft,
  position: number,
): number | null =>
  typeof suggestion.position === 'number' && Number.isFinite(suggestion.position)
    ? Math.abs(position - suggestion.position)
    : null

const getBoundaryIndex = (normalizedText: NormalizedMap, index: number): number | null => {
  if (index <= 0) {
    return 0
  }

  const direct = normalizedText.map[index]
  if (direct !== undefined) {
    return direct
  }

  const previous = normalizedText.map[index - 1]
  return previous !== undefined ? previous + 1 : null
}

const buildInsertionCandidateMatches = (
  normalizedText: NormalizedMap,
  suggestion: SuggestionDraft,
  normalizedBefore: string,
  normalizedAfter: string,
): CandidateMatch[] => {
  if (!normalizedBefore && !normalizedAfter) {
    return []
  }

  const matches: CandidateMatch[] = []

  for (let index = 0; index <= normalizedText.text.length; index += 1) {
    const beforeContext = normalizedText.text.slice(
      Math.max(0, index - normalizedBefore.length),
      index,
    )
    const afterContext = normalizedText.text.slice(
      index,
      index + normalizedAfter.length,
    )
    const beforeScore = getSuffixMatchLength(beforeContext, normalizedBefore)
    const afterScore = getPrefixMatchLength(afterContext, normalizedAfter)
    const fullHintCount =
      Number(normalizedBefore.length > 0 && beforeScore === normalizedBefore.length) +
      Number(normalizedAfter.length > 0 && afterScore === normalizedAfter.length)

    if (fullHintCount === 0) {
      continue
    }

    const boundaryIndex = getBoundaryIndex(normalizedText, index)
    if (boundaryIndex === null) {
      continue
    }

    matches.push({
      start: boundaryIndex,
      end: boundaryIndex,
      beforeScore,
      afterScore,
      fullHintCount,
      contextScore: beforeScore + afterScore,
      positionDistance: getPositionDistance(suggestion, boundaryIndex),
    })
  }

  return matches
}

const buildCandidateMatches = (
  normalizedText: NormalizedMap,
  suggestion: SuggestionDraft,
): CandidateMatch[] => {
  const normalizedBefore = normalizeForSuggestion(suggestion.textBefore)
  const normalizedReplace = normalizeForSuggestion(suggestion.textToReplace)
  const normalizedAfter = normalizeForSuggestion(suggestion.textAfter)
  const normalized = normalizeBoundarySpacing(
    normalizedBefore,
    normalizedReplace,
    normalizedAfter,
  )

  const isEmptyDocumentInsertion =
    normalizedText.text.length === 0 &&
    normalized.before.length === 0 &&
    normalized.replace.length === 0 &&
    normalized.after.length === 0
  if (isEmptyDocumentInsertion) {
    return [
      {
        start: 0,
        end: 0,
        beforeScore: 0,
        afterScore: 0,
        fullHintCount: 0,
        contextScore: 0,
        positionDistance: getPositionDistance(suggestion, 0),
      },
    ]
  }

  if (!normalized.replace) {
    return buildInsertionCandidateMatches(
      normalizedText,
      suggestion,
      normalized.before,
      normalized.after,
    )
  }

  const matches: CandidateMatch[] = []
  let index = normalizedText.text.indexOf(normalized.replace)

  while (index !== -1) {
    const endNormalized = index + normalized.replace.length
    const start = normalizedText.map[index]
    const endBase = normalizedText.map[endNormalized - 1]

    if (start !== undefined && endBase !== undefined) {
      const beforeContext = normalizedText.text.slice(
        Math.max(0, index - normalized.before.length),
        index,
      )
      const afterContext = normalizedText.text.slice(
        endNormalized,
        endNormalized + normalized.after.length,
      )
      const beforeScore = getSuffixMatchLength(beforeContext, normalized.before)
      const afterScore = getPrefixMatchLength(afterContext, normalized.after)
      const fullHintCount =
        Number(normalized.before.length > 0 && beforeScore === normalized.before.length) +
        Number(normalized.after.length > 0 && afterScore === normalized.after.length)

      matches.push({
        start,
        end: endBase + 1,
        beforeScore,
        afterScore,
        fullHintCount,
        contextScore: beforeScore + afterScore,
        positionDistance: getPositionDistance(suggestion, start),
      })
    }

    index = normalizedText.text.indexOf(normalized.replace, index + 1)
  }

  return matches
}

export const resolveSuggestionBatch = <T extends SuggestionDraft>(
  text: string,
  suggestions: T[],
  options?: { occupiedRanges?: AnchoredMatch[] },
): SuggestionBatchResolution<T> => {
  const normalizedText = normalizeWithMap(text)
  const occupiedRanges = [...(options?.occupiedRanges ?? [])]
  const resolved: ResolvedSuggestionMatch<T>[] = []
  const missing: T[] = []
  const ambiguous: T[] = []
  let lastResolvedEnd: number | null = null

  suggestions.forEach((suggestion) => {
    const candidates = buildCandidateMatches(normalizedText, suggestion)
    if (!candidates.length) {
      missing.push(suggestion)
      return
    }

    let available = candidates.filter(
      (candidate) => !occupiedRanges.some((range) => overlapsRange(candidate, range)),
    )
    if (!available.length) {
      ambiguous.push(suggestion)
      return
    }

    if (lastResolvedEnd !== null) {
      const previousResolvedEnd = lastResolvedEnd
      const forwardCandidates = available.filter(
        (candidate) => candidate.start >= previousResolvedEnd,
      )
      if (forwardCandidates.length) {
        available = forwardCandidates
      }
    }

    const ranked = [...available].sort(compareCandidates)
    const best = ranked[0]
    const runnerUp = ranked[1]
    if (!best || (runnerUp && compareCandidates(best, runnerUp) === 0)) {
      ambiguous.push(suggestion)
      return
    }

    occupiedRanges.push({ start: best.start, end: best.end })
    resolved.push({ suggestion, start: best.start, end: best.end })
    lastResolvedEnd = best.end
  })

  return { resolved, missing, ambiguous }
}
