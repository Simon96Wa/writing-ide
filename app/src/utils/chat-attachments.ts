import type { CreateAttachment } from '@assistant-ui/react'
import type { UIMessage } from 'ai'
import type { PrioritizedPdfHighlight } from '../types/chat'
import type { OpenTab } from '../types/editor'
import type { FileNode } from '../types/file-system'
import { getExtension, isEditableFile } from './constants.ts'

export const WRITINGI_ATTACHMENT_DATA_NAME = 'writingi-attachment'
export const WRITINGI_ATTACHMENT_DATA_PART_TYPE = `data-${WRITINGI_ATTACHMENT_DATA_NAME}` as const
export const WRITINGI_ATTACHMENT_CONTENT_TYPE = 'application/vnd.writingi.snapshot+json'

export type Passage = { start: number, end: number, fingerprint: number }
export type ChatPassage = Passage & { messageId: string, part: number }
export type PdfPassage = Passage & { pageNumber: number }

export type WritingiAttachmentSource =
  | { kind: 'chat-selection'; documentId?: never; documentKind?: never; passage?: ChatPassage }
  | {
      kind: 'active-document' | 'explorer-document'
      documentId: string
      documentKind: 'text' | 'pdf'
    }
  | {
      kind: 'editor-selection'
      passage?: { from: number, to: number, fingerprint: number }
      documentId: string
      documentKind: 'text'
    }
  | {
      kind: 'pdf-selection'
      passages?: PdfPassage[]
      documentId: string
      documentKind: 'pdf'
    }
  | {
      kind: 'pdf-highlight'
      documentId: string
      documentKind: 'pdf'
      highlightId: string
      pageNumber: number
    }

export type EditorSelectionChatSource = {
  passage?: Extract<WritingiAttachmentSource, { kind: 'editor-selection' }>['passage']
  documentId: string
  documentName: string
  text: string
}

export type PdfSelectionChatSource = {
  passages?: PdfPassage[]
  documentId: string
  documentName: string
  text: string
}

export type PdfHighlightChatSource = {
  documentId: string
  documentName: string
  highlight: PrioritizedPdfHighlight
  attachmentId: string
}

export type WritingiAttachmentSnapshot = {
  version: 1
  id: string
  source: WritingiAttachmentSource
  label: string
  text: string
  pages?: { pageNumber: number, start: number, end: number }[]
}

export type PendingWritingiAttachment =
  | {
      status: 'reading'
      id: string
      label: string
      source: WritingiAttachmentSource
    }
  | {
      status: 'error'
      id: string
      label: string
      source: WritingiAttachmentSource
      error: string
    }
  | {
      status: 'ready'
      snapshot: WritingiAttachmentSnapshot
    }

type PdfTextResult = {
  text: string
  pages?: WritingiAttachmentSnapshot['pages']
}

type CaptureActiveDocumentOptions = {
  attachmentId: string
  extractPdfText: (file: File) => Promise<PdfTextResult>
  readPdfFile?: (documentId: string) => Promise<File>
}

type CaptureExplorerDocumentOptions = CaptureActiveDocumentOptions & {
  readFile: (documentId: string) => Promise<string>
}

const getActiveDocumentSource = (
  tab: Pick<OpenTab, 'id' | 'kind'>,
): Extract<WritingiAttachmentSource, { kind: 'active-document' | 'explorer-document' }> => ({
  kind: 'active-document',
  documentId: tab.id,
  documentKind: tab.kind === 'pdf' ? 'pdf' : 'text',
})

export const createReadingActiveDocumentAttachment = (
  tab: Pick<OpenTab, 'id' | 'name' | 'kind'>,
  attachmentId: string,
): PendingWritingiAttachment => ({
  status: 'reading',
  id: attachmentId,
  label: tab.name,
  source: getActiveDocumentSource(tab),
})

export const createReadingExplorerDocumentAttachment = (
  document: FileNode,
  attachmentId: string,
): PendingWritingiAttachment => ({
  status: 'reading',
  id: attachmentId,
  label: document.name,
  source: {
    kind: 'explorer-document',
    documentId: document.id,
    documentKind: getExtension(document.name) === '.pdf' ? 'pdf' : 'text',
  },
})

