import { areValidBubbleActions, areValidSlashCommands, DEFAULT_PROMPT_CONFIG, isValidAttachmentBudget, resolveStoredPromptConfig, type BubbleAction, type PromptConfig, type SlashCommand } from './prompt-config'
import { exportPromptConfigMarkdown, parsePromptConfigMarkdown } from './prompt-config-exchange'

const DATABASE_NAME = 'ai-writing-ide-prompt-config'
const STORE_NAME = 'config'
const RECORD_KEY = 'active'
const SAVE_DELAY_MS = 500

type Status = 'loading' | 'saved' | 'pending' | 'invalid' | 'error'
type State = { active: PromptConfig; draft: string; editDraft: string; correctDraft: string; budgetDraft: string; bubbleActionDrafts: BubbleAction[]; slashCommandDrafts: SlashCommand[]; status: Status; exchangeMessage: string | null }

const parseBudgetDraft = (value: string): number | null => {
  if (!/^[0-9]+$/.test(value)) return null
  const budget = Number(value)
  return isValidAttachmentBudget(budget) ? budget : null
}

const openDatabase = (): Promise<IDBDatabase> => new Promise((resolve, reject) => {
  const request = indexedDB.open(DATABASE_NAME, 1)
  request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME)
  request.onerror = () => reject(request.error ?? new Error('Prompt storage is unavailable.'))
  request.onblocked = () => reject(new Error('Prompt storage is blocked by another window.'))
  request.onsuccess = () => resolve(request.result)
})

const readConfig = async (): Promise<PromptConfig | null> => {
  const db = await openDatabase()
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readonly')
    const request = transaction.objectStore(STORE_NAME).get(RECORD_KEY)
    request.onsuccess = () => resolve(resolveStoredPromptConfig(request.result))
    request.onerror = () => reject(request.error ?? new Error('Could not read prompt configuration.'))
    transaction.oncomplete = () => db.close()
    transaction.onabort = () => db.close()
  })
}

const writeConfig = async (config: PromptConfig): Promise<void> => {
  const db = await openDatabase()
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite')
    try {
      transaction.objectStore(STORE_NAME).put(config, RECORD_KEY)
    } catch (error) {
      db.close()
      reject(error)
    }
    transaction.oncomplete = () => { db.close(); resolve() }
    transaction.onabort = () => { db.close(); reject(transaction.error ?? new Error('Could not save prompt configuration.')) }
  })
}

const deleteConfig = async (): Promise<void> => {
  const db = await openDatabase()
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite')
    try {
      transaction.objectStore(STORE_NAME).delete(RECORD_KEY)
    } catch (error) {
      db.close()
      reject(error)
    }
    transaction.oncomplete = () => { db.close(); resolve() }
    transaction.onabort = () => { db.close(); reject(transaction.error ?? new Error('Could not reset prompt configuration.')) }
  })
}

