export type FeedbackEntry = {
  id: string
  description: string
  createdAt: string
  updatedAt: string
  authorBrowserId: string
  voterBrowserIds: string[]
}

export type FeedbackFile = {
  version: 1
  entries: FeedbackEntry[]
}
