import { Extension } from '@tiptap/core'
import { Plugin, PluginKey, type EditorState, type Transaction } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { resolveSuggestionBatch } from './matcher'
import { suggestionStore } from './store'
import type { Suggestion } from './types'

type TextIndexMap = {
  text: string
  positions: number[]
  indicesByPosition: Map<number, number>
}

type DropStats = {
  ids: string[]
  missing: number
  ambiguous: number
}

export type ResolvedSuggestion = {
  suggestion: Suggestion
  from: number
  to: number
}

export type SuggestionRange = {
  from: number
  to: number
}

type SuggestionPluginState = {
  decorations: DecorationSet
  ranges: Record<string, SuggestionRange>
}

const EMPTY_DROPS: DropStats = { ids: [], missing: 0, ambiguous: 0 }
export const SKIP_SUGGESTION_TEXT_SYNC_META = 'skipSuggestionTextSync'

const suggestionPluginKey = new PluginKey<SuggestionPluginState>('suggestionDecorations')

const buildTextIndexMap = (doc: ProseMirrorNode, blockSeparator = '\n'): TextIndexMap => {
  const positions: number[] = []
  const indicesByPosition = new Map<number, number>()
  let text = ''

  const pushChar = (char: string, pos: number) => {
    indicesByPosition.set(pos, positions.length)
    text += char
    positions.push(pos)
  }

  doc.descendants((node, pos) => {
    if (node.isTextblock && node.childCount > 0 && text.length > 0) {
      pushChar(blockSeparator, pos)
    }

    if (!node.isText) {
      return
    }

    const content = node.text ?? ''
    for (let index = 0; index < content.length; index += 1) {
      pushChar(content[index], pos + index)
    }
  })

  return { text, positions, indicesByPosition }
}

const getDocTextInRange = (doc: ProseMirrorNode, from: number, to: number): string =>
  doc.textBetween(from, to, '\n')

export const buildWarningMessage = (stats: DropStats): string | null => {
  if (!stats.ids.length) return null
  const total = stats.missing + stats.ambiguous
  if (total === 0) return null
  if (stats.missing && stats.ambiguous) {
    return `${total} suggestions could not be applied.`
  }
  if (stats.missing) {
    return `${stats.missing} suggestions could not be found.`
  }
  return `${stats.ambiguous} suggestions were ambiguous.`
}

export const resolveSuggestions = (
  doc: ProseMirrorNode,
  suggestions: Suggestion[],
  options?: { occupiedRanges?: SuggestionRange[] },
): { resolved: ResolvedSuggestion[]; drops: DropStats } => {
  const { text, positions, indicesByPosition } = buildTextIndexMap(doc)
  const occupiedRanges =
    options?.occupiedRanges?.flatMap((range) => {
      const start = indicesByPosition.get(range.from)
      const endBase = indicesByPosition.get(range.to - 1)
      if (start === undefined || endBase === undefined) {
        return []
      }
      return [{ start, end: endBase + 1 }]
    }) ?? []
  const batch = resolveSuggestionBatch(text, suggestions, { occupiedRanges })
  const resolved: ResolvedSuggestion[] = []
  const drops: DropStats = {
    ids: [...batch.missing, ...batch.ambiguous].map((suggestion) => suggestion.id),
    missing: batch.missing.length,
    ambiguous: batch.ambiguous.length,
  }

  const getInsertionPos = (index: number): number | null => {
    if (positions.length === 0) {
      return 1
    }

    const direct = positions[index]
    if (direct !== undefined) {
      return direct
    }

    if (index <= 0) {
      return positions[0] ?? null
    }

    const previous = positions[index - 1]
    if (previous !== undefined) {
      return previous + 1
    }

    return null
  }

  batch.resolved.forEach(({ suggestion, start, end }) => {
    if (start === end) {
      const insertionPos = getInsertionPos(start)
      if (insertionPos === null) {
        drops.ids.push(suggestion.id)
        drops.missing += 1
        return
      }

      resolved.push({
        suggestion,
        from: insertionPos,
        to: insertionPos,
      })
      return
    }

    const startPos = positions[start]
    const endPos = positions[end - 1]
    if (startPos === undefined || endPos === undefined) {
      drops.ids.push(suggestion.id)
      drops.missing += 1
      return
    }

    resolved.push({
      suggestion,
      from: startPos,
      to: endPos + 1,
    })
  })

  return { resolved, drops }
}

