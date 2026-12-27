import { describe, expect, it, vi } from 'vitest'
import type { UIMessage } from 'ai'
import {
  captureActiveDocumentAttachment,
  captureExplorerDocumentAttachment,
  createEditorSelectionAttachment,
  createPdfHighlightAttachment,
  createPdfSelectionAttachment,
  getRewriteTargetAttachment,
  getWritingiAttachmentSnapshots,
  toWritingiCreateAttachment,
} from './chat-attachments'

describe('Writingi chat attachments', () => {
  it('resolves the latest user message active-Document snapshot as the rewrite target', () => {
    const historical = {
      version: 1 as const,
      id: 'attachment-old',
      source: {
        kind: 'active-document' as const,
        documentId: 'old.md',
        documentKind: 'text' as const,
      },
      label: 'old.md',
      text: 'Old branch text',
    }
    const current = {
      ...historical,
      id: 'attachment-current',
      source: { ...historical.source, documentId: 'current.md' },
      label: 'current.md',
      text: 'Frozen current text',
    }

    expect(getRewriteTargetAttachment([
      { role: 'user', parts: [{ type: 'data-writingi-attachment', data: historical }] },
      { role: 'assistant', parts: [{ type: 'text', text: 'Earlier answer' }] },
      { role: 'user', parts: [{ type: 'data-writingi-attachment', data: current }] },
    ])).toEqual(current)
  })

  it('prefers selected text and never promotes context-only attachments to rewrite targets', () => {
    const activeDocument = {
      version: 1 as const,
      id: 'attachment-document',
      source: {
        kind: 'active-document' as const,
        documentId: 'draft.md',
        documentKind: 'text' as const,
      },
      label: 'draft.md',
      text: 'Complete document',
    }
    const selection = {
      version: 1 as const,
      id: 'attachment-selection',
      source: {
        kind: 'editor-selection' as const,
        documentId: 'draft.md',
        documentKind: 'text' as const,
      },
      label: 'Selection from draft.md',
      text: 'Selected sentence',
    }
    const contextDocument = {
      ...activeDocument,
      id: 'attachment-context',
      source: { ...activeDocument.source, kind: 'explorer-document' as const },
      label: 'notes.md',
      text: 'Reference notes',
    }

    expect(getRewriteTargetAttachment([{
      role: 'user',
      parts: [
        { type: 'data-writingi-attachment', data: activeDocument },
        { type: 'data-writingi-attachment', data: selection },
        { type: 'data-writingi-attachment', data: contextDocument },
      ],
    }])).toEqual(selection)
    expect(getRewriteTargetAttachment([{
      role: 'user',
      parts: [{ type: 'data-writingi-attachment', data: contextDocument }],
    }])).toBeNull()
  })

  it('freezes one saved PDF Highlight with its Document, physical page, and native identity', () => {
    expect(createPdfHighlightAttachment({
      documentId: 'document:research',
      documentName: 'research.pdf',
      highlight: {
        id: 'highlight-7',
        pageNumber: 7,
        text: 'Complete frozen evidence',
      },
      attachmentId: 'attachment-highlight',
    })).toEqual({
      status: 'ready',
      snapshot: {
        version: 1,
        id: 'attachment-highlight',
        source: {
          kind: 'pdf-highlight',
          documentId: 'document:research',
          documentKind: 'pdf',
          highlightId: 'highlight-7',
          pageNumber: 7,
        },
        label: 'research.pdf',
        text: 'Complete frozen evidence',
      },
    })
  })

  it('freezes an editor selection as one typed pending attachment', () => {
    expect(createEditorSelectionAttachment({
      documentId: 'project/draft.md',
      documentName: 'draft.md',
      text: 'Exact selected text.\nIncluding its second line.',
    }, 'attachment-selection')).toEqual({
      status: 'ready',
      snapshot: {
        version: 1,
        id: 'attachment-selection',
        source: {
          kind: 'editor-selection',
          documentId: 'project/draft.md',
          documentKind: 'text',
        },
        label: 'Selection from draft.md',
        text: 'Exact selected text.\nIncluding its second line.',
      },
    })
  })

  it('freezes a PDF text selection without promoting it to a rewrite target', () => {
    const attachment = createPdfSelectionAttachment({
      documentId: 'project/research.pdf',
      documentName: 'research.pdf',
      text: 'Exact selected PDF text.\nIncluding its second line.',
    }, 'attachment-pdf-selection')

    expect(attachment).toEqual({
      status: 'ready',
      snapshot: {
        version: 1,
        id: 'attachment-pdf-selection',
        source: {
          kind: 'pdf-selection',
          documentId: 'project/research.pdf',
          documentKind: 'pdf',
        },
        label: 'Selection from research.pdf',
        text: 'Exact selected PDF text.\nIncluding its second line.',
      },
    })
    if (attachment.status !== 'ready') throw new Error('Expected a captured snapshot.')
    expect(getRewriteTargetAttachment([{
      role: 'user',
      parts: [{ type: 'data-writingi-attachment', data: attachment.snapshot }],
    }])).toBeNull()
    expect(getWritingiAttachmentSnapshots({
      parts: [{ type: 'data-writingi-attachment', data: attachment.snapshot }],
    })).toEqual([attachment.snapshot])
  })

  it('freezes a text Document as one typed external Composer attachment', async () => {
    const result = await captureActiveDocumentAttachment({
      id: 'project/draft.md',
      name: 'draft.md',
      kind: 'text',
      content: '# Original draft',
    }, {
      attachmentId: 'attachment-1',
      extractPdfText: vi.fn(),
    })

    expect(result).toEqual({
      status: 'ready',
      snapshot: {
        version: 1,
        id: 'attachment-1',
        source: {
          kind: 'active-document',
          documentId: 'project/draft.md',
          documentKind: 'text',
        },
        label: 'draft.md',
        text: '# Original draft',
      },
    })

    if (result.status !== 'ready') throw new Error('Expected a captured snapshot.')
    expect(toWritingiCreateAttachment(result.snapshot)).toEqual({
      id: 'attachment-1',
      type: 'document',
      name: 'draft.md',
      contentType: 'application/vnd.writingi.snapshot+json',
      content: [{
        type: 'data',
        name: 'writingi-attachment',
        data: result.snapshot,
      }],
    })
  })

  it('freezes an Explorer Document through the workspace read boundary', async () => {
    const readFile = vi.fn(async () => '# Selected draft')

    const result = await captureExplorerDocumentAttachment({
      id: 'document:draft',
      name: 'draft.md',
      kind: 'file',
    }, {
      attachmentId: 'attachment-explorer',
      readFile,
      readPdfFile: vi.fn(),
      extractPdfText: vi.fn(),
    })

    expect(readFile).toHaveBeenCalledWith('document:draft')
    expect(result).toEqual({
      status: 'ready',
      snapshot: {
        version: 1,
        id: 'attachment-explorer',
        source: {
          kind: 'explorer-document',
          documentId: 'document:draft',
          documentKind: 'text',
        },
        label: 'draft.md',
        text: '# Selected draft',
      },
    })
  })

  it('keeps an inaccessible Explorer Document as an errored pending source', async () => {
    const result = await captureExplorerDocumentAttachment({
      id: 'document:missing',
      name: 'missing.md',
      kind: 'file',
    }, {
      attachmentId: 'attachment-missing-explorer',
      readFile: vi.fn(async () => { throw new Error('permission lost') }),
      readPdfFile: vi.fn(),
      extractPdfText: vi.fn(),
    })

    expect(result).toEqual({
      status: 'error',
      id: 'attachment-missing-explorer',
      label: 'missing.md',
      source: {
        kind: 'explorer-document',
        documentId: 'document:missing',
        documentKind: 'text',
      },
      error: 'Could not read snapshot text for missing.md.',
    })
  })

  it('keeps an unreadable Explorer PDF as an errored pending source', async () => {
    const result = await captureExplorerDocumentAttachment({
      id: 'document:missing-pdf',
      name: 'missing.pdf',
      kind: 'file',
    }, {
      attachmentId: 'attachment-missing-pdf',
      readFile: vi.fn(),
      readPdfFile: vi.fn(async () => { throw new Error('permission lost') }),
      extractPdfText: vi.fn(),
    })

    expect(result).toEqual({
      status: 'error',
      id: 'attachment-missing-pdf',
      label: 'missing.pdf',
      source: {
        kind: 'explorer-document',
        documentId: 'document:missing-pdf',
        documentKind: 'pdf',
      },
      error: 'Could not read snapshot text for missing.pdf.',
    })
  })

  it('uses the existing PDF text extraction boundary and reports unreadable snapshots before handoff', async () => {
    const stalePdfFile = new File(['old pdf'], 'research.pdf', { type: 'application/pdf' })
    const currentPdfFile = new File(['saved pdf'], 'research.pdf', { type: 'application/pdf' })
    const readPdfFile = vi.fn(async () => currentPdfFile)
    const extractPdfText = vi.fn(async () => ({ text: 'Extracted evidence' }))

    const openTab = {
      id: 'project/research.pdf',
      name: 'research.pdf',
      kind: 'pdf' as const,
      content: '',
      pdfFile: stalePdfFile,
    }
    await expect(captureActiveDocumentAttachment(openTab, {
      attachmentId: 'attachment-pdf',
      extractPdfText,
      readPdfFile,
    })).resolves.toMatchObject({
      status: 'ready',
      snapshot: {
        source: { documentKind: 'pdf' },
        text: 'Extracted evidence',
      },
    })
    expect(readPdfFile).toHaveBeenCalledWith('project/research.pdf')
    expect(extractPdfText).toHaveBeenCalledWith(currentPdfFile)

    await expect(captureActiveDocumentAttachment({
      id: 'project/missing.pdf',
      name: 'missing.pdf',
      kind: 'pdf',
      content: '',
    }, {
      attachmentId: 'attachment-missing',
      extractPdfText,
      readPdfFile: vi.fn(async () => { throw new Error('File unavailable') }),
    })).resolves.toEqual({
      status: 'error',
      id: 'attachment-missing',
      label: 'missing.pdf',
      source: {
        kind: 'active-document',
        documentId: 'project/missing.pdf',
        documentKind: 'pdf',
      },
      error: 'Could not read snapshot text for missing.pdf.',
    })
  })

  it('keeps extracted PDF page ranges on both complete-document attachment paths', async () => {
    const pages = [{ pageNumber: 2, start: 0, end: 8 }]
    const options = {
      attachmentId: 'pdf-1',
      readPdfFile: vi.fn(async () => new File(['pdf'], 'paper.pdf')),
      extractPdfText: vi.fn(async () => ({ text: 'Evidence', pages })),
      readFile: vi.fn(),
    }
    const active = await captureActiveDocumentAttachment({ id: 'paper.pdf', name: 'paper.pdf', kind: 'pdf', content: '' }, options)
    const explorer = await captureExplorerDocumentAttachment({ id: 'paper.pdf', name: 'paper.pdf', kind: 'file' }, options)
    expect(active).toMatchObject({ status: 'ready', snapshot: { text: 'Evidence', pages } })
    expect(explorer).toMatchObject({ status: 'ready', snapshot: { text: 'Evidence', pages } })
  })

  it('reads immutable snapshots from UI-message data parts', () => {
    const text = 'Frozen text'
    const snapshot = {
      version: 1 as const,
      id: 'attachment-1',
      source: {
        kind: 'active-document' as const,
        documentId: 'project/draft.md',
        documentKind: 'text' as const,
      },
      label: 'draft.md',
      text,
    }
    const messages: UIMessage[] = [{
      id: 'user-1',
      role: 'user',
      parts: [
        { type: 'data-writingi-attachment', data: snapshot },
        { type: 'text', text: 'Review this' },
      ],
    }]

    expect(getWritingiAttachmentSnapshots(messages[0])).toEqual([snapshot])
  })
})
