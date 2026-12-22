import {
  AuiConfig,
  AuiProvider,
  RemoteThreadList,
  ThreadPrimitive,
  useAui,
  useAuiState,
  type AppendMessage,
  type ExternalStoreBranchChange,
  type RemoteThreadListAdapter,
} from '@assistant-ui/react'
import { AssistantChatTransport, useAISDKRuntime } from '@assistant-ui/ai-sdk'
import { useChat } from '@ai-sdk/react'
import { ThreadClient } from '@assistant-ui/core/store/internal'
import { createAssistantClient, type AssistantClientHandle } from '@assistant-ui/store/client'
import { resource, useResource, withKey } from '@assistant-ui/tap'
import type { CreateUIMessage, UIMessage } from 'ai'
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type PropsWithChildren,
} from 'react'
import {
  getLastUserMessageText,
  parseConfiguredSlashCommand,
  replaceLastUserMessageText,
} from './suggestion-slash-commands'
import {
  CLIENT_MESSAGE_TIMESTAMP,
  getClientMessageTimestamp,
} from './message-timestamps'
import type { ChatOutputSchema, ChatResponseMode } from '../types/chat'
import type { AssistantSettings } from '../settings/store'
import type { SlashCommand } from '../settings/prompt-config'
import {
  getWritingiAttachmentSnapshots,
  isWritingiAttachmentSnapshot,
  WRITINGI_ATTACHMENT_DATA_PART_TYPE,
} from '../utils/chat-attachments'

type ChatRequestBody = {
  settings?: AssistantSettings
  responseMode?: ChatResponseMode
  outputSchema?: ChatOutputSchema
  slashCommands?: SlashCommand[]
} & Record<string, unknown>

type PrepareChatRequestOptions = {
  body?: ChatRequestBody
  messages: UIMessage[]
}

type ChatOutputContract = {
  responseMode: ChatResponseMode
  outputSchema?: ChatOutputSchema
}

type UseIdeChatRuntimeOptions = {
  api: string
  threadAdapter: RemoteThreadListAdapter & {
    unstable_onBranchChange?: (
      threadId: string | undefined,
      event: ExternalStoreBranchChange,
    ) => Promise<void>
  }
  threadId?: string
  onThreadIdChange?: (threadId: string | undefined) => void
  getRequestBody?: () => Promise<ChatRequestBody | undefined> | ChatRequestBody | undefined
}

type AssistantRuntimeBoundaryProps = PropsWithChildren<{
  runtime: AssistantClientHandle
  onStateChange?: (state: AssistantRuntimeState) => void
}>

export type AssistantRuntimeState = {
  isThreadListLoading: boolean
  isThreadLoading: boolean
  isThreadRunning: boolean
}

const mergeChatRequestBody = (
  base: ChatRequestBody | undefined,
  override: ChatRequestBody | undefined,
): ChatRequestBody | undefined => {
  if (!override) {
    return base
  }

  const merged: ChatRequestBody = { ...(base ?? {}) }
  for (const [key, value] of Object.entries(override)) {
    if (value !== undefined) {
      merged[key] = value
    }
  }

  return merged
}

export const toTimestampedCreateMessage = <TMessage extends UIMessage = UIMessage>(
  message: AppendMessage,
  sourceMessage?: UIMessage,
): CreateUIMessage<TMessage> => {
  const inputParts = [
    ...(message.attachments?.flatMap((attachment) => attachment.content) ?? []),
    ...message.content,
  ]
  const convertedParts = inputParts.map((part) => {
    if (part.type === 'text') {
      return { type: 'text' as const, text: part.text }
    }
    if (part.type === 'data') {
      return { type: `data-${part.name}` as const, data: part.data }
    }
    throw new Error(`Unsupported chat message part type: ${part.type}`)
  })
  const currentAttachmentIds = new Set(convertedParts.flatMap((part) => (
    part.type === WRITINGI_ATTACHMENT_DATA_PART_TYPE
    && isWritingiAttachmentSnapshot(part.data)
      ? [part.data.id]
      : []
  )))
  const inheritedAttachmentParts = getWritingiAttachmentSnapshots(sourceMessage)
    .filter((snapshot) => !currentAttachmentIds.has(snapshot.id))
    .map((snapshot) => ({
      type: WRITINGI_ATTACHMENT_DATA_PART_TYPE,
      data: snapshot,
    }))
  const parts = [...inheritedAttachmentParts, ...convertedParts]
  const timestamp = getClientMessageTimestamp(message.metadata) ?? message.createdAt.getTime()
  return {
    role: message.role,
    parts,
    metadata: {
      ...message.metadata,
      custom: {
        ...message.metadata.custom,
        [CLIENT_MESSAGE_TIMESTAMP]: timestamp,
      },
    },
  } as CreateUIMessage<TMessage>
}