const mapRangesThroughTransaction = (
  ranges: Record<string, SuggestionRange>,
  tr: Transaction,
): Record<string, SuggestionRange> => {
  const nextRanges: Record<string, SuggestionRange> = {}

  Object.entries(ranges).forEach(([id, range]) => {
    const from = tr.mapping.map(range.from, -1)
    const to = tr.mapping.map(range.to, 1)
    if (Number.isNaN(from) || Number.isNaN(to) || to <= from) {
      return
    }
    nextRanges[id] = { from, to }
  })

  return nextRanges
}

const resolveMissingRanges = (
  doc: ProseMirrorNode,
  suggestions: Suggestion[],
  currentRanges: Record<string, SuggestionRange>,
): { ranges: Record<string, SuggestionRange>; drops: DropStats } => {
  const unresolved = suggestions.filter((suggestion) => !currentRanges[suggestion.id])
  if (!unresolved.length) {
    return { ranges: currentRanges, drops: EMPTY_DROPS }
  }

  const { resolved, drops } = resolveSuggestions(doc, unresolved, {
    occupiedRanges: Object.values(currentRanges),
  })
  const nextRanges = { ...currentRanges }
  resolved.forEach(({ suggestion, from, to }) => {
    nextRanges[suggestion.id] = { from, to }
  })

  return { ranges: nextRanges, drops }
}

const buildDecorations = (
  doc: ProseMirrorNode,
  suggestions: Suggestion[],
  enabled: boolean,
  ranges: Record<string, SuggestionRange>,
  activeSuggestionId: string | null,
): DecorationSet => {
  if (!enabled || !suggestions.length) {
    return DecorationSet.empty
  }

  const decorations: Decoration[] = []

  suggestions.forEach((suggestion) => {
    const range = ranges[suggestion.id]
    if (!range) {
      return
    }
    const isActive = suggestion.id === activeSuggestionId

    decorations.push(
      Decoration.inline(range.from, range.to, {
        class: `suggestion-delete${isActive ? ' is-active' : ''}`,
        'data-suggestion-id': suggestion.id,
        'data-suggestion-reason': suggestion.reason,
        'data-suggestion-author': suggestion.author,
        'data-suggestion-active': isActive ? 'true' : 'false',
      }),
    )

    const getReplacementWidth = (value: string) => {
      const longestLineLength = value
        .split(/\r?\n/)
        .reduce((longest, line) => Math.max(longest, line.length), 0)

      return `${Math.min(48, Math.max(12, longestLineLength + 1))}ch`
    }

    decorations.push(
      Decoration.widget(
        range.to,
        () => {
          const textarea = document.createElement('textarea')
          const syncTextareaSize = () => {
            textarea.style.width = getReplacementWidth(textarea.value)
            textarea.style.height = '0px'
            textarea.style.height = `${textarea.scrollHeight}px`
          }

          textarea.className = 'suggestion-insert'
          textarea.dataset.suggestionId = suggestion.id
          textarea.dataset.suggestionReason = suggestion.reason
          textarea.dataset.suggestionAuthor = suggestion.author
          textarea.value = suggestion.textReplacement
          textarea.rows = 1
          textarea.wrap = 'soft'
          textarea.setAttribute('aria-label', `Suggestion replacement ${suggestion.id}`)
          syncTextareaSize()
          requestAnimationFrame(syncTextareaSize)
          requestAnimationFrame(() => requestAnimationFrame(syncTextareaSize))
          textarea.addEventListener('input', () => {
            syncTextareaSize()
          })
          textarea.addEventListener('focus', () => {
            syncTextareaSize()
          })
          textarea.addEventListener('change', () => {
            suggestionStore.updateSuggestionReplacement(suggestion.id, textarea.value)
          })
          textarea.addEventListener('blur', () => {
            suggestionStore.updateSuggestionReplacement(suggestion.id, textarea.value)
          })
          return textarea
        },
        {
          key: suggestion.id,
          side: 1,
          ignoreSelection: true,
          stopEvent: (event) => event.target instanceof HTMLTextAreaElement,
        },
      ),
    )
  })

  return DecorationSet.create(doc, decorations)
}

