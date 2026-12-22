import { render, screen, waitFor } from '@testing-library/react'
import {
  BranchPickerPrimitive,
  MessagePrimitive,
  ThreadPrimitive,
  useAuiState,
} from '@assistant-ui/react'
import { describe, expect, it } from 'vitest'
import userEvent from '@testing-library/user-event'
import { AssistantRuntimeBoundary, useIdeChatRuntime } from './chat-runtime'
import { createIndexedDbThreadAdapter } from './indexeddb-thread-adapter'
import { InMemoryThreadRepository } from './test-utils/in-memory-thread-repository'

describe('AI SDK branch persistence', () => {
  it('forwards an explicit runtime branch switch to the targeted history callback', async () => {
    const user = userEvent.setup()
    const repository = new InMemoryThreadRepository()
    await repository.initializeThread('thread-1')
    await repository.upsertEntry('thread-1', 'user-1', null, {
      role: 'user',
      parts: [{ type: 'text', text: 'Prompt' }],
    }, 'ai-sdk/v6')
    await repository.upsertEntry('thread-1', 'assistant-original', 'user-1', {
      role: 'assistant',
      parts: [{ type: 'text', text: 'Original reply' }],
    }, 'ai-sdk/v6')
    await repository.upsertEntry('thread-1', 'assistant-alternate', 'user-1', {
      role: 'assistant',
      parts: [{ type: 'text', text: 'Alternate reply' }],
    }, 'ai-sdk/v6')
    await repository.setSelectedHead('thread-1', 'assistant-alternate')

    const options = {
      api: '/api/chat',
      threadAdapter: createIndexedDbThreadAdapter({ repository }),
      threadId: 'thread-1',
    } as const
    const BranchMessage = () => (
      <MessagePrimitive.Root>
        <BranchPickerPrimitive.Root>
          <BranchPickerPrimitive.Previous aria-label="Previous response branch">
            Previous response
          </BranchPickerPrimitive.Previous>
        </BranchPickerPrimitive.Root>
      </MessagePrimitive.Root>
    )
    const BranchProbe = () => {
      const selectedMessageId = useAuiState((state) => state.thread.messages.at(-1)?.id)

      return (
        <ThreadPrimitive.Root>
          <output data-testid="selected-message-id">{selectedMessageId}</output>
          <ThreadPrimitive.Messages>
            {({ message }) => message.role === 'assistant' ? <BranchMessage /> : null}
          </ThreadPrimitive.Messages>
        </ThreadPrimitive.Root>
      )
    }
    const RuntimeProbe = () => {
      const runtime = useIdeChatRuntime(options)
      return (
        <AssistantRuntimeBoundary runtime={runtime.runtimeHost}>
          <BranchProbe />
        </AssistantRuntimeBoundary>
      )
    }
    const mounted = render(<RuntimeProbe />)

    await waitFor(() => {
      expect(screen.getByTestId('selected-message-id')).toHaveTextContent('assistant-alternate')
    })

    await user.click(screen.getByRole('button', { name: 'Previous response branch' }))

    await waitFor(async () => {
      expect(screen.getByTestId('selected-message-id')).toHaveTextContent('assistant-original')
      await expect(repository.getSelectedHead('thread-1')).resolves.toBe('assistant-original')
    })
    mounted.unmount()

    render(<RuntimeProbe />)
    await waitFor(() => {
      expect(screen.getByTestId('selected-message-id')).toHaveTextContent('assistant-original')
    })
  })
})
