import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { UIMessage } from 'ai'
import { resolveSuggestionBatch } from '../suggestions/matcher'
import {
  DEFAULT_SUGGESTION_AUTHOR,
  suggestionStore,
} from '../suggestions/store'
import {
  buildDiscardSuggestionsBeforeNewRequestConfirmMessage,
  buildDiscardSuggestionsBeforeThreadChangeConfirmMessage,
} from '../suggestions/suggestion-transitions'
import {
  REWRITE_SUGGESTIONS_DATA_PART_TYPE,
  REWRITE_SUGGESTIONS_SCHEMA,
} from '../suggestions/structured'
import { WRITINGI_ATTACHMENT_DATA_PART_TYPE } from '../utils/chat-attachments'

const buildThreadMessage = (
  id: string,
  role: UIMessage['role'],
  options: {
    text?: string
    suggestions?: Array<{
      textBefore: string
      textToReplace: string
      textAfter: string
      textReplacement: string
      reason: string
      author?: string
    }>
    activeFile?: { id: string; name: string }
  } = {},
): UIMessage => ({
  id,
  role,
  parts: options.suggestions
    ? [
        {
          type: REWRITE_SUGGESTIONS_DATA_PART_TYPE,
          data: {
            schema: REWRITE_SUGGESTIONS_SCHEMA,
            status: 'final',
            reasoning: 'Begruendung.',
            suggestions: options.suggestions,
          },
        },
      ]
    : [
        ...(options.activeFile ? [{
          type: WRITINGI_ATTACHMENT_DATA_PART_TYPE,
          data: {
            version: 1 as const,
            id: `attachment-${id}`,
            source: {
              kind: 'active-document' as const,
              documentId: options.activeFile.id,
              documentKind: 'text' as const,
            },
            label: options.activeFile.name,
            text: `Frozen ${options.activeFile.name}`,
          },
        }] : []),
        { type: 'text' as const, text: options.text ?? '' },
      ],
})

