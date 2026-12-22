import { describe, expect, it, vi } from 'vitest'
import {
  createConnectivityCapabilities,
  type ConnectivityBrowser,
} from './capabilities'

type Listener = () => void

const createBrowser = (isOnline: boolean) => {
  const listeners = new Map<string, Set<Listener>>()
  const browser: ConnectivityBrowser = {
    isOnline: () => isOnline,
    addEventListener: (type, listener) => {
      const registered = listeners.get(type) ?? new Set<Listener>()
      registered.add(listener)
      listeners.set(type, registered)
    },
    removeEventListener: (type, listener) => listeners.get(type)?.delete(listener),
    setInterval: () => 1,
    clearInterval: () => undefined,
  }

  return {
    browser,
    setOnline(nextOnline: boolean) {
      isOnline = nextOnline
    },
    dispatch(type: 'online' | 'offline') {
      listeners.get(type)?.forEach((listener) => listener())
    },
  }
}

describe('connectivity capabilities', () => {
  it('keeps server-dependent features unavailable without starting a health check while the browser is offline', () => {
    const { browser } = createBrowser(false)
    const checkServer = vi.fn()
    const connectivity = createConnectivityCapabilities({ browser, checkServer })

    connectivity.start()

    expect(checkServer).not.toHaveBeenCalled()
    expect(connectivity.getState()).toMatchObject({
      isOffline: true,
      isAvailable: false,
      unavailableMessage: 'You are offline. Local work remains available; AI features require a connection.',
    })
  })

  it('disables server-dependent features when the browser is online but Writingi is unavailable', async () => {
    const { browser } = createBrowser(true)
    const connectivity = createConnectivityCapabilities({
      browser,
      checkServer: vi.fn(async () => false),
    })

    connectivity.start()
    await connectivity.checkServer()

    expect(connectivity.getState()).toMatchObject({
      isOffline: false,
      serverReachable: false,
      isAvailable: false,
      unavailableMessage: 'Writingi services are temporarily unavailable. Local work remains available.',
    })
  })

  it('automatically restores capabilities and announces recovery after reconnection succeeds', async () => {
    const { browser, dispatch, setOnline } = createBrowser(false)
    const checkServer = vi.fn(async () => true)
    const connectivity = createConnectivityCapabilities({ browser, checkServer })
    connectivity.start()

    setOnline(true)
    dispatch('online')
    await Promise.resolve()

    expect(checkServer).toHaveBeenCalledOnce()
    expect(connectivity.getState()).toMatchObject({
      isOffline: false,
      serverReachable: true,
      isAvailable: true,
      showReconnectedNotice: true,
    })

    connectivity.dismissReconnectedNotice()
    expect(connectivity.getState().showReconnectedNotice).toBe(false)
  })

  it('recovers automatically when a later server health check succeeds', async () => {
    const { browser } = createBrowser(true)
    const checkServer = vi
      .fn<() => Promise<boolean>>()
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(true)
    const connectivity = createConnectivityCapabilities({ browser, checkServer })
    connectivity.start()
    await Promise.resolve()
    await Promise.resolve()
    expect(connectivity.getState().serverReachable).toBe(false)
    await connectivity.checkServer()

    expect(connectivity.getState()).toMatchObject({
      serverReachable: true,
      isAvailable: true,
      showReconnectedNotice: true,
    })
  })
})
