import { Extension } from '@tiptap/core'
import { Plugin, PluginKey, type EditorState, type Transaction } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'

type PassiveSelectionPluginState = {
  decorations: DecorationSet
}

const passiveSelectionPluginKey = new PluginKey<PassiveSelectionPluginState>('passiveSelectionHighlight')

const buildPassiveSelectionDecorations = (
  state: EditorState,
  enabled: boolean,
  focused: boolean,
): DecorationSet => {
  if (!enabled || focused || state.selection.empty) {
    return DecorationSet.empty
  }

  const { from, to } = state.selection
  if (to <= from) {
    return DecorationSet.empty
  }

  return DecorationSet.create(state.doc, [
    Decoration.inline(from, to, {
      class: 'editor-passive-selection',
    }),
  ])
}

export const refreshPassiveSelectionDecorations = (
  editorState: EditorState,
  dispatch: (tr: Transaction) => void,
) => {
  dispatch(
    editorState.tr.setMeta(passiveSelectionPluginKey, {
      refresh: true,
    }),
  )
}

export const passiveSelectionExtension = Extension.create<{
  isEnabled?: () => boolean
}>({
  name: 'passiveSelectionHighlight',
  addOptions() {
    return {
      isEnabled: undefined,
    }
  },
  addProseMirrorPlugins() {
    const isEnabled = this.options.isEnabled ?? (() => true)
    const recompute = (state: EditorState): PassiveSelectionPluginState => ({
      decorations: buildPassiveSelectionDecorations(state, isEnabled(), this.editor.isFocused),
    })

    return [
      new Plugin({
        key: passiveSelectionPluginKey,
        state: {
          init: (_, state) => recompute(state),
          apply: (tr, value, _oldState, newState) => {
            const meta = tr.getMeta(passiveSelectionPluginKey) as { refresh?: boolean } | undefined
            if (tr.docChanged || tr.selectionSet || meta?.refresh) {
              return recompute(newState)
            }
            return value
          },
        },
        props: {
          decorations: (state) =>
            passiveSelectionPluginKey.getState(state)?.decorations ?? DecorationSet.empty,
        },
      }),
    ]
  },
})
