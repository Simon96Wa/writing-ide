import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import {
  EMPTY_FEEDBACK_FILE,
  parseProjectFeedbackJson,
  PROJECT_FEEDBACK_FILE_PATH,
  serializeProjectFeedbackFile,
  buildProjectFeedbackFile,
} from '../src/feedback/project-feedback.ts'
import type { FeedbackEntry, FeedbackFile } from '../src/feedback/types.ts'

const isMissingFileError = (error: unknown) =>
  error instanceof Error && 'code' in error && error.code === 'ENOENT'

export const resolveProjectFeedbackStorePath = () =>
  path.resolve(process.cwd(), PROJECT_FEEDBACK_FILE_PATH)

export const loadStoredProjectFeedback = async (
  filePath = resolveProjectFeedbackStorePath(),
): Promise<FeedbackFile> => {
  try {
    const raw = await readFile(filePath, 'utf8')
    return parseProjectFeedbackJson(raw)
  } catch (error) {
    if (isMissingFileError(error)) {
      return EMPTY_FEEDBACK_FILE
    }

    throw error
  }
}

export const saveStoredProjectFeedback = async (
  entries: FeedbackEntry[],
  filePath = resolveProjectFeedbackStorePath(),
): Promise<FeedbackFile> => {
  const file = buildProjectFeedbackFile(entries)
  await writeFile(filePath, serializeProjectFeedbackFile(entries), 'utf8')
  return file
}
