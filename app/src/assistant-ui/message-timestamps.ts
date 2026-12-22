export const CLIENT_MESSAGE_TIMESTAMP = 'writingi.clientTimestamp'

type MessageMetadata = Record<string, unknown> & {
  custom?: Record<string, unknown>
}

const asMetadata = (value: unknown): MessageMetadata => (
  value && typeof value === 'object' ? value as MessageMetadata : {}
)

export const getClientMessageTimestamp = (metadata: unknown): number | null => {
  const timestamp = asMetadata(metadata).custom?.[CLIENT_MESSAGE_TIMESTAMP]
  return typeof timestamp === 'number' && Number.isFinite(timestamp) ? timestamp : null
}
