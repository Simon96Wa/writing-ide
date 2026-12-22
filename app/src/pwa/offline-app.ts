export const OFFLINE_APP_SETUP_STORAGE_KEY = 'offline-app-setup'
const INSTALL_BANNER_DISMISSED_SESSION_KEY = 'offline-app-install-banner-dismissed'

export type OfflineAppState = {
  isSetup: boolean
  canInstall: boolean
  isUpdateReady: boolean
  isUpdateActivating: boolean
  isBannerDismissed: boolean
}

type InstallOutcome = 'accepted' | 'dismissed'

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: InstallOutcome }>
}

type PwaWorker = {
  state?: string
  postMessage?: (message: { type: 'SKIP_WAITING' }) => void
  addEventListener?: (type: 'statechange', listener: () => void) => void
  removeEventListener?: (type: 'statechange', listener: () => void) => void
}

type PwaServiceWorkerRegistration = {
  waiting?: PwaWorker | null
  installing?: PwaWorker | null
  addEventListener?: (type: 'updatefound', listener: () => void) => void
  removeEventListener?: (type: 'updatefound', listener: () => void) => void
}

export type PwaBrowser = {
  shouldRegisterServiceWorker?: boolean
  serviceWorker?: {
    register: (scriptUrl: string) => Promise<PwaServiceWorkerRegistration | undefined>
    controller?: PwaWorker | null
    addEventListener?: (type: 'controllerchange', listener: () => void) => void
    removeEventListener?: (type: 'controllerchange', listener: () => void) => void
  }
  reload?: () => void
  localStorage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
  sessionStorage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
  addEventListener: (type: string, listener: (event: Event) => void) => void
  removeEventListener: (type: string, listener: (event: Event) => void) => void
}

export type OfflineAppOrchestrator = {
  getState: () => OfflineAppState
  subscribe: (listener: (state: OfflineAppState) => void) => () => void
  start: () => void
  stop: () => void
  dismissBanner: () => void
  requestInstall: () => Promise<InstallOutcome | 'unavailable'>
  activateUpdate: () => void
}

const readStorageFlag = (
  storage: Pick<Storage, 'getItem'>,
  key: string,
) => {
  try {
    return storage.getItem(key) === 'true'
  } catch {
    return false
  }
}

const writeStorageFlag = (
  storage: Pick<Storage, 'setItem'>,
  key: string,
) => {
  try {
    storage.setItem(key, 'true')
  } catch {
    // Storage can be unavailable in private browser contexts.
  }
}

const clearSessionStorageFlag = (
  storage: Pick<Storage, 'removeItem'>,
  key: string,
) => {
  try {
    storage.removeItem(key)
  } catch {
    // Storage can be unavailable in private browser contexts.
  }
}

const getDefaultBrowser = (): PwaBrowser | undefined => {
  if (typeof window === 'undefined') {
    return undefined
  }

  return {
    // The service worker is generated only by the production build. Registering
    // it during `vite dev` makes Vite return index.html for this URL, which the
    // browser then rejects as a JavaScript service-worker script.
    shouldRegisterServiceWorker: import.meta.env.PROD,
    serviceWorker: navigator.serviceWorker,
    reload: () => window.location.reload(),
    localStorage: window.localStorage,
    sessionStorage: window.sessionStorage,
    addEventListener: (type, listener) => window.addEventListener(type, listener),
    removeEventListener: (type, listener) => window.removeEventListener(type, listener),
  }
}

