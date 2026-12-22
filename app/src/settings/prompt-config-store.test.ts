import 'fake-indexeddb/auto'
import { waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { createPromptConfigStore } from './prompt-config-store'
import { DEFAULT_PROMPT_CONFIG } from './prompt-config'
import { exportPromptConfigMarkdown } from './prompt-config-exchange'
import { parsePromptConfigMarkdown } from './prompt-config-exchange'
import { stringify } from 'yaml'

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

it('keeps the last active prompt after a failed write and lets the writer retry', async () => {
  const store = createPromptConfigStore()
  await store.hydrate()
  const previous = store.getState().active.chatSystemPrompt
  const put = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementationOnce(() => {
    throw new Error('Storage failed')
  })

  store.edit('Retry this prompt')
  await store.saveNow()
  expect(store.getState().status).toBe('error')
  expect(store.getState().active.chatSystemPrompt).toBe(previous)

  put.mockRestore()
  store.retry()
  await waitFor(() => expect(store.getState().status).toBe('saved'))
  expect(store.getState().active.chatSystemPrompt).toBe('Retry this prompt')
})

it('activates only persisted valid edits and restores the last saved prompt', async () => {
  const store = createPromptConfigStore()
  await store.hydrate()
  const initial = store.getState().active.chatSystemPrompt

  store.edit('   ')
  expect(store.getState().status).toBe('invalid')
  expect(store.getState().active.chatSystemPrompt).toBe(initial)

  store.edit('Saved prompt for this browser')
  expect(store.getState().status).toBe('pending')
  expect(store.getState().active.chatSystemPrompt).toBe(initial)
  await store.saveNow()
  expect(store.getState().status).toBe('saved')
  expect(store.getState().active.chatSystemPrompt).toBe('Saved prompt for this browser')

  const reloaded = createPromptConfigStore()
  await reloaded.hydrate()
  expect(reloaded.getState().draft).toBe('Saved prompt for this browser')

  store.edit('Older prompt')
  const olderWrite = store.saveNow()
  store.edit('Newest prompt')
  await Promise.all([olderWrite, store.saveNow()])
  const latestReload = createPromptConfigStore()
  await latestReload.hydrate()
  expect(latestReload.getState().active.chatSystemPrompt).toBe('Newest prompt')
})

it('saves the built-in task prompts independently and restores them after reload', async () => {
  const store = createPromptConfigStore()
  await store.hydrate()

  store.editTaskPrompt('edit', 'Make each sentence concise.')
  await store.saveNow()
  store.editTaskPrompt('correct', 'Fix spelling only.')
  await store.saveNow()

  const reloaded = createPromptConfigStore()
  await reloaded.hydrate()
  expect(reloaded.getState().active.editPrompt).toBe('Make each sentence concise.')
  expect(reloaded.getState().active.correctPrompt).toBe('Fix spelling only.')

  reloaded.editTaskPrompt('correct', '   ')
  expect(reloaded.getState().status).toBe('invalid')
  expect(reloaded.getState().active.correctPrompt).toBe('Fix spelling only.')
})

it('persists a valid attachment budget while keeping an invalid draft inactive', async () => {
  const store = createPromptConfigStore()
  await store.hydrate()
  expect(store.getState().budgetDraft).toBe('180000')

  store.editAttachmentBudget('240000')
  await store.saveNow()
  expect(store.getState().active.attachmentBudget).toBe(240000)

  store.editAttachmentBudget('0')
  expect(store.getState().status).toBe('invalid')
  expect(store.getState().active.attachmentBudget).toBe(240000)

  const reloaded = createPromptConfigStore()
  await reloaded.hydrate()
  expect(reloaded.getState().budgetDraft).toBe('240000')
})

it('saves a custom Edit text action only after its required fields are valid and restores it after reload', async () => {
  const store = createPromptConfigStore()
  await store.hydrate()

  const id = store.addBubbleAction()
  expect(store.getState().status).toBe('invalid')
  expect(store.getState().active.bubbleActions).toEqual([])

  store.editBubbleAction(id, { label: 'Simplify', prompt: 'Make this selection easier to read.' })
  expect(store.getState().status).toBe('pending')
  await store.saveNow()

  expect(store.getState().active.bubbleActions).toEqual([{
    id, label: 'Simplify', prompt: 'Make this selection easier to read.', mode: 'edit-text', contextScope: 'active-document',
  }])
  const reloaded = createPromptConfigStore()
  await reloaded.hydrate()
  expect(reloaded.getState().active.bubbleActions).toEqual(store.getState().active.bubbleActions)

  reloaded.removeBubbleAction(id)
  await reloaded.saveNow()
  expect(reloaded.getState().active.bubbleActions).toEqual([])
})

it('saves and restores a Send to chat action alongside an Edit text action', async () => {
  const store = createPromptConfigStore()
  await store.hydrate()
  const editId = store.addBubbleAction()
  store.editBubbleAction(editId, { label: 'Simplify', prompt: 'Use simpler words.' })
  const chatId = store.addBubbleAction('send-to-chat')
  store.editBubbleAction(chatId, { label: 'Discuss', prompt: 'Discuss this passage.' })
  await store.saveNow()

  expect(store.getState().active.bubbleActions).toEqual([
    { id: editId, label: 'Simplify', prompt: 'Use simpler words.', mode: 'edit-text', contextScope: 'active-document' },
    { id: chatId, label: 'Discuss', prompt: 'Discuss this passage.', mode: 'send-to-chat', contextScope: 'active-document' },
  ])
  const reloaded = createPromptConfigStore()
  await reloaded.hydrate()
  expect(reloaded.getState().active.bubbleActions).toEqual(store.getState().active.bubbleActions)
})

it('always saves custom Bubble actions with selection plus active Document context', async () => {
  const store = createPromptConfigStore()
  await store.hydrate()
  const id = store.addBubbleAction()
  store.editBubbleAction(id, { label: 'Explain', prompt: 'Explain this.' })
  await store.saveNow()
  expect(store.getState().active.bubbleActions.find((action) => action.id === id)?.contextScope).toBe('active-document')

  const legacy = exportPromptConfigMarkdown(store.getState().active)
    .replace('contextScope: active-document', 'contextScope: selection')
  expect(await store.importMarkdown(legacy)).toBe(true)
  expect(store.getState().active.bubbleActions[0].contextScope).toBe('active-document')
})

it('activates only valid unique slash commands and restores edits and deletion', async () => {
  const store = createPromptConfigStore()
  await store.hydrate()
  const id = store.addSlashCommand()
  store.editSlashCommand(id, { name: 'translate', prompt: 'Translate this passage.', mode: 'chat' })
  await store.saveNow()
  expect(store.getState().active.slashCommands).toEqual([{ id, name: 'translate', prompt: 'Translate this passage.', mode: 'chat' }])

  const duplicateId = store.addSlashCommand('suggestions')
  store.editSlashCommand(duplicateId, { name: 'TRANSLATE', prompt: 'Use plain language.' })
  expect(store.getState().status).toBe('invalid')
  expect(store.getState().active.slashCommands).toHaveLength(1)
  store.editSlashCommand(duplicateId, { name: 'edit' })
  expect(store.getState().status).toBe('invalid')
  store.editSlashCommand(duplicateId, { name: 'simplify' })
  await store.saveNow()

  const reloaded = createPromptConfigStore()
  await reloaded.hydrate()
  expect(reloaded.getState().active.slashCommands).toEqual(store.getState().active.slashCommands)
  reloaded.editSlashCommand(id, { prompt: 'Translate accurately.' })
  reloaded.removeSlashCommand(duplicateId)
  await reloaded.saveNow()
  expect(reloaded.getState().active.slashCommands).toEqual([{ id, name: 'translate', prompt: 'Translate accurately.', mode: 'chat' }])
})

it('exports the effective configuration and imports an edited Markdown snapshot after persistence', async () => {
  const store = createPromptConfigStore()
  await store.hydrate()
  await store.resetAll()
  store.edit('First line\nSecond line')
  const actionId = store.addBubbleAction('send-to-chat')
  store.editBubbleAction(actionId, { label: 'Discuss', prompt: 'Discuss\nthis passage.' })
  const commandId = store.addSlashCommand('suggestions')
  store.editSlashCommand(commandId, { name: 'simplify', prompt: 'Use\nplain language.' })
  store.editAttachmentBudget('1200')
  await store.saveNow()

  const markdown = store.exportMarkdown()
  expect(markdown).toContain('---\nversion: 1')
  const imported = createPromptConfigStore()
  await imported.hydrate()
  imported.edit('Older queued save')
  const olderSave = imported.saveNow()
  imported.edit('Unsent auto-save')
  expect(await imported.importMarkdown(markdown.replace('First line', 'Imported line'))).toBe(true)
  await olderSave
  expect(imported.getState().active).toEqual({ ...store.getState().active, chatSystemPrompt: 'Imported line\nSecond line' })

  const reloaded = createPromptConfigStore()
  await reloaded.hydrate()
  expect(reloaded.getState().active).toEqual(imported.getState().active)
})

it('resets all configuration after an older queued save and cancels an unsent auto-save', async () => {
  const store = createPromptConfigStore()
  await store.hydrate()
  await store.resetAll()
  store.edit('Older queued save')
  const olderSave = store.saveNow()
  store.edit('Unsent auto-save')

  expect(await store.resetAll()).toBe(true)
  await olderSave
  expect(store.getState().active).toEqual(DEFAULT_PROMPT_CONFIG)
  expect(store.getState().draft).toBe(DEFAULT_PROMPT_CONFIG.chatSystemPrompt)
  expect(store.getState().exchangeMessage).toContain('reset')

  const reloaded = createPromptConfigStore()
  await reloaded.hydrate()
  expect(reloaded.getState().active).toEqual(DEFAULT_PROMPT_CONFIG)
})

it('keeps the active snapshot aligned with persisted import and reset during later invalid edits', async () => {
  const store = createPromptConfigStore()
  await store.hydrate()
  await store.resetAll()
  const imported = { ...DEFAULT_PROMPT_CONFIG, chatSystemPrompt: 'Imported while editing' }

  const importing = store.importMarkdown(exportPromptConfigMarkdown(imported))
  store.edit('   ')
  expect(await importing).toBe(true)
  expect(store.getState().status).toBe('invalid')
  expect(store.getState().draft).toBe('   ')
  expect(store.getState().active).toEqual(imported)
  const afterImport = createPromptConfigStore()
  await afterImport.hydrate()
  expect(afterImport.getState().active).toEqual(imported)

  const resetting = store.resetAll()
  store.edit('   ')
  expect(await resetting).toBe(true)
  expect(store.getState().status).toBe('invalid')
  expect(store.getState().active).toEqual(DEFAULT_PROMPT_CONFIG)
  const afterReset = createPromptConfigStore()
  await afterReset.hydrate()
  expect(afterReset.getState().active).toEqual(DEFAULT_PROMPT_CONFIG)
})

it('serializes concurrent import and reset with the last operation winning', async () => {
  const store = createPromptConfigStore()
  await store.hydrate()
  const imported = { ...DEFAULT_PROMPT_CONFIG, chatSystemPrompt: 'Queued import' }

  const importing = store.importMarkdown(exportPromptConfigMarkdown(imported))
  const resetting = store.resetAll()
  expect(await importing).toBe(true)
  expect(await resetting).toBe(true)
  expect(store.getState().active).toEqual(DEFAULT_PROMPT_CONFIG)
  const reloaded = createPromptConfigStore()
  await reloaded.hydrate()
  expect(reloaded.getState().active).toEqual(DEFAULT_PROMPT_CONFIG)
})

it('ignores an import file that finishes reading after Reset all', async () => {
  const store = createPromptConfigStore()
  await store.hydrate()
  let finishRead!: (markdown: string) => void
  const file = { text: () => new Promise<string>((resolve) => { finishRead = resolve }) } as File
  const importing = store.importFile(file)

  expect(await store.resetAll()).toBe(true)
  finishRead(exportPromptConfigMarkdown({ ...DEFAULT_PROMPT_CONFIG, chatSystemPrompt: 'Late file' }))
  expect(await importing).toBe(false)
  expect(store.getState().active).toEqual(DEFAULT_PROMPT_CONFIG)
  const reloaded = createPromptConfigStore()
  await reloaded.hydrate()
  expect(reloaded.getState().active).toEqual(DEFAULT_PROMPT_CONFIG)
})

it('keeps the active snapshot when an imported configuration cannot be persisted', async () => {
  const store = createPromptConfigStore()
  await store.hydrate()
  await store.resetAll()
  const previous = store.getState().active
  const markdown = exportPromptConfigMarkdown({ ...previous, chatSystemPrompt: 'Imported instructions' })
  const put = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementationOnce(() => { throw new Error('Storage failed') })

  expect(await store.importMarkdown(markdown)).toBe(false)
  expect(store.getState().status).toBe('error')
  expect(store.getState().active).toEqual(previous)
  expect(store.getState().exchangeMessage).toContain('Could not save imported')

  put.mockRestore()
  const reloaded = createPromptConfigStore()
  await reloaded.hydrate()
  expect(reloaded.getState().active).toEqual(previous)
})

const action = { id: 'custom:11111111-1111-4111-8111-111111111111', label: 'Discuss', prompt: 'Discuss this.', mode: 'send-to-chat', contextScope: 'active-document' }
const command = { id: 'custom:22222222-2222-4222-8222-222222222222', name: 'simplify', prompt: 'Simplify this.', mode: 'suggestions' }
const validExchange = { version: 1, chatSystemPrompt: 'Chat', editPrompt: 'Edit', correctPrompt: 'Correct', attachmentBudget: 180000, bubbleActions: [action], slashCommands: [command] }
const asMarkdown = (value: unknown) => `---\n${stringify(value)}---\n\n# Prompt configuration\n`

it.each([
  ['malformed frontmatter', 'not frontmatter', /frontmatter/],
  ['malformed YAML', '---\nversion: [\n---\n', /Invalid YAML/],
  ['unsupported version', asMarkdown({ ...validExchange, version: 2 }), /Unsupported.*version/],
  ['invalid prompt type', asMarkdown({ ...validExchange, chatSystemPrompt: 2 }), /chatSystemPrompt/],
  ['missing prompt', asMarkdown({ ...validExchange, editPrompt: undefined }), /editPrompt/],
  ['invalid budget', asMarkdown({ ...validExchange, attachmentBudget: 0 }), /attachmentBudget/],
  ['invalid action mode', asMarkdown({ ...validExchange, bubbleActions: [{ ...action, mode: 'delete-text' }] }), /invalid mode/],
  ['invalid Context Scope', asMarkdown({ ...validExchange, bubbleActions: [{ ...action, contextScope: 'workspace' }] }), /Context Scope/],
  ['reserved action name', asMarkdown({ ...validExchange, bubbleActions: [{ ...action, label: 'Correct' }] }), /reserved/],
  ['duplicate custom ID', asMarkdown({ ...validExchange, slashCommands: [{ ...command, id: action.id }] }), /Duplicate custom ID/],
  ['duplicate command name', asMarkdown({ ...validExchange, slashCommands: [command, { ...command, id: 'custom:33333333-3333-4333-8333-333333333333', name: 'SIMPLIFY' }] }), /Duplicate Composer command name/],
  ['reserved command name', asMarkdown({ ...validExchange, slashCommands: [{ ...command, name: 'edit' }] }), /built-in/],
  ['invalid command mode', asMarkdown({ ...validExchange, slashCommands: [{ ...command, mode: 'execute' }] }), /invalid mode/],
] as const)('rejects %s without activating a partial import', async (_reason, markdown, message) => {
  expect(() => parsePromptConfigMarkdown(markdown)).toThrow(message)
  const store = createPromptConfigStore()
  await store.hydrate()
  const before = store.getState().active
  expect(await store.importMarkdown(markdown)).toBe(false)
  expect(store.getState().active).toEqual(before)
  expect(store.getState().exchangeMessage).toMatch(message)
})
