import { afterEach, describe, expect, it, vi } from 'vitest'
import { browserProjectFeedbackStore } from './project-feedback-store'

describe('browserProjectFeedbackStore', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('loads the shared feedback board from the server without workspace access', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({
      version: 1,
      entries: [{
        id: 'feedback-1',
        description: 'Shared feedback',
        createdAt: '2026-09-12T10:00:00.000Z',
        updatedAt: '2026-09-12T10:00:00.000Z',
        authorBrowserId: 'browser-1',
        voterBrowserIds: ['browser-1'],
      }],
    }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(browserProjectFeedbackStore.load()).resolves.toEqual({
      version: 1,
      entries: [{
        id: 'feedback-1',
        description: 'Shared feedback',
        createdAt: '2026-09-12T10:00:00.000Z',
        updatedAt: '2026-09-12T10:00:00.000Z',
        authorBrowserId: 'browser-1',
        voterBrowserIds: ['browser-1'],
      }],
    })
    expect(fetchMock).toHaveBeenCalledWith('/api/project-feedback')
  })

  it('saves the shared feedback board through the server', async () => {
    const entries = [{
      id: 'feedback-1',
      description: 'Shared feedback',
      createdAt: '2026-09-12T10:00:00.000Z',
      updatedAt: '2026-09-12T10:00:00.000Z',
      authorBrowserId: 'browser-1',
      voterBrowserIds: ['browser-1'],
    }]
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ version: 1, entries }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(browserProjectFeedbackStore.save(entries)).resolves.toEqual({ version: 1, entries })
    expect(fetchMock).toHaveBeenCalledWith('/api/project-feedback', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ entries }),
    })
  })
})