export const planChatOutputContract = (
  body: ChatRequestBody | undefined,
  messages: UIMessage[],
): ChatOutputContract => {
  if (body?.responseMode || body?.outputSchema) {
    return {
      responseMode: body.responseMode ?? 'chat',
      outputSchema: body.outputSchema,
    }
  }

  const lastUserPrompt = getLastUserMessageText(messages)
  const command = lastUserPrompt ? parseConfiguredSlashCommand(lastUserPrompt, typeof body?.editPrompt === 'string' ? body.editPrompt : undefined, body?.slashCommands) : null
  if (command) {
    return {
      responseMode: command.responseMode,
      outputSchema: command.outputSchema,
    }
  }

  return {
    responseMode: 'chat',
  }
}

export const prepareAssistantRuntimeRequest = ({
  body,
  messages,
}: PrepareChatRequestOptions) => {
  const outputContract = planChatOutputContract(body, messages)
  const lastUserPrompt = getLastUserMessageText(messages)
  const command =
    !body?.responseMode && !body?.outputSchema && lastUserPrompt
      ? parseConfiguredSlashCommand(lastUserPrompt, typeof body?.editPrompt === 'string' ? body.editPrompt : undefined, body?.slashCommands)
      : null
  const normalizedMessages = command
    ? replaceLastUserMessageText(messages, command.normalizedPrompt)
    : messages

  return {
    body: {
      messages: normalizedMessages,
      settings: body?.settings,
      attachmentBudget: body?.attachmentBudget,
      responseMode: outputContract.responseMode,
      outputSchema: outputContract.outputSchema,
    },
  }
}

export const createIdeChatTransport = (
  api: string,
  getRequestBody?: UseIdeChatRuntimeOptions['getRequestBody'],
) =>
  new AssistantChatTransport({
    api,
    prepareSendMessagesRequest: async ({ body, messages }) => {
      const requestBody = await getRequestBody?.()

      return prepareAssistantRuntimeRequest({
        body: mergeChatRequestBody(requestBody, body as ChatRequestBody | undefined),
        messages,
      })
    },
  })

class IdeChatRuntimeHost {
  readonly handle: AssistantClientHandle
  readonly options: Omit<UseIdeChatRuntimeOptions, 'threadId'>
  private readonly listeners = new Set<() => void>()
  private threadId: string | undefined

  constructor(
    options: Omit<UseIdeChatRuntimeOptions, 'threadId'>,
    threadId: string | undefined,
  ) {
    this.options = options
    this.threadId = threadId
    this.handle = createAssistantClient(this)
  }

  getConfig = () => AuiConfig({
    threads: RemoteThreadList({
      adapter: this.options.threadAdapter,
      threadId: this.threadId,
      onThreadIdChange: this.options.onThreadIdChange,
      backgroundThreads: true,
      thread: (threadId) => withKey(threadId, IdeChatThread({ threadId, host: this })),
    }),
  })

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  setThreadId = (threadId: string | undefined) => {
    if (this.threadId === threadId) return
    this.threadId = threadId
    for (const listener of this.listeners) listener()
  }

  notifyMessageMirror = () => {
    for (const listener of this.listeners) listener()
  }
}

const EMPTY_UI_MESSAGES: UIMessage[] = []

const useIdeChatThread = ({
  threadId,
  host,
}: {
  threadId: string
  host: IdeChatRuntimeHost
}) => {
  const transport = useMemo(
    () => createIdeChatTransport(host.options.api, host.options.getRequestBody),
    [host],
  )
  const chat = useChat({
    id: threadId,
    transport,
  })
  const aui = useAui()
  const onBranchChange = useMemo(() => {
    const persistBranchChange = host.options.threadAdapter.unstable_onBranchChange
    return persistBranchChange
      ? (event: ExternalStoreBranchChange) => {
          void persistBranchChange(aui.threadListItem.getState().remoteId, event)
        }
      : undefined
  }, [aui, host])
  const runtime = useAISDKRuntime(chat, {
    toCreateMessage: (message) => toTimestampedCreateMessage(
      message,
      message.sourceId
        ? chat.messages.find((candidate) => candidate.id === message.sourceId)
        : undefined,
    ),
    unstable_onBranchChange: onBranchChange,
  })
  transport.setRuntime(runtime)
  transport.__internal_setGetThreadListItem(() => (
    aui.threadListItem.source ? aui.threadListItem : undefined
  ))

  useEffect(() => {
    host.notifyMessageMirror()
    return runtime.thread.subscribe(host.notifyMessageMirror)
  }, [host, runtime])

  return useResource(ThreadClient({ runtime: runtime.thread }))
}