const computePluginState = (
  doc: ProseMirrorNode,
  suggestions: Suggestion[],
  enabled: boolean,
  ranges: Record<string, SuggestionRange>,
  activeSuggestionId: string | null,
): { state: SuggestionPluginState; drops: DropStats } => {
  if (!enabled) {
    return {
      state: {
        decorations: DecorationSet.empty,
        ranges,
      },
      drops: EMPTY_DROPS,
    }
  }

  const filteredRanges: Record<string, SuggestionRange> = {}
  suggestions.forEach((suggestion) => {
    const range = ranges[suggestion.id]
    if (range) {
      filteredRanges[suggestion.id] = range
    }
  })

  const { ranges: resolvedRanges, drops } = resolveMissingRanges(doc, suggestions, filteredRanges)
  return {
    state: {
      decorations: buildDecorations(doc, suggestions, enabled, resolvedRanges, activeSuggestionId),
      ranges: resolvedRanges,
    },
    drops,
  }
}

const syncSuggestionDeleteText = (
  doc: ProseMirrorNode,
  suggestions: Suggestion[],
  ranges: Record<string, SuggestionRange>,
) => {
  suggestions.forEach((suggestion) => {
    const range = ranges[suggestion.id]
    if (!range) return
    const currentText = getDocTextInRange(doc, range.from, range.to)
    if (currentText !== suggestion.textToReplace) {
      suggestionStore.updateSuggestionTextToReplace(suggestion.id, currentText)
    }
  })
}

export const getSuggestionRanges = (state: EditorState): Record<string, SuggestionRange> =>
  suggestionPluginKey.getState(state)?.ranges ?? {}

export const refreshSuggestionDecorations = (
  editorState: EditorState,
  dispatch: (tr: Transaction) => void,
  options?: { reanchor?: boolean },
) => {
  dispatch(
    editorState.tr.setMeta(suggestionPluginKey, {
      refresh: true,
      reanchor: options?.reanchor ?? false,
    }),
  )
}

export const suggestionDecorationsExtension = Extension.create<{
  isEnabled?: () => boolean
  getActiveSuggestionId?: () => string | null
  getSuggestions?: () => Suggestion[]
}>({
  name: 'suggestionDecorations',
  addOptions() {
    return {
      isEnabled: undefined,
      getActiveSuggestionId: undefined,
      getSuggestions: undefined,
    }
  },
  addProseMirrorPlugins() {
    const isEnabled = this.options.isEnabled ?? (() => true)
    const getActiveSuggestionId = this.options.getActiveSuggestionId ?? (() => null)
    const getSuggestions = this.options.getSuggestions ?? (() => suggestionStore.getState().suggestions)
    const recompute = (
      doc: ProseMirrorNode,
      ranges: Record<string, SuggestionRange>,
    ): SuggestionPluginState => {
      const suggestions = getSuggestions()
      const result = computePluginState(doc, suggestions, isEnabled(), ranges, getActiveSuggestionId())
      if (result.drops.ids.length) {
        suggestionStore.discardSuggestions(result.drops.ids)
        const warning = buildWarningMessage(result.drops)
        if (warning) {
          suggestionStore.setWarning(warning)
        }
      }
      return result.state
    }

    return [
      new Plugin({
        key: suggestionPluginKey,
        state: {
          init: (_, state) => recompute(state.doc, {}),
          apply: (tr, value, _oldState, newState) => {
            const meta = tr.getMeta(suggestionPluginKey) as { refresh?: boolean; reanchor?: boolean } | undefined
            if (tr.docChanged || meta?.refresh) {
              const nextRanges = meta?.reanchor
                ? {}
                : tr.docChanged
                  ? mapRangesThroughTransaction(value.ranges, tr)
                  : value.ranges
              if (tr.docChanged && tr.getMeta(SKIP_SUGGESTION_TEXT_SYNC_META) !== true) {
                syncSuggestionDeleteText(newState.doc, getSuggestions(), nextRanges)
              }
              return recompute(newState.doc, nextRanges)
            }
            return value
          },
        },
        props: {
          decorations: (state) => suggestionPluginKey.getState(state)?.decorations ?? DecorationSet.empty,
        },
        view: (view) => {
          const unsubscribe = suggestionStore.subscribe(() => {
            refreshSuggestionDecorations(view.state, view.dispatch)
          })
          return {
            destroy: unsubscribe,
          }
        },
      }),
    ]
  },
})
