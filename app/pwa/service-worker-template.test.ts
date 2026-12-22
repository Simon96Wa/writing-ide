import { describe, expect, it, vi } from 'vitest'
import { createServiceWorker } from './service-worker-template'

type WorkerListener = (event: any) => void

const createWorkerHarness = (appShellUrls: string[]) => {
  const listeners = new Map<string, WorkerListener>()
  const cachedResponse = new Response('cached app shell')
  const cache = {
    addAll: vi.fn(async () => undefined),
    match: vi.fn(async (key: Request | string) => (
      key === '/' || key === '/assets/index.js' ? cachedResponse : undefined
    )),
  }
  const caches = {
    keys: vi.fn(async () => [
      'writingi-app-shell-previous',
      'writingi-app-shell-test',
      'another-app-cache',
    ]),
    delete: vi.fn(async () => true),
    open: vi.fn(async () => cache),
  }
  const fetch = vi.fn(async () => new Response('network'))
  const skipWaiting = vi.fn()
  const self = {
    location: { origin: 'https://writingi.de' },
    skipWaiting,
    addEventListener: (type: string, listener: WorkerListener) => listeners.set(type, listener),
  }

  new Function('self', 'caches', 'fetch', 'URL', createServiceWorker({
    appShellUrls,
    cacheName: 'writingi-app-shell-test',
  }))(self, caches, fetch, URL)

  return { cache, caches, fetch, listeners, skipWaiting }
}

describe('app-shell service worker', () => {
  it('serves a precached asset by canonical pathname while offline after activation', async () => {
    const { cache, fetch, listeners } = createWorkerHarness(['/', '/assets/index.js'])
    let activation: Promise<unknown> | undefined
    let response: Promise<Response> | undefined

    listeners.get('activate')?.({
      waitUntil: (completion: Promise<unknown>) => {
        activation = completion
      },
    })
    await expect(activation).resolves.toBeUndefined()

    listeners.get('fetch')?.({
      request: new Request('https://writingi.de/assets/index.js'),
      respondWith: (nextResponse) => {
        response = nextResponse
      },
    })

    await expect(response).resolves.toHaveProperty('status', 200)
    expect(cache.match).toHaveBeenCalledWith('/assets/index.js')
    expect(fetch).not.toHaveBeenCalled()
  })

  it('uses the app shell for app routes but not navigations to static files', async () => {
    const { fetch, listeners } = createWorkerHarness(['/'])
    let appRouteResponse: Promise<Response> | undefined
    let iconResponse: Promise<Response> | undefined

    listeners.get('fetch')?.({
      request: { method: 'GET', mode: 'navigate', url: 'https://writingi.de/projects' },
      respondWith: (nextResponse: Promise<Response>) => {
        appRouteResponse = nextResponse
      },
    })
    listeners.get('fetch')?.({
      request: { method: 'GET', mode: 'navigate', url: 'https://writingi.de/file-handler-markdown.svg' },
      respondWith: (nextResponse: Promise<Response>) => {
        iconResponse = nextResponse
      },
    })

    await expect(appRouteResponse).resolves.toHaveProperty('status', 200)
    expect(iconResponse).toBeUndefined()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('activates a waiting version only after an explicit update request', () => {
    const { listeners, skipWaiting } = createWorkerHarness(['/'])

    listeners.get('message')?.({ data: { type: 'SKIP_WAITING' } })

    expect(skipWaiting).toHaveBeenCalledOnce()
  })

  it('removes obsolete app-shell caches on activation without affecting other caches', async () => {
    const { caches, listeners } = createWorkerHarness(['/'])
    let completion: Promise<unknown> | undefined

    listeners.get('activate')?.({
      waitUntil: (promise: Promise<unknown>) => {
        completion = promise
      },
    })

    await expect(completion).resolves.toBeUndefined()
    expect(caches.delete).toHaveBeenCalledWith('writingi-app-shell-previous')
    expect(caches.delete).not.toHaveBeenCalledWith('writingi-app-shell-test')
    expect(caches.delete).not.toHaveBeenCalledWith('another-app-cache')
  })
})