export const createEditorSelectionAttachment = (
  selection: EditorSelectionChatSource,
  attachmentId: string,
): PendingWritingiAttachment => ({
  status: 'ready',
  snapshot: {
    version: 1,
    id: attachmentId,
    source: {
      kind: 'editor-selection',
      passage: selection.passage,
      documentId: selection.documentId,
      documentKind: 'text',
    },
    label: `Selection from ${selection.documentName}`,
    text: selection.text,
  },
})

export const createPdfSelectionAttachment = (
  selection: PdfSelectionChatSource,
  attachmentId: string,
): PendingWritingiAttachment => ({
  status: 'ready',
  snapshot: {
    version: 1,
    id: attachmentId,
    source: {
      kind: 'pdf-selection',
      passages: selection.passages,
      documentId: selection.documentId,
      documentKind: 'pdf',
    },
    label: `Selection from ${selection.documentName}`,
    text: selection.text,
  },
})

export const createPdfHighlightAttachment = ({
  documentId,
  documentName,
  highlight,
  attachmentId,
}: PdfHighlightChatSource): PendingWritingiAttachment => ({
  status: 'ready',
  snapshot: {
    version: 1,
    id: attachmentId,
    source: {
      kind: 'pdf-highlight',
      documentId,
      documentKind: 'pdf',
      highlightId: highlight.id,
      pageNumber: highlight.pageNumber,
    },
    label: documentName,
    text: highlight.text,
  },
})

export const captureActiveDocumentAttachment = async (
  tab: Pick<OpenTab, 'id' | 'name' | 'kind' | 'content'>,
  { attachmentId, extractPdfText, readPdfFile }: CaptureActiveDocumentOptions,
): Promise<PendingWritingiAttachment> => {
  const source = getActiveDocumentSource(tab)
  const failed = (): PendingWritingiAttachment => ({
    status: 'error',
    id: attachmentId,
    label: tab.name,
    source,
    error: `Could not read snapshot text for ${tab.name}.`,
  })

  let text: string
  let pages: WritingiAttachmentSnapshot['pages']
  if (source.documentKind === 'pdf') {
    if (!readPdfFile) return failed()
    try {
      const result = await extractPdfText(await readPdfFile(tab.id))
      text = result.text
      pages = result.pages
    } catch {
      return failed()
    }
  } else {
    text = tab.content
  }

  if (!text.trim()) return failed()

  return {
    status: 'ready',
    snapshot: {
      version: 1,
      id: attachmentId,
      source,
      label: tab.name,
      text,
      ...(pages ? { pages } : {}),
    },
  }
}

export const captureExplorerDocumentAttachment = async (
  document: FileNode,
  {
    attachmentId,
    readFile,
    readPdfFile,
    extractPdfText,
  }: CaptureExplorerDocumentOptions,
): Promise<PendingWritingiAttachment> => {
  const documentKind = getExtension(document.name) === '.pdf' ? 'pdf' : 'text'
  const source: WritingiAttachmentSource = {
    kind: 'explorer-document',
    documentId: document.id,
    documentKind,
  }
  const failed = (): PendingWritingiAttachment => ({
    status: 'error',
    id: attachmentId,
    label: document.name,
    source,
    error: `Could not read snapshot text for ${document.name}.`,
  })

  if (!isEditableFile(document.name) && documentKind !== 'pdf') return failed()

  try {
    const result = documentKind === 'pdf'
      ? readPdfFile
        ? await extractPdfText(await readPdfFile(document.id))
        : { text: '' }
      : { text: await readFile(document.id) }
    const { text, pages } = result

    if (!text.trim()) return failed()

    return {
      status: 'ready',
      snapshot: {
        version: 1,
        id: attachmentId,
        source,
        label: document.name,
        text,
        ...(pages ? { pages } : {}),
      },
    }
  } catch {
    return failed()
  }
}

