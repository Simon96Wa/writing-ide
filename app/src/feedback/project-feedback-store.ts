import type { FeedbackEntry, FeedbackFile } from './types'
import { parseProjectFeedbackFile } from './project-feedback'

const PROJECT_FEEDBACK_API_PATH = '/api/project-feedback'

export type ProjectFeedbackStore = {
  load: () => Promise<FeedbackFile>
  save: (entries: FeedbackEntry[]) => Promise<FeedbackFile>
}

const readErrorDetail = async (response: Response, fallback: string) => {
  try {
    const body = await response.json() as { detail?: unknown }
    return typeof body.detail === 'string' && body.detail.trim() ? body.detail : fallback
  } catch {
    return fallback
  }
}

export const browserProjectFeedbackStore: ProjectFeedbackStore = {
  load: async () => {
    const response = await fetch(PROJECT_FEEDBACK_API_PATH)
    if (!response.ok) {
      throw new Error(await readErrorDetail(response, 'Could not load project feedback.'))
    }

    return parseProjectFeedbackFile(await response.json())
  },

  save: async (entries) => {
    const response = await fetch(PROJECT_FEEDBACK_API_PATH, {
      method: 'PUT',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify({ entries }),
    })

    if (!response.ok) {
      throw new Error(await readErrorDetail(response, 'Could not save project feedback.'))
    }

    return parseProjectFeedbackFile(await response.json())
  },
}
