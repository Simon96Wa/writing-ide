const BROWSER_ID_STORAGE_KEY = 'ai-writing-ide-browser-id'

const createBrowserId = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }

  return `browser-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export const getBrowserId = () => {
  const storedId = localStorage.getItem(BROWSER_ID_STORAGE_KEY)
  if (storedId) {
    return storedId
  }

  const nextId = createBrowserId()
  localStorage.setItem(BROWSER_ID_STORAGE_KEY, nextId)
  return nextId
}

export { BROWSER_ID_STORAGE_KEY }