export const toWritingiCreateAttachment = (
  snapshot: WritingiAttachmentSnapshot,
): CreateAttachment => ({
  id: snapshot.id,
  type: 'document',
  name: snapshot.label,
  contentType: WRITINGI_ATTACHMENT_CONTENT_TYPE,
  content: [{
    type: 'data',
    name: WRITINGI_ATTACHMENT_DATA_NAME,
    data: snapshot,
  }],
})

export const isWritingiAttachmentSnapshot = (
  value: unknown,
): value is WritingiAttachmentSnapshot => {
  if (!value || typeof value !== 'object') return false
  const candidate = value as Partial<WritingiAttachmentSnapshot>
  const source = candidate.source as Partial<WritingiAttachmentSource> | undefined

  const validRange = (range: Partial<PdfPassage> | undefined) => Number.isSafeInteger(range?.start)
    && Number.isSafeInteger(range?.end) && Number.isInteger(range?.fingerprint)
    && range!.start! >= 0 && range!.end! > range!.start!
  if (source?.kind === 'chat-selection' && source.passage !== undefined
    && (!validRange(source.passage) || typeof source.passage.messageId !== 'string'
      || !Number.isSafeInteger(source.passage.part) || source.passage.part < 0)) return false
  if (source?.kind === 'editor-selection' && source.passage !== undefined
    && (!source.passage || !Number.isInteger(source.passage.fingerprint)
      || !Number.isSafeInteger(source.passage.from) || !Number.isSafeInteger(source.passage.to)
      || source.passage.from < 0 || source.passage.to <= source.passage.from)) return false
  if (source?.kind === 'pdf-selection' && source.passages !== undefined
    && (!Array.isArray(source.passages) || !source.passages.every((entry) =>
      validRange(entry) && Number.isSafeInteger(entry.pageNumber) && entry.pageNumber > 0))) return false

  const hasDocumentId = typeof source?.documentId === 'string'
  const hasValidSource = source?.kind === 'chat-selection'
    ? true
    : source?.kind === 'pdf-highlight'
    ? hasDocumentId
      && source.documentKind === 'pdf'
      && typeof source.highlightId === 'string'
      && typeof source.pageNumber === 'number'
      && Number.isInteger(source.pageNumber)
      && source.pageNumber > 0
    : source?.kind === 'editor-selection'
      ? hasDocumentId && source.documentKind === 'text'
      : source?.kind === 'pdf-selection'
        ? hasDocumentId && source.documentKind === 'pdf'
      : (source?.kind === 'active-document' || source?.kind === 'explorer-document')
        && hasDocumentId
        && (source.documentKind === 'text' || source.documentKind === 'pdf')

  return candidate.version === 1
    && typeof candidate.id === 'string'
    && typeof candidate.label === 'string'
    && typeof candidate.text === 'string'
    && hasValidSource
}

export const getWritingiAttachmentSnapshots = (
  message: Pick<UIMessage, 'parts'> | undefined,
): WritingiAttachmentSnapshot[] => (message?.parts ?? []).flatMap((part) => (
  part.type === WRITINGI_ATTACHMENT_DATA_PART_TYPE && isWritingiAttachmentSnapshot(part.data)
    ? [part.data]
    : []
))

export const getRewriteTargetAttachment = (
  messages: readonly Pick<UIMessage, 'role' | 'parts'>[],
): WritingiAttachmentSnapshot | null => {
  const userMessage = messages.findLast((message) => message.role === 'user')
  const snapshots = getWritingiAttachmentSnapshots(userMessage)
  return snapshots.findLast((snapshot) => snapshot.source.kind === 'editor-selection')
    ?? snapshots.findLast((snapshot) => snapshot.source.kind === 'active-document')
    ?? null
}

export const getWritingiAttachmentDocumentName = (
  snapshot: WritingiAttachmentSnapshot,
): string => snapshot.source.kind === 'editor-selection'
  ? snapshot.label.replace(/^Selection from /, '')
  : snapshot.label

export const getPendingWritingiAttachmentCharacters = (
  attachments: readonly PendingWritingiAttachment[],
): number => attachments.reduce(
  (total, attachment) => total + (attachment.status === 'ready' ? attachment.snapshot.text.length : 0),
  0,
)
