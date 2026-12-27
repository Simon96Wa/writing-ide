import { Extension } from '@tiptap/core'
import { Plugin, PluginKey, type EditorState, type Transaction } from '@tiptap/pm/state'
import { Decoration, DecorationSet, type EditorView } from '@tiptap/pm/view'
import { Fragment, type Node as ProseMirrorNode } from '@tiptap/pm/model'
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

// [from, split) is the writer's original, [split, to) is pending Markdown.
type ReviewRange = SuggestionRange & { split: number }

type SuggestionPluginState = {
  decorations: DecorationSet
  ranges: Record<string, ReviewRange>
}

export const SKIP_SUGGESTION_TEXT_SYNC_META = 'skipSuggestionTextSync'

const suggestionPluginKey = new PluginKey<SuggestionPluginState>('suggestionDecorations')

export const isSuggestionPreviewRefresh = (tr: Transaction): boolean =>
  tr.getMeta(suggestionPluginKey)?.ranges !== undefined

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
  doc.textBetween(from, to, '\n', '\n')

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

export const getSuggestionRanges = (state: EditorState): Record<string, ReviewRange> =>
  suggestionPluginKey.getState(state)?.ranges ?? {}

// Both the matcher and Markdown consumers see the same Document. Delete
// pending insertions on an undispatched transaction to retain position maps.
export const documentWithoutProposals = (state: EditorState, ids?: string[]) => {
  const tr = state.tr.setMeta('addToHistory', false).setMeta(suggestionPluginKey, { projection: true })
  Object.entries(getSuggestionRanges(state))
    .filter(([id]) => !ids || ids.includes(id))
    .sort(([, a], [, b]) => b.to - a.to)
    .forEach(([, { split, to }]) => {
      if (split < to) tr.delete(split, to)
    })
  return tr
}

export const refreshSuggestionDecorations = (
  editorState: EditorState,
  dispatch: (tr: Transaction) => void,
) => {
  dispatch(editorState.tr.setMeta(suggestionPluginKey, { refresh: true }).setMeta('preventUpdate', true))
}

