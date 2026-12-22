const HEALTH_CHECK_INTERVAL_MS = 30_000

export type ConnectivityState = {
  browserOnline: boolean
  serverReachable: boolean
  isOffline: boolean
  isAvailable: boolean
  unavailableMessage: string | null
  showReconnectedNotice: boolean
}

export type ConnectivityBrowser = {
  isOnline: () => boolean
  addEventListener: (type: 'online' | 'offline', listener: () => void) => void
  removeEventListener: (type: 'online' | 'offline', listener: () => void) => void
  setInterval: (callback: () => void, delayMs: number) => number
  clearInterval: (id: number) => void
}

export type ConnectivityCapabilities = {
  getState: () => ConnectivityState
  subscribe: (listener: (state: ConnectivityState) => void) => () => void
  start: () => void
  stop: () => void
  checkServer: () => Promise<void>
  dismissReconnectedNotice: () => void
}

type ConnectivityOptions = {
  browser?: ConnectivityBrowser
  checkServer?: () => Promise<boolean>
}

const getState = ({
  browserOnline,
  serverReachable,
  showReconnectedNotice = false,
}: Pick<ConnectivityState, 'browserOnline' | 'serverReachable'> & {
  showReconnectedNotice?: boolean
}): ConnectivityState => {
  const capabilitiesAvailable = browserOnline && serverReachable
  const unavailableMessage = capabilitiesAvailable
    ? null
    : browserOnline
      ? 'Writingi services are temporarily unavailable. Local work remains available.'
      : 'You are offline. Local work remains available; AI features require a connection.'

  return {
    browserOnline,
    serverReachable,
    isOffline: !browserOnline,
    isAvailable: capabilitiesAvailable,
    unavailableMessage,
    showReconnectedNotice,
  }
}

const getDefaultBrowser = (): ConnectivityBrowser | undefined => {
  if (typeof window === 'undefined') {
    return undefined
  }

  return {
    isOnline: () => navigator.onLine,
    addEventListener: (type, listener) => window.addEventListener(type, listener),
    removeEventListener: (type, listener) => window.removeEventListener(type, listener),
    setInterval: (callback, delayMs) => window.setInterval(callback, delayMs),
    clearInterval: (id) => window.clearInterval(id),
  }
}

const checkDefaultServer = async () => {
  try {
    const response = await fetch('/health', { cache: 'no-store' })
    return response.ok
  } catch {
    return false
  }
}

export const createConnectivityCapabilities = ({
  browser = getDefaultBrowser(),
  checkServer = checkDefaultServer,
}: ConnectivityOptions = {}): ConnectivityCapabilities => {
  const initialBrowserOnline = browser?.isOnline() ?? false
  const listeners = new Set<(state: ConnectivityState) => void>()
  let state = getState({
    browserOnline: initialBrowserOnline,
    serverReachable: initialBrowserOnline,
  })
  let started = false
  let healthCheckTimer: number | null = null
  let didLoseCapabilities = !initialBrowserOnline
  let healthCheckVersion = 0

  const emit = () => {
    const snapshot = { ...state }
    listeners.forEach((listener) => listener(snapshot))
  }

  const setAvailability = (browserOnline: boolean, serverReachable: boolean) => {
    const wasUnavailable = !state.isAvailable
    state = getState({
      browserOnline,
      serverReachable,
      showReconnectedNotice: browserOnline && serverReachable && (didLoseCapabilities || wasUnavailable),
    })

    if (browserOnline && serverReachable) {
      didLoseCapabilities = false
    } else {
      didLoseCapabilities = true
    }
    emit()
  }

  const handleOnline = () => {
    const browserOnline = browser?.isOnline() ?? false
    if (!browserOnline) {
      setAvailability(false, false)
      return
    }

    setAvailability(true, false)
    void checkServerAvailability()
  }

  const handleOffline = () => {
    healthCheckVersion += 1
    setAvailability(false, false)
  }

  const checkServerAvailability = async () => {
    if (!browser?.isOnline()) {
      handleOffline()
      return
    }

    const requestVersion = ++healthCheckVersion
    const serverReachable = await checkServer()
    if (requestVersion !== healthCheckVersion || !browser.isOnline()) {
      return
    }

    setAvailability(true, serverReachable)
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
      browser.addEventListener('online', handleOnline)
      browser.addEventListener('offline', handleOffline)
      if (browser.isOnline()) {
        void checkServerAvailability()
      }
      healthCheckTimer = browser.setInterval(() => {
        void checkServerAvailability()
      }, HEALTH_CHECK_INTERVAL_MS)
    },
    stop: () => {
      if (!browser || !started) {
        return
      }

      browser.removeEventListener('online', handleOnline)
      browser.removeEventListener('offline', handleOffline)
      if (healthCheckTimer !== null) {
        browser.clearInterval(healthCheckTimer)
        healthCheckTimer = null
      }
      healthCheckVersion += 1
      started = false
    },
    checkServer: checkServerAvailability,
    dismissReconnectedNotice: () => {
      if (!state.showReconnectedNotice) {
        return
      }

      state = { ...state, showReconnectedNotice: false }
      emit()
    },
  }
}