export const createPromptConfigStore = () => {
  let state: State = {
    active: DEFAULT_PROMPT_CONFIG,
    draft: DEFAULT_PROMPT_CONFIG.chatSystemPrompt,
    editDraft: DEFAULT_PROMPT_CONFIG.editPrompt,
    correctDraft: DEFAULT_PROMPT_CONFIG.correctPrompt,
    budgetDraft: String(DEFAULT_PROMPT_CONFIG.attachmentBudget),
    bubbleActionDrafts: [],
    slashCommandDrafts: [],
    status: 'loading',
    exchangeMessage: null,
  }
  let hydration: Promise<void> | null = null
  let timer: ReturnType<typeof setTimeout> | null = null
  let revision = 0
  let writeQueue = Promise.resolve()
  const listeners = new Set<() => void>()
  const publish = (next: State) => {
    state = next
    listeners.forEach((listener) => listener())
  }
  const queueWrite = (operation: () => Promise<void>): Promise<void> => {
    const write = writeQueue.catch(() => undefined).then(operation)
    writeQueue = write.catch(() => undefined)
    return write
  }
  const cancelPendingSave = () => {
    revision += 1
    if (timer) clearTimeout(timer)
    timer = null
  }
  const withConfig = (active: PromptConfig, exchangeMessage: string | null): State => ({
    active,
    draft: active.chatSystemPrompt,
    editDraft: active.editPrompt,
    correctDraft: active.correctPrompt,
    budgetDraft: String(active.attachmentBudget),
    bubbleActionDrafts: active.bubbleActions,
    slashCommandDrafts: active.slashCommands,
    status: 'saved',
    exchangeMessage,
  })

  const hydrate = (): Promise<void> => {
    if (!hydration) {
      hydration = readConfig().then((stored) => {
        const active = stored ?? DEFAULT_PROMPT_CONFIG
        publish(withConfig(active, null))
      }).catch(() => {
        publish({ ...state, status: 'error' })
      })
    }
    return hydration
  }

  const saveNow = async (): Promise<void> => {
    if (timer) clearTimeout(timer)
    timer = null
    const { draft, editDraft, correctDraft, budgetDraft, bubbleActionDrafts, slashCommandDrafts } = state
    const attachmentBudget = parseBudgetDraft(budgetDraft)
    if (!draft.trim() || !editDraft.trim() || !correctDraft.trim() || attachmentBudget === null || !areValidBubbleActions(bubbleActionDrafts) || !areValidSlashCommands(slashCommandDrafts)) {
      publish({ ...state, status: 'invalid' })
      return
    }
    const savedRevision = revision
    const next: PromptConfig = { version: 1, chatSystemPrompt: draft, editPrompt: editDraft, correctPrompt: correctDraft, attachmentBudget, bubbleActions: bubbleActionDrafts, slashCommands: slashCommandDrafts }
    const write = queueWrite(() => writeConfig(next))
    try {
      await write
      if (revision === savedRevision) publish({ ...state, active: next, status: 'saved', exchangeMessage: null })
    } catch {
      if (revision === savedRevision) publish({ ...state, status: 'error' })
    }
  }

  const editField = (field: 'draft' | 'editDraft' | 'correctDraft' | 'budgetDraft' | 'bubbleActionDrafts' | 'slashCommandDrafts', value: string | BubbleAction[] | SlashCommand[]) => {
    revision += 1
    if (timer) clearTimeout(timer)
    const next = { ...state, [field]: value }
    const valid = Boolean(next.draft.trim() && next.editDraft.trim() && next.correctDraft.trim() && parseBudgetDraft(next.budgetDraft) !== null && areValidBubbleActions(next.bubbleActionDrafts) && areValidSlashCommands(next.slashCommandDrafts))
    publish({ ...next, status: valid ? 'pending' : 'invalid', exchangeMessage: null })
    if (valid) timer = setTimeout(() => { void saveNow() }, SAVE_DELAY_MS)
  }

  const importMarkdown = async (markdown: string): Promise<boolean> => {
    let next: PromptConfig
    try {
      next = parsePromptConfigMarkdown(markdown)
    } catch (error) {
      publish({ ...state, exchangeMessage: error instanceof Error ? error.message : 'Could not read prompt configuration.' })
      return false
    }
    cancelPendingSave()
    const importedRevision = revision
    publish({ ...state, status: 'pending', exchangeMessage: null })
    try {
      await queueWrite(() => writeConfig(next))
      if (revision === importedRevision) publish(withConfig(next, 'Prompt configuration imported.'))
      else publish({ ...state, active: next })
      return true
    } catch {
      if (revision === importedRevision) publish({ ...state, status: 'error', exchangeMessage: 'Could not save imported configuration. The last saved configuration is still active.' })
      return false
    }
  }

  return {
    getState: () => state,
    subscribe: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener) } },
    hydrate,
    exportMarkdown: () => exportPromptConfigMarkdown(state.active),
    importMarkdown,
    importFile: async (file: File): Promise<boolean> => {
      const startedRevision = revision
      try {
        const markdown = await file.text()
        return revision === startedRevision ? importMarkdown(markdown) : false
      } catch {
        if (revision === startedRevision) publish({ ...state, exchangeMessage: 'Could not read the selected file.' })
        return false
      }
    },
    resetAll: async (): Promise<boolean> => {
      cancelPendingSave()
      const resetRevision = revision
      publish({ ...state, status: 'pending', exchangeMessage: null })
      try {
        await queueWrite(deleteConfig)
        if (revision === resetRevision) publish(withConfig(DEFAULT_PROMPT_CONFIG, 'Prompt configuration reset to defaults.'))
        else publish({ ...state, active: DEFAULT_PROMPT_CONFIG })
        return true
      } catch {
        if (revision === resetRevision) publish({ ...state, status: 'error', exchangeMessage: 'Could not reset configuration. The last saved configuration is still active.' })
        return false
      }
    },
    edit: (value: string) => editField('draft', value),
    editTaskPrompt: (command: 'edit' | 'correct', value: string) => editField(command === 'edit' ? 'editDraft' : 'correctDraft', value),
    editAttachmentBudget: (value: string) => editField('budgetDraft', value),
    addBubbleAction: (mode: BubbleAction['mode'] = 'edit-text') => {
      const id = `custom:${crypto.randomUUID()}`
      editField('bubbleActionDrafts', [...state.bubbleActionDrafts, { id, label: '', prompt: '', mode, contextScope: 'active-document' }])
      return id
    },
    editBubbleAction: (id: string, changes: Partial<Pick<BubbleAction, 'label' | 'prompt' | 'mode'>>) => editField('bubbleActionDrafts', state.bubbleActionDrafts.map((action) => action.id === id ? { ...action, ...changes } : action)),
    removeBubbleAction: (id: string) => editField('bubbleActionDrafts', state.bubbleActionDrafts.filter((action) => action.id !== id)),
    addSlashCommand: (mode: SlashCommand['mode'] = 'chat') => {
      const id = `custom:${crypto.randomUUID()}`
      editField('slashCommandDrafts', [...state.slashCommandDrafts, { id, name: '', prompt: '', mode }])
      return id
    },
    editSlashCommand: (id: string, changes: Partial<Pick<SlashCommand, 'name' | 'prompt' | 'mode'>>) => editField('slashCommandDrafts', state.slashCommandDrafts.map((command) => command.id === id ? { ...command, ...changes } : command)),
    removeSlashCommand: (id: string) => editField('slashCommandDrafts', state.slashCommandDrafts.filter((command) => command.id !== id)),
    saveNow,
    retry: () => { if (state.draft.trim() && state.editDraft.trim() && state.correctDraft.trim() && parseBudgetDraft(state.budgetDraft) !== null && areValidBubbleActions(state.bubbleActionDrafts) && areValidSlashCommands(state.slashCommandDrafts)) { publish({ ...state, status: 'pending' }); void saveNow() } },
  }
}

export const promptConfigStore = createPromptConfigStore()
