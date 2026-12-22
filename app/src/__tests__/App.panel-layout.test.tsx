import { act, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { LAYOUT_STORAGE_KEY } from '../types/layout'
import { assistantSettingsStore } from '../settings/store'
import { suggestionStore } from '../suggestions/store'

const { groupMock, groupHandleMock, panelMock, useIdeChatRuntimeMock } = vi.hoisted(() => ({
  groupMock: vi.fn(),
  groupHandleMock: {
    getLayout: vi.fn(() => ({ explorer: 22, editor: 56, chat: 22 })),
    setLayout: vi.fn(),
  },
  panelMock: vi.fn(),
  useIdeChatRuntimeMock: vi.fn(),
}))

vi.mock('react-resizable-panels', () => ({
  Group: (props: {
    children: ReactNode
    groupRef?: (handle: typeof groupHandleMock) => void
  }) => {
    groupMock(props)
    props.groupRef?.(groupHandleMock)
    return <div>{props.children}</div>
  },
  Panel: (props: { children: ReactNode; id: string; minSize: string }) => {
    panelMock(props)
    return <div>{props.children}</div>
  },
  Separator: () => null,
  usePanelRef: () => ({ current: null }),
}))

vi.mock('../assistant-ui/chat-runtime', () => ({
  AssistantRuntimeBoundary: ({ children }: { children: ReactNode }) => children,
  useIdeChatRuntime: useIdeChatRuntimeMock,
}))

vi.mock('../components/MenuBar', () => ({ MenuBar: () => null }))
vi.mock('../components/ExplorerPanel', () => ({ ExplorerPanel: () => null }))
vi.mock('../components/EditorPanel', () => ({
  EditorConfirmDialog: () => null,
  EditorPanel: () => null,
}))
vi.mock('../components/ChatPanel', () => ({ ChatPanel: () => null }))
vi.mock('../components/AssistantSettingsDialog', () => ({ AssistantSettingsDialog: () => null }))
vi.mock('../components/ProjectFeedbackDialog', () => ({ ProjectFeedbackDialog: () => null }))
vi.mock('../components/GlobalTooltipLayer', () => ({ GlobalTooltipLayer: () => null }))

describe('App panel layout persistence seam', () => {
  beforeEach(() => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1280 })
    localStorage.clear()
    assistantSettingsStore.reset()
    suggestionStore.reset()
    groupMock.mockClear()
    panelMock.mockClear()
    groupHandleMock.getLayout.mockClear()
    groupHandleMock.setLayout.mockClear()
    useIdeChatRuntimeMock.mockReturnValue({
      messages: [],
      reloadThreadList: vi.fn(async () => undefined),
      runtimeHost: {},
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
    assistantSettingsStore.reset()
    suggestionStore.reset()
  })

  it('persists a completed panel resize once through the documented group callback', () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem')
    render(<App />)

    const groupProps = groupMock.mock.calls.at(-1)?.[0] as {
      onLayoutChange?: (layout: Record<string, number>) => void
      onLayoutChanged?: (layout: Record<string, number>) => void
    } | undefined
    expect(groupProps?.onLayoutChange).toBeUndefined()
    expect(groupProps?.onLayoutChanged).toBeTypeOf('function')

    setItem.mockClear()
    act(() => {
      groupProps?.onLayoutChanged?.({ explorer: 15, editor: 60, chat: 25 })
    })

    expect(setItem).toHaveBeenCalledTimes(1)
    expect(setItem).toHaveBeenCalledWith(
      LAYOUT_STORAGE_KEY,
      JSON.stringify({ explorer: 15, editor: 60, chat: 25 }),
    )
  })

  it('does not write a completed SDK layout back into the group', () => {
    render(<App />)

    const groupProps = groupMock.mock.calls.at(-1)?.[0] as {
      onLayoutChanged?: (layout: Record<string, number>) => void
    } | undefined
    groupHandleMock.setLayout.mockClear()

    act(() => {
      groupProps?.onLayoutChanged?.({ explorer: 15, editor: 60, chat: 25 })
    })

    expect(groupHandleMock.setLayout).not.toHaveBeenCalled()
  })

  it('gives the group the two-panel layout when mounting at a compact width', () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 700 })

    render(<App />)

    const groupProps = groupMock.mock.calls.at(-1)?.[0] as {
      defaultLayout?: Record<string, number>
    } | undefined
    expect(groupProps?.defaultLayout).toEqual({
      explorer: 34,
      editor: 66,
      chat: 0,
    })
    expect(panelMock.mock.calls.slice(-3).map(([props]) => [props.id, props.minSize])).toEqual([
      ['explorer', '0%'],
      ['editor', '0%'],
      ['chat', '0%'],
    ])
    expect(groupHandleMock.setLayout).not.toHaveBeenCalled()
  })

  it('applies only the latest responsive layout requested before the next frame', () => {
    const frameCallbacks: FrameRequestCallback[] = []
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      frameCallbacks.push(callback)
      return frameCallbacks.length
    })
    render(<App />)
    groupHandleMock.setLayout.mockClear()

    act(() => {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: 700 })
      window.dispatchEvent(new Event('resize'))
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: 400 })
      window.dispatchEvent(new Event('resize'))
    })

    expect(frameCallbacks).toHaveLength(1)
    act(() => frameCallbacks[0]?.(0))
    expect(groupHandleMock.setLayout).toHaveBeenCalledOnce()
    expect(groupHandleMock.setLayout).toHaveBeenCalledWith({
      explorer: 0,
      editor: 100,
      chat: 0,
    })
  })

  it('restores a compatible stored layout as the group default layout', () => {
    const storedLayout = { explorer: 18, editor: 57, chat: 25 }
    localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(storedLayout))

    render(<App />)

    const groupProps = groupMock.mock.calls.at(-1)?.[0] as {
      defaultLayout?: Record<string, number>
    } | undefined
    expect(groupProps?.defaultLayout).toEqual(storedLayout)
  })

  it('updates the collapsed panel control after a completed collapse layout', () => {
    render(<App />)

    const groupProps = groupMock.mock.calls.at(-1)?.[0] as {
      onLayoutChanged?: (layout: Record<string, number>) => void
    } | undefined
    act(() => {
      groupProps?.onLayoutChanged?.({ explorer: 20, editor: 80, chat: 0 })
    })

    const collapsedChatToggle = screen.getByTestId('workspace-chat-toggle')
    expect(collapsedChatToggle).toBeInTheDocument()
    expect(collapsedChatToggle.querySelector('button')).toHaveAttribute(
      'aria-label',
      'Expand Chat Panel',
    )
  })
})
