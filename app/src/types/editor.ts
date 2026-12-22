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
