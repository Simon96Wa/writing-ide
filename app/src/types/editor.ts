export type OpenTab = {
  id: string
  name: string
  content: string
  isDirty: boolean
  isPinned: boolean
  /** A PDF keeps its local browser File in memory while the tab is open. */
  kind?: 'text' | 'pdf' | 'prompt-builder'
  pdfFile?: File
}

export const promptBuilderTab: OpenTab = {
  id: 'writingi:prompt-builder',
  name: 'Prompt Builder',
  content: '',
  kind: 'prompt-builder',
  isDirty: false,
  isPinned: true,
}

export const chatTab: OpenTab = { id: 'writingi:chat', name: 'Chat', content: '', isDirty: false, isPinned: true }