export const createOfflineAppOrchestrator = (
  browser: PwaBrowser | undefined = getDefaultBrowser(),
): OfflineAppOrchestrator => {
  const listeners = new Set<(state: OfflineAppState) => void>()
  let installPrompt: BeforeInstallPromptEvent | null = null
  let updateWorker: PwaWorker | null = null
  let registration: PwaServiceWorkerRegistration | null = null
  let started = false
  let state: OfflineAppState = {
    isSetup: browser
      ? readStorageFlag(browser.localStorage, OFFLINE_APP_SETUP_STORAGE_KEY)
      : false,
    canInstall: false,
    isUpdateReady: false,
    isUpdateActivating: false,
    isBannerDismissed: browser
      ? readStorageFlag(browser.sessionStorage, INSTALL_BANNER_DISMISSED_SESSION_KEY)
      : false,
  }

  const emit = () => {
    const snapshot = { ...state }
    listeners.forEach((listener) => listener(snapshot))
  }

  const setUpdateReady = (worker: PwaWorker | null | undefined) => {
    if (!worker) {
      return
    }

    updateWorker = worker
    state = { ...state, isUpdateReady: true }
    emit()
  }

  const handleInstallingWorkerStateChange = () => {
    const worker = registration?.installing
    if (worker?.state === 'installed' && browser?.serviceWorker?.controller) {
      setUpdateReady(registration?.waiting ?? worker)
    }
  }

  const handleUpdateFound = () => {
    registration?.installing?.addEventListener?.('statechange', handleInstallingWorkerStateChange)
  }

  const handleControllerChange = () => {
    if (!state.isUpdateActivating) {
      return
    }

    state = { ...state, isUpdateReady: false, isUpdateActivating: false }
    emit()
    browser?.reload?.()
  }

  const handleInstallPrompt = (event: Event) => {
    const promptEvent = event as BeforeInstallPromptEvent
    if (state.isSetup || typeof promptEvent.prompt !== 'function') {
      return
    }

    event.preventDefault()
    installPrompt = promptEvent
    state = { ...state, canInstall: true }
    emit()
  }

  const handleInstalled = () => {
    if (!browser) {
      return
    }

    writeStorageFlag(browser.localStorage, OFFLINE_APP_SETUP_STORAGE_KEY)
    clearSessionStorageFlag(browser.sessionStorage, INSTALL_BANNER_DISMISSED_SESSION_KEY)
    installPrompt = null
    state = {
      isSetup: true,
      canInstall: false,
      isUpdateReady: state.isUpdateReady,
      isUpdateActivating: false,
      isBannerDismissed: false,
    }
    emit()
  }

  return {
    getState: () => ({ ...state }),
    subscribe: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    start: () => {
      if (!browser || started) {
        return
      }

      started = true
      browser.addEventListener('beforeinstallprompt', handleInstallPrompt)
      browser.addEventListener('appinstalled', handleInstalled)
      browser.serviceWorker?.addEventListener?.('controllerchange', handleControllerChange)
      if (browser.shouldRegisterServiceWorker === false) {
        return
      }

      void browser.serviceWorker?.register('/service-worker.js')
        .then((nextRegistration) => {
          registration = nextRegistration ?? null
          if (!registration) {
            return
          }

          registration.addEventListener?.('updatefound', handleUpdateFound)
          if (browser.serviceWorker?.controller && registration.waiting) {
            setUpdateReady(registration.waiting)
          }
        })
        .catch(() => {
          // Installation discovery remains available when service worker registration fails.
        })
    },
    stop: () => {
      if (!browser || !started) {
        return
      }

      browser.removeEventListener('beforeinstallprompt', handleInstallPrompt)
      browser.removeEventListener('appinstalled', handleInstalled)
      browser.serviceWorker?.removeEventListener?.('controllerchange', handleControllerChange)
      registration?.removeEventListener?.('updatefound', handleUpdateFound)
      registration?.installing?.removeEventListener?.('statechange', handleInstallingWorkerStateChange)
      started = false
    },
    dismissBanner: () => {
      if (!browser || state.isSetup || !state.canInstall) {
        return
      }

      writeStorageFlag(browser.sessionStorage, INSTALL_BANNER_DISMISSED_SESSION_KEY)
      state = { ...state, isBannerDismissed: true }
      emit()
    },
    requestInstall: async () => {
      if (!installPrompt) {
        return 'unavailable'
      }

      try {
        await installPrompt.prompt()
        const { outcome } = await installPrompt.userChoice
        installPrompt = null
        state = { ...state, canInstall: false }
        emit()
        return outcome
      } catch {
        return 'unavailable'
      }
    },
    activateUpdate: () => {
      if (!state.isUpdateReady || !updateWorker?.postMessage) {
        return
      }

      state = { ...state, isUpdateActivating: true }
      emit()
      updateWorker.postMessage({ type: 'SKIP_WAITING' })
    },
  }
}
