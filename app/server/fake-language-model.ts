import type {
  LanguageModelV4,
  LanguageModelV4GenerateResult,
  LanguageModelV4StreamPart,
  LanguageModelV4StreamResult,
  LanguageModelV4Usage,
} from '@ai-sdk/provider'

const emptyUsage: LanguageModelV4Usage = {
  inputTokens: {
    total: undefined,
    noCache: undefined,
    cacheRead: undefined,
    cacheWrite: undefined,
  },
  outputTokens: {
    total: undefined,
    text: undefined,
    reasoning: undefined,
  },
}

const chunkText = (text: string, size = 24): string[] => {
  const chunks: string[] = []
  for (let index = 0; index < text.length; index += size) {
    chunks.push(text.slice(index, index + size))
  }

  return chunks
}

export const createFakeLanguageModel = (text: string): LanguageModelV4 => ({
  specificationVersion: 'v4',
  provider: 'ai-writing-ide-fake',
  modelId: 'fake-gemini',
  supportedUrls: {},

  async doGenerate(): Promise<LanguageModelV4GenerateResult> {
    return {
      content: [{ type: 'text', text }],
      finishReason: { unified: 'stop', raw: 'stop' },
      usage: emptyUsage,
      warnings: [],
    }
  },

  async doStream(): Promise<LanguageModelV4StreamResult> {
    const textId = `text-${crypto.randomUUID()}`

    return {
      stream: new ReadableStream<LanguageModelV4StreamPart>({
        start(controller) {
          controller.enqueue({ type: 'stream-start', warnings: [] })
          controller.enqueue({ type: 'text-start', id: textId })

          for (const delta of chunkText(text)) {
            controller.enqueue({ type: 'text-delta', id: textId, delta })
          }

          controller.enqueue({ type: 'text-end', id: textId })
          controller.enqueue({
            type: 'finish',
            finishReason: { unified: 'stop', raw: 'stop' },
            usage: emptyUsage,
          })
          controller.close()
        },
      }),
    }
  },
})
