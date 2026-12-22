import { afterEach, describe, expect, it } from 'vitest'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { handleProjectFeedbackRequest } from './chat-server.ts'
import { PROJECT_FEEDBACK_FILE_PATH } from '../src/feedback/project-feedback.ts'

describe('project feedback server API', () => {
  const originalCwd = process.cwd()
  let tempDir: string | null = null

  afterEach(async () => {
    process.chdir(originalCwd)

    if (tempDir) {
      await rm(tempDir, { recursive: true, force: true })
      tempDir = null
    }
  })

  it('returns an empty feedback file when no central feedback file exists yet', async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), 'ai-writing-ide-feedback-'))
    process.chdir(tempDir)

    const response = await handleProjectFeedbackRequest(
      new Request('http://localhost/api/project-feedback', {
        method: 'GET',
      }),
    )

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      version: 1,
      entries: [],
    })
  })

  it('persists project feedback centrally in the app working directory', async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), 'ai-writing-ide-feedback-'))
    process.chdir(tempDir)

    const saveResponse = await handleProjectFeedbackRequest(
      new Request('http://localhost/api/project-feedback', {
        method: 'PUT',
        headers: {
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          entries: [
            {
              id: 'feedback-1',
              description: 'Shared feedback',
              createdAt: '2026-05-28T10:00:00.000Z',
              updatedAt: '2026-05-28T10:00:00.000Z',
              authorBrowserId: 'browser-1',
              voterBrowserIds: ['browser-1', 'browser-2'],
            },
          ],
        }),
      }),
    )

    expect(saveResponse.status).toBe(200)
    await expect(saveResponse.json()).resolves.toEqual({
      version: 1,
      entries: [
        {
          id: 'feedback-1',
          description: 'Shared feedback',
          createdAt: '2026-05-28T10:00:00.000Z',
          updatedAt: '2026-05-28T10:00:00.000Z',
          authorBrowserId: 'browser-1',
          voterBrowserIds: ['browser-1', 'browser-2'],
        },
      ],
    })

    const persistedRaw = await readFile(path.join(tempDir, PROJECT_FEEDBACK_FILE_PATH), 'utf8')
    expect(persistedRaw).toContain('"description": "Shared feedback"')

    const loadResponse = await handleProjectFeedbackRequest(
      new Request('http://localhost/api/project-feedback', {
        method: 'GET',
      }),
    )

    expect(loadResponse.status).toBe(200)
    await expect(loadResponse.json()).resolves.toEqual({
      version: 1,
      entries: [
        {
          id: 'feedback-1',
          description: 'Shared feedback',
          createdAt: '2026-05-28T10:00:00.000Z',
          updatedAt: '2026-05-28T10:00:00.000Z',
          authorBrowserId: 'browser-1',
          voterBrowserIds: ['browser-1', 'browser-2'],
        },
      ],
    })
  })
})