describe('suggestionStore', () => {
  it('clears a failed match warning when returning to the session list', () => {
    suggestionStore.setWarning('27 suggestions could not be found.')
    suggestionStore.restoreFromThread([], { threadId: null, notify: true })
    expect(suggestionStore.getState().warning).toBeNull()
  })

  beforeEach(() => {
    suggestionStore.clear()
  })

  it('adds suggestions and assigns ids', () => {
    suggestionStore.addSuggestions([
      {
        textBefore: 'X ',
        textToReplace: 'A',
        textAfter: ' Y',
        textReplacement: 'B',
        reason: 'R1',
      },
    ])
    const { suggestions } = suggestionStore.getState()
    expect(suggestions).toHaveLength(1)
    expect(suggestions[0]).toMatchObject({
      textBefore: 'X ',
      textToReplace: 'A',
      textAfter: ' Y',
      textReplacement: 'B',
      reason: 'R1',
      author: DEFAULT_SUGGESTION_AUTHOR,
      status: 'open',
    })
    expect(suggestions[0].id).toBeTruthy()
  })

  it('notifies subscribers on updates', () => {
    const listener = vi.fn()
    const unsubscribe = suggestionStore.subscribe(listener)
    suggestionStore.addSuggestions([
      {
        textBefore: 'X ',
        textToReplace: 'A',
        textAfter: ' Y',
        textReplacement: 'B',
        reason: 'R1',
      },
    ])
    expect(listener).toHaveBeenCalled()
    unsubscribe()
  })

  it('preserves explicit author metadata', () => {
    suggestionStore.addSuggestions([
      {
        textBefore: 'X ',
        textToReplace: 'A',
        textAfter: ' Y',
        textReplacement: 'B',
        reason: 'R1',
        author: 'Ralph',
      },
    ])

    expect(suggestionStore.getState().suggestions[0]).toMatchObject({
      author: 'Ralph',
    })
  })

  it('replaces open suggestions on a new rewrite trigger and marks the previous batch stale', () => {
    suggestionStore.replaceSuggestions('msg-1', [
      {
        textBefore: 'X ',
        textToReplace: 'A',
        textAfter: ' Y',
        textReplacement: 'B',
        reason: 'R1',
      },
    ])

    suggestionStore.replaceSuggestions('msg-2', [
      {
        textBefore: 'M ',
        textToReplace: 'C',
        textAfter: ' N',
        textReplacement: 'D',
        reason: 'R2',
      },
    ])

    expect(suggestionStore.getState()).toMatchObject({
      activeSourceMessageId: 'msg-2',
      staleSourceMessageIds: ['msg-1'],
    })
    expect(suggestionStore.getState().suggestions).toHaveLength(1)
    expect(suggestionStore.getState().suggestions[0]).toMatchObject({
      sourceMessageId: 'msg-2',
      textToReplace: 'C',
    })
  })

  it('restores the latest final suggestion batch from thread history', () => {
    suggestionStore.restoreFromThread([
      buildThreadMessage('user-1', 'user', {
        text: '/edit Bitte verbessern',
        activeFile: { id: 'drafts/chapter-1.md', name: 'chapter-1.md' },
      }),
      buildThreadMessage('assistant-1', 'assistant', {
        suggestions: [
          {
            textBefore: 'X ',
            textToReplace: 'A',
            textAfter: ' Y',
            textReplacement: 'B',
            reason: 'R1',
          },
        ],
      }),
      buildThreadMessage('user-2', 'user', {
        text: '/edit Noch eine Runde',
        activeFile: { id: 'drafts/chapter-2.md', name: 'chapter-2.md' },
      }),
      buildThreadMessage('assistant-2', 'assistant', {
        suggestions: [
          {
            textBefore: 'M ',
            textToReplace: 'C',
            textAfter: ' N',
            textReplacement: 'D',
            reason: 'R2',
            author: 'Ralph',
          },
        ],
      }),
    ])

    expect(suggestionStore.getState()).toMatchObject({
      activeSourceMessageId: 'assistant-2',
      staleSourceMessageIds: ['assistant-1'],
      activeBatchDocumentId: 'drafts/chapter-2.md',
      activeBatchDocumentName: 'chapter-2.md',
    })
    expect(suggestionStore.getState().suggestions).toEqual(expect.arrayContaining([
      expect.objectContaining({
        textToReplace: 'A',
        sourceMessageId: 'assistant-1',
      }),
      expect.objectContaining({
        textToReplace: 'C',
        textReplacement: 'D',
        sourceMessageId: 'assistant-2',
        author: 'Ralph',
      }),
    ]))
  })

  it('uses the latest final rewrite-suggestions data part in the active thread', () => {
    suggestionStore.restoreFromThread([
      buildThreadMessage('user-1', 'user', {
        text: '/edit Bitte verbessern',
        activeFile: { id: 'drafts/chapter-1.md', name: 'chapter-1.md' },
      }),
      {
        id: 'assistant-1',
        role: 'assistant',
        parts: [
          {
            type: REWRITE_SUGGESTIONS_DATA_PART_TYPE,
            data: {
              schema: REWRITE_SUGGESTIONS_SCHEMA,
              status: 'final',
              reasoning: 'Alt.',
              suggestions: [
                {
                  textBefore: 'X ',
                  textToReplace: 'A',
                  textAfter: ' Y',
                  textReplacement: 'B',
                  reason: 'R1',
                },
              ],
            },
          },
          {
            type: REWRITE_SUGGESTIONS_DATA_PART_TYPE,
            data: {
              schema: REWRITE_SUGGESTIONS_SCHEMA,
              status: 'final',
              reasoning: 'Neu.',
              suggestions: [
                {
                  textBefore: 'M ',
                  textToReplace: 'C',
                  textAfter: ' N',
                  textReplacement: 'D',
                  reason: 'R2',
                },
              ],
            },
          },
        ],
      },
    ])

    expect(suggestionStore.getState()).toMatchObject({
      activeSourceMessageId: 'assistant-1',
      activeBatchDocumentId: 'drafts/chapter-1.md',
      activeBatchDocumentName: 'chapter-1.md',
    })
    expect(suggestionStore.getState().suggestions).toEqual([
      expect.objectContaining({
        textToReplace: 'C',
        textReplacement: 'D',
      }),
    ])
  })

  it('restores selected-text Suggestions to their originating Document', () => {
    suggestionStore.restoreFromThread([
      {
        id: 'user-selection',
        role: 'user',
        parts: [
          {
            type: WRITINGI_ATTACHMENT_DATA_PART_TYPE,
            data: {
              version: 1,
              id: 'attachment-selection',
              source: {
                kind: 'editor-selection',
                documentId: 'drafts/chapter-1.md',
                documentKind: 'text',
              },
              label: 'Selection from chapter-1.md',
              text: 'Frozen sentence.',
            },
          },
          { type: 'text', text: '/edit Improve this.' },
        ],
      },
      buildThreadMessage('assistant-selection', 'assistant', {
        suggestions: [{
          textBefore: '',
          textToReplace: 'Frozen sentence.',
          textAfter: '',
          textReplacement: 'Improved sentence.',
          reason: 'Clearer.',
        }],
      }),
    ])

    expect(suggestionStore.getState()).toMatchObject({
      activeBatchDocumentId: 'drafts/chapter-1.md',
      activeBatchDocumentName: 'chapter-1.md',
    })
  })

  it('clears suggestion state when the active thread has no suggestion-producing assistant message', () => {
    suggestionStore.replaceSuggestions('msg-1', [
      {
        textBefore: 'X ',
        textToReplace: 'A',
        textAfter: ' Y',
        textReplacement: 'B',
        reason: 'R1',
      },
    ])

    suggestionStore.restoreFromThread([
      buildThreadMessage('user-1', 'user', { text: 'Nur Chat' }),
      buildThreadMessage('assistant-1', 'assistant', { text: 'Keine Vorschlaege hier.' }),
    ])

    expect(suggestionStore.getState()).toMatchObject({
      suggestions: [],
      activeSourceMessageId: null,
      staleSourceMessageIds: [],
      activeBatchDocumentId: null,
      activeBatchDocumentName: null,
    })
  })

  it('does not persist suggestion batches in localStorage anymore', () => {
    suggestionStore.replaceSuggestions('msg-1', [
      {
        textBefore: 'X ',
        textToReplace: 'A',
        textAfter: ' Y',
        textReplacement: 'B',
        reason: 'R1',
      },
    ])

    const [suggestion] = suggestionStore.getState().suggestions
    suggestionStore.updateSuggestionText(suggestion!.id, suggestion!.textToReplace, 'C')
    suggestionStore.removeSuggestions([suggestion!.id])
    suggestionStore.discardActiveBatch()

    expect(localStorage.getItem('suggestions-open-batch')).toBeNull()
  })

  it('reconstructs restored suggestion text from thread history instead of prior local edits', () => {
    const threadMessages = [
      buildThreadMessage('user-1', 'user', {
        text: '/edit Bitte verbessern',
        activeFile: { id: 'drafts/chapter-1.md', name: 'chapter-1.md' },
      }),
      buildThreadMessage('assistant-1', 'assistant', {
        suggestions: [
          {
            textBefore: 'X ',
            textToReplace: 'A',
            textAfter: ' Y',
            textReplacement: 'B',
            reason: 'R1',
          },
        ],
      }),
    ]

    suggestionStore.restoreFromThread(threadMessages)
    const [suggestion] = suggestionStore.getState().suggestions
    suggestionStore.updateSuggestionText(suggestion!.id, suggestion!.textToReplace, 'Bearbeitet')

    suggestionStore.restoreFromThread(threadMessages)

    expect(suggestionStore.getState().suggestions).toEqual([
      expect.objectContaining({
        textReplacement: 'B',
        sourceMessageId: 'assistant-1',
      }),
    ])
  })

  it('marks the active source stale when the user discards the batch before a new rewrite', () => {
    suggestionStore.replaceSuggestions(
      'msg-1',
      [
        {
          textBefore: 'X ',
          textToReplace: 'A',
          textAfter: ' Y',
          textReplacement: 'B',
          reason: 'R1',
        },
      ],
      {
        documentId: 'drafts/chapter-1.md',
        documentName: 'chapter-1.md',
      },
    )

    suggestionStore.discardActiveBatch()

    expect(suggestionStore.getState()).toMatchObject({
      suggestions: [],
      activeSourceMessageId: null,
      activeBatchDocumentId: null,
      activeBatchDocumentName: null,
      staleSourceMessageIds: ['msg-1'],
    })
  })
})