const IdeChatThread = resource(useIdeChatThread)

export const useIdeChatRuntime = ({
  api,
  threadAdapter,
  threadId,
  onThreadIdChange,
  getRequestBody,
}: UseIdeChatRuntimeOptions) => {
  const getRequestBodyRef = useRef(getRequestBody)

  useEffect(() => {
    getRequestBodyRef.current = getRequestBody
  }, [getRequestBody])

  const [host] = useState(() => new IdeChatRuntimeHost({
    api,
    threadAdapter,
    onThreadIdChange,
    getRequestBody: () => getRequestBodyRef.current?.(),
  }, threadId))

  useEffect(() => {
    host.setThreadId(threadId)
  }, [host, threadId])

  // The handle owns its lifetime through its subscriptions. React Strict
  // Mode replays effect cleanup while retaining this host: destroy() would
  // permanently disable the handle before the provider can subscribe again.
  // useSyncExternalStore releases our subscriptions on actual unmount, which
  // lets assistant-ui clean up its scopes through its soft-unmount lifecycle.

  const [messageRevision, setMessageRevision] = useState(0)
  useEffect(() => host.subscribe(() => {
    setMessageRevision((revision) => revision + 1)
  }), [host])

  const client = useSyncExternalStore(
    host.handle.subscribe,
    host.handle.getClient,
    host.handle.getClient,
  )
  const [messages, setMessages] = useState<UIMessage[]>(EMPTY_UI_MESSAGES)
  useEffect(() => {
    const currentThreadRuntime = client.thread.__internal_getRuntime?.()
    // `useAISDKRuntime` exports a MessageFormatRepository, whose entries wrap
    // the UI message with its branch parent. App consumes UI messages to
    // restore suggestion batches, so do not leak those repository wrappers
    // into its state.
    const nextMessages = (
      currentThreadRuntime?.exportExternalState() as {
        messages?: Array<{ message: UIMessage }>
      } | undefined
    )?.messages?.map((entry) => entry.message) ?? EMPTY_UI_MESSAGES
    setMessages(nextMessages)
  }, [client, messageRevision])
  return {
    messages,
    reloadThreadList: () => host.handle.getClient().threads.reload(),
    runtimeHost: host.handle,
  }
}

const AssistantRuntimeStateBridge = ({
  onStateChange,
}: {
  onStateChange?: (state: AssistantRuntimeState) => void
}) => {
  // Read state from the provider-backed store rather than an imperative
  // client snapshot. `useAuiState` follows the active store client through
  // its initial mount, including the transition from list loading to settled.
  const isThreadListLoading = useAuiState((state) => state.threads.isLoading)
  const isThreadLoading = useAuiState((state) => state.thread.isLoading)
  const isThreadRunning = useAuiState((state) => state.thread.isRunning)
  const mainThreadId = useAuiState((state) => state.threads.mainThreadId)
  const threadIds = useAuiState((state) => state.threads.threadIds)
  const archivedThreadIds = useAuiState((state) => state.threads.archivedThreadIds)
  const threadItems = useAuiState((state) => state.threads.threadItems)

  useEffect(() => {
    onStateChange?.({
      isThreadListLoading,
      isThreadLoading,
      isThreadRunning,
    })
  }, [
    archivedThreadIds,
    isThreadListLoading,
    isThreadLoading,
    isThreadRunning,
    mainThreadId,
    onStateChange,
    threadIds,
    threadItems,
  ])

  return null
}

export function AssistantRuntimeBoundary({
  children,
  runtime,
  onStateChange,
}: AssistantRuntimeBoundaryProps) {
  const client = useSyncExternalStore(runtime.subscribe, runtime.getClient, runtime.getClient)
  const config = AuiConfig({})

  return (
    <AuiProvider extends={client} config={config}>
      <AssistantRuntimeStateBridge onStateChange={onStateChange} />
      <ThreadPrimitive.ViewportProvider>
        {children}
      </ThreadPrimitive.ViewportProvider>
    </AuiProvider>
  )
}
