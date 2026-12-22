import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  OFFLINE_APP_SETUP_STORAGE_KEY,
  createOfflineAppOrchestrator,
  type PwaBrowser,
} from './offline-app'

type Listener = (event: Event) => void

const createBrowser = () => {
  const listeners = new Map<string, Set<Listener>>()
  const register = vi.fn(async () => undefined)

  const browser: PwaBrowser = {
    serviceWorker: { register },
    localStorage,
    sessionStorage,
    addEventListener: (type, listener) => {
      const registered = listeners.get(type) ?? new Set<Listener>()
      registered.add(listener)
      listeners.set(type, registered)
    },
    removeEventListener: (type, listener) => {
      listeners.get(type)?.delete(listener)
    },
  }

  return {
    browser,
    register,
    dispatch(type: string, event: Event) {
      listeners.get(type)?.forEach((listener) => listener(event))
    },
  }
}

const createInstallPrompt = (outcome: 'accepted' | 'dismissed') => {
  const event = new Event('beforeinstallprompt') as Event & {
    prompt: ReturnType<typeof vi.fn>
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
  }
  event.prompt = vi.fn(async () => undefined)
  event.userChoice = Promise.resolve({ outcome })
  return event
}

afterEach(() => {
  localStorage.clear()
  sessionStorage.clear()
})

describe('offline app orchestration', () => {
  it('offers installation after the browser provides a native install prompt', async () => {
    const { browser, dispatch, register } = createBrowser()
    const offlineApp = createOfflineAppOrchestrator(browser)
    const states: boolean[] = []
    offlineApp.subscribe((state) => states.push(state.canInstall))

    offlineApp.start()
    await Promise.resolve()
    dispatch('beforeinstallprompt', createInstallPrompt('accepted'))

    expect(register).toHaveBeenCalledWith('/service-worker.js')
    expect(offlineApp.getState()).toMatchObject({
      isSetup: false,
      canInstall: true,
      isBannerDismissed: false,
    })
    expect(states).toContain(true)
  })

  it('dismisses the install banner only for the current browser session', () => {
    const { browser, dispatch } = createBrowser()
    const offlineApp = createOfflineAppOrchestrator(browser)
    offlineApp.start()
    dispatch('beforeinstallprompt', createInstallPrompt('dismissed'))

    offlineApp.dismissBanner()

    expect(offlineApp.getState().isBannerDismissed).toBe(true)

    sessionStorage.clear()
    const laterSession = createOfflineAppOrchestrator(browser)
    expect(laterSession.getState().isBannerDismissed).toBe(false)
  })

  it('marks offline setup active only after the browser reports successful installation', async () => {
    const { browser, dispatch } = createBrowser()
    const offlineApp = createOfflineAppOrchestrator(browser)
    const prompt = createInstallPrompt('accepted')
    offlineApp.start()
    dispatch('beforeinstallprompt', prompt)

    await expect(offlineApp.requestInstall()).resolves.toBe('accepted')
    expect(prompt.prompt).toHaveBeenCalledOnce()
    expect(offlineApp.getState().isSetup).toBe(false)

    dispatch('appinstalled', new Event('appinstalled'))

    expect(offlineApp.getState()).toMatchObject({
      isSetup: true,
      canInstall: false,
      isBannerDismissed: false,
    })
    expect(localStorage.getItem(OFFLINE_APP_SETUP_STORAGE_KEY)).toBe('true')
  })

  it('keeps offline setup inactive when native installation is cancelled', async () => {
    const { browser, dispatch } = createBrowser()
    const offlineApp = createOfflineAppOrchestrator(browser)
    offlineApp.start()
    dispatch('beforeinstallprompt', createInstallPrompt('dismissed'))

    await expect(offlineApp.requestInstall()).resolves.toBe('dismissed')

    expect(offlineApp.getState().isSetup).toBe(false)
    expect(localStorage.getItem(OFFLINE_APP_SETUP_STORAGE_KEY)).toBeNull()
  })

  it('stays inactive when the browser cannot offer installation or service workers', async () => {
    const browser: PwaBrowser = {
      localStorage,
      sessionStorage,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }
    const offlineApp = createOfflineAppOrchestrator(browser)

    offlineApp.start()

    await expect(offlineApp.requestInstall()).resolves.toBe('unavailable')
    expect(offlineApp.getState()).toEqual({
      isSetup: false,
      canInstall: false,
      isUpdateReady: false,
      isUpdateActivating: false,
      isBannerDismissed: false,
    })
  })

  it('does not request the production-only service worker while developing', async () => {
    const { browser, register } = createBrowser()
    const offlineApp = createOfflineAppOrchestrator({
      ...browser,
      shouldRegisterServiceWorker: false,
    })

    offlineApp.start()
    await Promise.resolve()

    expect(register).not.toHaveBeenCalled()
  })

  it('keeps a ready update inactive until the user explicitly activates it', async () => {
    const postMessage = vi.fn()
    const { browser } = createBrowser()
    const offlineApp = createOfflineAppOrchestrator({
      ...browser,
      serviceWorker: {
        register: vi.fn(async () => ({
          unregister: vi.fn(async () => true),
          waiting: { postMessage },
        })),
        controller: {},
      },
    })

    offlineApp.start()
    await Promise.resolve()

    expect(offlineApp.getState().isUpdateReady).toBe(true)
    expect(postMessage).not.toHaveBeenCalled()

    offlineApp.activateUpdate()

    expect(postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' })
  })

  it('reloads only after an explicitly activated update controls the page', async () => {
    const controllerListeners = new Set<() => void>()
    const postMessage = vi.fn()
    const reload = vi.fn()
    const { browser } = createBrowser()
    const offlineApp = createOfflineAppOrchestrator({
      ...browser,
      reload,
      serviceWorker: {
        register: vi.fn(async () => ({
          unregister: vi.fn(async () => true),
          waiting: { postMessage },
        })),
        controller: {},
        addEventListener: (type, listener) => {
          if (type === 'controllerchange') {
            controllerListeners.add(listener)
          }
        },
        removeEventListener: (_, listener) => controllerListeners.delete(listener),
      },
    })

    offlineApp.start()
    await Promise.resolve()
    offlineApp.activateUpdate()

    expect(reload).not.toHaveBeenCalled()
    controllerListeners.forEach((listener) => listener())

    expect(reload).toHaveBeenCalledOnce()
    expect(offlineApp.getState()).toMatchObject({
      isUpdateReady: false,
      isUpdateActivating: false,
    })
  })
})
