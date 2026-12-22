export type SuggestionDraft = {
  textBefore: string
  textToReplace: string
  textAfter: string
  textReplacement: string
  reason: string
  author?: string
  position?: number
}

export type SuggestionOrigin =
  | { type: 'chat'; threadId: string | null }
  | { type: 'bubble' }

export type Suggestion = Omit<SuggestionDraft, 'author'> & {
  author: string
  id: string
  status: 'open'
  sourceMessageId: string | null
  documentId: string | null
  documentName: string | null
  origin: SuggestionOrigin
}