describe('suggestion transition helpers', () => {
  it('builds a document-specific thread-change confirmation message', () => {
    expect(buildDiscardSuggestionsBeforeThreadChangeConfirmMessage('chapter-1.md')).toBe(
      'There are still open suggestions in "chapter-1.md". Discard them and switch threads?',
    )
  })

  it('builds a document-specific new-request confirmation message', () => {
    expect(buildDiscardSuggestionsBeforeNewRequestConfirmMessage('chapter-1.md')).toBe(
      'There are still open suggestions in "chapter-1.md". Discard them and request new suggestions?'
    )
  })
})

describe('resolveSuggestionBatch', () => {
  it('resolves normalized Markdown, whitespace, and HTML suggestion anchors', () => {
    const cases = [
      {
        text: 'Hello\n\nWorld\n\n\nAgain',
        suggestion: {
          textBefore: 'Hello\n\n', textToReplace: 'World', textAfter: '\n\nAgain',
          textReplacement: 'Earth', reason: 'Consistency',
        },
        match: { start: 7, end: 12 },
      },
      {
        text: 'Test unterstrich',
        suggestion: {
          textBefore: '- Test ', textToReplace: 'unterstrich', textAfter: '',
          textReplacement: 'Unterstrich', reason: 'Capitalization',
        },
        match: { start: 5, end: 16 },
      },
      {
        text: 'Why does the technology come back?\n\nBecause it stays useful.',
        suggestion: {
          textBefore: '', textToReplace: '## Why does the technology come back?',
          textAfter: '\n\nBecause it stays useful.', textReplacement: 'Why does the technology return?',
          reason: 'Tighter heading wording.',
        },
        match: { start: 0, end: 'Why does the technology come back?'.length },
      },
      {
        text: 'A => B < C & D',
        suggestion: {
          textBefore: '', textToReplace: 'A =&gt; B &lt; C &amp; D', textAfter: '',
          textReplacement: 'A leads to B, which is less than C and D.',
          reason: 'Formulates the notation as prose.',
        },
        match: { start: 0, end: 'A => B < C & D'.length },
      },
    ]

    cases.forEach(({ text, suggestion, match }) => {
      expect(resolveSuggestionBatch(text, [suggestion]).resolved).toEqual([
        { suggestion, ...match },
      ])
    })
  })

  it('keeps Bubble Rewrite Request suggestions scoped to their Documents while chat suggestions coexist', () => {
    suggestionStore.clear()
    suggestionStore.addSuggestions([{
      textBefore: '', textToReplace: 'one', textAfter: '', textReplacement: 'first', reason: 'Bubble',
    }], { documentId: 'document-one', documentName: 'one.md' })
    suggestionStore.addSuggestions([{
      textBefore: '', textToReplace: 'two', textAfter: '', textReplacement: 'second', reason: 'Bubble',
    }], { documentId: 'document-two', documentName: 'two.md' })
    suggestionStore.replaceSuggestions('chat-message-1', [{
      textBefore: '', textToReplace: 'one', textAfter: '', textReplacement: 'chat', reason: 'Chat',
    }], { documentId: 'document-one', documentName: 'one.md' }, { threadId: 'thread-one' })

    expect(suggestionStore.getSuggestionsForDocument('document-one')).toEqual([
      expect.objectContaining({ textReplacement: 'first' }),
      expect.objectContaining({ textReplacement: 'chat' }),
    ])
    expect(suggestionStore.getSuggestionsForDocument('document-two')).toEqual([
      expect.objectContaining({ textReplacement: 'second' }),
    ])
  })

  it('replaces only a chat origin for the same thread and Document', () => {
    suggestionStore.clear()
    const first = { textBefore: '', textToReplace: 'one', textAfter: '', textReplacement: 'first', reason: 'Chat' }
    const second = { textBefore: '', textToReplace: 'two', textAfter: '', textReplacement: 'second', reason: 'Chat' }
    const replacement = { textBefore: '', textToReplace: 'three', textAfter: '', textReplacement: 'third', reason: 'Chat' }

    suggestionStore.replaceSuggestions('message-one', [first], { documentId: 'document-one', documentName: 'one.md' }, { threadId: 'thread-one' })
    suggestionStore.replaceSuggestions('message-two', [second], { documentId: 'document-two', documentName: 'two.md' }, { threadId: 'thread-one' })
    suggestionStore.replaceSuggestions('message-three', [replacement], { documentId: 'document-one', documentName: 'one.md' }, { threadId: 'thread-one' })

    expect(suggestionStore.getSuggestionsForDocument('document-one')).toEqual(expect.arrayContaining([
      expect.objectContaining({ sourceMessageId: 'message-three', textReplacement: 'third' }),
    ]))
    expect(suggestionStore.getSuggestionsForDocument('document-two')).toEqual([
      expect.objectContaining({ sourceMessageId: 'message-two', textReplacement: 'second' }),
    ])
  })

  it('discards chat suggestions on a thread change without discarding Bubble Rewrite Request suggestions', () => {
    suggestionStore.clear()
    suggestionStore.addSuggestions([{
      textBefore: '', textToReplace: 'one', textAfter: '', textReplacement: 'bubble', reason: 'Bubble',
    }], { documentId: 'document-one', documentName: 'one.md' })
    suggestionStore.replaceSuggestions('chat-message', [{
      textBefore: '', textToReplace: 'one', textAfter: '', textReplacement: 'chat', reason: 'Chat',
    }], { documentId: 'document-one', documentName: 'one.md' }, { threadId: 'thread-one' })

    suggestionStore.restoreFromThread([], { threadId: 'thread-two' })

    expect(suggestionStore.getSuggestionsForDocument('document-one')).toEqual([
      expect.objectContaining({ origin: { type: 'bubble' }, textReplacement: 'bubble' }),
    ])
  })

  it('resolves chained suggestions from a shared snapshot even when hints reference neighboring replacements', () => {
    const text = [
      'Text as Data book as inspiration and motivation',
      '',
      'Essay 10 Seiten:',
      '',
      'Data Analyses with RQ and Tools',
      'Review of a method',
      'Test neu',
      '',
      'What is text data?',
      '',
      'connection between topics',
      'word frequency',
      'assigning label => coding',
      '"Counting stuff in documents"',
      'Interpret counts',
    ].join('\n')

    const batch = [
      {
        textBefore: '',
        textToReplace: 'Data Analyses with RQ and Tools',
        textAfter: '\nMethoden-Review',
        textReplacement: 'Datenanalysen mit Forschungsfragen (RQs) und Tools',
        reason: 'Uebersetzung',
        position: 67,
      },
      {
        textBefore: 'Datenanalysen mit Forschungsfragen (RQs) und Tools\n',
        textToReplace: 'Review of a method',
        textAfter: '\nTest einer neuen Methode',
        textReplacement: 'Methoden-Review',
        reason: 'Uebersetzung',
        position: 99,
      },
      {
        textBefore: 'Methoden-Review\n',
        textToReplace: 'Test neu',
        textAfter: '\n\nWhat is text data?',
        textReplacement: 'Test einer neuen Methode',
        reason: 'Praezisierung',
        position: 118,
      },
      {
        textBefore: 'What is text data?\n\n',
        textToReplace: 'connection between topics',
        textAfter: '\nword frequency',
        textReplacement: 'Verbindungen zwischen Themen',
        reason: 'Uebersetzung',
        position: 146,
      },
      {
        textBefore: 'Labeling / Kodierung\n',
        textToReplace: '"Counting stuff in documents"',
        textAfter: '\nInterpretation von Zaehlergebnissen',
        textReplacement: 'Zaehlen von Elementen in Dokumenten',
        reason: 'Uebersetzung',
        position: 200,
      },
      {
        textBefore: 'Zaehlen von Elementen in Dokumenten\n',
        textToReplace: 'Interpret counts',
        textAfter: '',
        textReplacement: 'Interpretation von Zaehlergebnissen',
        reason: 'Uebersetzung',
        position: 232,
      },
    ]

    const result = resolveSuggestionBatch(text, batch)

    expect(result.missing).toEqual([])
    expect(result.ambiguous).toEqual([])
    expect(result.resolved.map(({ suggestion }) => suggestion.textToReplace)).toEqual(
      batch.map((suggestion) => suggestion.textToReplace),
    )
  })

  it('drops duplicate textToReplace matches when hints are not enough to disambiguate', () => {
    const text = ['Bunch of data', 'Give it to machine', 'Bunch of data'].join('\n')

    const result = resolveSuggestionBatch(text, [
      {
        textBefore: '',
        textToReplace: 'Bunch of data',
        textAfter: '',
        textReplacement: 'Datensammlung',
        reason: 'Uebersetzung',
      },
    ])

    expect(result.resolved).toEqual([])
    expect(result.missing).toEqual([])
    expect(result.ambiguous).toHaveLength(1)
  })

  it('uses position as a soft hint when duplicate replacement targets share the same context score', () => {
    const text = ['Bunch of data', 'Give it to machine', 'Bunch of data'].join('\n')

    const result = resolveSuggestionBatch(text, [
      {
        textBefore: '',
        textToReplace: 'Bunch of data',
        textAfter: '',
        textReplacement: 'Datensammlung',
        reason: 'Uebersetzung',
        position: text.lastIndexOf('Bunch of data'),
      },
    ])

    expect(result.missing).toEqual([])
    expect(result.ambiguous).toEqual([])
    expect(result.resolved).toEqual([
      {
        suggestion: {
          textBefore: '',
          textToReplace: 'Bunch of data',
          textAfter: '',
          textReplacement: 'Datensammlung',
          reason: 'Uebersetzung',
          position: text.lastIndexOf('Bunch of data'),
        },
        start: text.lastIndexOf('Bunch of data'),
        end: text.lastIndexOf('Bunch of data') + 'Bunch of data'.length,
      },
    ])
  })

  it('keeps an empty-document insertion suggestion', () => {
    const result = resolveSuggestionBatch('', [
      {
        textBefore: '',
        textToReplace: '',
        textAfter: '',
        textReplacement: 'Ein neuer Anfang',
        reason: 'Fuellt das leere Dokument.',
      },
    ])

    expect(result.missing).toEqual([])
    expect(result.ambiguous).toEqual([])
    expect(result.resolved).toEqual([
      {
        suggestion: {
          textBefore: '',
          textToReplace: '',
          textAfter: '',
          textReplacement: 'Ein neuer Anfang',
          reason: 'Fuellt das leere Dokument.',
        },
        start: 0,
        end: 0,
      },
    ])
  })

  it('resolves an insertion suggestion when before/after anchors identify a boundary', () => {
    const text = 'Alpha.\nBeta.'

    const result = resolveSuggestionBatch(text, [
      {
        textBefore: 'Alpha.\n',
        textToReplace: '',
        textAfter: 'Beta.',
        textReplacement: 'Neu.\n',
        reason: 'Ergaenzt einen Uebergang.',
      },
    ])

    expect(result.missing).toEqual([])
    expect(result.ambiguous).toEqual([])
    expect(result.resolved).toEqual([
      {
        suggestion: {
          textBefore: 'Alpha.\n',
          textToReplace: '',
          textAfter: 'Beta.',
          textReplacement: 'Neu.\n',
          reason: 'Ergaenzt einen Uebergang.',
        },
        start: 'Alpha.\n'.length,
        end: 'Alpha.\n'.length,
      },
    ])
  })

  it('still rejects an empty replacement when the document is not empty and no anchors are provided', () => {
    const result = resolveSuggestionBatch('Nicht leer', [
      {
        textBefore: '',
        textToReplace: '',
        textAfter: '',
        textReplacement: 'Ein neuer Anfang',
        reason: 'Sollte hier nicht greifen.',
      },
    ])

    expect(result.resolved).toEqual([])
    expect(result.missing).toHaveLength(1)
    expect(result.ambiguous).toEqual([])
  })
})
