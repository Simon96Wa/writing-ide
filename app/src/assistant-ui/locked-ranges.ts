import { Extension } from '@tiptap/core'
import { Plugin, PluginKey, type EditorState, type Transaction } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import { isSuggestionPreviewRefresh } from '../suggestions/apply'

export type LockedRange = {
  id: string
  from: number
  to: number
}

export type BubbleRewriteSelection = LockedRange & {
  documentId: string
  documentName: string
  selectedText: string
}

type LockedRangePluginState = {
  decorations: DecorationSet
  ranges: LockedRange[]
}

const lockedRangePluginKey = new PluginKey<LockedRangePluginState>('lockedRanges')

const normalizeRanges = (ranges: readonly LockedRange[]) => ranges.filter((range) => range.to > range.from)

const buildDecorations = (doc: EditorState['doc'], ranges: readonly LockedRange[]) => DecorationSet.create(
  doc,
  ranges.map((range) => Decoration.inline(range.from, range.to, {
    class: 'locked-range',
    'data-locked-range-id': range.id,
  })),
)

const mapRangesThroughTransaction = (ranges: readonly LockedRange[], tr: Transaction): LockedRange[] => (
  ranges.flatMap((range) => {
    const from = tr.mapping.map(range.from, 1)
    const to = tr.mapping.map(range.to, -1)
    return to > from ? [{ ...range, from, to }] : []
  })
)

const intersects = (from: number, to: number, range: LockedRange) => (
  from === to
    ? from > range.from && from < range.to
    : from < range.to && to > range.from
)

const transactionTouchesLockedRange = (tr: Transaction, ranges: readonly LockedRange[]) => tr.steps.some((step, index) => {
  const mappedRanges = ranges.map((range) => ({
    ...range,
    from: tr.mapping.slice(0, index).map(range.from, 1),
    to: tr.mapping.slice(0, index).map(range.to, -1),
  }))
  let touches = false
  step.getMap().forEach((oldStart, oldEnd) => {
    if (mappedRanges.some((range) => intersects(oldStart, oldEnd, range))) {
      touches = true
    }
  })
  return touches
})

export const getLockedRanges = (state: EditorState): readonly LockedRange[] => (
  lockedRangePluginKey.getState(state)?.ranges ?? []
)

export const refreshLockedRangeDecorations = (
  editorState: EditorState,
  dispatch: (tr: Transaction) => void,
) => {
  dispatch(editorState.tr.setMeta(lockedRangePluginKey, { refresh: true }))
}

export const lockedRangeDecorationsExtension = Extension.create<{
  getLockedRanges?: () => readonly LockedRange[]
}>({
  name: 'lockedRanges',
  addOptions() {
    return { getLockedRanges: undefined }
  },
  addProseMirrorPlugins() {
    const getCurrentRanges = this.options.getLockedRanges ?? (() => [])
    const createState = (doc: EditorState['doc'], ranges: readonly LockedRange[]): LockedRangePluginState => {
      const normalizedRanges = normalizeRanges(ranges)
      return {
        ranges: normalizedRanges,
        decorations: buildDecorations(doc, normalizedRanges),
      }
    }

    return [
      new Plugin({
        key: lockedRangePluginKey,
        filterTransaction: (tr, state) => (
          // The response installs its inline preview before the request releases its lock.
          !tr.docChanged || isSuggestionPreviewRefresh(tr) || !transactionTouchesLockedRange(tr, getLockedRanges(state))
        ),
        state: {
          init: (_, state) => createState(state.doc, getCurrentRanges()),
          apply: (tr, value) => {
            if (tr.docChanged) {
              return createState(tr.doc, mapRangesThroughTransaction(value.ranges, tr))
            }
            if (tr.getMeta(lockedRangePluginKey)?.refresh) {
              return createState(tr.doc, getCurrentRanges())
            }
            return value
          },
        },
        props: {
          decorations: (state) => lockedRangePluginKey.getState(state)?.decorations ?? DecorationSet.empty,
        },
      }),
    ]
  },
})