export const suggestionDecorationsExtension = Extension.create<{
  isEnabled?: () => boolean
  getActiveSuggestionId?: () => string | null
  getSuggestions?: () => Suggestion[]
}>({
  name: 'suggestionDecorations',
  addProseMirrorPlugins() {
    const { isEnabled, getActiveSuggestionId } = this.options
    // At a shared boundary PM positions alone can't distinguish the last
    // original character from the first proposed one. Keep the native caret
    // side while ProseMirror processes the browser's DOM changes.
    let editorView: EditorView | undefined
    let proposalId: string | undefined
    const trackCaret = (view: EditorView) => {
      const node = view.dom.ownerDocument.getSelection()?.focusNode
      if (!node || !view.dom.contains(node)) return
      const element = node instanceof HTMLElement ? node : node.parentElement
      proposalId = element?.closest<HTMLElement>('.suggestion-insert')?.dataset.suggestionId
    }
    const getSuggestions = this.options.getSuggestions ?? (() => suggestionStore.getState().suggestions)
    const refresh = (state: EditorState) => {
      const current = getSuggestionRanges(state)
      const suggestions = isEnabled?.() === false ? [] : getSuggestions()
      const wanted = new Set(suggestions.map(item => item.id))
      const removed = Object.keys(current).filter(id => !wanted.has(id))
      const added = suggestions.filter(item => !current[item.id])
      const tr = documentWithoutProposals(state, removed)
      const ranges: Record<string, ReviewRange> = {}
      for (const [id, range] of Object.entries(current)) {
        if (!wanted.has(id)) continue
        ranges[id] = {
          from: tr.mapping.map(range.from),
          split: tr.mapping.map(range.split),
          to: tr.mapping.map(range.to),
        }
      }
      if (added.length) {
        const clean = documentWithoutProposals(state)
        const { resolved, drops } = resolveSuggestions(clean.doc, added, {
          occupiedRanges: Object.entries(current).filter(([id]) => wanted.has(id)).map(([, range]) => ({
            from: clean.mapping.map(range.from),
            to: clean.mapping.map(range.split),
          })),
        })
        const restore = clean.mapping.invert()
        for (const { suggestion, from, to } of resolved.sort((a, b) => b.to - a.to)) {
          const start = tr.mapping.map(restore.map(from, 1))
          const split = tr.mapping.map(restore.map(to, -1))
          const parent = tr.doc.resolve(split).parent
          const content = parent.type.spec.code
            ? Fragment.from(suggestion.textReplacement ? state.schema.text(suggestion.textReplacement) : null)
            : Fragment.fromArray(suggestion.textReplacement.split(/\r?\n/).flatMap((line, i) => [
                ...(i ? [state.schema.nodes.hardBreak.create()] : []),
                ...(line ? [state.schema.text(line)] : []),
              ]))
          if (!parent.isTextblock || !parent.type.validContent(parent.content.append(content))) {
            drops.ids.push(suggestion.id)
            drops.missing += 1
            continue
          }
          if (content.size) tr.insert(split, content)
          for (const range of Object.values(ranges)) {
            if (range.from >= split) {
              range.from += content.size
              range.split += content.size
              range.to += content.size
            }
          }
          ranges[suggestion.id] = { from: start, split, to: split + content.size }
        }
        if (drops.ids.length) {
          suggestionStore.discardSuggestions(drops.ids)
          suggestionStore.setWarning(buildWarningMessage(drops))
        }
      }
      return tr.setMeta(suggestionPluginKey, { ranges }).setMeta('preventUpdate', true)
    }

    return [
      new Plugin<SuggestionPluginState>({
        key: suggestionPluginKey,
        appendTransaction: (transactions, _, state) =>
          transactions.some(tr => tr.getMeta(suggestionPluginKey)?.refresh) ? refresh(state) : null,
        filterTransaction(tr, state) {
          if (!tr.docChanged || tr.getMeta(suggestionPluginKey) || tr.getMeta(SKIP_SUGGESTION_TEXT_SYNC_META)) return true
          const current = getSuggestionRanges(state)
          if (!Object.keys(current).length) return true
          const caret = proposalId
          if (editorView) trackCaret(editorView)
          for (const [id, { split, to }] of Object.entries(current)) {
            if (split === to) continue
            let inside = false
            let outside = false
            tr.mapping.maps.forEach((map, i) => {
              const prior = tr.mapping.slice(0, i)
              const start = prior.map(split, -1)
              const end = prior.map(to, 1)
              map.forEach((from, until) => {
                if (from >= start && until <= end && (from !== until || from > start || proposalId === id || caret === id)) inside = true
                else if (from < end && until > start) inside = outside = true
                else outside = true
              })
            })
            if (inside && outside) return false
            if (inside) {
              const nextStart = tr.doc.resolve(tr.mapping.map(split, -1))
              const nextEnd = tr.doc.resolve(tr.mapping.map(to, 1))
              if (!nextStart.sameParent(nextEnd)) return false
              tr.setMeta('addToHistory', false).setMeta(suggestionPluginKey, { editing: id })
            }
          }
          return true
        },
        state: {
          init: () => ({ decorations: DecorationSet.empty, ranges: {} }),
          apply: (tr, value) => {
            if (tr.getMeta(SKIP_SUGGESTION_TEXT_SYNC_META)) return { decorations: DecorationSet.empty, ranges: {} }
            const meta = tr.getMeta(suggestionPluginKey)
            if (!tr.docChanged && !meta?.ranges) return value
            const ranges: Record<string, ReviewRange> = meta?.ranges ?? {}
            if (!meta?.ranges) {
              for (const [id, { from, split, to }] of Object.entries(value.ranges)) {
                const editing = meta?.editing === id
                const nextSplit = tr.mapping.map(split, editing ? -1 : 1)
                ranges[id] = {
                  from: Math.min(tr.mapping.map(from, -1), nextSplit),
                  split: nextSplit,
                  to: Math.max(nextSplit, tr.mapping.map(to, editing ? 1 : -1)),
                }
              }
            }
            const decorations: Decoration[] = []
            for (const suggestion of getSuggestions()) {
              const range = ranges[suggestion.id]
              if (!range) continue
              const isActive = suggestion.id === getActiveSuggestionId?.()
              const attrs = {
                'data-suggestion-id': suggestion.id,
                'data-suggestion-reason': suggestion.reason,
                'data-suggestion-author': suggestion.author,
                'data-suggestion-active': String(isActive),
              }
              decorations.push(
                Decoration.inline(range.from, range.split, { ...attrs, class: isActive ? 'suggestion-delete is-active' : 'suggestion-delete' }),
                Decoration.inline(range.split, range.to, { ...attrs, class: isActive ? 'suggestion-insert is-active' : 'suggestion-insert' }),
              )
            }
            return { ranges, decorations: DecorationSet.create(tr.doc, decorations) }
          },
        },
        props: {
          handleKeyDown(view, event) {
            if (event.key !== 'Enter' || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return false
            const { from, to } = view.state.selection
            const inside = Object.entries(getSuggestionRanges(view.state)).some(([id, range]) =>
              from >= range.split && to <= range.to && (from > range.split || proposalId === id))
            if (!inside) return false
            const { schema, tr } = view.state
            view.dispatch(tr.replaceSelectionWith(schema.nodes.hardBreak.create()))
            return true
          },
          decorations: state => suggestionPluginKey.getState(state)?.decorations,
        },
        view: view => {
          editorView = view
          const track = () => trackCaret(view)
          const owner = view.dom.ownerDocument
          owner.addEventListener('selectionchange', track)
          view.dom.addEventListener('beforeinput', track)
          const unsubscribe = suggestionStore.subscribe(change => {
            // Text edits already mapped the inline decorations in the editor transaction.
            if (change !== 'text') refreshSuggestionDecorations(view.state, view.dispatch)
          })
          return {
            destroy: () => {
              editorView = undefined
              owner.removeEventListener('selectionchange', track)
              view.dom.removeEventListener('beforeinput', track)
              unsubscribe()
            },
            update: (next, prev) => {
              if (next.state.doc === prev.doc) return
              const ranges = getSuggestionRanges(next.state)
              if (!Object.keys(ranges).length) return
              const before = prev.doc.content
              const after = next.state.doc.content
              const start = before.findDiffStart(after)
              const end = before.findDiffEnd(after)
              const previous = getSuggestionRanges(prev)
              for (const item of getSuggestions()) {
                const range = ranges[item.id]
                if (!range) continue
                const old = previous[item.id]
                if (old && start !== null && end && (
                  (range.to < start && old.to < start) ||
                  (range.from > end.b && old.from > end.a)
                )) continue
                const original = getDocTextInRange(next.state.doc, range.from, range.split)
                const proposed = getDocTextInRange(next.state.doc, range.split, range.to)
                if (original !== item.textToReplace || proposed !== item.textReplacement) {
                  suggestionStore.updateSuggestionText(item.id, original, proposed)
                }
              }
            },
          }
        },
      }),
    ]
  },
})
