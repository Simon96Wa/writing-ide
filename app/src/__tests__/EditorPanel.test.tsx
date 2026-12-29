import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AiFeaturesToggle } from '../components/AiFeaturesToggle'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { StrictMode, useState } from 'react'
import { EditorState, NodeSelection } from '@tiptap/pm/state'
import { Schema } from '@tiptap/pm/model'
import {
  EditorPanel,
  getBlankEditorAreaFocusPosition,
  getGutterClickPosition,
  hasAiBubbleMenuTextSelection,
} from '../components/EditorPanel'
import { suggestionStore } from '../suggestions/store'
import { chatTab, type OpenTab } from '../types/editor'
import type { AiBubbleMenuCommand } from '../assistant-ui/ai-bubble-menu-commands'
import { AI_BUBBLE_MENU_COMMANDS } from '../assistant-ui/ai-bubble-menu-commands'
import type { BubbleRewriteSelection } from '../assistant-ui/locked-ranges'
import type { AssistantModelOption } from '../assistant/model-catalog'
import type { BubbleAction } from '../settings/prompt-config'
import * as passageNavigation from '../utils/passage-navigation'

type GeometryTarget = {
  getClientRects?: () => DOMRectList
  getBoundingClientRect?: () => DOMRect
}

const ensureGeometryStubs = (target: GeometryTarget) => {
  if (!target.getClientRects) {
    target.getClientRects = () => [] as unknown as DOMRectList
  }

  if (!target.getBoundingClientRect) {
    target.getBoundingClientRect = () => new DOMRect()
  }
}

ensureGeometryStubs(Text.prototype as unknown as GeometryTarget)
ensureGeometryStubs(Range.prototype as unknown as GeometryTarget)

const createOpenTab = (content: string): OpenTab => ({
  id: 'tab-1',
  name: 'draft.md',
  content,
  isDirty: false,
  isPinned: true,
})

const createSecondOpenTab = (content: string): OpenTab => ({
  id: 'tab-2',
  name: 'notes.md',
  content,
  isDirty: false,
  isPinned: true,
})

type RenderEditorPanelOptions = {
  onContentChange?: (tabId: string, content: string) => void
  onSaveTab?: (tabId: string) => void | Promise<unknown>
  onRunAiBubbleCommand?: (command: AiBubbleMenuCommand, selection: BubbleRewriteSelection, signal: AbortSignal) => void | Promise<void>
  bubbleCommands?: readonly AiBubbleMenuCommand[]
  chatBubbleActions?: readonly BubbleAction[]
  onSendBubbleActionToChat?: (actionId: string, selection: { documentId: string; documentName: string; text: string }) => void
  onAddSelectionToChat?: (selection: { documentId: string; documentName: string; text: string }) => void
  isAiFeaturesEnabled?: boolean
  isAssistantAvailable?: boolean
  sendSelectionsImmediately?: boolean
  modelOptions?: readonly AssistantModelOption[]
  selectedModelId?: string
  onSelectModel?: (modelId: string) => void
  isDirty?: boolean
  saveStatus?: 'saving' | 'saved' | 'error' | 'paused'
  panelSize?: number
  isReadOnly?: boolean
}

const normalizeRenderOptions = (
  optionsOrOnContentChange?: RenderEditorPanelOptions | ((tabId: string, content: string) => void),
): Required<RenderEditorPanelOptions> => {
  if (typeof optionsOrOnContentChange === 'function') {
    return {
      onContentChange: optionsOrOnContentChange as (tabId: string, content: string) => void,
      onSaveTab: vi.fn<(tabId: string) => void>(),
      onRunAiBubbleCommand: vi.fn<(command: AiBubbleMenuCommand, selection: BubbleRewriteSelection, signal: AbortSignal) => void>(),
      bubbleCommands: AI_BUBBLE_MENU_COMMANDS,
      chatBubbleActions: [],
      onSendBubbleActionToChat: vi.fn(),
      onAddSelectionToChat: vi.fn(),
      isAiFeaturesEnabled: false,
      isAssistantAvailable: false,
      sendSelectionsImmediately: false,
      modelOptions: [],
      selectedModelId: 'gemini-2.5-flash',
      onSelectModel: vi.fn<(modelId: string) => void>(),
      isDirty: false,
      saveStatus: 'saved',
      panelSize: 50,
      isReadOnly: false,
    }
  }

  return {
    onContentChange: optionsOrOnContentChange?.onContentChange ?? vi.fn<(tabId: string, content: string) => void>(),
    onSaveTab: optionsOrOnContentChange?.onSaveTab ?? vi.fn<(tabId: string) => void>(),
    onRunAiBubbleCommand: optionsOrOnContentChange?.onRunAiBubbleCommand
      ?? vi.fn<(command: AiBubbleMenuCommand, selection: BubbleRewriteSelection) => void>(),
    bubbleCommands: optionsOrOnContentChange?.bubbleCommands ?? AI_BUBBLE_MENU_COMMANDS,
    chatBubbleActions: optionsOrOnContentChange?.chatBubbleActions ?? [],
    onSendBubbleActionToChat: optionsOrOnContentChange?.onSendBubbleActionToChat ?? vi.fn(),
    onAddSelectionToChat: optionsOrOnContentChange?.onAddSelectionToChat ?? vi.fn(),
    isAiFeaturesEnabled: optionsOrOnContentChange?.isAiFeaturesEnabled ?? false,
    isAssistantAvailable: optionsOrOnContentChange?.isAssistantAvailable ?? false,
    sendSelectionsImmediately: optionsOrOnContentChange?.sendSelectionsImmediately ?? false,
    modelOptions: optionsOrOnContentChange?.modelOptions ?? [],
    selectedModelId: optionsOrOnContentChange?.selectedModelId ?? 'gemini-2.5-flash',
    onSelectModel: optionsOrOnContentChange?.onSelectModel ?? vi.fn<(modelId: string) => void>(),
    isDirty: optionsOrOnContentChange?.isDirty ?? false,
    saveStatus: optionsOrOnContentChange?.saveStatus ?? 'saved',
    panelSize: optionsOrOnContentChange?.panelSize ?? 50,
    isReadOnly: optionsOrOnContentChange?.isReadOnly ?? false,
  }
}

const renderEditorPanel = (
  content: string,
  optionsOrOnContentChange?: RenderEditorPanelOptions | ((tabId: string, content: string) => void),
  tabId = 'tab-1',
) => {
  const {
    onContentChange,
    onSaveTab,
    onRunAiBubbleCommand,
    bubbleCommands,
    chatBubbleActions,
    onSendBubbleActionToChat,
    onAddSelectionToChat,
    isAiFeaturesEnabled,
    isAssistantAvailable,
    sendSelectionsImmediately,
    modelOptions,
    selectedModelId,
    onSelectModel,
    isDirty,
    saveStatus,
    panelSize,
    isReadOnly,
  } = normalizeRenderOptions(optionsOrOnContentChange)

  return render(
    <EditorPanel
      openTabs={[
        {
          ...createOpenTab(content),
          id: tabId,
          isDirty,
        },
      ]}
      activeTabId={tabId}
      panelSize={panelSize}
      closeConfirmTab={null}
      onCloseTab={() => undefined}
      onCancelCloseTab={() => undefined}
      onDiscardAndCloseTab={() => undefined}
      onSaveTab={onSaveTab}
      tabSaveStates={{ 'tab-1': saveStatus }}
      onSaveAndCloseTab={() => undefined}
      onSelectTab={() => undefined}
      onContentChange={onContentChange}
      isReadOnly={isReadOnly}
      isAiFeaturesEnabled={isAiFeaturesEnabled}
      isAssistantAvailable={isAssistantAvailable}
      sendSelectionsImmediately={sendSelectionsImmediately}
      modelOptions={modelOptions}
      selectedModelId={selectedModelId}
      onSelectModel={onSelectModel}
      onRunAiBubbleCommand={onRunAiBubbleCommand}
      bubbleCommands={bubbleCommands}
      chatBubbleActions={chatBubbleActions}
      onSendBubbleActionToChat={onSendBubbleActionToChat}
      onAddSelectionToChat={onAddSelectionToChat}
    />,
  )
}

it('shows playable workflow video only in the sample getting started document', async () => {
  const { unmount } = renderEditorPanel('# Welcome\n\nIntroduction.\n\n## Start', { isReadOnly: true }, 'sample://workspace/GettingStarted.md')
  const video = await screen.findByLabelText('Writing IDE workflow overview') as HTMLVideoElement
  expect(video).toHaveAttribute('controls')
  expect(video.src).toContain('writing-ide-workflow-overview-dynamic.mp4')
  expect(screen.getByText('Introduction.').compareDocumentPosition(video) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  expect(video.compareDocumentPosition(screen.getByRole('heading', { name: 'Start' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  fireEvent.mouseDown(screen.getByText('Introduction.'))
  expect(screen.getByLabelText('Writing IDE workflow overview')).toBe(video)
  expect(fireEvent.mouseDown(video, { button: 0 })).toBe(true)
  unmount()

  renderEditorPanel('# Welcome')
  expect(screen.queryByLabelText('Writing IDE workflow overview')).toBeNull()
})

it('flashes a Markdown passage only once per source navigation request', async () => {
  const flash = vi.spyOn(passageNavigation, 'flashPassage').mockImplementation(() => {})
  const tabs = [createOpenTab('Hello world'), createSecondOpenTab('Another document')]
  const source = {
    kind: 'editor-selection' as const,
    documentId: 'tab-1',
    documentKind: 'text' as const,
    passage: { from: 1, to: 6, fingerprint: passageNavigation.fingerprint('doc(paragraph("Hello world"))') },
  }
  const panel = (activeTabId: string, requestId: string) => <EditorPanel
    openTabs={tabs}
    activeTabId={activeTabId}
    panelSize={50}
    onCloseTab={() => undefined}
    onSelectTab={() => undefined}
    onContentChange={() => undefined}
    sourceNavigation={{ documentId: 'tab-1', requestId, source }}
  />
  try {
    const { rerender } = render(panel('tab-1', 'first'))
    await waitFor(() => expect(flash).toHaveBeenCalledTimes(1))
    rerender(panel('tab-2', 'first'))
    rerender(panel('tab-1', 'first'))
    await act(async () => { await new Promise((resolve) => requestAnimationFrame(resolve)) })
    expect(flash).toHaveBeenCalledTimes(1)
    rerender(panel('tab-1', 'second'))
    await waitFor(() => expect(flash).toHaveBeenCalledTimes(2))
  } finally {
    flash.mockRestore()
  }
})

it('opens workspace tools from the empty editor', async () => {
  const user = userEvent.setup()
  const onOpenExplorer = vi.fn()
  const onOpenChat = vi.fn()
  const onOpenHelp = vi.fn()
  const onOpenPromptBuilder = vi.fn()
  render(<EditorPanel
    openTabs={[]}
    activeTabId={null}
    panelSize={50}
    onCloseTab={vi.fn()}
    onSelectTab={vi.fn()}
    onContentChange={vi.fn()}
    onOpenChat={onOpenChat}
    onOpenExplorer={onOpenExplorer}
    onOpenHelp={onOpenHelp}
    onOpenPromptBuilder={onOpenPromptBuilder}
  />)

  await user.click(screen.getByRole('button', { name: 'Open Explorer' }))
  expect(onOpenExplorer).toHaveBeenCalledOnce()
  await user.click(screen.getByRole('button', { name: 'Open Chat' }))
  expect(onOpenChat).toHaveBeenCalledOnce()
  await user.click(screen.getByRole('button', { name: 'Open Prompt Builder' }))
  expect(onOpenPromptBuilder).toHaveBeenCalledOnce()
  await user.click(screen.getByRole('button', { name: 'Open Onboarding & Help' }))
  expect(onOpenHelp).toHaveBeenCalledOnce()
})

it('renders a Prompt Builder tab as a form without mounting a Document editor', async () => {
  const onContentChange = vi.fn()
  render(<EditorPanel
    openTabs={[{ id: 'writingi:prompt-builder', name: 'Prompt Builder', content: '', kind: 'prompt-builder', isDirty: false, isPinned: true }]}
    activeTabId="writingi:prompt-builder"
    panelSize={50}
    onCloseTab={() => undefined}
    onSelectTab={() => undefined}
    onContentChange={onContentChange}
  />)

  expect(screen.getByRole('heading', { name: 'Prompt Builder' })).toBeInTheDocument()
  await userEvent.setup().click(screen.getByRole('button', { name: /^Chat system prompt/ }))
  const prompt = screen.getByRole('textbox', { name: 'Chat system prompt' })
  await waitFor(() => expect(prompt).toBeEnabled())
  await userEvent.setup().type(prompt, 'x')
  expect((prompt as HTMLTextAreaElement).value).toContain('x')
  expect(onContentChange).not.toHaveBeenCalled()
  expect(document.querySelector('.ProseMirror')).toBeNull()
})

const renderEditorPanelWithTwoTabs = () =>
  render(
    <EditorPanel
      openTabs={[
        createOpenTab('The quick brown fox jumps.'),
        createSecondOpenTab('A completely different note.'),
      ]}
      activeTabId="tab-1"
      panelSize={50}
      closeConfirmTab={null}
      onCloseTab={() => undefined}
      onCancelCloseTab={() => undefined}
      onDiscardAndCloseTab={() => undefined}
      onSaveTab={() => undefined}
      onSaveAndCloseTab={() => undefined}
      onSelectTab={() => undefined}
      onContentChange={() => undefined}
    />,
  )

const renderEditorPanelWithDirtyTab = () =>
  render(
    <EditorPanel
      openTabs={[
        {
          ...createOpenTab('Unsaved draft'),
          isDirty: true,
        },
      ]}
      activeTabId="tab-1"
      panelSize={50}
      closeConfirmTab={null}
      onCloseTab={() => undefined}
      onCancelCloseTab={() => undefined}
      onDiscardAndCloseTab={() => undefined}
      onSaveTab={() => undefined}
      onSaveAndCloseTab={() => undefined}
      onSelectTab={() => undefined}
      onContentChange={() => undefined}
    />,
  )

const renderEditorPanelWithChatTarget = (content: string) =>
  render(
    <div>
      <EditorPanel
        openTabs={[createOpenTab(content)]}
        activeTabId="tab-1"
        panelSize={50}
        closeConfirmTab={null}
        onCloseTab={() => undefined}
        onCancelCloseTab={() => undefined}
        onDiscardAndCloseTab={() => undefined}
        onSaveTab={() => undefined}
        onSaveAndCloseTab={() => undefined}
        onSelectTab={() => undefined}
        onContentChange={() => undefined}
      />
      <button type="button">Chat panel</button>
    </div>,
  )

const ControlledEditorPanel = ({ content }: { content: string }) => {
  const [tabContent, setTabContent] = useState(content)

  return (
    <EditorPanel
      openTabs={[createOpenTab(tabContent)]}
      activeTabId="tab-1"
      panelSize={50}
      closeConfirmTab={null}
      onCloseTab={() => undefined}
      onCancelCloseTab={() => undefined}
      onDiscardAndCloseTab={() => undefined}
      onSaveTab={() => undefined}
      onSaveAndCloseTab={() => undefined}
      onSelectTab={() => undefined}
      onContentChange={(_tabId, nextContent) => setTabContent(nextContent)}
    />
  )
}

const waitForSuggestionCount = async (container: HTMLElement, count: number) => {
  await waitFor(() => {
    expect(container.querySelectorAll('.suggestion-delete')).toHaveLength(count)
  })
}

const setElementRect = (
  element: Element,
  { left, top, width, height }: { left: number; top: number; width: number; height: number },
) => {
  Object.defineProperty(element, 'getBoundingClientRect', {
    configurable: true,
    value: () => new DOMRect(left, top, width, height),
  })
}

const setSurfaceViewport = (
  element: HTMLElement,
  {
    width,
    height,
    scrollTop = 0,
    scrollLeft = 0,
  }: { width: number; height: number; scrollTop?: number; scrollLeft?: number },
) => {
  Object.defineProperty(element, 'clientWidth', {
    configurable: true,
    value: width,
  })
  Object.defineProperty(element, 'clientHeight', {
    configurable: true,
    value: height,
  })
  element.scrollTop = scrollTop
  element.scrollLeft = scrollLeft
}

describe('EditorPanel warnings', () => {
  it('keeps document notices visible when the other group receives focus', () => {
    const panel = (id: string) => <EditorPanel
      openTabs={[createOpenTab('Text')]} activeTabId={id} chatView={<div>Chat view</div>}
      tabWarnings={{ 'tab-1': 'Save failed' }} readOnlyNotice="Read only" panelSize={50}
      onCloseTab={() => undefined} onSelectTab={() => undefined} onContentChange={() => undefined} />
    const view = render(panel('tab-1'))
    const warning = screen.getByText('Save failed')
    const notice = screen.getByText('Read only')
    view.rerender(panel(chatTab.id))
    expect(warning).toBeVisible()
    expect(notice).toBeVisible()
    expect(screen.getByText('Chat view')).toBeVisible()
  })

  it('keeps warnings below the toolbar until dismissed by button', () => {
    vi.useFakeTimers()
    const Panel = () => {
      const [warning, setWarning] = useState<string | null>('Could not open the selected file.')
      return <>
        <button onClick={() => setWarning('Could not save the file.')}>Show another warning</button>
        <EditorPanel openTabs={[createOpenTab('Text')]} activeTabId="tab-1" tabWarnings={warning ? { 'tab-1': warning } : {}}
          onDismissTabWarning={() => setWarning(null)} panelSize={50}
          onCloseTab={() => undefined} onSelectTab={() => undefined} onContentChange={() => undefined} />
      </>
    }
    const view = render(<Panel />)
    const toolbar = screen.getByRole('toolbar', { name: 'Editor formatting toolbar' })
    const warning = screen.getByText('Could not open the selected file.')
    expect(toolbar.compareDocumentPosition(warning) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss warning' }))
    expect(screen.queryByText('Could not open the selected file.')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Show another warning' }))
    act(() => vi.advanceTimersByTime(10000))
    expect(screen.getByText('Could not save the file.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss warning' }))
    expect(screen.queryByText('Could not save the file.')).not.toBeInTheDocument()
    view.unmount()
    vi.useRealTimers()
  })
})

describe('EditorPanel document statistics', () => {
  it('does not emit a content change while initializing loaded Markdown', async () => {
    const onContentChange = vi.fn<(tabId: string, content: string) => void>()

    renderEditorPanel('- [ ] Keep the original Markdown', { onContentChange })

    await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    expect(onContentChange).not.toHaveBeenCalled()
  })

  it('shows zero words and reading time for an empty document', async () => {
    renderEditorPanel('')

    expect(await screen.findByLabelText(/document statistics/i)).toHaveTextContent('Words: 0 · 0 min read')
  })

  it('counts visible text across Markdown blocks and derives reading time', async () => {
    renderEditorPanel('# Heading\n\nOne   two\nthree')

    expect(await screen.findByLabelText(/document statistics/i)).toHaveTextContent('Words: 4 · 1 min read')
  })

  it('updates after editing the document', async () => {
    const user = userEvent.setup()
    renderEditorPanel('One')

    const editor = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    const textNode = editor.querySelector('p')?.firstChild
    expect(textNode).not.toBeNull()
    const selection = window.getSelection()
    const range = document.createRange()
    range.setStart(textNode!, textNode!.textContent!.length)
    range.collapse(true)
    selection?.removeAllRanges()
    selection?.addRange(range)
    editor.focus()
    await user.keyboard('{Enter}two three')

    await waitFor(() => {
      expect(screen.getByLabelText(/document statistics/i)).toHaveTextContent('Words: 2 · 1 min read')
    })
  })
})

describe('EditorPanel chapter navigation', () => {
  const openChapterNavigation = async () => {
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Show chapter navigation' }))
    return { user, navigation: screen.getByRole('navigation', { name: /chapter navigation/i }) }
  }

  it('does not render navigation controls for a document without headings', async () => {
    renderEditorPanel('A document without a chapter structure.')

    await screen.findByRole('textbox', { name: /editor for draft\.md/i })

    expect(screen.queryByRole('navigation', { name: /chapter navigation/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /chapter navigation/i })).not.toBeInTheDocument()
  })

  it('starts collapsed and renders the active document headings when opened', async () => {
    renderEditorPanel('# Introduction\n\n## Approach\n\n### Details\n\n#### Future depth')

    const toggle = await screen.findByRole('button', { name: 'Show chapter navigation' })
    const collapsedNavigation = document.querySelector<HTMLElement>('.editor-chapter-navigation-list')

    expect(toggle).toHaveAttribute('data-tooltip', 'Show chapter navigation')
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(toggle).not.toHaveClass('is-active')
    expect(collapsedNavigation).toHaveAttribute('hidden')
    expect(document.querySelector('.editor-surface')).not.toHaveClass('has-expanded-chapter-navigation')

    const { navigation } = await openChapterNavigation()

    expect(toggle).toHaveAttribute('data-tooltip', 'Hide chapter navigation')
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(toggle).toHaveClass('is-active')

    expect(within(navigation).getByRole('button', { name: 'Introduction' })).toHaveAttribute('data-heading-level', '1')
    expect(within(navigation).getByRole('button', { name: 'Approach' })).toHaveAttribute('data-heading-level', '2')
    expect(within(navigation).getByRole('button', { name: 'Details' })).toHaveAttribute('data-heading-level', '3')
    expect(within(navigation).getByRole('button', { name: 'Introduction' })).toHaveAttribute('data-tooltip', 'Introduction')
    expect(within(navigation).getByRole('button', { name: 'Approach' })).toHaveAttribute('data-tooltip', 'Approach')
    expect(within(navigation).getByRole('button', { name: 'Details' })).toHaveAttribute('data-tooltip', 'Details')
    expect(within(navigation).queryByRole('button', { name: 'Future depth' })).not.toBeInTheDocument()
  })

  it('collapses an open chapter navigation when the writer clicks in the editor', async () => {
    renderEditorPanel('# Introduction\n\nEditor text')

    const { user, navigation } = await openChapterNavigation()
    const editor = await screen.findByRole('textbox', { name: /editor for draft\.md/i })

    await user.click(editor)

    expect(navigation).toHaveAttribute('hidden')
    expect(screen.getByRole('button', { name: 'Show chapter navigation' })).toBeInTheDocument()
  })

  it('marks the latest scrolled-over heading as active', async () => {
    renderEditorPanel('# Introduction\n\n## Approach\n\nBody')

    const { navigation } = await openChapterNavigation()
    const surface = document.querySelector<HTMLElement>('.editor-surface')
    const introduction = screen.getByRole('heading', { name: 'Introduction' })
    const approach = screen.getByRole('heading', { name: 'Approach' })

    expect(surface).not.toBeNull()
    Object.defineProperty(introduction, 'offsetTop', { configurable: true, value: 0 })
    Object.defineProperty(approach, 'offsetTop', { configurable: true, value: 240 })
    surface!.scrollTop = 240
    fireEvent.scroll(surface!)

    await waitFor(() => {
      expect(within(navigation).getByRole('button', { name: 'Approach' })).toHaveAttribute('aria-current', 'location')
      expect(within(navigation).getByRole('button', { name: 'Introduction' })).not.toHaveAttribute('aria-current')
    })
  })

  it('scrolls to a chapter without moving editor focus or the text selection', async () => {
    renderEditorPanel('# Introduction\n\n## Approach\n\nSelected body text')

    const { user, navigation } = await openChapterNavigation()
    const surface = document.querySelector<HTMLElement>('.editor-surface')
    const editor = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    const approach = screen.getByRole('heading', { name: 'Approach' })
    const scrollTo = vi.fn()

    expect(surface).not.toBeNull()
    Object.defineProperty(surface!, 'scrollTo', { configurable: true, value: scrollTo })
    setElementRect(surface!, { left: 20, top: 40, width: 900, height: 500 })
    setElementRect(approach, { left: 120, top: 340, width: 200, height: 30 })
    surface!.scrollTop = 80
    selectEditorText(editor, 'Selected body text')
    editor.focus()

    await user.click(within(navigation).getByRole('button', { name: 'Approach' }))

    expect(scrollTo).toHaveBeenCalledWith({ top: 380, behavior: 'smooth' })
    expect(document.activeElement).toBe(editor)
    expect(window.getSelection()?.toString()).toBe('Selected body text')
  })

  it('uses immediate scrolling when reduced motion is preferred', async () => {
    const originalMatchMedia = Object.getOwnPropertyDescriptor(window, 'matchMedia')
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: vi.fn(() => ({ matches: true })),
    })

    try {
      renderEditorPanel('# Introduction\n\n## Approach')

      const { user, navigation } = await openChapterNavigation()
      const surface = document.querySelector<HTMLElement>('.editor-surface')
      const approach = screen.getByRole('heading', { name: 'Approach' })
      const scrollTo = vi.fn()

      expect(surface).not.toBeNull()
      Object.defineProperty(surface!, 'scrollTo', { configurable: true, value: scrollTo })
      setElementRect(surface!, { left: 0, top: 0, width: 900, height: 500 })
      setElementRect(approach, { left: 0, top: 280, width: 200, height: 30 })

      await user.click(within(navigation).getByRole('button', { name: 'Approach' }))

      expect(scrollTo).toHaveBeenCalledWith({ top: 280, behavior: 'auto' })
    } finally {
      if (originalMatchMedia) {
        Object.defineProperty(window, 'matchMedia', originalMatchMedia)
      } else {
        Reflect.deleteProperty(window, 'matchMedia')
      }
    }
  })

  it('uses a dismissible overlay when the editor becomes too narrow for the navigation', async () => {
    const user = userEvent.setup()
    renderEditorPanel('# Introduction\n\n## Approach')

    const navigation = await waitFor(() => {
      const element = document.querySelector<HTMLElement>('.editor-chapter-navigation-list')
      expect(element).not.toBeNull()
      return element!
    })
    const surface = document.querySelector<HTMLElement>('.editor-surface')

    expect(surface).not.toBeNull()
    setSurfaceViewport(surface!, { width: 640, height: 500 })
    fireEvent(window, new Event('resize'))

    await waitFor(() => {
      expect(navigation).toHaveAttribute('hidden')
      expect(screen.getByRole('button', { name: 'Show chapter navigation' })).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: 'Show chapter navigation' }))

    expect(navigation).not.toHaveAttribute('hidden')
    expect(screen.getByTestId('editor-chapter-navigation')).toHaveClass('is-narrow')

    await user.keyboard('{Escape}')

    expect(navigation).toHaveAttribute('hidden')
  })

  it('appears and updates when a heading is added during editing', async () => {
    const user = userEvent.setup()
    render(<ControlledEditorPanel content="New section" />)

    expect(screen.queryByRole('navigation', { name: /chapter navigation/i })).not.toBeInTheDocument()

    const editor = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    selectEditorText(editor, 'New section')
    await user.click(screen.getByRole('button', { name: 'Text style' }))
    await user.click(screen.getByRole('menuitemradio', { name: 'Heading 2' }))

    const { navigation } = await openChapterNavigation()
    expect(within(navigation).getByRole('button', { name: 'New section' })).toHaveAttribute('data-heading-level', '2')
  })

  it('shows only the active tab chapter navigation', async () => {
    const tabs = [createOpenTab('# Draft chapter'), createSecondOpenTab('# Notes chapter')]
    const props = {
      openTabs: tabs,
      panelSize: 50,
      closeConfirmTab: null,
      onCloseTab: () => undefined,
      onCancelCloseTab: () => undefined,
      onDiscardAndCloseTab: () => undefined,
      onSaveTab: () => undefined,
      onSaveAndCloseTab: () => undefined,
      onSelectTab: () => undefined,
      onContentChange: () => undefined,
    }
    const { rerender } = render(<EditorPanel {...props} activeTabId="tab-1" />)

    const { user, navigation } = await openChapterNavigation()
    expect(within(navigation).getByRole('button', { name: 'Draft chapter' })).toBeInTheDocument()

    rerender(<EditorPanel {...props} activeTabId="tab-2" />)
    await user.click(await screen.findByRole('button', { name: 'Show chapter navigation' }))

    await waitFor(() => {
      const activeNavigation = screen.getByRole('navigation', { name: /chapter navigation/i })
      expect(within(activeNavigation).getByRole('button', { name: 'Notes chapter' })).toBeInTheDocument()
      expect(within(activeNavigation).queryByRole('button', { name: 'Draft chapter' })).not.toBeInTheDocument()
    })
  })
})

const getLastContentChange = (
  mock: ReturnType<typeof vi.fn<(tabId: string, content: string) => void>>,
) => {
  const lastCall = mock.mock.lastCall

  expect(lastCall).toBeDefined()

  return {
    tabId: lastCall?.[0],
    content: lastCall?.[1],
  }
}

const selectEditorText = (textbox: HTMLElement, text: string) => {
  const proseMirror = textbox.querySelector('.ProseMirror')
  const walker = document.createTreeWalker(proseMirror ?? textbox, NodeFilter.SHOW_TEXT)
  let targetNode: Text | null = null

  while (walker.nextNode()) {
    const currentNode = walker.currentNode
    if (currentNode instanceof Text && currentNode.textContent?.includes(text)) {
      targetNode = currentNode
      break
    }
  }

  expect(targetNode).toBeDefined()

  const startIndex = targetNode!.textContent!.indexOf(text)
  textbox.focus()
  const selection = window.getSelection()
  const range = document.createRange()
  range.setStart(targetNode!, startIndex)
  range.setEnd(targetNode!, startIndex + text.length)
  selection?.removeAllRanges()
  selection?.addRange(range)
}

describe('EditorPanel AI Bubble Menu', () => {
  afterEach(() => {
    cleanup()
    suggestionStore.reset()
  })

  it('shows the menu for an existing selection when AI features are enabled', async () => {
    const tabs = [createOpenTab('Selected words.')]
    const onAddSelectionToChat = vi.fn()
    const Panel = () => {
      const [enabled, setEnabled] = useState(false)
      return <>
        <AiFeaturesToggle isEnabled={enabled} onToggle={() => setEnabled(!enabled)} />
        <EditorPanel
          openTabs={tabs}
          activeTabId="tab-1"
          panelSize={50}
          onCloseTab={() => undefined}
          onSelectTab={() => undefined}
          onContentChange={() => undefined}
          isAiFeaturesEnabled={enabled}
          aiActivation={enabled ? undefined : { onToggle: () => setEnabled(true), onDismiss: vi.fn() }}
          isAssistantAvailable
          onAddSelectionToChat={onAddSelectionToChat}
        />
      </>
    }
    render(<StrictMode><Panel /></StrictMode>)
    const textbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    selectEditorText(textbox, 'Selected words.')
    fireEvent(document, new Event('selectionchange'))
    expect(screen.queryByRole('button', { name: 'Add to chat' })).not.toBeInTheDocument()

    const user = userEvent.setup()
    const toggle = screen.getByRole('switch', { name: 'AI Features' })
    await screen.findByRole('button', { name: 'Dismiss AI prompt for all tabs' })
    await user.click(screen.getAllByRole('switch', { name: 'AI Features' })[1])
    expect(await screen.findByRole('button', { name: 'Add to chat' })).toBeInTheDocument()
    await act(async () => { await new Promise(resolve => requestAnimationFrame(resolve)) })
    expect(screen.getByRole('button', { name: 'Add to chat' })).toBeVisible()
    await user.click(toggle)
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Add to chat' })).not.toBeInTheDocument())
    await user.click(toggle)
    await user.click(await screen.findByRole('button', { name: 'Add to chat' }))
    expect(onAddSelectionToChat).toHaveBeenCalledWith(expect.objectContaining({ text: 'Selected words.' }))
  })

  it('does not open for a horizontal rule selected for deletion', () => {
    const schema = new Schema({
      nodes: {
        doc: { content: 'block+' },
        paragraph: { content: 'inline*', group: 'block' },
        text: { group: 'inline' },
        horizontalRule: { atom: true, group: 'block' },
      },
    })
    const document = schema.node('doc', null, [
      schema.node('paragraph'),
      schema.node('horizontalRule'),
      schema.node('paragraph'),
    ])
    const state = EditorState.create({ schema, doc: document })
    const horizontalRulePosition = document.child(0).nodeSize
    const stateWithRuleSelected = state.apply(
      state.tr.setSelection(NodeSelection.create(document, horizontalRulePosition)),
    )

    expect(hasAiBubbleMenuTextSelection(stateWithRuleSelected)).toBe(false)
  })

  it('sends the exact selection through the centrally configured Correct command', async () => {
    const user = userEvent.setup()
    const onRunAiBubbleCommand = vi.fn()
    renderEditorPanel('Correct this sentence.', {
      isAiFeaturesEnabled: true,
      isAssistantAvailable: true,
      onRunAiBubbleCommand,
    })

    const textbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    selectEditorText(textbox, 'Correct this sentence.')
    fireEvent(document, new Event('selectionchange'))

    await user.click(await screen.findByRole('button', { name: 'Correct' }))

    expect(onRunAiBubbleCommand).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'correct', contextScope: 'selection' }),
      expect.objectContaining({ selectedText: 'Correct this sentence.', documentId: 'tab-1' }),
      expect.any(AbortSignal),
    )
  })

  it('starts one Correct request for a keyboard selection and ignores an empty selection', async () => {
    const user = userEvent.setup()
    const onRunAiBubbleCommand = vi.fn()
    renderEditorPanel('Wrong', {
      isAiFeaturesEnabled: true,
      isAssistantAvailable: true,
      onRunAiBubbleCommand,
    })

    const textbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    textbox.focus()
    await user.keyboard('{Control>}{Shift>}{Enter}{/Shift}{/Control}')
    expect(onRunAiBubbleCommand).not.toHaveBeenCalled()
    expect(textbox).toHaveTextContent('Wrong')

    await user.keyboard('{Control>}a{/Control}')
    expect(window.getSelection()?.toString()).toBe('Wrong')
    expect(document.activeElement).toBe(textbox)
    await user.keyboard('{Control>}{Shift>}{Enter}{/Shift}{/Control}')

    expect(onRunAiBubbleCommand).toHaveBeenCalledOnce()
    expect(onRunAiBubbleCommand).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'correct' }),
      expect.objectContaining({ selectedText: 'Wrong', documentId: 'tab-1' }),
      expect.any(AbortSignal),
    )
    expect(textbox).toHaveTextContent('Wrong')
  })

  it('leaves an offline editor selection unchanged when the Correct shortcut is pressed', async () => {
    const user = userEvent.setup()
    const onRunAiBubbleCommand = vi.fn()
    renderEditorPanel('Wrong', {
      isAiFeaturesEnabled: true,
      isAssistantAvailable: false,
      onRunAiBubbleCommand,
    })

    const textbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    textbox.focus()
    await user.keyboard('{Control>}a{/Control}{Control>}{Shift>}{Enter}{/Shift}{/Control}')

    expect(onRunAiBubbleCommand).not.toHaveBeenCalled()
    expect(textbox).toHaveTextContent('Wrong')
    expect(window.getSelection()?.toString()).toBe('Wrong')
  })

  it('shows corrections returned while the Ctrl+A rewrite range is still locked', async () => {
    const user = userEvent.setup()
    const { container } = renderEditorPanel('First typo.\n\nSecond error.', {
      isAiFeaturesEnabled: true,
      isAssistantAvailable: true,
      onRunAiBubbleCommand: async (_, selection) => {
        await Promise.resolve()
        suggestionStore.addSuggestions([
          { textBefore: 'First ', textToReplace: 'typo', textAfter: '.', textReplacement: 'word', reason: 'Edit' },
          { textBefore: 'Second ', textToReplace: 'error', textAfter: '.', textReplacement: 'word', reason: 'Edit' },
        ], { documentId: selection.documentId, documentName: selection.documentName })
      },
    })
    const editor = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    editor.focus()
    await user.keyboard('{Control>}a{/Control}')
    await user.click(await screen.findByRole('button', { name: 'Correct' }))
    await waitForSuggestionCount(container, 2)
    await user.click(screen.getByRole('button', { name: /accept all suggestions/i }))
    expect(editor).toHaveTextContent('First word.Second word.')
  })

  it('shows the Bubble Menu for Ctrl+A and preserves paragraph breaks in both selection actions', async () => {
    const user = userEvent.setup()
    const onRunAiBubbleCommand = vi.fn()
    const onAddSelectionToChat = vi.fn()
    renderEditorPanel('First paragraph.\n\nSecond paragraph.', {
      isAiFeaturesEnabled: true,
      isAssistantAvailable: true,
      onRunAiBubbleCommand,
      onAddSelectionToChat,
    })

    const textbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    textbox.focus()
    await user.keyboard('{Control>}a{/Control}')

    await user.click(await screen.findByRole('button', { name: 'Add to chat' }))
    expect(onAddSelectionToChat).toHaveBeenCalledWith(expect.objectContaining({
      text: 'First paragraph.\nSecond paragraph.',
    }))

    await user.click(screen.getByRole('button', { name: 'Correct' }))
    expect(onRunAiBubbleCommand).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'correct' }),
      expect.objectContaining({ selectedText: 'First paragraph.\nSecond paragraph.' }),
      expect.any(AbortSignal),
    )
  })

  it('shows configured Edit text actions for eligible selections and sends the selected snapshot through the Bubble path', async () => {
    const user = userEvent.setup()
    const onRunAiBubbleCommand = vi.fn(async (_command: AiBubbleMenuCommand, selection: BubbleRewriteSelection) => {
      suggestionStore.addSuggestions([{
        textBefore: '', textToReplace: 'Difficult', textAfter: ' words.',
        textReplacement: 'Simple', reason: 'Clarity',
      }], { documentId: selection.documentId, documentName: selection.documentName })
    })
    const action: AiBubbleMenuCommand = {
      id: 'custom:12345678-1234-4234-8234-123456789abc', label: 'Simplify',
      contextScope: 'active-document', prompt: 'Use simpler words.',
      responseMode: 'suggestions', outputSchema: 'rewrite-suggestions-v1',
    }
    const { container } = renderEditorPanel('Difficult words.', {
      isAiFeaturesEnabled: true, isAssistantAvailable: true,
      onRunAiBubbleCommand, bubbleCommands: [...AI_BUBBLE_MENU_COMMANDS, action],
    })
    const textbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    selectEditorText(textbox, 'Difficult')
    await user.click(await screen.findByRole('button', { name: 'Simplify' }))
    expect(onRunAiBubbleCommand).toHaveBeenCalledWith(
      action, expect.objectContaining({ selectedText: 'Difficult', documentId: 'tab-1' }), expect.any(AbortSignal),
    )
    await waitForSuggestionCount(container, 1)
    await user.click(screen.getByRole('button', { name: /accept all suggestions/i }))
    expect(textbox).toHaveTextContent('Simple words.')
  })

  it('uses a one-off edit instruction for the selected Markdown text', async () => {
    const user = userEvent.setup()
    const onRunAiBubbleCommand = vi.fn()
    renderEditorPanel('Difficult words.', {
      isAiFeaturesEnabled: true, isAssistantAvailable: true, onRunAiBubbleCommand,
    })
    selectEditorText(await screen.findByRole('textbox', { name: /editor for draft\.md/i }), 'Difficult')
    await user.click(await screen.findByRole('button', { name: 'Custom edit' }))
    const input = screen.getByRole('textbox', { name: 'Edit instructions' })
    expect(input).toHaveFocus()
    await user.type(input, 'Simplify this')
    await user.click(screen.getByRole('button', { name: 'Send edit instructions' }))
    expect(onRunAiBubbleCommand).toHaveBeenCalledWith(
      expect.objectContaining({ prompt: 'Simplify this', contextScope: 'selection' }),
      expect.objectContaining({ selectedText: 'Difficult' }), expect.any(AbortSignal),
    )
  })

  it('sends a configured Chat action with the exact Markdown selection without starting a rewrite', async () => {
    const user = userEvent.setup()
    const onSendBubbleActionToChat = vi.fn()
    const onRunAiBubbleCommand = vi.fn()
    const action = { id: 'custom:12345678-1234-4234-8234-123456789abc', label: 'Discuss', prompt: 'Discuss this.', mode: 'send-to-chat' as const, contextScope: 'active-document' as const }
    renderEditorPanel('Selected passage.', {
      isAiFeaturesEnabled: true, isAssistantAvailable: true,
      onRunAiBubbleCommand, onSendBubbleActionToChat, chatBubbleActions: [action],
    })
    const textbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    selectEditorText(textbox, 'Selected passage')
    await user.click(await screen.findByRole('button', { name: 'Discuss' }))
    expect(onSendBubbleActionToChat).toHaveBeenCalledWith(action.id, {
      documentId: 'tab-1', documentName: 'draft.md', text: 'Selected passage',
    })
    expect(onRunAiBubbleCommand).not.toHaveBeenCalled()
  })

  it('adds the exact current selection to chat while the assistant is unavailable', async () => {
    const user = userEvent.setup()
    const onAddSelectionToChat = vi.fn()
    const onRunAiBubbleCommand = vi.fn()
    renderEditorPanel('Keep this exact selection.', {
      isAiFeaturesEnabled: true,
      isAssistantAvailable: false,
      sendSelectionsImmediately: false,
      onRunAiBubbleCommand,
      onAddSelectionToChat,
    })

    const textbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    selectEditorText(textbox, 'this exact selection')
    fireEvent(document, new Event('selectionchange'))

    const addToChat = await screen.findByRole('button', { name: 'Add to chat' })
    expect(addToChat).toBeEnabled()
    expect(addToChat).toHaveAttribute('data-tooltip', 'Add to chat')
    expect(addToChat).toHaveTextContent(/^$/)
    expect(screen.getByRole('button', { name: 'Correct' })).toBeDisabled()
    await user.click(addToChat)

    expect(onAddSelectionToChat).toHaveBeenCalledWith({
      documentId: 'tab-1',
      documentName: 'draft.md',
      text: 'this exact selection',
      passage: expect.objectContaining({ from: expect.any(Number), to: expect.any(Number) }),
    })
    expect(onRunAiBubbleCommand).not.toHaveBeenCalled()
    expect(textbox.querySelector('.locked-range')).toBeNull()
  })

  it('labels the selection action as Send to chat while immediate sends are enabled', async () => {
    renderEditorPanel('Selected words.', {
      isAiFeaturesEnabled: true,
      sendSelectionsImmediately: true,
      onAddSelectionToChat: vi.fn(),
    })
    const textbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    selectEditorText(textbox, 'Selected words.')
    fireEvent(document, new Event('selectionchange'))
    expect(await screen.findByRole('button', { name: 'Send to chat' })).toBeEnabled()
  })

  it('disables Correct when the assistant is unavailable', async () => {
    renderEditorPanel('Correct this sentence.', {
      isAiFeaturesEnabled: true,
      isAssistantAvailable: false,
      onRunAiBubbleCommand: vi.fn(),
    })

    const textbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    selectEditorText(textbox, 'Correct this sentence.')
    fireEvent(document, new Event('selectionchange'))

    expect(await screen.findByRole('button', { name: 'Correct' })).toBeDisabled()
  })

  it('keeps Correct available when Bubble Rewrite Request prerequisites are met', async () => {
    renderEditorPanel('Correct this sentence.', {
      isAiFeaturesEnabled: true,
      isAssistantAvailable: true,
      onRunAiBubbleCommand: vi.fn(),
    })

    const textbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    selectEditorText(textbox, 'Correct this sentence.')
    fireEvent(document, new Event('selectionchange'))

    expect(await screen.findByRole('button', { name: 'Correct' })).toBeEnabled()
  })

  it('uses the shared Gemini model catalog and central selection callback', async () => {
    const user = userEvent.setup()
    const onSelectModel = vi.fn()
    renderEditorPanel('Correct this sentence.', {
      isAiFeaturesEnabled: true,
      isAssistantAvailable: true,
      modelOptions: [
        { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash', shortLabel: '2.5 Flash', isDefault: true },
        { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro', shortLabel: '2.5 Pro' },
      ],
      selectedModelId: 'gemini-2.5-flash',
      onSelectModel,
    })

    const textbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    selectEditorText(textbox, 'Correct this sentence.')
    fireEvent(document, new Event('selectionchange'))

    const picker = await screen.findByRole('button', { name: 'Gemini model' })
    const correctButton = screen.getByRole('button', { name: 'Correct' })
    expect(picker.compareDocumentPosition(correctButton) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(picker.querySelector('.chat-model-trigger-icon')).toBeInTheDocument()
    expect(correctButton).toHaveClass('editor-ai-bubble-menu-command')

    textbox.focus()
    await user.click(picker)
    expect(textbox).toHaveFocus()
    expect(screen.getByRole('menuitemradio', { name: 'Gemini 2.5 Flash (Standard)' })).toHaveAttribute('aria-checked', 'true')

    await user.click(screen.getByRole('menuitemradio', { name: 'Gemini 2.5 Pro' }))
    expect(textbox).toHaveFocus()
    expect(onSelectModel).toHaveBeenCalledWith('gemini-2.5-pro')
  })

  it('keeps the Bubble model picker unavailable without an assistant connection', async () => {
    renderEditorPanel('Correct this sentence.', {
      isAiFeaturesEnabled: true,
      isAssistantAvailable: false,
      modelOptions: [{ id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash', shortLabel: '2.5 Flash' }],
    })

    const textbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    selectEditorText(textbox, 'Correct this sentence.')
    fireEvent(document, new Event('selectionchange'))

    expect(await screen.findByRole('button', { name: 'Gemini model' })).toBeDisabled()
  })

  it('visibly locks a Bubble Rewrite Request selection while it is running', async () => {
    const user = userEvent.setup()
    let finishRequest: (() => void) | undefined
    const onRunAiBubbleCommand = vi.fn(() => new Promise<void>((resolve) => {
      finishRequest = resolve
    }))
    renderEditorPanel('Correct this sentence.', {
      isAiFeaturesEnabled: true,
      isAssistantAvailable: true,
      onRunAiBubbleCommand,
    })

    const textbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    selectEditorText(textbox, 'this sentence')
    fireEvent(document, new Event('selectionchange'))

    await user.click(await screen.findByRole('button', { name: 'Correct' }))

    await waitFor(() => {
      expect(textbox.querySelector('.locked-range')).toHaveTextContent('this sentence')
    })
    expect(window.getSelection()?.toString()).toBe('')

    finishRequest?.()
    await waitFor(() => {
      expect(textbox.querySelector('.locked-range')).toBeNull()
      expect(document.querySelector('.editor-ai-bubble-menu.is-reserved')).toBeNull()
    })
  })

  it.each(['all', 'paragraph'])('allows writing a new paragraph after a locked %s selection', async (selection) => {
    const user = userEvent.setup()
    renderEditorPanel('First paragraph.\n\nSecond paragraph.', {
      isAiFeaturesEnabled: true,
      isAssistantAvailable: true,
      onRunAiBubbleCommand: () => new Promise<void>(() => undefined),
    })

    const textbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    if (selection === 'all') {
      textbox.focus()
      await user.keyboard('{Control>}a{/Control}')
    } else {
      selectEditorText(textbox, 'Second paragraph.')
    }
    await user.click(await screen.findByRole('button', { name: 'Correct' }))
    await waitFor(() => expect(textbox.querySelector('.locked-range')).toBeInTheDocument())
    await user.keyboard('{Enter}New paragraph')

    expect(textbox.querySelectorAll('p')).toHaveLength(3)
    expect(textbox.querySelectorAll('p')[2]).toHaveTextContent('New paragraph')
    expect(textbox.querySelector('.locked-range')).not.toHaveTextContent('New paragraph')
    selectEditorText(textbox, 'Second paragraph.')
    await user.keyboard('Changed')
    expect(textbox).toHaveTextContent('Second paragraph.')
  })

  it('cancels only the selected Bubble Rewrite Request with an accessible status control', async () => {
    const user = userEvent.setup()
    let requestSignal: AbortSignal | undefined
    const onRunAiBubbleCommand = vi.fn((_command, _selection, signal: AbortSignal) => {
      requestSignal = signal
      return new Promise<void>(() => undefined)
    })
    renderEditorPanel('Correct this sentence.', {
      isAiFeaturesEnabled: true,
      isAssistantAvailable: true,
      onRunAiBubbleCommand,
    })

    const textbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    selectEditorText(textbox, 'this sentence')
    fireEvent(document, new Event('selectionchange'))
    await user.click(await screen.findByRole('button', { name: 'Correct' }))

    const cancel = await screen.findByRole('button', { name: 'Cancel Bubble Rewrite Request' })
    expect(cancel).toHaveAttribute('type', 'button')
    expect(requestSignal?.aborted).toBe(false)
    cancel.focus()
    expect(cancel).toHaveFocus()
    await user.keyboard('{Enter}')

    expect(requestSignal?.aborted).toBe(true)
    await waitFor(() => {
      expect(textbox.querySelector('.locked-range')).toBeNull()
      expect(screen.queryByRole('button', { name: 'Cancel Bubble Rewrite Request' })).toBeNull()
    })
  })

  it('keeps a second Bubble Rewrite Request running when the first is cancelled', async () => {
    const user = userEvent.setup()
    const signals = new Map<string, AbortSignal>()
    renderEditorPanel('First sentence. Second sentence.', {
      isAiFeaturesEnabled: true,
      isAssistantAvailable: true,
      onRunAiBubbleCommand: (_command, selection, signal) => {
        signals.set(selection.selectedText, signal)
        return new Promise<void>(() => undefined)
      },
    })

    const textbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    selectEditorText(textbox, 'First sentence.')
    fireEvent(document, new Event('selectionchange'))
    await user.click(await screen.findByRole('button', { name: 'Correct' }))

    selectEditorText(textbox, 'Second sentence.')
    fireEvent(document, new Event('selectionchange'))
    await user.click(await screen.findByRole('button', { name: 'Correct' }))
    expect(await screen.findAllByRole('button', { name: 'Cancel Bubble Rewrite Request' })).toHaveLength(2)

    await user.click(screen.getAllByRole('button', { name: 'Cancel Bubble Rewrite Request' })[0])

    expect(signals.get('First sentence.')?.aborted).toBe(true)
    expect(signals.get('Second sentence.')?.aborted).toBe(false)
    await waitFor(() => {
      expect(textbox.querySelector('.locked-range')).toHaveTextContent('Second sentence.')
      expect(screen.getAllByRole('button', { name: 'Cancel Bubble Rewrite Request' })).toHaveLength(1)
    })
  })

  it('keeps Correct visible but disables it when this document already has three running corrections', async () => {
    const user = userEvent.setup()
    const onRunAiBubbleCommand = vi.fn(() => new Promise<void>(() => undefined))
    renderEditorPanel('First sentence. Second sentence. Third sentence. Fourth sentence.', {
      isAiFeaturesEnabled: true,
      isAssistantAvailable: true,
      onRunAiBubbleCommand,
    })

    const textbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    for (const selectedText of ['First sentence.', 'Second sentence.', 'Third sentence.']) {
      selectEditorText(textbox, selectedText)
      fireEvent(document, new Event('selectionchange'))
      await user.click(await screen.findByRole('button', { name: 'Correct' }))
    }

    expect(await screen.findAllByRole('button', { name: 'Cancel Bubble Rewrite Request' })).toHaveLength(3)

    selectEditorText(textbox, 'Fourth sentence.')
    fireEvent(document, new Event('selectionchange'))

    expect(await screen.findByRole('button', { name: 'Correct' })).toBeDisabled()
    expect(screen.getByText('Three of three corrections are running.')).toBeInTheDocument()
    expect(onRunAiBubbleCommand).toHaveBeenCalledTimes(3)
  })

  it('aborts only the closed document\'s running Bubble Rewrite Requests', async () => {
    const user = userEvent.setup()
    let requestSignal: AbortSignal | undefined
    const panelProps = {
      panelSize: 50,
      closeConfirmTab: null,
      onCloseTab: () => undefined,
      onCancelCloseTab: () => undefined,
      onDiscardAndCloseTab: () => undefined,
      onSaveTab: () => undefined,
      onSaveAndCloseTab: () => undefined,
      onSelectTab: () => undefined,
      onContentChange: () => undefined,
      isAiFeaturesEnabled: true,
      isAssistantAvailable: true,
      onRunAiBubbleCommand: (_command: AiBubbleMenuCommand, _selection: BubbleRewriteSelection, signal: AbortSignal) => {
        requestSignal = signal
        return new Promise<void>(() => undefined)
      },
    }
    const { rerender } = render(
      <EditorPanel
        {...panelProps}
        openTabs={[createOpenTab('First sentence.'), createSecondOpenTab('Second sentence.')]}
        activeTabId="tab-1"
      />,
    )

    const firstEditor = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    selectEditorText(firstEditor, 'First sentence.')
    fireEvent(document, new Event('selectionchange'))
    await user.click(await screen.findByRole('button', { name: 'Correct' }))
    expect(requestSignal?.aborted).toBe(false)

    rerender(
      <EditorPanel
        {...panelProps}
        openTabs={[createSecondOpenTab('Second sentence.')]}
        activeTabId="tab-2"
      />,
    )

    await waitFor(() => expect(requestSignal?.aborted).toBe(true))
    expect(screen.getByRole('textbox', { name: /editor for notes\.md/i })).toBeInTheDocument()
  })

  it('releases the lock for successful empty results and briefly shows completion', async () => {
    const user = userEvent.setup()
    let finishRequest: (() => void) | undefined
    renderEditorPanel('Already correct.', {
      isAiFeaturesEnabled: true,
      isAssistantAvailable: true,
      onRunAiBubbleCommand: () => new Promise<void>((resolve) => {
        finishRequest = resolve
      }),
    })

    const textbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    selectEditorText(textbox, 'Already correct.')
    fireEvent(document, new Event('selectionchange'))
    await user.click(await screen.findByRole('button', { name: 'Correct' }))
    await waitFor(() => expect(textbox.querySelector('.locked-range')).toBeInTheDocument())

    finishRequest?.()

    await waitFor(() => {
      expect(textbox.querySelector('.locked-range')).toBeNull()
      expect(screen.getByLabelText('Rewrite complete')).toBeInTheDocument()
    })
  })

  it('shows an anchored failure callout and dismisses it after five seconds', async () => {
    const user = userEvent.setup()
    let failRequest: ((error: Error) => void) | undefined
    renderEditorPanel('Correct this sentence.', {
      isAiFeaturesEnabled: true,
      isAssistantAvailable: true,
      onRunAiBubbleCommand: () => new Promise<void>((_resolve, reject) => {
        failRequest = reject
      }),
    })

    const textbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    selectEditorText(textbox, 'this sentence')
    fireEvent(document, new Event('selectionchange'))
    await user.click(await screen.findByRole('button', { name: 'Correct' }))
    vi.useFakeTimers()
    try {
      await act(async () => {
        failRequest?.(new Error('Server unavailable'))
      })

      const alert = screen.getByRole('alert')
      expect(alert).toHaveTextContent('Server unavailable')
      expect(textbox.querySelector('.locked-range')).toBeNull()

      await act(async () => {
        vi.advanceTimersByTime(5_000)
      })
      expect(screen.queryByRole('alert')).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })

  it('rejects a mixed edit that touches a locked range while mapping the range through outside edits', async () => {
    const user = userEvent.setup()
    let finishRequest: (() => void) | undefined
    renderEditorPanel('The quick brown fox jumps.', {
      isAiFeaturesEnabled: true,
      isAssistantAvailable: true,
      onRunAiBubbleCommand: () => new Promise<void>((resolve) => {
        finishRequest = resolve
      }),
    })

    const textbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    selectEditorText(textbox, 'quick brown')
    fireEvent(document, new Event('selectionchange'))
    await user.click(await screen.findByRole('button', { name: 'Correct' }))
    await waitFor(() => expect(textbox.querySelector('.locked-range')).toHaveTextContent('quick brown'))

    const lockedNode = textbox.querySelector('.locked-range')
    const suffixNode = lockedNode?.nextSibling
    expect(lockedNode?.firstChild).toBeInstanceOf(Text)
    expect(suffixNode).toBeInstanceOf(Text)
    const mixedSelection = document.createRange()
    mixedSelection.setStart(lockedNode!.firstChild!, 0)
    mixedSelection.setEnd(suffixNode!, ' fox'.length)
    window.getSelection()?.removeAllRanges()
    window.getSelection()?.addRange(mixedSelection)
    await user.keyboard('swift')
    expect(textbox).toHaveTextContent('The quick brown fox jumps.')

    selectEditorText(textbox, 'The ')
    await user.keyboard('A ')
    await waitFor(() => {
      expect(textbox).toHaveTextContent('A quick brown fox jumps.')
      expect(textbox.querySelector('.locked-range')).toHaveTextContent('quick brown')
    })

    finishRequest?.()
  })

  it('hides Bubble Menu commands for a selection overlapping an open suggestion', async () => {
    renderEditorPanel('The quick brown fox jumps.', {
      isAiFeaturesEnabled: true,
      isAssistantAvailable: true,
    })
    suggestionStore.addSuggestions([{
      textBefore: 'The ',
      textToReplace: 'quick',
      textAfter: ' brown fox jumps.',
      textReplacement: 'swift',
      reason: 'Word choice',
    }], { documentId: 'tab-1', documentName: 'draft.md' })

    const textbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    await waitFor(() => expect(textbox.querySelector('.suggestion-delete')).toHaveTextContent('quick'))
    selectEditorText(textbox, 'quick')
    fireEvent(document, new Event('selectionchange'))

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Correct' })).toBeNull()
    })
  })

  it('releases a locked range when a started Bubble Rewrite Request becomes unavailable', async () => {
    const user = userEvent.setup()
    let failRequest: ((error: Error) => void) | undefined
    const onRunAiBubbleCommand = vi.fn(() => new Promise<void>((_resolve, reject) => {
      failRequest = reject
    }))
    renderEditorPanel('Correct this sentence.', {
      isAiFeaturesEnabled: true,
      isAssistantAvailable: true,
      onRunAiBubbleCommand,
    })

    const textbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    selectEditorText(textbox, 'this sentence')
    fireEvent(document, new Event('selectionchange'))
    await user.click(await screen.findByRole('button', { name: 'Correct' }))
    await waitFor(() => expect(textbox.querySelector('.locked-range')).toBeInTheDocument())

    failRequest?.(new Error('Assistant unavailable'))

    await waitFor(() => {
      expect(textbox.querySelector('.locked-range')).toBeNull()
      expect(document.querySelector('.editor-ai-bubble-menu.is-reserved')).toBeNull()
    })
    expect(onRunAiBubbleCommand).toHaveBeenCalledOnce()
  })
})

describe('EditorPanel suggestion review actions', () => {
  beforeEach(() => {
    cleanup()
    suggestionStore.reset()
  })

  afterEach(() => {
    cleanup()
    suggestionStore.reset()
  })

  it('previews a suggestion and focuses its detail card on card click', async () => {
    const onContentChange = vi.fn()
    const user = userEvent.setup()
    const { container } = renderEditorPanel('The quick brown fox jumps.', onContentChange)

    suggestionStore.addSuggestions([
      {
        textBefore: 'The ',
        textToReplace: 'quick',
        textAfter: ' brown',
        textReplacement: 'swift',
        reason: 'Tighter wording',
        author: 'Ralph',
      },
    ])

    await waitForSuggestionCount(container, 1)
    const suggestion = container.querySelector('.suggestion-delete')
    expect(suggestion).not.toBeNull()

    await user.click(suggestion as HTMLElement)

    const hoverUi = await screen.findByRole('dialog', { name: /suggestion details/i })
    expect(within(hoverUi).queryByRole('group', { name: 'Suggestion navigation' })).not.toBeInTheDocument()
    expect(hoverUi).not.toHaveFocus()
    await user.click(hoverUi)
    expect(hoverUi).toHaveFocus()
    expect(within(hoverUi).getByText(/tighter wording/i)).toBeInTheDocument()
    expect(within(hoverUi).getByText(/ralph/i)).toBeInTheDocument()

    await user.click(within(hoverUi).getByRole('button', { name: /^accept \(a\)$/i }))

    await waitFor(() => {
      expect(screen.getByRole('textbox', { name: /editor for draft\.md/i })).toHaveTextContent(
        'The swift brown fox jumps.',
      )
      expect(screen.queryByRole('dialog', { name: /suggestion details/i })).not.toBeInTheDocument()
      expect(suggestionStore.getState().suggestions).toHaveLength(0)
    })
    expect(onContentChange).toHaveBeenCalledWith('tab-1', 'The swift brown fox jumps.')
  })

  it('keeps a partial-block table proposal open without changing saved Markdown', async () => {
    const onContentChange = vi.fn()
    const { container } = renderEditorPanel('The quick brown fox jumps.', onContentChange)
    suggestionStore.addSuggestions([{
      textBefore: 'The ', textToReplace: 'quick', textAfter: ' brown',
      textReplacement: '| A | B |\n| --- | --- |\n| a | b |', reason: 'Unsupported range',
    }])
    await waitForSuggestionCount(container, 1)
    await userEvent.setup().click(screen.getByRole('button', { name: /accept all suggestions/i }))
    expect(suggestionStore.getState().warning).toContain('whole paragraphs')
    expect(container.querySelector('.suggestion-delete')).toHaveTextContent('quick')
    expect(onContentChange).not.toHaveBeenCalled()
  })

  it('accepts task-list Markdown suggestions into editable checklists', async () => {
    const user = userEvent.setup()
    const { container } = renderEditorPanel('Replace this checklist item.')
    suggestionStore.addSuggestions([{
      textBefore: '',
      textToReplace: 'Replace this checklist item.',
      textAfter: '',
      textReplacement: '- [ ] Draft the introduction\n- [x] Review the outline',
      reason: 'Make the writing plan actionable',
      author: 'Ralph',
    }], { documentId: 'tab-1', documentName: 'draft.md' })

    await waitForSuggestionCount(container, 1)
    await user.click(container.querySelector('.suggestion-delete') as HTMLElement)
    await user.click(await screen.findByRole('button', { name: /^accept \(a\)$/i }))

    const textbox = screen.getByRole('textbox', { name: /editor for draft\.md/i })
    await waitFor(() => {
      expect(within(textbox).getByRole('checkbox', { name: 'Draft the introduction' })).not.toBeChecked()
      expect(within(textbox).getByRole('checkbox', { name: 'Review the outline' })).toBeChecked()
    })
  })

  it('accepts GFM table suggestions into the editable table schema', async () => {
    const user = userEvent.setup()
    const { container } = renderEditorPanel('Replace this paragraph.')
    suggestionStore.addSuggestions([{
      textBefore: '',
      textToReplace: 'Replace this paragraph.',
      textAfter: '',
      textReplacement: '| Chapter | Status |\n| --- | --- |\n| Draft | Ready |',
      reason: 'Make the plan easier to scan',
      author: 'Ralph',
    }], { documentId: 'tab-1', documentName: 'draft.md' })

    await waitForSuggestionCount(container, 1)
    await user.click(container.querySelector('.suggestion-delete') as HTMLElement)
    await user.click(await screen.findByRole('button', { name: /^accept \(a\)$/i }))

    await waitFor(() => {
      const textbox = screen.getByRole('textbox', { name: /editor for draft\.md/i })
      expect(textbox.querySelector('table')).toBeInTheDocument()
      expect(textbox.querySelector('th')).toHaveTextContent('Chapter')
      expect(textbox.querySelector('td')).toHaveTextContent('Draft')
    })
  })

  it('previews a suggestion on hover and dismisses it on leaving', async () => {
    const { container } = renderEditorPanel('The quick brown fox jumps.')
    suggestionStore.addSuggestions([{
      textBefore: 'The ', textToReplace: 'quick', textAfter: ' brown', textReplacement: 'swift', reason: 'Tighter wording', author: 'Ralph',
    }])

    await waitForSuggestionCount(container, 1)
    fireEvent.mouseOver(container.querySelector('.suggestion-delete') as HTMLElement)

    expect(await screen.findByRole('dialog', { name: /suggestion details/i })).not.toHaveFocus()
    fireEvent.mouseOut(container.querySelector('.suggestion-delete') as HTMLElement)
    await waitFor(() => expect(screen.queryByRole('dialog', { name: /suggestion details/i })).toBeNull())
  })

  it('keeps focus in the editor while editing the original after previewing the replacement', async () => {
    const user = userEvent.setup()
    const { container } = renderEditorPanel('The quick brown fox jumps.')
    suggestionStore.addSuggestions([{
      textBefore: 'The ', textToReplace: 'quick', textAfter: ' brown', textReplacement: 'swift', reason: 'Tighter wording', author: 'Ralph',
    }])

    await waitForSuggestionCount(container, 1)
    await user.click(container.querySelector('.suggestion-insert') as HTMLElement)

    const card = await screen.findByRole('dialog', { name: /suggestion details/i })
    expect(card).not.toHaveFocus()
    const editor = screen.getByRole('textbox', { name: /editor for draft\.md/i })
    await user.click(container.querySelector('.suggestion-delete') as HTMLElement)
    selectEditorText(editor, 'quick')
    await user.keyboard('rare')
    expect(editor).toHaveFocus()
    expect(container.querySelector('.suggestion-delete')).toHaveTextContent('rare')
  })

  it('reviews suggestions in live document order with Shift and arrow keys', async () => {
    const user = userEvent.setup()
    const { container } = renderEditorPanel('The quick brown fox jumps.')
    suggestionStore.addSuggestions([
      { textBefore: 'The ', textToReplace: 'quick', textAfter: ' brown', textReplacement: 'swift', reason: 'First', author: 'Ralph' },
      { textBefore: 'brown ', textToReplace: 'fox', textAfter: ' jumps', textReplacement: 'cat', reason: 'Second', author: 'Ralph' },
      { textBefore: 'fox ', textToReplace: 'jumps', textAfter: '.', textReplacement: 'runs', reason: 'Third', author: 'Ralph' },
    ])

    await waitForSuggestionCount(container, 3)
    await user.click(container.querySelectorAll('.suggestion-delete')[1] as HTMLElement)
    const card = await screen.findByRole('dialog', { name: /suggestion details/i })

    await user.click(card)
    await user.hover(container.querySelectorAll('.suggestion-delete')[2])
    expect(within(card).getByText(/second/i)).toBeInTheDocument()
    await user.keyboard('{Shift>}{ArrowLeft}{/Shift}')
    expect(within(card).getByText(/first/i)).toBeInTheDocument()
    await user.keyboard('{Shift>}{ArrowUp}{/Shift}')
    expect(within(card).getByText(/first/i)).toBeInTheDocument()

    await user.keyboard('{Shift>}{ArrowRight}{/Shift}')
    expect(within(card).getByText(/second/i)).toBeInTheDocument()
    await user.keyboard('{Shift>}{ArrowDown}{/Shift}')
    expect(within(card).getByText(/third/i)).toBeInTheDocument()
    await user.keyboard('{Shift>}{ArrowRight}{/Shift}')
    expect(within(card).getByText(/third/i)).toBeInTheDocument()
    expect(card).toHaveFocus()
  })

  it('shows review shortcuts and navigates suggestions with card arrows', async () => {
    const user = userEvent.setup()
    const { container } = renderEditorPanel('The quick brown fox jumps.')
    suggestionStore.addSuggestions([
      { textBefore: 'The ', textToReplace: 'quick', textAfter: ' brown', textReplacement: 'swift', reason: 'First', author: 'Ralph' },
      { textBefore: 'brown ', textToReplace: 'fox', textAfter: ' jumps', textReplacement: 'cat', reason: 'Second', author: 'Ralph' },
      { textBefore: 'fox ', textToReplace: 'jumps', textAfter: '.', textReplacement: 'runs', reason: 'Third', author: 'Ralph' },
    ])

    await waitForSuggestionCount(container, 3)
    await user.click(container.querySelectorAll('.suggestion-delete')[1] as HTMLElement)

    const card = await screen.findByRole('dialog', { name: /suggestion details/i })
    expect(within(card).getByRole('button', { name: 'Accept (A)' })).toBeInTheDocument()
    expect(within(card).getByRole('button', { name: 'Reject (R)' })).toBeInTheDocument()

    const previous = within(card).getByRole('button', { name: 'Previous suggestion' })
    const next = within(card).getByRole('button', { name: 'Next suggestion' })
    expect(previous.parentElement).toHaveAttribute('data-tooltip', 'Previous suggestion (Shift + Left / Up)')
    expect(next.parentElement).toHaveAttribute('data-tooltip', 'Next suggestion (Shift + Right / Down)')
    expect(previous.closest('.suggestion-hover-actions')).toContainElement(next)

    await user.click(previous)
    expect(within(card).getByText(/first/i)).toBeInTheDocument()
    expect(previous).toBeDisabled()
    expect(next).toBeEnabled()

    await user.click(next)
    expect(within(card).getByText(/second/i)).toBeInTheDocument()
    await user.click(card)
    expect(card).toHaveFocus()
    expect(container.querySelectorAll('.suggestion-delete')[1]).toHaveAttribute('data-suggestion-active', 'true')
  })

  it('continues review after A or R and closes it with Escape', async () => {
    const user = userEvent.setup()
    const { container } = renderEditorPanel('The quick brown fox jumps.')
    suggestionStore.addSuggestions([
      { textBefore: 'The ', textToReplace: 'quick', textAfter: ' brown', textReplacement: 'swift', reason: 'First', author: 'Ralph' },
      { textBefore: 'brown ', textToReplace: 'fox', textAfter: ' jumps', textReplacement: 'cat', reason: 'Second', author: 'Ralph' },
      { textBefore: 'fox ', textToReplace: 'jumps', textAfter: '.', textReplacement: 'runs', reason: 'Third', author: 'Ralph' },
    ])

    await waitForSuggestionCount(container, 3)
    await user.click(container.querySelectorAll('.suggestion-delete')[0] as HTMLElement)
    await user.click(await screen.findByRole('dialog', { name: /suggestion details/i }))
    await user.keyboard('a')
    const card = await screen.findByRole('dialog', { name: /suggestion details/i })
    expect(within(card).getByText(/second/i)).toBeInTheDocument()
    expect(card).toHaveFocus()

    await user.keyboard('r')
    await waitFor(() => expect(within(card).getByText(/third/i)).toBeInTheDocument())
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: /suggestion details/i })).toBeNull()
    expect(suggestionStore.getState().suggestions).toHaveLength(1)
  })

  it('leaves review focus when an active replacement field is clicked, so ordinary input remains editable', async () => {
    const user = userEvent.setup()
    const { container } = renderEditorPanel('The quick brown fox jumps.')
    suggestionStore.addSuggestions([{
      textBefore: 'The ', textToReplace: 'quick', textAfter: ' brown', textReplacement: 'swift', reason: 'Tighter wording', author: 'Ralph',
    }])

    await waitForSuggestionCount(container, 1)
    await user.click(container.querySelector('.suggestion-delete') as HTMLElement)
    await user.click(await screen.findByRole('dialog', { name: /suggestion details/i }))
    const replacement = container.querySelector('.suggestion-insert') as HTMLElement
    await user.click(replacement)
    const textbox = screen.getByRole('textbox', { name: /editor for draft\.md/i })
    selectEditorText(textbox, 'swift')
    fireEvent(document, new Event('selectionchange'))
    await user.keyboard('ar')

    expect(textbox).toHaveFocus()
    await waitFor(() => expect(container.querySelector('.suggestion-insert')).toHaveTextContent(/^ar$/))
    expect(suggestionStore.getState().suggestions).toHaveLength(1)
  })

  it('leaves review focus when normal editor content is focused, so review keys type normally', async () => {
    const user = userEvent.setup()
    const { container } = renderEditorPanel('The quick brown fox jumps.')
    suggestionStore.addSuggestions([{
      textBefore: 'The ', textToReplace: 'quick', textAfter: ' brown', textReplacement: 'swift', reason: 'Tighter wording', author: 'Ralph',
    }])

    await waitForSuggestionCount(container, 1)
    await user.click(container.querySelector('.suggestion-delete') as HTMLElement)
    const editor = screen.getByRole('textbox', { name: /editor for draft\.md/i })
    await user.click(editor)
    await user.keyboard('ar')

    expect(screen.queryByRole('dialog', { name: /suggestion details/i })).toBeNull()
    expect(suggestionStore.getState().suggestions).toHaveLength(1)
    expect(editor).toHaveTextContent(/ar/)
  })

  it('rejects a suggestion and removes the suggestion markup', async () => {
    const user = userEvent.setup()
    const { container } = renderEditorPanel('The quick brown fox jumps.')

    suggestionStore.addSuggestions([
      {
        textBefore: 'The ',
        textToReplace: 'quick',
        textAfter: ' brown',
        textReplacement: 'swift',
        reason: 'Tighter wording',
        author: 'Ralph',
      },
    ])

    await waitForSuggestionCount(container, 1)
    const suggestion = container.querySelector('.suggestion-delete')
    expect(suggestion).not.toBeNull()

    fireEvent.click(suggestion as HTMLElement)
    const hoverUi = await screen.findByRole('dialog', { name: /suggestion details/i })
    await user.click(within(hoverUi).getByRole('button', { name: /^reject \(r\)$/i }))

    await waitFor(() => {
      expect(container.querySelector('.suggestion-delete')).toBeNull()
      expect(container.querySelector('.suggestion-insert')).toBeNull()
    })
    expect(screen.getByRole('textbox', { name: /editor for draft\.md/i })).toHaveTextContent(
      'The quick brown fox jumps.',
    )
    expect(suggestionStore.getState().suggestions).toHaveLength(0)
  })

  it('dismisses the suggestion card when clicking normal editor content', async () => {
    const user = userEvent.setup()
    const { container } = renderEditorPanel('The quick brown fox jumps.')

    suggestionStore.addSuggestions([
      {
        textBefore: 'The ',
        textToReplace: 'quick',
        textAfter: ' brown',
        textReplacement: 'swift',
        reason: 'Tighter wording',
        author: 'Ralph',
      },
    ])

    await waitForSuggestionCount(container, 1)
    fireEvent.click(container.querySelector('.suggestion-delete') as HTMLElement)
    expect(await screen.findByRole('dialog', { name: /suggestion details/i })).toBeInTheDocument()

    await user.click(screen.getByRole('textbox', { name: /editor for draft\.md/i }))

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: /suggestion details/i })).toBeNull()
    })
  })

  it('keeps the suggestion card open when clicking inside the card', async () => {
    const user = userEvent.setup()
    const { container } = renderEditorPanel('The quick brown fox jumps.')

    suggestionStore.addSuggestions([
      {
        textBefore: 'The ',
        textToReplace: 'quick',
        textAfter: ' brown',
        textReplacement: 'swift',
        reason: 'Tighter wording',
        author: 'Ralph',
      },
    ])

    await waitForSuggestionCount(container, 1)
    fireEvent.click(container.querySelector('.suggestion-delete') as HTMLElement)

    const hoverUi = await screen.findByRole('dialog', { name: /suggestion details/i })
    await user.click(hoverUi)

    expect(screen.getByRole('dialog', { name: /suggestion details/i })).toBeInTheDocument()
  })

  it('marks only the open suggestion as active and clears the active highlight on dismiss', async () => {
    const user = userEvent.setup()
    const { container } = renderEditorPanel('The quick brown fox jumps.')

    suggestionStore.addSuggestions([
      {
        textBefore: 'The ',
        textToReplace: 'quick',
        textAfter: ' brown',
        textReplacement: 'swift',
        reason: 'Tighter wording',
        author: 'Ralph',
      },
      {
        textBefore: 'brown ',
        textToReplace: 'fox',
        textAfter: ' jumps',
        textReplacement: 'cat',
        reason: 'Sharper image',
        author: 'Ralph',
      },
    ])

    await waitForSuggestionCount(container, 2)
    fireEvent.click(container.querySelectorAll('.suggestion-delete')[0] as HTMLElement)
    await screen.findByRole('dialog', { name: /suggestion details/i })

    await waitFor(() => {
      const deleteNodes = container.querySelectorAll('.suggestion-delete')
      expect(deleteNodes[0]).toHaveAttribute('data-suggestion-active', 'true')
      expect(deleteNodes[1]).toHaveAttribute('data-suggestion-active', 'false')
    })

    await user.click(screen.getByRole('textbox', { name: /editor for draft\.md/i }))

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: /suggestion details/i })).toBeNull()
      const deleteNodes = container.querySelectorAll('.suggestion-delete')
      expect(deleteNodes[0]).toHaveAttribute('data-suggestion-active', 'false')
      expect(deleteNodes[1]).toHaveAttribute('data-suggestion-active', 'false')
    })
  })

  it('switches the open suggestion card when clicking a different suggestion', async () => {
    const user = userEvent.setup()
    const { container } = renderEditorPanel('The quick brown fox jumps.')

    suggestionStore.addSuggestions([
      {
        textBefore: 'The ',
        textToReplace: 'quick',
        textAfter: ' brown',
        textReplacement: 'swift',
        reason: 'Tighter wording',
        author: 'Ralph',
      },
      {
        textBefore: 'brown ',
        textToReplace: 'fox',
        textAfter: ' jumps',
        textReplacement: 'cat',
        reason: 'Sharper image',
        author: 'Ralph',
      },
    ])

    await waitForSuggestionCount(container, 2)
    fireEvent.click(container.querySelectorAll('.suggestion-delete')[0] as HTMLElement)
    expect(await screen.findByText(/tighter wording/i)).toBeInTheDocument()

    await user.click(container.querySelectorAll('.suggestion-delete')[1] as HTMLElement)

    await waitFor(() => {
      const hoverUi = screen.getByRole('dialog', { name: /suggestion details/i })
      expect(within(hoverUi).getByText(/sharper image/i)).toBeInTheDocument()
    })
    await waitFor(() => {
      const suggestions = container.querySelectorAll('.suggestion-delete')
      expect(suggestions[0]).toHaveAttribute('data-suggestion-active', 'false')
      expect(suggestions[1]).toHaveAttribute('data-suggestion-active', 'true')
    })
  })

  it('keeps the suggestion card anchored while the editor surface scrolls', async () => {
    const { container } = renderEditorPanel('The quick brown fox jumps.')

    suggestionStore.addSuggestions([
      {
        textBefore: 'The ',
        textToReplace: 'quick',
        textAfter: ' brown',
        textReplacement: 'swift',
        reason: 'Tighter wording',
        author: 'Ralph',
      },
    ])

    await waitForSuggestionCount(container, 1)
    const surface = container.querySelector('.editor-surface') as HTMLElement
    const suggestion = container.querySelector('.suggestion-delete') as HTMLElement
    const insertNode = container.querySelector('.suggestion-insert') as HTMLElement

    setSurfaceViewport(surface, { width: 400, height: 220 })
    setElementRect(surface, { left: 0, top: 0, width: 400, height: 220 })
    setElementRect(suggestion, { left: 96, top: 100, width: 48, height: 20 })
    setElementRect(insertNode, { left: 148, top: 100, width: 64, height: 20 })

    fireEvent.click(suggestion)

    const hoverUi = await screen.findByRole('dialog', { name: /suggestion details/i })
    setElementRect(hoverUi, { left: 96, top: 128, width: 220, height: 72 })
    fireEvent(window, new Event('resize'))

    await waitFor(() => {
      expect(hoverUi).toHaveStyle({ top: '128px', left: '96px' })
    })

    surface.scrollTop = 80
    setElementRect(suggestion, { left: 96, top: 20, width: 48, height: 20 })
    setElementRect(insertNode, { left: 148, top: 20, width: 64, height: 20 })
    fireEvent.scroll(surface)

    await waitFor(() => {
      expect(hoverUi).toHaveStyle({ top: '128px', left: '96px' })
    })
  })

  it('repositions the suggestion card to stay inside the visible editor viewport', async () => {
    const { container } = renderEditorPanel('The quick brown fox jumps.')

    suggestionStore.addSuggestions([
      {
        textBefore: 'The ',
        textToReplace: 'quick',
        textAfter: ' brown',
        textReplacement: 'swift',
        reason: 'Tighter wording',
        author: 'Ralph',
      },
    ])

    await waitForSuggestionCount(container, 1)
    const surface = container.querySelector('.editor-surface') as HTMLElement
    const suggestion = container.querySelector('.suggestion-delete') as HTMLElement
    const insertNode = container.querySelector('.suggestion-insert') as HTMLElement

    setSurfaceViewport(surface, { width: 320, height: 180 })
    setElementRect(surface, { left: 0, top: 0, width: 320, height: 180 })
    setElementRect(suggestion, { left: 260, top: 150, width: 40, height: 20 })
    setElementRect(insertNode, { left: 304, top: 150, width: 56, height: 20 })

    fireEvent.click(suggestion)

    const hoverUi = await screen.findByRole('dialog', { name: /suggestion details/i })
    setElementRect(hoverUi, { left: 80, top: 62, width: 220, height: 80 })
    fireEvent(window, new Event('resize'))

    await waitFor(() => {
      expect(hoverUi).toHaveStyle({ top: '62px', left: '92px' })
      expect(hoverUi).toHaveAttribute('data-placement', 'above')
    })
  })

  it('anchors the suggestion card against the combined delete and replacement area', async () => {
    const { container } = renderEditorPanel('The quick brown fox jumps.')

    suggestionStore.addSuggestions([
      {
        textBefore: 'The ',
        textToReplace: 'quick',
        textAfter: ' brown',
        textReplacement: 'a much longer replacement',
        reason: 'Expanded wording',
        author: 'Ralph',
      },
    ])

    await waitForSuggestionCount(container, 1)
    const surface = container.querySelector('.editor-surface') as HTMLElement
    const deleteNode = container.querySelector('.suggestion-delete') as HTMLElement
    const insertNode = container.querySelector('.suggestion-insert') as HTMLElement

    setSurfaceViewport(surface, { width: 500, height: 320 })
    setElementRect(surface, { left: 0, top: 0, width: 500, height: 320 })
    setElementRect(deleteNode, { left: 96, top: 100, width: 48, height: 20 })
    setElementRect(insertNode, { left: 108, top: 160, width: 180, height: 20 })

    fireEvent.click(deleteNode)

    const hoverUi = await screen.findByRole('dialog', { name: /suggestion details/i })
    setElementRect(hoverUi, { left: 96, top: 188, width: 220, height: 72 })
    fireEvent(window, new Event('resize'))

    await waitFor(() => {
      expect(hoverUi).toHaveStyle({ top: '188px', left: '96px' })
    })
  })

  it('keeps insertion and deletion reviews independent through a bulk edit and undo', async () => {
    const user = userEvent.setup()
    const emitted = vi.fn()
    const { container } = renderEditorPanel('The quick brown fox jumps.', emitted)
    suggestionStore.addSuggestions([
      { textBefore: 'The ', textToReplace: '', textAfter: 'quick brown', textReplacement: 'very ', reason: 'Emphasis' },
      { textBefore: 'quick ', textToReplace: 'brown ', textAfter: 'fox', textReplacement: '', reason: 'Shorten' },
    ])
    await waitFor(() => expect(container.querySelector('.suggestion-insert')).toHaveTextContent('very'))
    expect(container.querySelector('.suggestion-delete')).toHaveTextContent('brown')
    expect(emitted).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: /accept all suggestions/i }))
    expect(emitted).toHaveBeenLastCalledWith('tab-1', 'The very quick fox jumps.')
    await user.click(screen.getByRole('button', { name: /^undo/i }))
    expect(emitted).toHaveBeenLastCalledWith('tab-1', 'The quick brown fox jumps.')
    expect(suggestionStore.getState().suggestions).toHaveLength(0)
  })

  it('accepts all open suggestions from the toolbar actions', async () => {
    const user = userEvent.setup()
    const { container } = renderEditorPanel('The quick brown fox jumps.')

    suggestionStore.addSuggestions([
      {
        textBefore: 'The ',
        textToReplace: 'quick',
        textAfter: ' brown',
        textReplacement: 'swift',
        reason: 'Tighter wording',
        author: 'Ralph',
      },
      {
        textBefore: 'brown ',
        textToReplace: 'fox',
        textAfter: ' jumps',
        textReplacement: 'cat',
        reason: 'Sharper image',
        author: 'Ralph',
      },
    ])

    await waitForSuggestionCount(container, 2)
    const toolbar = screen.getByRole('toolbar', { name: /editor formatting toolbar/i })
    expect(within(toolbar).getByRole('button', { name: /accept all suggestions/i })).toBeInTheDocument()
    expect(within(toolbar).getByRole('button', { name: /reject all suggestions/i })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /accept all suggestions/i }))

    await waitFor(() => {
      expect(screen.getByRole('textbox', { name: /editor for draft\.md/i })).toHaveTextContent(
        'The swift brown cat jumps.',
      )
    })
    expect(container.querySelector('.suggestion-delete')).toBeNull()
    expect(suggestionStore.getState().suggestions).toHaveLength(0)
    await user.click(screen.getByRole('button', { name: /^undo/i }))
    expect(screen.getByRole('textbox', { name: /editor for draft\.md/i })).toHaveTextContent(
      'The quick brown fox jumps.',
    )
  })

  it('parses Markdown list and inline formatting when accepting a suggestion', async () => {
    const user = userEvent.setup()
    const { container } = renderEditorPanel('A source paragraph.')

    suggestionStore.addSuggestions([
      {
        textBefore: '',
        textToReplace: 'A source paragraph.',
        textAfter: '',
        textReplacement: [
          '- **Heading:**',
          '  - *First point*',
          '  - Second point',
        ].join('\n'),
        reason: 'Formats the content as a list.',
        author: 'AI Assistant',
      },
    ])

    await waitForSuggestionCount(container, 1)
    await user.click(screen.getByRole('button', { name: /accept all suggestions/i }))

    await waitFor(() => {
      expect(container.querySelector('ul')).toBeInTheDocument()
      expect(container.querySelector('strong')).toHaveTextContent('Heading:')
      expect(container.querySelector('em')).toHaveTextContent('First point')
      expect(screen.getByRole('textbox', { name: /editor for draft\.md/i })).not.toHaveTextContent('**Heading:**')
    })
  })

  it('scrolls the fixed toolbar horizontally to the bulk suggestion actions when needed', async () => {
    const { container } = renderEditorPanel('The quick brown fox jumps.')

    suggestionStore.addSuggestions([
      {
        textBefore: 'The ',
        textToReplace: 'quick',
        textAfter: ' brown',
        textReplacement: 'swift',
        reason: 'Tighter wording',
        author: 'Ralph',
      },
    ])

    await waitForSuggestionCount(container, 1)

    const toolbar = screen.getByRole('toolbar', { name: /editor formatting toolbar/i })
    const bulkActions = screen
      .getByRole('button', { name: /accept all suggestions/i })
      .closest('.editor-toolbar-group--bulk-actions') as HTMLElement

    expect(bulkActions).not.toBeNull()

    Object.defineProperty(toolbar, 'clientWidth', {
      configurable: true,
      value: 320,
    })
    Object.defineProperty(toolbar, 'scrollWidth', {
      configurable: true,
      value: 460,
    })
    Object.defineProperty(bulkActions, 'offsetLeft', {
      configurable: true,
      value: 340,
    })
    Object.defineProperty(bulkActions, 'offsetWidth', {
      configurable: true,
      value: 100,
    })
    toolbar.scrollLeft = 0

    suggestionStore.addSuggestions([
      {
        textBefore: 'brown ',
        textToReplace: 'fox',
        textAfter: ' jumps',
        textReplacement: 'cat',
        reason: 'Sharper image',
        author: 'Ralph',
      },
    ])

    await waitFor(() => {
      expect(toolbar.scrollLeft).toBe(120)
    })
  })

  it('realigns the toolbar suggestions after the editor panel width changes again', async () => {
    suggestionStore.addSuggestions([
      {
        textBefore: 'The ',
        textToReplace: 'quick',
        textAfter: ' brown',
        textReplacement: 'swift',
        reason: 'Tighter wording',
        author: 'Ralph',
      },
    ])

    const { rerender } = render(
      <EditorPanel
        openTabs={[createOpenTab('The quick brown fox jumps.')]}
        activeTabId="tab-1"
        panelSize={50}
        closeConfirmTab={null}
        onCloseTab={() => undefined}
        onCancelCloseTab={() => undefined}
        onDiscardAndCloseTab={() => undefined}
        onSaveTab={() => undefined}
        onSaveAndCloseTab={() => undefined}
        onSelectTab={() => undefined}
        onContentChange={() => undefined}
      />,
    )

    const toolbar = await screen.findByRole('toolbar', { name: /editor formatting toolbar/i })
    const bulkActions = screen
      .getByRole('button', { name: /accept all suggestions/i })
      .closest('.editor-toolbar-group--bulk-actions') as HTMLElement

    Object.defineProperty(toolbar, 'clientWidth', {
      configurable: true,
      value: 280,
    })
    Object.defineProperty(toolbar, 'scrollWidth', {
      configurable: true,
      value: 460,
    })
    Object.defineProperty(bulkActions, 'offsetLeft', {
      configurable: true,
      value: 340,
    })
    Object.defineProperty(bulkActions, 'offsetWidth', {
      configurable: true,
      value: 100,
    })
    toolbar.scrollLeft = 0

    rerender(
      <EditorPanel
        openTabs={[createOpenTab('The quick brown fox jumps.')]}
        activeTabId="tab-1"
        panelSize={42}
        closeConfirmTab={null}
        onCloseTab={() => undefined}
        onCancelCloseTab={() => undefined}
        onDiscardAndCloseTab={() => undefined}
        onSaveTab={() => undefined}
        onSaveAndCloseTab={() => undefined}
        onSelectTab={() => undefined}
        onContentChange={() => undefined}
      />,
    )

    await waitFor(() => {
      expect(toolbar.scrollLeft).toBe(160)
    })
  })

  it('accepts a chained batch whose hints reference neighboring replacements', async () => {
    const user = userEvent.setup()
    const content = [
      'Essay 10 Seiten:',
      '',
      'Data Analyses with RQ and Tools',
      'Review of a method',
      'Test neu',
    ].join('\n')
    const { container } = renderEditorPanel(content)

    suggestionStore.addSuggestions([
      {
        textBefore: '',
        textToReplace: 'Data Analyses with RQ and Tools',
        textAfter: '\nMethoden-Review',
        textReplacement: 'Datenanalysen mit Forschungsfragen (RQs) und Tools',
        reason: 'Uebersetzung',
      },
      {
        textBefore: 'Datenanalysen mit Forschungsfragen (RQs) und Tools\n',
        textToReplace: 'Review of a method',
        textAfter: '\nTest einer neuen Methode',
        textReplacement: 'Methoden-Review',
        reason: 'Uebersetzung',
      },
      {
        textBefore: 'Methoden-Review\n',
        textToReplace: 'Test neu',
        textAfter: '',
        textReplacement: 'Test einer neuen Methode',
        reason: 'Praezisierung',
      },
    ])

    await waitForSuggestionCount(container, 3)

    await user.click(screen.getByRole('button', { name: /accept all suggestions/i }))

    await waitFor(() => {
      expect(screen.getByRole('textbox', { name: /editor for draft\.md/i })).toHaveTextContent(
        'Essay 10 Seiten:Datenanalysen mit Forschungsfragen (RQs) und Tools Methoden-Review Test einer neuen Methode',
      )
    })
    expect(suggestionStore.getState().suggestions).toHaveLength(0)
  })

  it('does not let inactive tabs discard active editor suggestions', async () => {
    const { container } = renderEditorPanelWithTwoTabs()

    suggestionStore.addSuggestions([
      {
        textBefore: 'The ',
        textToReplace: 'quick',
        textAfter: ' brown',
        textReplacement: 'swift',
        reason: 'Tighter wording',
        author: 'Ralph',
      },
    ])

    await waitForSuggestionCount(container, 1)

    expect(suggestionStore.getState().suggestions).toHaveLength(1)
    expect(screen.getByRole('button', { name: /accept all suggestions/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /reject all suggestions/i })).toBeInTheDocument()

    fireEvent.click(container.querySelector('.suggestion-delete') as HTMLElement)
    expect(await screen.findByRole('dialog', { name: /suggestion details/i })).toBeInTheDocument()
  })

  it('keeps active suggestions after editing red text while another tab is open', async () => {
    const user = userEvent.setup()
    const { container } = renderEditorPanelWithTwoTabs()

    suggestionStore.addSuggestions([
      {
        textBefore: 'The ',
        textToReplace: 'quick',
        textAfter: ' brown',
        textReplacement: 'swift',
        reason: 'Tighter wording',
        author: 'Ralph',
      },
    ])

    await waitForSuggestionCount(container, 1)

    const editorTextbox = screen.getByRole('textbox', { name: /editor for draft\.md/i })
    const deleteNode = container.querySelector('.suggestion-delete')
    expect(deleteNode?.firstChild).not.toBeNull()

    editorTextbox.focus()
    const selection = window.getSelection()
    const range = document.createRange()
    range.setStart(deleteNode!.firstChild as Text, 'quick'.length)
    range.collapse(true)
    selection?.removeAllRanges()
    selection?.addRange(range)
    await user.keyboard('er')

    await waitFor(() => {
      expect(container.querySelector('.suggestion-delete')).toHaveTextContent('quicker')
    })

    expect(suggestionStore.getState().suggestions).toHaveLength(1)
    expect(container.querySelectorAll('.suggestion-delete')).toHaveLength(1)
    expect(screen.getByRole('button', { name: /accept all suggestions/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /reject all suggestions/i })).toBeInTheDocument()

    fireEvent.click(container.querySelector('.suggestion-delete') as HTMLElement)
    expect(await screen.findByRole('dialog', { name: /suggestion details/i })).toBeInTheDocument()
  })

  it('keeps the persisted batch when another document becomes active', async () => {
    const openTabs = [
      createOpenTab('The quick brown fox jumps.'),
      createSecondOpenTab('A completely different note.'),
    ]
    const { container, rerender } = render(
      <EditorPanel
        openTabs={openTabs}
        activeTabId="tab-1"
        panelSize={50}
        closeConfirmTab={null}
        onCloseTab={() => undefined}
        onCancelCloseTab={() => undefined}
        onDiscardAndCloseTab={() => undefined}
        onSaveTab={() => undefined}
        onSaveAndCloseTab={() => undefined}
        onSelectTab={() => undefined}
        onContentChange={() => undefined}
      />,
    )

    suggestionStore.replaceSuggestions(
      'msg-1',
      [
        {
          textBefore: 'The ',
          textToReplace: 'quick',
          textAfter: ' brown',
          textReplacement: 'swift',
          reason: 'Tighter wording',
          author: 'Ralph',
        },
      ],
      {
        documentId: null,
        documentName: 'draft.md',
      },
    )

    await waitForSuggestionCount(container, 1)
    expect(localStorage.getItem('suggestions-open-batch')).toBeNull()

    rerender(
      <EditorPanel
        openTabs={openTabs}
        activeTabId="tab-2"
        panelSize={50}
        closeConfirmTab={null}
        onCloseTab={() => undefined}
        onCancelCloseTab={() => undefined}
        onDiscardAndCloseTab={() => undefined}
        onSaveTab={() => undefined}
        onSaveAndCloseTab={() => undefined}
        onSelectTab={() => undefined}
        onContentChange={() => undefined}
      />,
    )

    await waitFor(() => {
      expect(container.querySelector('.suggestion-delete')).toBeNull()
    })
    expect(screen.queryByRole('button', { name: /accept all suggestions/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /reject all suggestions/i })).not.toBeInTheDocument()
    expect(suggestionStore.getState()).toMatchObject({
      suggestions: [expect.objectContaining({ sourceMessageId: 'msg-1' })],
      activeSourceMessageId: 'msg-1',
      activeBatchDocumentId: null,
      activeBatchDocumentName: 'draft.md',
    })
    expect(localStorage.getItem('suggestions-open-batch')).toBeNull()

    rerender(
      <EditorPanel
        openTabs={openTabs}
        activeTabId="tab-1"
        panelSize={50}
        closeConfirmTab={null}
        onCloseTab={() => undefined}
        onCancelCloseTab={() => undefined}
        onDiscardAndCloseTab={() => undefined}
        onSaveTab={() => undefined}
        onSaveAndCloseTab={() => undefined}
        onSelectTab={() => undefined}
        onContentChange={() => undefined}
      />,
    )

    await waitForSuggestionCount(container, 1)
    expect(screen.getByRole('button', { name: /accept all suggestions/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /reject all suggestions/i })).toBeInTheDocument()
  })

  it('claims the active tab as owner when a batch has no document metadata', async () => {
    const openTabs = [
      createOpenTab('The quick brown fox jumps.'),
      createSecondOpenTab('A completely different note.'),
    ]
    const { container, rerender } = render(
      <EditorPanel
        openTabs={openTabs}
        activeTabId="tab-1"
        panelSize={50}
        closeConfirmTab={null}
        onCloseTab={() => undefined}
        onCancelCloseTab={() => undefined}
        onDiscardAndCloseTab={() => undefined}
        onSaveTab={() => undefined}
        onSaveAndCloseTab={() => undefined}
        onSelectTab={() => undefined}
        onContentChange={() => undefined}
      />,
    )

    suggestionStore.replaceSuggestions('msg-1', [
      {
        textBefore: 'The ',
        textToReplace: 'quick',
        textAfter: ' brown',
        textReplacement: 'swift',
        reason: 'Tighter wording',
        author: 'Ralph',
      },
    ])

    await waitForSuggestionCount(container, 1)
    expect(suggestionStore.getState()).toMatchObject({
      activeBatchDocumentId: 'tab-1',
      activeBatchDocumentName: 'draft.md',
    })

    rerender(
      <EditorPanel
        openTabs={openTabs}
        activeTabId="tab-2"
        panelSize={50}
        closeConfirmTab={null}
        onCloseTab={() => undefined}
        onCancelCloseTab={() => undefined}
        onDiscardAndCloseTab={() => undefined}
        onSaveTab={() => undefined}
        onSaveAndCloseTab={() => undefined}
        onSelectTab={() => undefined}
        onContentChange={() => undefined}
      />,
    )

    await waitFor(() => {
      expect(container.querySelector('.suggestion-delete')).toBeNull()
    })
    expect(suggestionStore.getState().suggestions).toHaveLength(1)
    expect(localStorage.getItem('suggestions-open-batch')).toBeNull()
  })

  it('rejects all open suggestions from the global actions', async () => {
    const user = userEvent.setup()
    const { container } = renderEditorPanel('The quick brown fox jumps.')

    suggestionStore.addSuggestions([
      {
        textBefore: 'The ',
        textToReplace: 'quick',
        textAfter: ' brown',
        textReplacement: 'swift',
        reason: 'Tighter wording',
        author: 'Ralph',
      },
      {
        textBefore: 'brown ',
        textToReplace: 'fox',
        textAfter: ' jumps',
        textReplacement: 'cat',
        reason: 'Sharper image',
        author: 'Ralph',
      },
    ])

    await waitForSuggestionCount(container, 2)
    await user.click(screen.getByRole('button', { name: /reject all suggestions/i }))

    await waitFor(() => {
      expect(container.querySelector('.suggestion-delete')).toBeNull()
      expect(container.querySelector('.suggestion-insert')).toBeNull()
    })
    expect(screen.getByRole('textbox', { name: /editor for draft\.md/i })).toHaveTextContent(
      'The quick brown fox jumps.',
    )
    expect(suggestionStore.getState().suggestions).toHaveLength(0)
  })

  it('drops stale suggestions and records a warning when the document no longer matches', async () => {
    const { container, rerender } = render(
      <EditorPanel
        openTabs={[createOpenTab('The quick brown fox jumps.')]}
        activeTabId="tab-1"
        panelSize={50}
        closeConfirmTab={null}
        onCloseTab={() => undefined}
        onCancelCloseTab={() => undefined}
        onDiscardAndCloseTab={() => undefined}
        onSaveTab={() => undefined}
        onSaveAndCloseTab={() => undefined}
        onSelectTab={() => undefined}
        onContentChange={() => undefined}
      />,
    )

    suggestionStore.replaceSuggestions('msg-1', [
      {
        textBefore: 'The ',
        textToReplace: 'quick',
        textAfter: ' brown',
        textReplacement: 'swift',
        reason: 'Tighter wording',
        author: 'Ralph',
      },
    ])

    await waitForSuggestionCount(container, 1)

    rerender(
      <EditorPanel
        openTabs={[createOpenTab('The nimble brown fox jumps.')]}
        activeTabId="tab-1"
        panelSize={50}
        closeConfirmTab={null}
        onCloseTab={() => undefined}
        onCancelCloseTab={() => undefined}
        onDiscardAndCloseTab={() => undefined}
        onSaveTab={() => undefined}
        onSaveAndCloseTab={() => undefined}
        onSelectTab={() => undefined}
        onContentChange={() => undefined}
      />,
    )

    await waitFor(() => {
      expect(container.querySelector('.suggestion-delete')).toBeNull()
    })
    expect(suggestionStore.getState()).toMatchObject({
      warning: '1 suggestions could not be found.',
      activeSourceMessageId: null,
      staleSourceMessageIds: ['msg-1'],
    })
  })

  it('accepts the latest edited green suggestion text', async () => {
    const onContentChange = vi.fn()
    const user = userEvent.setup()
    const { container } = renderEditorPanel('The quick brown fox jumps.', onContentChange)

    suggestionStore.addSuggestions([
      {
        textBefore: 'The ',
        textToReplace: 'quick',
        textAfter: ' brown',
        textReplacement: 'swift',
        reason: 'Tighter wording',
        author: 'Ralph',
      },
    ])

    await waitForSuggestionCount(container, 1)
    const textbox = screen.getByRole('textbox', { name: /editor for draft\.md/i })
    expect(textbox).toHaveTextContent('The quickswift brown fox jumps.')
    selectEditorText(textbox, 'swift')
    await user.keyboard('much swifter')
    expect(container.querySelector('.suggestion-insert')).toHaveTextContent('much swifter')
    expect(onContentChange).not.toHaveBeenCalled()
    expect(container.querySelectorAll('.suggestion-delete')).toHaveLength(1)

    await user.click(container.querySelector('.suggestion-delete') as HTMLElement)
    expect(await screen.findByRole('dialog', { name: /suggestion details/i })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /accept all suggestions/i }))

    await waitFor(() => {
      expect(screen.getByRole('textbox', { name: /editor for draft\.md/i })).toHaveTextContent(
        'The much swifter brown fox jumps.',
      )
      expect(screen.queryByRole('dialog', { name: /suggestion details/i })).not.toBeInTheDocument()
      expect(suggestionStore.getState().suggestions).toHaveLength(0)
    })
    expect(onContentChange).toHaveBeenCalledWith('tab-1', 'The much swifter brown fox jumps.')
    await user.click(screen.getByRole('button', { name: /^undo/i }))
    expect(textbox).toHaveTextContent('The quick brown fox jumps.')
    expect(onContentChange).toHaveBeenLastCalledWith('tab-1', 'The quick brown fox jumps.')
    await user.click(screen.getByRole('button', { name: /^redo/i }))
    expect(textbox).toHaveTextContent('The much swifter brown fox jumps.')
    expect(suggestionStore.getState().suggestions).toHaveLength(0)
  })

  it('preserves multiline edited suggestion text when accepting', async () => {
    const onContentChange = vi.fn()
    const user = userEvent.setup()
    const { container } = renderEditorPanel('The quick brown fox jumps.', onContentChange)

    suggestionStore.addSuggestions([
      {
        textBefore: 'The ',
        textToReplace: 'quick',
        textAfter: ' brown',
        textReplacement: 'swift',
        reason: 'Expanded wording',
        author: 'Ralph',
      },
    ])

    await waitForSuggestionCount(container, 1)
    const textbox = screen.getByRole('textbox', { name: /editor for draft\.md/i })
    selectEditorText(textbox, 'swift')
    await user.keyboard('much swifter{Shift>}{Enter}{/Shift}across lines')
    expect(onContentChange).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: /accept all suggestions/i }))

    await waitFor(() => {
      expect(onContentChange).toHaveBeenCalledWith(
        'tab-1',
        'The much swifter\nacross lines brown fox jumps.',
      )
    })
  })

  it('keeps user edits inside the red range when rejecting', async () => {
    const onContentChange = vi.fn()
    const user = userEvent.setup()
    const { container } = renderEditorPanel('The quick brown fox jumps.', onContentChange)

    suggestionStore.addSuggestions([
      {
        textBefore: 'The ',
        textToReplace: 'quick',
        textAfter: ' brown',
        textReplacement: 'swift',
        reason: 'Tighter wording',
        author: 'Ralph',
      },
    ])

    await waitForSuggestionCount(container, 1)

    const editorTextbox = screen.getByRole('textbox', { name: /editor for draft\.md/i })
    const deleteNode = container.querySelector('.suggestion-delete')
    expect(deleteNode?.firstChild).not.toBeNull()
    editorTextbox.focus()
    const selection = window.getSelection()
    const range = document.createRange()
    range.setStart(deleteNode!.firstChild as Text, 'quick'.length)
    range.collapse(true)
    selection?.removeAllRanges()
    selection?.addRange(range)
    await user.keyboard('er')

    await waitFor(() => {
      expect(container.querySelector('.suggestion-delete')).toHaveTextContent('quicker')
    })
    expect(onContentChange).toHaveBeenLastCalledWith('tab-1', 'The quicker brown fox jumps.')
    expect(container.querySelectorAll('.suggestion-delete')).toHaveLength(1)

    fireEvent.click(container.querySelector('.suggestion-delete') as HTMLElement)
    expect(await screen.findByRole('dialog', { name: /suggestion details/i })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /reject all suggestions/i }))

    await waitFor(() => {
      expect(editorTextbox).toHaveTextContent(
        'The quicker brown fox jumps.',
      )
    })
    expect(onContentChange).toHaveBeenCalledWith('tab-1', 'The quicker brown fox jumps.')
    expect(suggestionStore.getState().suggestions).toHaveLength(0)
  })

  it('removes user edits inside the red range when accepting', async () => {
    const onContentChange = vi.fn()
    const user = userEvent.setup()
    const { container } = renderEditorPanel('The quick brown fox jumps.', onContentChange)

    suggestionStore.addSuggestions([
      {
        textBefore: 'The ',
        textToReplace: 'quick',
        textAfter: ' brown',
        textReplacement: 'swift',
        reason: 'Tighter wording',
        author: 'Ralph',
      },
    ])

    await waitForSuggestionCount(container, 1)
    const editorTextbox = screen.getByRole('textbox', { name: /editor for draft\.md/i })
    const deleteNode = container.querySelector('.suggestion-delete')
    expect(deleteNode?.firstChild).not.toBeNull()
    editorTextbox.focus()
    const selection = window.getSelection()
    const range = document.createRange()
    range.setStart(deleteNode!.firstChild as Text, 'quick'.length)
    range.collapse(true)
    selection?.removeAllRanges()
    selection?.addRange(range)
    await user.keyboard('er')

    await waitFor(() => {
      expect(container.querySelector('.suggestion-delete')).toHaveTextContent('quicker')
    })

    await user.click(screen.getByRole('button', { name: /accept all suggestions/i }))

    await waitFor(() => {
      expect(editorTextbox).toHaveTextContent(
        'The swift brown fox jumps.',
      )
    })
    expect(onContentChange).toHaveBeenCalledWith('tab-1', 'The swift brown fox jumps.')
  })

  it('keeps suggestions and header actions visible after editing red text in a controlled parent flow', async () => {
    const user = userEvent.setup()
    const { container } = render(<ControlledEditorPanel content="The quick brown fox jumps." />)

    suggestionStore.addSuggestions([
      {
        textBefore: 'The ',
        textToReplace: 'quick',
        textAfter: ' brown',
        textReplacement: 'swift',
        reason: 'Tighter wording',
        author: 'Ralph',
      },
    ])

    await waitForSuggestionCount(container, 1)
    expect(screen.getByRole('button', { name: /accept all suggestions/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /reject all suggestions/i })).toBeInTheDocument()

    const editorTextbox = screen.getByRole('textbox', { name: /editor for draft\.md/i })
    const deleteNode = container.querySelector('.suggestion-delete')
    expect(deleteNode?.firstChild).not.toBeNull()

    editorTextbox.focus()
    const selection = window.getSelection()
    const range = document.createRange()
    range.setStart(deleteNode!.firstChild as Text, 'quick'.length)
    range.collapse(true)
    selection?.removeAllRanges()
    selection?.addRange(range)
    await user.keyboard('er')

    await waitFor(() => {
      expect(container.querySelector('.suggestion-delete')).toHaveTextContent('quicker')
    })
    expect(suggestionStore.getState().suggestions).toHaveLength(1)
    expect(container.querySelectorAll('.suggestion-delete')).toHaveLength(1)
    expect(screen.getByRole('button', { name: /accept all suggestions/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /reject all suggestions/i })).toBeInTheDocument()

    fireEvent.click(container.querySelector('.suggestion-delete') as HTMLElement)
    expect(await screen.findByRole('dialog', { name: /suggestion details/i })).toBeInTheDocument()
  })
})

describe('EditorPanel toolbar', () => {
  beforeEach(() => {
    cleanup()
    suggestionStore.reset()
    window.history.replaceState(window.history.state, '', '/')
  })

  afterEach(() => {
    cleanup()
    suggestionStore.reset()
    window.history.replaceState(window.history.state, '', '/')
  })

  it('renders the sticky toolbar groups and save state for the active tab', async () => {
    renderEditorPanel('Hello world')

    const toolbar = await screen.findByRole('toolbar', { name: /editor formatting toolbar/i })
    expect(within(toolbar).getByRole('button', { name: /undo/i })).toBeDisabled()
    expect(within(toolbar).getByRole('button', { name: /redo/i })).toBeDisabled()
    expect(within(toolbar).getByRole('button', { name: /text style/i })).toBeInTheDocument()
    expect(within(toolbar).getByRole('button', { name: /bold/i })).toBeInTheDocument()
    expect(within(toolbar).getByRole('button', { name: /italic/i })).toBeInTheDocument()
    expect(within(toolbar).getByRole('button', { name: /strikethrough/i })).toBeInTheDocument()
    expect(within(toolbar).getByRole('button', { name: /^link$/i })).toBeInTheDocument()
    expect(within(toolbar).getByRole('button', { name: /bullet list/i })).toBeInTheDocument()
    expect(within(toolbar).getByRole('button', { name: /ordered list/i })).toBeInTheDocument()
    expect(within(toolbar).getByRole('button', { name: /task list/i })).toHaveAttribute('data-tooltip', 'Task List')
    expect(within(toolbar).getByRole('status')).toHaveTextContent('Saved')
  })

  it('disables the task-list toolbar control in read-only mode', async () => {
    renderEditorPanel('- [ ] Draft the introduction', { isReadOnly: true })

    expect(await screen.findByRole('button', { name: /task list/i })).toBeDisabled()
  })

  it('updates list toolbar feedback when the active editor changes', async () => {
    const props = {
      openTabs: [
        createOpenTab('- Bullet item'),
        createSecondOpenTab('- [ ] Task item'),
      ],
      panelSize: 50,
      closeConfirmTab: null,
      onCloseTab: () => undefined,
      onCancelCloseTab: () => undefined,
      onDiscardAndCloseTab: () => undefined,
      onSaveTab: () => undefined,
      onSaveAndCloseTab: () => undefined,
      onSelectTab: () => undefined,
      onContentChange: () => undefined,
    }
    const { rerender } = render(<EditorPanel {...props} activeTabId="tab-1" />)

    expect(await screen.findByRole('button', { name: /bullet list/i })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: /task list/i })).toHaveAttribute('aria-pressed', 'false')

    rerender(<EditorPanel {...props} activeTabId="tab-2" />)

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /bullet list/i })).toHaveAttribute('aria-pressed', 'false')
      expect(screen.getByRole('button', { name: /task list/i })).toHaveAttribute('aria-pressed', 'true')
      expect(screen.getByRole('button', { name: /indent list item/i })).toBeDisabled()
    })
  })

  it('toggles a blockquote from the toolbar and emits Markdown', async () => {
    const user = userEvent.setup()
    const onContentChange = vi.fn<(tabId: string, content: string) => void>()
    renderEditorPanel('A quoted thought', { onContentChange })

    const blockquoteButton = await screen.findByRole('button', { name: /blockquote/i })
    expect(blockquoteButton).toHaveAttribute('aria-pressed', 'false')

    await user.click(blockquoteButton)

    await waitFor(() => {
      expect(screen.getByRole('textbox', { name: /editor for draft\.md/i }).querySelector('blockquote')).toHaveTextContent('A quoted thought')
      expect(blockquoteButton).toHaveAttribute('aria-pressed', 'true')
      expect(onContentChange.mock.lastCall?.[1].trimEnd()).toBe('> A quoted thought')
    })

    await user.click(blockquoteButton)
    await waitFor(() => {
      expect(screen.getByRole('textbox', { name: /editor for draft\.md/i }).querySelector('blockquote')).toBeNull()
      expect(blockquoteButton).toHaveAttribute('aria-pressed', 'false')
      expect(onContentChange.mock.lastCall?.[1].trimEnd()).toBe('A quoted thought')
    })
  })

  it('accepts Markdown suggestions containing editable block formats', async () => {
    const user = userEvent.setup()
    const { container } = renderEditorPanel('Replace this paragraph.')

    suggestionStore.addSuggestions([
      {
        textBefore: '',
        textToReplace: 'Replace this paragraph.',
        textAfter: '',
        textReplacement: '> A quote with `inline code`\n\n```\nconst answer = 42\n```\n\n---',
        reason: 'Demonstrates Markdown block formats.',
        author: 'AI Assistant',
      },
    ])

    await waitForSuggestionCount(container, 1)
    await user.click(screen.getByRole('button', { name: /accept all suggestions/i }))

    await waitFor(() => {
      const textbox = screen.getByRole('textbox', { name: /editor for draft\.md/i })
      expect(textbox.querySelector('blockquote code')).toHaveTextContent('inline code')
      expect(textbox.querySelector('pre code')).toHaveTextContent('const answer = 42')
      expect(textbox.querySelector('hr')).toBeInTheDocument()
    })
  })

  it('toggles inline code from the toolbar and emits Markdown', async () => {
    const user = userEvent.setup()
    const onContentChange = vi.fn<(tabId: string, content: string) => void>()
    renderEditorPanel('A code word', { onContentChange })

    const textbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    selectEditorText(textbox, 'code')

    const inlineCodeButton = screen.getByRole('button', { name: /inline code/i })
    await user.click(inlineCodeButton)

    await waitFor(() => {
      expect(textbox.querySelector('code')).toHaveTextContent('code')
      expect(inlineCodeButton).toHaveAttribute('aria-pressed', 'true')
      expect(onContentChange.mock.lastCall?.[1].trimEnd()).toBe('A `code` word')
    })

    await user.click(inlineCodeButton)
    await waitFor(() => {
      expect(textbox.querySelector('code')).toBeNull()
      expect(inlineCodeButton).toHaveAttribute('aria-pressed', 'false')
      expect(onContentChange.mock.lastCall?.[1].trimEnd()).toBe('A code word')
    })
  })

  it('turns multi-line prose into a fenced code block from the toolbar', async () => {
    const user = userEvent.setup()
    const onContentChange = vi.fn<(tabId: string, content: string) => void>()
    renderEditorPanel('const answer = 42\nconsole.log(answer)', { onContentChange })

    const codeBlockButton = await screen.findByRole('button', { name: /code block/i })
    await user.click(codeBlockButton)

    const textbox = screen.getByRole('textbox', { name: /editor for draft\.md/i })
    await waitFor(() => {
      expect(textbox.querySelector('pre code')).toHaveTextContent('const answer = 42')
      expect(textbox.querySelector('pre code')).toHaveTextContent('console.log(answer)')
      expect(codeBlockButton).toHaveAttribute('aria-pressed', 'true')
      expect(onContentChange.mock.lastCall?.[1].trimEnd()).toBe('```\nconst answer = 42\nconsole.log(answer)\n```')
    })

    await user.click(codeBlockButton)
    await waitFor(() => {
      expect(textbox.querySelector('pre')).toBeNull()
      expect(codeBlockButton).toHaveAttribute('aria-pressed', 'false')
      expect(onContentChange.mock.lastCall?.[1]).not.toContain('```')
      expect(onContentChange.mock.lastCall?.[1]).toContain('const answer = 42')
      expect(onContentChange.mock.lastCall?.[1]).toContain('console.log(answer)')
    })
  })

  it('inserts a horizontal rule from the toolbar and emits Markdown', async () => {
    const user = userEvent.setup()
    const onContentChange = vi.fn<(tabId: string, content: string) => void>()
    renderEditorPanel('Before the break', { onContentChange })

    await user.click(await screen.findByRole('button', { name: /horizontal rule/i }))

    const textbox = screen.getByRole('textbox', { name: /editor for draft\.md/i })
    await waitFor(() => {
      expect(textbox.querySelector('hr')).toBeInTheDocument()
      expect(onContentChange.mock.lastCall?.[1]).toContain('---')
    })
  })

  it('restores supported block formats from saved Markdown', async () => {
    renderEditorPanel('> A quote with `inline code`\n\n```\nconst answer = 42\n```\n\n---')

    const textbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    expect(textbox.querySelector('blockquote code')).toHaveTextContent('inline code')
    expect(textbox.querySelector('pre code')).toHaveTextContent('const answer = 42')
    expect(textbox.querySelector('hr')).toBeInTheDocument()
  })

  it('renders checked and unchecked GFM task items as editable checklists', async () => {
    renderEditorPanel('- [ ] Draft the introduction\n- [x] Review the outline')

    const textbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })

    await waitFor(() => {
      expect(within(textbox).getByRole('checkbox', { name: 'Draft the introduction' })).not.toBeChecked()
      expect(within(textbox).getByRole('checkbox', { name: 'Review the outline' })).toBeChecked()
    })
  })

  it('renders saved GFM tables as editable tables', async () => {
    renderEditorPanel('| Name | Status |\n| --- | --- |\n| Draft | Ready |')

    const textbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })

    await waitFor(() => {
      expect(textbox.querySelector('table')).toBeInTheDocument()
      expect(textbox.querySelector('th')).toHaveTextContent('Name')
      expect(textbox.querySelector('td')).toHaveTextContent('Draft')
    })
  })

  it('edits an existing table through its menu and emits portable GFM Markdown', async () => {
    const user = userEvent.setup()
    const onContentChange = vi.fn<(tabId: string, content: string) => void>()
    const { unmount } = renderEditorPanel('| Name | Status |\n| --- | --- |\n| Draft | Ready |', { onContentChange })

    const textbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    selectEditorText(textbox, 'Draft')
    await user.click(screen.getByRole('button', { name: /table options/i }))

    const menu = await screen.findByRole('menu', { name: /table options/i })
    const addRow = within(menu).getByRole('menuitem', { name: /add row/i })
    const addColumn = within(menu).getByRole('menuitem', { name: /add column/i })
    const toggleHeader = within(menu).getByRole('menuitemcheckbox', { name: /toggle header row/i })
    expect(addRow).toBeEnabled()
    expect(addColumn).toBeEnabled()
    expect(toggleHeader).toBeEnabled()

    await user.click(addRow)
    await user.click(addColumn)

    await waitFor(() => {
      expect(textbox.querySelectorAll('table tr')).toHaveLength(3)
      expect(textbox.querySelectorAll('table th')).toHaveLength(3)
      expect(textbox.querySelectorAll('table td')).toHaveLength(6)
    })

    await user.click(toggleHeader)
    await waitFor(() => {
      expect(textbox.querySelectorAll('table th')).toHaveLength(0)
      expect(textbox.querySelectorAll('table td')).toHaveLength(9)
    })

    await user.click(toggleHeader)
    let savedMarkdown = ''
    await waitFor(() => {
      expect(textbox.querySelectorAll('table th')).toHaveLength(3)
      expect(textbox.querySelectorAll('table td')).toHaveLength(6)
      savedMarkdown = onContentChange.mock.lastCall?.[1] ?? ''
      expect(savedMarkdown).toMatch(/^\n?\|/)
      expect(savedMarkdown).toContain('| ----- |')
      expect(savedMarkdown).not.toContain('- Name')
    })

    await user.click(within(menu).getByRole('menuitem', { name: /delete table/i }))
    await waitFor(() => expect(textbox.querySelector('table')).toBeNull())

    unmount()
    renderEditorPanel(savedMarkdown)
    await waitFor(() => {
      expect(screen.getByRole('textbox', { name: /editor for draft\.md/i }).querySelectorAll('table tr')).toHaveLength(3)
    })
  })

  it('keeps bullet, ordered, and task lists structurally distinct', async () => {
    renderEditorPanel('- Bullet item\n\n1. Ordered item\n\n- [ ] Checklist item')

    const textbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    expect(textbox.querySelector('ul:not([data-type])')).toHaveTextContent('Bullet item')
    expect(textbox.querySelector('ol')).toHaveTextContent('Ordered item')
    expect(textbox.querySelector('ul[data-type="taskList"]')).toHaveTextContent('Checklist item')
  })

  it('round-trips a toggled task state through GFM Markdown', async () => {
    const user = userEvent.setup()
    const onContentChange = vi.fn<(tabId: string, content: string) => void>()
    const { unmount } = renderEditorPanel('- [ ] Draft the introduction', { onContentChange })

    const checkbox = await screen.findByRole('checkbox', { name: 'Draft the introduction' })
    await user.click(checkbox)

    let savedMarkdown = ''
    await waitFor(() => {
      expect(checkbox).toBeChecked()
      savedMarkdown = onContentChange.mock.lastCall?.[1] ?? ''
      expect(savedMarkdown.trimEnd()).toBe('- [x] Draft the introduction')
    })

    unmount()
    renderEditorPanel(savedMarkdown)

    expect(await screen.findByRole('checkbox', { name: 'Draft the introduction' })).toBeChecked()
  })

  it('turns the current bullet list into a task list and reports its active state', async () => {
    const user = userEvent.setup()
    const onContentChange = vi.fn<(tabId: string, content: string) => void>()
    renderEditorPanel('- Draft the introduction', { onContentChange })

    const taskListButton = screen.getByRole('button', { name: /task list/i })
    expect(taskListButton).toHaveAttribute('aria-pressed', 'false')
    expect(taskListButton).toBeEnabled()
    expect(screen.getByRole('button', { name: /bullet list/i })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: /ordered list/i })).toHaveAttribute('aria-pressed', 'false')

    await user.click(taskListButton)

    await waitFor(() => {
      expect(screen.getByRole('checkbox', { name: 'Draft the introduction' })).not.toBeChecked()
      expect(taskListButton).toHaveAttribute('aria-pressed', 'true')
      expect(onContentChange.mock.lastCall?.[1].trimEnd()).toBe('- [ ] Draft the introduction')
    })
  })

  it.each([
    ['bullet', '- First item\n- Middle item\n- Last item', 'ul:not([data-type])', '- First item\n- Last item'],
    ['numbered', '1. First item\n2. Middle item\n3. Last item', 'ol', '1. First item\n2. Last item'],
    ['checkbox', '- [x] First item\n- [ ] Middle item\n- [x] Last item', 'ul[data-type="taskList"]', '- [x] First item\n- [x] Last item'],
  ])('rejoins the surrounding %s list after deleting a lifted middle item', async (_kind, content, listSelector, expected) => {
    const user = userEvent.setup()
    const onContentChange = vi.fn<(tabId: string, content: string) => void>()
    renderEditorPanel(content, { onContentChange })

    const textbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    selectEditorText(textbox, 'Middle item')
    window.getSelection()?.collapseToStart()
    await user.keyboard('{Backspace}')
    selectEditorText(textbox, 'Middle item')
    await user.keyboard('{Backspace}')
    await user.keyboard('{Backspace}')
    expect(textbox.querySelectorAll(listSelector)).toHaveLength(1)
    expect(getLastContentChange(onContentChange).content?.trimEnd()).toBe(expected)
  })

  it.each([
    ['Bullet list', 'ul:not([data-type])'],
    ['Ordered list', 'ol'],
  ])('turns the current task list into a %s', async (buttonName, listSelector) => {
    const user = userEvent.setup()
    const onContentChange = vi.fn<(tabId: string, content: string) => void>()
    renderEditorPanel('- [ ] Draft the introduction', { onContentChange })

    await user.click(screen.getByRole('button', { name: buttonName }))

    await waitFor(() => {
      const textbox = screen.getByRole('textbox', { name: /editor for draft\.md/i })
      expect(textbox.querySelector(listSelector)).toHaveTextContent('Draft the introduction')
      expect(textbox.querySelector('ul[data-type="taskList"]')).toBeNull()
      expect(onContentChange.mock.lastCall?.[1].trimEnd()).toBe(
        buttonName === 'Bullet list' ? '- Draft the introduction' : '1. Draft the introduction',
      )
    })
  })

  it.each([
    ['bullet to task', '- First item\n- Second item', 'Task list', '- [ ] First item\n- [ ] Second item'],
    ['task to bullet', '- [x] First item\n- [ ] Second item', 'Bullet list', '- First item\n- Second item'],
    ['task to numbered', '- [x] First item\n- [ ] Second item', 'Ordered list', '1. First item\n2. Second item'],
  ])('converts every item when switching a %s list', async (_kind, content, buttonName, expected) => {
    const user = userEvent.setup()
    const onContentChange = vi.fn<(tabId: string, content: string) => void>()
    renderEditorPanel(content, { onContentChange })
    const textbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    selectEditorText(textbox, 'First item')
    await user.click(screen.getByRole('button', { name: buttonName }))
    expect(getLastContentChange(onContentChange).content?.trimEnd()).toBe(expected)
  })

  it('disables list hierarchy actions outside a list', async () => {
    renderEditorPanel('A regular paragraph')

    const indentButton = await screen.findByRole('button', { name: /indent list item/i })
    const outdentButton = screen.getByRole('button', { name: /outdent list item/i })

    expect(indentButton).toHaveAttribute('data-tooltip', 'Indent List Item')
    expect(outdentButton).toHaveAttribute('data-tooltip', 'Outdent List Item')
    expect(indentButton).toBeDisabled()
    expect(outdentButton).toBeDisabled()
  })

  it('disables indentation for the first list item without a preceding sibling', async () => {
    renderEditorPanel('- First item\n- Second item')

    const textbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    selectEditorText(textbox, 'First item')

    expect(screen.getByRole('button', { name: /indent list item/i })).toBeDisabled()
  })

  it('restores nested Markdown created by the toolbar after reload', async () => {
    const user = userEvent.setup()
    const onContentChange = vi.fn<(tabId: string, content: string) => void>()
    const { unmount } = renderEditorPanel('- First item\n- Second item', { onContentChange })

    const textbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    selectEditorText(textbox, 'Second item')
    await user.click(screen.getByRole('button', { name: /indent list item/i }))

    let savedMarkdown = ''
    await waitFor(() => {
      savedMarkdown = onContentChange.mock.lastCall?.[1] ?? ''
      expect(savedMarkdown.trimEnd()).toBe('- First item\n  - Second item')
    })

    unmount()
    renderEditorPanel(savedMarkdown)

    const reloadedTextbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    expect(reloadedTextbox.querySelector('ul > li > ul > li')).toHaveTextContent('Second item')
  })

  it('does not clear the initial document when undo is pressed before any edit', async () => {
    const user = userEvent.setup()
    renderEditorPanel('Hello world')

    const textbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    const undoButton = screen.getByRole('button', { name: /undo/i })

    await user.click(undoButton)

    expect(textbox).toHaveTextContent('Hello world')
  })

  it('shows saved status instead of a manual save button', async () => {
    renderEditorPanel('Saved draft')

    expect(await screen.findByRole('status')).toHaveTextContent('Saved')
    expect(screen.queryByRole('button', { name: /^save$/i })).not.toBeInTheDocument()
  })

  it('offers retry only after a save failure', async () => {
    const user = userEvent.setup()
    const onSaveTab = vi.fn()
    renderEditorPanel('Unsaved draft', { saveStatus: 'error', onSaveTab })

    expect(await screen.findByRole('status')).toHaveTextContent('Could not save')
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    expect(onSaveTab).toHaveBeenCalledWith('tab-1')
  })

  it('explains paused auto-save and offers an explicit save', async () => {
    const user = userEvent.setup()
    const onSaveTab = vi.fn()
    renderEditorPanel('Unsaved draft', { saveStatus: 'paused', onSaveTab })

    expect(await screen.findByRole('status')).toHaveTextContent('Auto-save paused')
    await user.click(screen.getByRole('button', { name: /save \(may overwrite external changes\)/i }))
    expect(onSaveTab).toHaveBeenCalledWith('tab-1')
  })

  it('opens a link popover and applies a link to the current selection', async () => {
    const user = userEvent.setup()
    renderEditorPanel('Hello world')

    const textbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    selectEditorText(textbox, 'Hello')

    await user.click(screen.getByRole('button', { name: /^link$/i }))

    const popover = await screen.findByRole('dialog', { name: /edit link/i })
    await user.type(within(popover).getByLabelText(/url/i), 'https://example.com')
    await user.click(within(popover).getByRole('button', { name: /^ok$/i }))

    await waitFor(() => {
      expect(textbox.querySelector('a[href="https://example.com"]')).toHaveTextContent('Hello')
    })
    expect(screen.getByRole('button', { name: /^link$/i })).toHaveAttribute('aria-pressed', 'true')
  })

  it('opens editor links on ctrl-click', async () => {
    const user = userEvent.setup()
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null)
    renderEditorPanel('Hello world')

    const textbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    selectEditorText(textbox, 'Hello')

    await user.click(screen.getByRole('button', { name: /^link$/i }))

    const popover = await screen.findByRole('dialog', { name: /edit link/i })
    await user.type(within(popover).getByLabelText(/url/i), 'https://example.com')
    await user.click(within(popover).getByRole('button', { name: /^ok$/i }))

    const link = await waitFor(() => {
      const anchor = textbox.querySelector<HTMLAnchorElement>('a[href="https://example.com"]')
      expect(anchor).not.toBeNull()
      return anchor as HTMLAnchorElement
    })

    fireEvent.click(link, { ctrlKey: true, button: 0 })

    expect(openSpy).toHaveBeenCalledWith('https://example.com/', '_blank', 'noopener,noreferrer')
    openSpy.mockRestore()
  })

  it('opens supported internal deeplinks in the same tab from the editor', async () => {
    const user = userEvent.setup()
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null)
    renderEditorPanel('Hello world')

    const textbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    selectEditorText(textbox, 'Hello')

    await user.click(screen.getByRole('button', { name: /^link$/i }))

    const popover = await screen.findByRole('dialog', { name: /edit link/i })
    await user.type(within(popover).getByLabelText(/url/i), '#/open/settings')
    await user.click(within(popover).getByRole('button', { name: /^ok$/i }))

    const link = await waitFor(() => {
      const anchor = textbox.querySelector<HTMLAnchorElement>('a[href="#/open/settings"]')
      expect(anchor).not.toBeNull()
      return anchor as HTMLAnchorElement
    })

    fireEvent.click(link, { button: 0 })

    expect(window.location.hash).toBe('#/open/settings')
    expect(openSpy).not.toHaveBeenCalled()
    openSpy.mockRestore()
  })

  it('keeps normal clicks on editor links inside the editor', async () => {
    const user = userEvent.setup()
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null)
    renderEditorPanel('Hello world')

    const textbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    selectEditorText(textbox, 'Hello')

    await user.click(screen.getByRole('button', { name: /^link$/i }))

    const popover = await screen.findByRole('dialog', { name: /edit link/i })
    await user.type(within(popover).getByLabelText(/url/i), 'https://example.com')
    await user.click(within(popover).getByRole('button', { name: /^ok$/i }))

    const link = await waitFor(() => {
      const anchor = textbox.querySelector<HTMLAnchorElement>('a[href="https://example.com"]')
      expect(anchor).not.toBeNull()
      return anchor as HTMLAnchorElement
    })

    fireEvent.click(link, { button: 0 })

    expect(openSpy).not.toHaveBeenCalled()
    openSpy.mockRestore()
  })

  it('keeps markdown formatting when editor content is reloaded without adding undo history', async () => {
    const { rerender } = render(
      <EditorPanel
        openTabs={[createOpenTab('Plain text')]}
        activeTabId="tab-1"
        panelSize={50}
        closeConfirmTab={null}
        onCloseTab={() => undefined}
        onCancelCloseTab={() => undefined}
        onDiscardAndCloseTab={() => undefined}
        onSaveTab={() => undefined}
        onSaveAndCloseTab={() => undefined}
        onSelectTab={() => undefined}
        onContentChange={() => undefined}
      />,
    )

    rerender(
      <EditorPanel
        openTabs={[createOpenTab('# Heading\n\n- Bullet item')]}
        activeTabId="tab-1"
        panelSize={50}
        closeConfirmTab={null}
        onCloseTab={() => undefined}
        onCancelCloseTab={() => undefined}
        onDiscardAndCloseTab={() => undefined}
        onSaveTab={() => undefined}
        onSaveAndCloseTab={() => undefined}
        onSelectTab={() => undefined}
        onContentChange={() => undefined}
      />,
    )

    const textbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })

    await waitFor(() => {
      expect(textbox.querySelector('h1')).toHaveTextContent('Heading')
      expect(textbox.querySelector('ul li')).toHaveTextContent('Bullet item')
      expect(textbox).not.toHaveTextContent('# Heading')
    })
  })

  it('round-trips nested lists with a trailing non-breaking space before the next item', async () => {
    const onContentChange = vi.fn()
    const { unmount } = renderEditorPanel('- *Parent* text\n  - Child\n    - *AskBack* tool\u00a0\n- Next\u00a0\n', onContentChange)
    const textbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    expect(textbox.querySelector('li > p > em')).toHaveTextContent('Parent')
    expect(textbox.querySelector('li li li em')).toHaveTextContent('AskBack')
    textbox.focus()
    await userEvent.keyboard('X')
    const markdown = onContentChange.mock.lastCall?.[1]
    expect(markdown).toContain('*AskBack* tool\n- Next')
    unmount()

    renderEditorPanel(markdown)
    const reopened = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    expect(reopened.querySelector('li li li em')).toHaveTextContent('AskBack')
    expect(reopened.querySelectorAll(':scope > ul > li')).toHaveLength(2)
  })

  it('removes the list marker with Backspace at the start of a heading and keeps its level', async () => {
    renderEditorPanel('- ## weitere')

    const textbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })

    const heading = textbox.querySelector('ul > li > h2')!
    expect(heading).toHaveTextContent('weitere')
    textbox.focus()
    window.getSelection()?.collapse(heading.firstChild, 0)
    document.dispatchEvent(new Event('selectionchange'))
    fireEvent.keyDown(textbox, { key: 'Backspace', keyCode: 8 })

    expect(textbox.querySelector('ul')).toBeNull()
    expect(textbox.querySelector(':scope > h2')).toHaveTextContent('weitere')
  })

  it('restores nested list structure when markdown content is reloaded', async () => {
    const { rerender } = render(
      <EditorPanel
        openTabs={[createOpenTab('Plain text')]}
        activeTabId="tab-1"
        panelSize={50}
        closeConfirmTab={null}
        onCloseTab={() => undefined}
        onCancelCloseTab={() => undefined}
        onDiscardAndCloseTab={() => undefined}
        onSaveTab={() => undefined}
        onSaveAndCloseTab={() => undefined}
        onSelectTab={() => undefined}
        onContentChange={() => undefined}
      />,
    )

    rerender(
      <EditorPanel
        openTabs={[createOpenTab('- First item\n  - Nested child')]}
        activeTabId="tab-1"
        panelSize={50}
        closeConfirmTab={null}
        onCloseTab={() => undefined}
        onCancelCloseTab={() => undefined}
        onDiscardAndCloseTab={() => undefined}
        onSaveTab={() => undefined}
        onSaveAndCloseTab={() => undefined}
        onSelectTab={() => undefined}
        onContentChange={() => undefined}
      />,
    )

    const textbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })

    await waitFor(() => {
      expect(textbox.querySelector('ul > li > ul > li')).toHaveTextContent('Nested child')
    })
  })
})

describe('EditorPanel tab state', () => {
  beforeEach(() => {
    cleanup()
    suggestionStore.reset()
  })

  afterEach(() => {
    cleanup()
    suggestionStore.reset()
    localStorage.removeItem('ai-writing-ide:editor-split')
    vi.restoreAllMocks()
  })

  it('keeps the current selection visible in a passive state after editor blur', async () => {
    const user = userEvent.setup()
    const { container } = renderEditorPanelWithChatTarget('Hello world')

    const textbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    selectEditorText(textbox, 'Hello')

    await user.click(screen.getByRole('button', { name: 'Chat panel' }))

    await waitFor(() => {
      expect(container.querySelector('.editor-passive-selection')).toHaveTextContent('Hello')
    })

    fireEvent.focus(textbox)

    await waitFor(() => {
      expect(container.querySelector('.editor-passive-selection')).toBeNull()
    })
  })

  it('does not render a passive highlight when no editor selection exists', async () => {
    const user = userEvent.setup()
    const { container } = renderEditorPanelWithChatTarget('Hello world')

    const textbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    textbox.focus()

    await user.click(screen.getByRole('button', { name: 'Chat panel' }))

    await waitFor(() => {
      expect(container.querySelector('.editor-passive-selection')).toBeNull()
    })
  })

  it('shows the dirty indicator on tabs with unsaved changes', () => {
    renderEditorPanelWithDirtyTab()

    const tab = screen.getByRole('tab', { name: 'draft.md' }).closest('.editor-tab')
    expect(tab?.querySelector('.tab-dirty')).toBeInTheDocument()
  })

  it('shows the full tab name through the shared tooltip only when its label is truncated', () => {
    renderEditorPanel('Hello world')

    const tab = screen.getByRole('tab', { name: 'draft.md' })
    const label = tab.querySelector('.tab-label')
    expect(label).toBeInTheDocument()

    Object.defineProperty(label, 'clientWidth', { configurable: true, value: 80 })
    Object.defineProperty(label, 'scrollWidth', { configurable: true, value: 160 })
    fireEvent.resize(window)

    expect(tab).toHaveAttribute('data-tooltip', 'draft.md')

    Object.defineProperty(label, 'scrollWidth', { configurable: true, value: 80 })
    fireEvent.resize(window)

    expect(tab).not.toHaveAttribute('data-tooltip')
    expect(screen.getByRole('button', { name: 'Close draft.md' })).not.toHaveAttribute('data-tooltip')
  })

  it('limits long tab labels to 20 characters and retains the full name in the tooltip', () => {
    const longName = 'Hautala und Ahlqvist - 2024.md'

    render(
      <EditorPanel
        openTabs={[{ ...createOpenTab('Draft'), name: longName }]}
        activeTabId="tab-1"
        panelSize={50}
        closeConfirmTab={null}
        onCloseTab={() => undefined}
        onCancelCloseTab={() => undefined}
        onDiscardAndCloseTab={() => undefined}
        onSaveTab={() => undefined}
        onSaveAndCloseTab={() => undefined}
        onSelectTab={() => undefined}
        onContentChange={() => undefined}
      />,
    )

    const tab = screen.getByRole('tab', { name: 'Hautala und Ahlqvist...' })
    expect(tab).toHaveTextContent('Hautala und Ahlqvist...')
    expect(tab).toHaveAttribute('data-tooltip', longName)
  })

  it('renders the compact tab chrome without an editor heading and preserves tab mode state', () => {
    render(
      <EditorPanel
        openTabs={[
          createOpenTab('Pinned draft'),
          {
            ...createSecondOpenTab('Preview note'),
            isPinned: false,
          },
        ]}
        activeTabId="tab-2"
        panelSize={50}
        closeConfirmTab={null}
        onCloseTab={() => undefined}
        onCancelCloseTab={() => undefined}
        onDiscardAndCloseTab={() => undefined}
        onSaveTab={() => undefined}
        onSaveAndCloseTab={() => undefined}
        onSelectTab={() => undefined}
        onContentChange={() => undefined}
      />,
    )

    expect(screen.queryByRole('heading', { name: 'Editor' })).not.toBeInTheDocument()
    expect(screen.getByRole('tablist', { name: 'Open tabs' })).toBeInTheDocument()

    const lockedTab = screen.getByRole('tab', { name: 'draft.md' }).closest('.editor-tab')
    const previewTab = screen.getByRole('tab', { name: 'notes.md' }).closest('.editor-tab')

    expect(lockedTab).toHaveClass('is-locked')
    expect(lockedTab).toHaveAttribute('data-tab-state', 'locked')
    expect(previewTab).toHaveClass('is-preview', 'is-active')
    expect(previewTab).toHaveAttribute('data-tab-state', 'preview')
  })

  it('locks a preview tab on double-click', () => {
    const onLockTab = vi.fn()

    render(
      <EditorPanel
        openTabs={[createOpenTab('Pinned draft'), { ...createSecondOpenTab('Preview note'), isPinned: false }]}
        activeTabId="tab-2"
        panelSize={50}
        closeConfirmTab={null}
        onCloseTab={() => undefined}
        onCancelCloseTab={() => undefined}
        onDiscardAndCloseTab={() => undefined}
        onSaveTab={() => undefined}
        onSaveAndCloseTab={() => undefined}
        onSelectTab={() => undefined}
        onLockTab={onLockTab}
        onContentChange={() => undefined}
      />,
    )

    fireEvent.doubleClick(screen.getByRole('tab', { name: 'notes.md' }))
    fireEvent.doubleClick(screen.getByRole('tab', { name: 'draft.md' }))

    expect(onLockTab).toHaveBeenCalledExactlyOnceWith('tab-2')
  })

  it('keeps the document toolbar in its group when Chat opens and receives focus', async () => {
    const tabs = [createOpenTab('First document'), createSecondOpenTab('Second document')]
    const renderPanel = (chatOpen: boolean) => (
      <EditorPanel
        openTabs={tabs}
        activeTabId={chatOpen ? chatTab.id : 'tab-2'}
        chatView={chatOpen ? <div>Chat view</div> : null}
        panelSize={50}
        onCloseTab={() => undefined}
        onSelectTab={() => undefined}
        onContentChange={() => undefined}
      />
    )
    const { rerender } = render(renderPanel(false))
    expect(screen.getByText('Second document')).toBeVisible()
    const toolbar = await screen.findByRole('toolbar', { name: 'Editor formatting toolbar' })

    rerender(renderPanel(true))

    expect(screen.getByRole('toolbar', { name: 'Editor formatting toolbar' })).toBe(toolbar)
    expect(toolbar.closest('.editor-view-slot')).toHaveStyle({ width: 'calc((100% - var(--panel-handle-width)) * 0.5)' })
    expect(screen.getByRole('tablist', { name: 'Right group tabs' })).toHaveTextContent('Chat')

    rerender(renderPanel(false))
    expect(screen.getByRole('toolbar', { name: 'Editor formatting toolbar' })).toBe(toolbar)
    expect(toolbar.closest('.editor-view-slot')).not.toHaveStyle({ width: 'calc((100% - var(--panel-handle-width)) * 0.5)' })
  })

  it('opens the Prompt Builder beside a document and focuses a new action from the bubble menu', async () => {
    const user = userEvent.setup()
    const openBuilder = vi.fn()
    const document = createOpenTab('First document')
    const builder = { id: 'writingi:prompt-builder', name: 'Prompt Builder', content: '', kind: 'prompt-builder' as const, isDirty: false, isPinned: true }
    const renderPanel = (open: boolean) => <EditorPanel
      openTabs={open ? [document, builder] : [document]}
      activeTabId={open ? builder.id : document.id}
      isAiFeaturesEnabled
      onAddSelectionToChat={vi.fn()}
      onOpenPromptBuilder={openBuilder}
      panelSize={50}
      onCloseTab={() => undefined}
      onSelectTab={() => undefined}
      onContentChange={() => undefined}
    />
    const { rerender } = render(renderPanel(false))
    selectEditorText(await screen.findByRole('textbox', { name: /editor for draft\.md/i }), 'First')
    fireEvent(window.document, new Event('selectionchange'))
    const chat = await screen.findByRole('button', { name: 'Add to chat' })
    expect(chat.nextElementSibling).toHaveAccessibleName('Add action')
    await user.click(chat.nextElementSibling!)
    expect(openBuilder).toHaveBeenCalledOnce()
    rerender(renderPanel(true))
    expect(screen.getByRole('textbox', { name: 'Action name' })).toHaveFocus()
    expect(screen.getByRole('tablist', { name: 'Left group tabs' })).toHaveTextContent('draft.md')
    expect(screen.getByRole('tablist', { name: 'Right group tabs' })).toHaveTextContent('Prompt Builder')
  })

  it('reorders tabs by dragging and restores their order offline', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    const fetch = vi.spyOn(globalThis, 'fetch')
    const panel = <EditorPanel
      openTabs={[createOpenTab('First document'), createSecondOpenTab('Second document')]}
      activeTabId="tab-1" panelSize={50} persistSplitLayout
      onCloseTab={() => undefined} onSelectTab={() => undefined} onContentChange={() => undefined} />
    const view = render(panel)
    const strip = screen.getByRole('tablist', { name: 'Open tabs' })
    fireEvent.dragStart(screen.getByRole('tab', { name: 'draft.md' }), { dataTransfer: {} })
    fireEvent.dragOver(strip)
    expect(screen.getByRole('tab', { name: 'notes.md' }).closest('.editor-tab')).toHaveClass('is-drop-after')
    fireEvent.drop(strip)
    expect(within(strip).getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['notes.md', 'draft.md'])
    fireEvent.dragStart(screen.getByRole('tab', { name: 'notes.md' }), { dataTransfer: {} })
    fireEvent.drop(strip)
    fireEvent.dragStart(screen.getByRole('tab', { name: 'notes.md' }), { dataTransfer: {} })
    fireEvent.dragOver(screen.getByRole('tab', { name: 'draft.md' }), { clientX: 0 })
    expect(screen.getByRole('tab', { name: 'draft.md' }).closest('.editor-tab')).toHaveClass('is-drop-before')
    fireEvent.drop(screen.getByRole('tab', { name: 'draft.md' }), { clientX: 0 })
    expect(within(screen.getByRole('tablist', { name: 'Open tabs' })).getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['notes.md', 'draft.md'])
    view.unmount()
    render(panel)
    expect(within(screen.getByRole('tablist', { name: 'Open tabs' })).getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['notes.md', 'draft.md'])
    expect(fetch).not.toHaveBeenCalled()
  })

  it('drops a document at a specific position in the Chat group', () => {
    const panel = <EditorPanel
      openTabs={[createOpenTab('First document'), createSecondOpenTab('Second document')]}
      activeTabId="tab-1" chatView={<div>Chat view</div>} panelSize={50} persistSplitLayout
      onCloseTab={() => undefined} onSelectTab={() => undefined} onContentChange={() => undefined} />
    const view = render(panel)
    fireEvent.dragStart(screen.getByRole('tab', { name: 'notes.md' }), { dataTransfer: {} })
    fireEvent.dragOver(screen.getByRole('tab', { name: 'Chat' }), { clientX: 0 })
    fireEvent.drop(screen.getByRole('tab', { name: 'Chat' }), { clientX: 0 })
    expect(within(screen.getByRole('tablist', { name: 'Right group tabs' })).getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['notes.md', 'Chat'])
    expect(screen.getByRole('tab', { name: 'notes.md' })).toHaveFocus()
    view.unmount()
    render(panel)
    expect(within(screen.getByRole('tablist', { name: 'Right group tabs' })).getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['notes.md', 'Chat'])
  })

  it('moves a tab left from its keyboard menu and retains focus', async () => {
    const user = userEvent.setup()
    render(<EditorPanel
      openTabs={[createOpenTab('First document'), createSecondOpenTab('Second document')]}
      activeTabId="tab-1" panelSize={50}
      onCloseTab={() => undefined} onSelectTab={() => undefined} onContentChange={() => undefined} />)
    fireEvent.keyDown(screen.getByRole('tab', { name: 'notes.md' }), { key: 'F10', shiftKey: true })
    await user.click(screen.getByRole('menuitem', { name: 'Move left' }))
    expect(within(screen.getByRole('tablist', { name: 'Open tabs' })).getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['notes.md', 'draft.md'])
    expect(screen.getByRole('tab', { name: 'notes.md' })).toHaveFocus()
    fireEvent.keyDown(screen.getByRole('tab', { name: 'notes.md' }), { key: 'F10', shiftKey: true })
    expect(screen.queryByRole('menuitem', { name: 'Move left' })).not.toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Move right' })).toBeVisible()
  })

  it('splits two documents using the keyboard tab menu and keeps both visible', async () => {
    const user = userEvent.setup()
    render(
      <EditorPanel
        openTabs={[createOpenTab('First document'), createSecondOpenTab('Second document')]}
        activeTabId="tab-1"
        panelSize={50}
        onCloseTab={() => undefined}
        onSelectTab={() => undefined}
        onContentChange={() => undefined}
      />,
    )

    fireEvent.keyDown(screen.getByRole('tab', { name: 'notes.md' }), { key: 'F10', shiftKey: true })
    await user.click(screen.getByRole('menuitem', { name: 'Move to new group' }))

    expect(screen.getAllByRole('tablist')).toHaveLength(2)
    expect(screen.getAllByRole('toolbar', { name: 'Editor formatting toolbar' })).toHaveLength(2)
    expect(screen.getByText('First document')).toBeVisible()
    expect(screen.getByText('Second document')).toBeVisible()
    expect(screen.getByRole('tab', { name: 'notes.md' })).toHaveFocus()
    expect(screen.getByRole('separator', { name: 'Resize document groups' })).toHaveAttribute('tabindex', '0')

    await user.keyboard('{Shift>}{F10}{/Shift}')
    await user.click(screen.getByRole('menuitem', { name: 'Move to other group' }))
    expect(screen.getAllByRole('tablist')).toHaveLength(1)
    expect(screen.getByRole('tab', { name: 'notes.md' })).toHaveFocus()
  })

  it('restores an edge split offline and focuses the moved tab when its group empties', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    const fetch = vi.spyOn(globalThis, 'fetch')
    const panel = (
      <EditorPanel
        openTabs={[createOpenTab('First document'), createSecondOpenTab('Second document')]}
        activeTabId="tab-1"
        panelSize={50}
        persistSplitLayout
        onCloseTab={() => undefined}
        onSelectTab={() => undefined}
        onContentChange={() => undefined}
      />
    )
    const view = render(panel)
    const tab = screen.getByRole('tab', { name: 'notes.md' })
    fireEvent.dragStart(tab, { dataTransfer: {} })
    expect(screen.getByText('Split right')).toBeVisible()
    expect(screen.queryByText('Split left')).toBeNull()
    fireEvent.dragEnd(tab)
    expect(screen.queryByText('Split left')).toBeNull()
    expect(screen.getAllByRole('tablist')).toHaveLength(1)

    fireEvent.dragStart(tab, { dataTransfer: {} })
    fireEvent.drop(screen.getByText('Split right'))
    view.unmount()
    render(panel)
    const left = screen.getByRole('tablist', { name: 'Left group tabs' })
    expect(within(screen.getByRole('tablist', { name: 'Right group tabs' })).getByRole('tab', { name: 'notes.md' })).toBeVisible()
    expect(screen.getByText('First document')).toBeVisible()
    expect(screen.getByText('Second document')).toBeVisible()
    const notes = screen.getByRole('tab', { name: 'notes.md' })
    fireEvent.dragStart(notes, { dataTransfer: {} })
    expect(screen.queryByText('Split right')).toBeNull()
    fireEvent.drop(screen.getByRole('tablist', { name: 'Right group tabs' }))
    fireEvent.dragEnd(notes)
    expect(screen.getAllByRole('tablist')).toHaveLength(2)
    fireEvent.dragStart(notes, { dataTransfer: {} })
    fireEvent.drop(left)
    expect(screen.getAllByRole('tablist')).toHaveLength(1)
    expect(screen.getByRole('tab', { name: 'notes.md' })).toHaveFocus()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('restores the real workspace split after switching out of the sample workspace', async () => {
    const user = userEvent.setup()
    const realTabs = [createOpenTab('First document'), createSecondOpenTab('Second document')]
    const sampleTabs = [{ ...createOpenTab('Sample document'), id: 'sample-document' }]
    const panel = (tabs: OpenTab[], real: boolean) => <EditorPanel
      openTabs={tabs} activeTabId={tabs[0]?.id ?? null} panelSize={50}
      persistSplitLayout={real} onCloseTab={() => undefined} onSelectTab={() => undefined} onContentChange={() => undefined} />
    const view = render(panel(realTabs, true))
    fireEvent.contextMenu(screen.getByRole('tab', { name: 'notes.md' }))
    await user.click(screen.getByRole('menuitem', { name: 'Move to new group' }))
    view.rerender(panel(sampleTabs, false))
    expect(screen.getAllByRole('tablist')).toHaveLength(1)
    view.rerender(panel(realTabs, true))
    expect(screen.getAllByRole('tablist')).toHaveLength(2)
    expect(screen.getByText('First document')).toBeVisible()
    expect(screen.getByText('Second document')).toBeVisible()
    localStorage.removeItem('ai-writing-ide:editor-split')
  })

  it('restores group membership when old document references resolve to new identities', () => {
    localStorage.setItem('ai-writing-ide:editor-split', JSON.stringify({
      rightTabIds: ['old-right'], leftActiveTabId: 'old-left', rightActiveTabId: 'old-right', leftWidth: 50,
    }))
    const tabs = [{ ...createOpenTab('First document'), id: 'new-left' }, { ...createSecondOpenTab('Second document'), id: 'new-right' }]
    const panel = (pending: boolean, ids?: Record<string, string>) => <EditorPanel
      openTabs={pending ? [] : tabs} activeTabId={pending ? null : 'new-left'} panelSize={50}
      persistSplitLayout isInitialWorkspaceRestorePending={pending} restoredDocumentIds={ids}
      onCloseTab={() => undefined} onSelectTab={() => undefined} onContentChange={() => undefined} />
    const view = render(panel(true))
    view.rerender(panel(false, { 'old-left': 'new-left', 'old-right': 'new-right' }))
    expect(screen.getAllByRole('tablist')).toHaveLength(2)
    expect(screen.getByText('First document')).toBeVisible()
    expect(screen.getByText('Second document')).toBeVisible()
    localStorage.removeItem('ai-writing-ide:editor-split')
  })

  it('restores tab order when document references resolve to new identities', () => {
    localStorage.setItem('ai-writing-ide:editor-split', JSON.stringify({
      tabOrder: ['old-second', 'old-first'], rightTabIds: [], leftWidth: 50,
    }))
    const tabs = [{ ...createOpenTab('First document'), id: 'new-first' }, { ...createSecondOpenTab('Second document'), id: 'new-second' }]
    const panel = (pending: boolean) => <EditorPanel
      openTabs={pending ? [] : tabs} activeTabId={pending ? null : 'new-first'} panelSize={50}
      persistSplitLayout isInitialWorkspaceRestorePending={pending}
      restoredDocumentIds={pending ? undefined : { 'old-first': 'new-first', 'old-second': 'new-second' }}
      onCloseTab={() => undefined} onSelectTab={() => undefined} onContentChange={() => undefined} />
    const view = render(panel(true))
    view.rerender(panel(false))
    expect(within(screen.getByRole('tablist', { name: 'Open tabs' })).getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['notes.md', 'draft.md'])
  })

  it('opens a closed and reopened document in the remaining left group', async () => {
    const user = userEvent.setup()
    const first = createOpenTab('First document')
    const second = createSecondOpenTab('Second document')
    const renderPanel = (tabs: OpenTab[]) => (
      <EditorPanel openTabs={tabs} activeTabId="tab-1" panelSize={50}
        onCloseTab={() => undefined} onSelectTab={() => undefined} onContentChange={() => undefined} />
    )
    const view = render(renderPanel([first, second]))
    fireEvent.contextMenu(screen.getByRole('tab', { name: 'notes.md' }))
    await user.click(screen.getByRole('menuitem', { name: 'Move to new group' }))
    view.rerender(renderPanel([first]))
    view.rerender(renderPanel([first, second]))
    expect(screen.getAllByRole('tablist')).toHaveLength(1)
    expect(within(screen.getByRole('tablist', { name: 'Open tabs' })).getByRole('tab', { name: 'notes.md' })).toBeVisible()
  })

  it('moves focus to a remaining tab when closing the last tab in a group', async () => {
    const user = userEvent.setup()
    function Workspace() {
      const [tabs, setTabs] = useState([createOpenTab('First document'), createSecondOpenTab('Second document')])
      const [active, setActive] = useState('tab-1')
      return <EditorPanel openTabs={tabs} activeTabId={active} panelSize={50}
        onCloseTab={(id) => { setTabs((current) => current.filter((tab) => tab.id !== id)); setActive('tab-1') }}
        onSelectTab={setActive} onContentChange={() => undefined} />
    }
    render(<Workspace />)
    fireEvent.contextMenu(screen.getByRole('tab', { name: 'notes.md' }))
    await user.click(screen.getByRole('menuitem', { name: 'Move to new group' }))
    await user.click(screen.getByRole('button', { name: 'Close notes.md' }))
    expect(screen.getAllByRole('tablist')).toHaveLength(1)
    expect(screen.getByRole('tab', { name: 'draft.md' })).toHaveFocus()
  })

  it('retains the edited document view when its tab moves between groups', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    function Workspace() {
      const [tabs, setTabs] = useState([createOpenTab('First document'), createSecondOpenTab('Second document')])
      const [active, setActive] = useState('tab-1')
      return <EditorPanel openTabs={tabs} activeTabId={active} panelSize={50}
        onCloseTab={() => undefined} onSelectTab={(id) => { onSelect(id); setActive(id) }}
        onContentChange={(id, content) => setTabs((current) => current.map((tab) => tab.id === id ? { ...tab, content, isDirty: true } : tab))} />
    }
    render(<Workspace />)
    const editor = screen.getByRole('textbox', { name: /editor for draft\.md/i })
    await user.click(editor)
    await user.type(editor, ' changed')
    expect(screen.getByRole('tab', { name: 'draft.md' }).closest('.editor-tab')).toHaveTextContent('draft.md')
    fireEvent.contextMenu(screen.getByRole('tab', { name: 'draft.md' }))
    await user.click(screen.getByRole('menuitem', { name: 'Move to new group' }))
    expect(screen.getByRole('textbox', { name: /editor for draft\.md/i })).toBe(editor)
    expect(editor).toHaveTextContent('changed')
    fireEvent.pointerDown(screen.getByRole('textbox', { name: /editor for notes\.md/i }))
    expect(onSelect).toHaveBeenLastCalledWith('tab-2')
  })

  it('opens a tab context menu without hiding the active document', () => {
    const onSelectTab = vi.fn()

    render(
      <EditorPanel
        openTabs={[
          createOpenTab('Pinned draft'),
          createSecondOpenTab('Preview note'),
        ]}
        activeTabId="tab-1"
        panelSize={50}
        closeConfirmState={null}
        onCloseTab={() => undefined}
        onCloseOtherTabs={() => undefined}
        onCloseAllTabs={() => undefined}
        onCancelCloseTabs={() => undefined}
        onDiscardAndCloseTabs={() => undefined}
        onSaveTab={() => undefined}
        onSaveAndCloseTabs={() => undefined}
        onSelectTab={onSelectTab}
        onContentChange={() => undefined}
      />,
    )

    fireEvent.contextMenu(screen.getByRole('tab', { name: 'notes.md' }), {
      clientX: 48,
      clientY: 72,
    })

    expect(onSelectTab).not.toHaveBeenCalled()
    expect(screen.getByRole('menu', { name: 'Editor tab actions' })).toHaveStyle({
      left: '48px',
      top: '72px',
    })
    expect(screen.getByRole('menuitem', { name: 'Close' })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Close Others' })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Close All' })).toBeInTheDocument()
  })

  it.each([
    { key: 'F10', shiftKey: true, label: 'Shift+F10' },
    { key: 'ContextMenu', shiftKey: false, label: 'ContextMenu' },
  ])('opens a focused editor tab context menu with $label', ({ key, shiftKey }) => {
    const onSelectTab = vi.fn()

    render(
      <EditorPanel
        openTabs={[createOpenTab('Pinned draft'), createSecondOpenTab('Preview note')]}
        activeTabId="tab-1"
        panelSize={50}
        closeConfirmState={null}
        onCloseTab={() => undefined}
        onCloseOtherTabs={() => undefined}
        onCloseAllTabs={() => undefined}
        onCancelCloseTabs={() => undefined}
        onDiscardAndCloseTabs={() => undefined}
        onSaveTab={() => undefined}
        onSaveAndCloseTabs={() => undefined}
        onSelectTab={onSelectTab}
        onContentChange={() => undefined}
      />,
    )

    const tab = screen.getByRole('tab', { name: 'notes.md' })
    vi.spyOn(tab, 'getBoundingClientRect').mockReturnValue({ left: 96, bottom: 44 } as DOMRect)
    tab.focus()
    fireEvent.keyDown(tab, { key, shiftKey })

    const menu = screen.getByRole('menu', { name: 'Editor tab actions' })
    expect(menu).toHaveStyle({ left: '96px', top: '44px' })
    expect(screen.getByRole('menuitem', { name: 'Close' })).toHaveFocus()
    expect(onSelectTab).not.toHaveBeenCalled()

    fireEvent.keyDown(menu, { key: 'Escape' })
    expect(screen.queryByRole('menu', { name: 'Editor tab actions' })).not.toBeInTheDocument()
    expect(tab).toHaveFocus()
  })

  it('routes tab context menu actions through the existing callbacks', async () => {
    const user = userEvent.setup()
    const onCloseTab = vi.fn()
    const onCloseOtherTabs = vi.fn()
    const onCloseAllTabs = vi.fn()

    render(
      <EditorPanel
        openTabs={[
          createOpenTab('Pinned draft'),
          createSecondOpenTab('Preview note'),
        ]}
        activeTabId="tab-1"
        panelSize={50}
        closeConfirmState={null}
        onCloseTab={onCloseTab}
        onCloseOtherTabs={onCloseOtherTabs}
        onCloseAllTabs={onCloseAllTabs}
        onCancelCloseTabs={() => undefined}
        onDiscardAndCloseTabs={() => undefined}
        onSaveTab={() => undefined}
        onSaveAndCloseTabs={() => undefined}
        onSelectTab={() => undefined}
        onContentChange={() => undefined}
      />,
    )

    fireEvent.contextMenu(screen.getByRole('tab', { name: 'notes.md' }))
    await user.click(screen.getByRole('menuitem', { name: 'Close' }))
    expect(onCloseTab).toHaveBeenCalledWith('tab-2')

    fireEvent.contextMenu(screen.getByRole('tab', { name: 'notes.md' }))
    await user.click(screen.getByRole('menuitem', { name: 'Close Others' }))
    expect(onCloseOtherTabs).toHaveBeenCalledWith('tab-2')

    fireEvent.contextMenu(screen.getByRole('tab', { name: 'notes.md' }))
    await user.click(screen.getByRole('menuitem', { name: 'Close All' }))
    expect(onCloseAllTabs).toHaveBeenCalledWith('tab-2')
  })

  it.each(['text', 'pdf'] as const)('toggles Favorites for the selected %s tab and reflects the current Favorite status', async (kind) => {
    const user = userEvent.setup()
    const onToggleFavorite = vi.fn()
    const tab = { ...createSecondOpenTab('Preview note'), kind, name: kind === 'pdf' ? 'notes.pdf' : 'notes.md' }
    const renderPanel = (favorites: { id: string, documentId?: string, name: string, kind: 'file' }[]) => (
      <EditorPanel
        openTabs={[createOpenTab('Pinned draft'), tab]}
        activeTabId="tab-1"
        panelSize={50}
        onCloseTab={() => undefined}
        onSelectTab={() => undefined}
        onContentChange={() => undefined}
        favorites={favorites}
        onToggleFavorite={onToggleFavorite}
      />
    )
    const { rerender } = render(renderPanel([]))

    fireEvent.contextMenu(screen.getByRole('tab', { name: tab.name }))
    await user.click(screen.getByRole('menuitem', { name: 'Add to Favorites' }))
    expect(onToggleFavorite).toHaveBeenCalledWith({ id: tab.id, name: tab.name, kind: 'file' })

    rerender(renderPanel([{ id: 'other-reference', documentId: tab.id, name: tab.name, kind: 'file' }]))
    fireEvent.contextMenu(screen.getByRole('tab', { name: tab.name }))
    await user.click(screen.getByRole('menuitem', { name: 'Remove from Favorites' }))
    expect(onToggleFavorite).toHaveBeenCalledTimes(2)
  })

  it('renders a multi-tab unsaved close confirmation with close-others copy', () => {
    render(
      <EditorPanel
        openTabs={[
          {
            ...createOpenTab('Pinned draft'),
            isDirty: true,
          },
          {
            ...createSecondOpenTab('Preview note'),
            isDirty: true,
          },
        ]}
        activeTabId="tab-2"
        panelSize={50}
        closeConfirmState={{
          action: 'close-others',
          tabs: [
            {
              ...createOpenTab('Pinned draft'),
              isDirty: true,
            },
            {
              ...createSecondOpenTab('Preview note'),
              isDirty: true,
            },
          ],
        }}
        onCloseTab={() => undefined}
        onCloseOtherTabs={() => undefined}
        onCloseAllTabs={() => undefined}
        onCancelCloseTabs={() => undefined}
        onDiscardAndCloseTabs={() => undefined}
        onSaveTab={() => undefined}
        onSaveAndCloseTabs={() => undefined}
        onSelectTab={() => undefined}
        onContentChange={() => undefined}
      />,
    )

    const dialog = screen.getByRole('dialog', { name: 'Unsaved changes' })
    expect(within(dialog).getByText(/these files have unsaved changes/i)).toBeInTheDocument()
    expect(within(dialog).getByText('draft.md')).toBeInTheDocument()
    expect(within(dialog).getByText('notes.md')).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Save and close others' })).toBeInTheDocument()
  })

  it('renders a dedicated full-height shell around the editable surface', async () => {
    const { container } = renderEditorPanel('')

    await screen.findByRole('textbox', { name: /editor for draft\.md/i })

    const surface = container.querySelector('.editor-surface.is-active')
    const shell = container.querySelector('.editor-content-shell')
    const content = container.querySelector('.editor-content')

    expect(surface).toBeInTheDocument()
    expect(shell).toBeInTheDocument()
    expect(content).toBeInTheDocument()
    expect(surface?.firstElementChild).toBe(shell)
    expect(shell?.firstElementChild).toBe(content)
  })

  it('autofocuses an empty active document so typing can start immediately', async () => {
    renderEditorPanel('')

    const textbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })

    await waitFor(() => {
      expect(document.activeElement).toBe(textbox)
    })
  })

  it('does not autofocus a non-empty active document', async () => {
    renderEditorPanel('Already has text')

    const textbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })

    await waitFor(() => {
      expect(textbox).toBeInTheDocument()
    })
    expect(document.activeElement).not.toBe(textbox)
  })

  it('shows and clears the empty-document placeholder text', async () => {
    const user = userEvent.setup()
    const { container } = renderEditorPanel('')

    const textbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    const placeholderParagraph = container.querySelector('p.is-editor-empty')

    expect(placeholderParagraph).toHaveAttribute('data-placeholder', 'Write something...')

    await waitFor(() => {
      expect(document.activeElement).toBe(textbox)
    })
    await user.keyboard('Hello')

    await waitFor(() => {
      expect(textbox).toHaveTextContent('Hello')
    })
    expect(container.querySelector('p.is-editor-empty')).toBeNull()
  })

  it('focuses the editor when clicking the blank lower editor area', async () => {
    const user = userEvent.setup()
    const { container } = renderEditorPanel('Short note')

    const textbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    const shell = container.querySelector('.editor-content-shell')

    expect(shell).toBeInTheDocument()
    expect(document.activeElement).not.toBe(textbox)

    await user.click(shell as HTMLElement)

    await waitFor(() => {
      expect(document.activeElement).toBe(textbox)
    })
  })

  it('resolves a gutter click from its height using an in-editor horizontal coordinate', () => {
    const posAtCoords = vi.fn(() => ({ pos: 14, inside: 0 }))
    const editor = {
      view: {
        dom: {
          getBoundingClientRect: () => ({ left: 100, right: 500 }),
        },
        posAtCoords,
      },
    } as unknown as Parameters<typeof getGutterClickPosition>[0]

    expect(getGutterClickPosition(editor, { clientX: 20, clientY: 240 })).toBe(14)
    expect(posAtCoords).toHaveBeenCalledWith({ left: 101, top: 240 })

    getGutterClickPosition(editor, { clientX: 700, clientY: 360 })
    expect(posAtCoords).toHaveBeenLastCalledWith({ left: 499, top: 360 })
  })

  it('keeps the click coordinate when the editor bounds are unavailable and handles no position', () => {
    const posAtCoords = vi.fn(() => null)
    const editor = {
      view: {
        dom: {
          getBoundingClientRect: () => ({ left: 0, right: 0 }),
        },
        posAtCoords,
      },
    } as unknown as Parameters<typeof getGutterClickPosition>[0]

    expect(getGutterClickPosition(editor, { clientX: 42, clientY: 240 })).toBeNull()
    expect(posAtCoords).toHaveBeenCalledWith({ left: 42, top: 240 })
  })

  it('uses the document end as a non-empty gutter fallback and the start for an empty document', () => {
    const posAtCoords = vi.fn(() => null)
    const editor = {
      isEmpty: false,
      getText: () => 'A note',
      view: {
        dom: {
          getBoundingClientRect: () => ({ left: 100, right: 500 }),
        },
        posAtCoords,
      },
    } as unknown as Parameters<typeof getBlankEditorAreaFocusPosition>[0]

    expect(getBlankEditorAreaFocusPosition(editor, { clientX: 20, clientY: 240 })).toBe('end')

    const emptyEditor = {
      ...editor,
      isEmpty: true,
      getText: () => '',
    } as Parameters<typeof getBlankEditorAreaFocusPosition>[0]
    expect(getBlankEditorAreaFocusPosition(emptyEditor, { clientX: 20, clientY: 240 })).toBe('start')
  })

  it('indents a bullet-list item with Tab and emits nested markdown', async () => {
    const user = userEvent.setup()
    const onContentChange = vi.fn<(tabId: string, content: string) => void>()

    renderEditorPanel('- First item\n- Second item', { onContentChange })

    const editorTextbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })

    selectEditorText(editorTextbox, 'Second item')
    await user.keyboard('{Tab}')

    await waitFor(() => {
      const lastChange = getLastContentChange(onContentChange)
      expect(lastChange.tabId).toBe('tab-1')
      expect(lastChange.content?.trimEnd()).toBe('- First item\n  - Second item')
    })
  })

  it('outdents a nested list item with Shift+Tab', async () => {
    const user = userEvent.setup()
    const onContentChange = vi.fn<(tabId: string, content: string) => void>()

    renderEditorPanel('- First item\n  - Nested child', { onContentChange })

    const editorTextbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })

    selectEditorText(editorTextbox, 'Nested child')
    await user.keyboard('{Shift>}{Tab}{/Shift}')

    await waitFor(() => {
      const lastChange = getLastContentChange(onContentChange)
      expect(lastChange.tabId).toBe('tab-1')
      expect(lastChange.content?.trimEnd()).toBe('- First item\n- Nested child')
    })
  })

  it('indents an ordered-list item with Tab and emits nested markdown', async () => {
    const user = userEvent.setup()
    const onContentChange = vi.fn<(tabId: string, content: string) => void>()

    renderEditorPanel('1. First item\n2. Second item', { onContentChange })

    const editorTextbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })

    selectEditorText(editorTextbox, 'Second item')
    await user.keyboard('{Tab}')

    await waitFor(() => {
      const lastChange = getLastContentChange(onContentChange)
      expect(lastChange.tabId).toBe('tab-1')
      expect(lastChange.content?.trimEnd()).toBe('1. First item\n   1. Second item')
    })
  })

  it('indents and outdents task-list items with Tab and Shift+Tab, preserving nested Markdown after reload', async () => {
    const user = userEvent.setup()
    const onContentChange = vi.fn<(tabId: string, content: string) => void>()
    const { unmount } = renderEditorPanel('- [ ] First task\n- [ ] Second task', { onContentChange })

    const editorTextbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    selectEditorText(editorTextbox, 'Second task')
    await user.keyboard('{Tab}')

    await waitFor(() => {
      expect(onContentChange.mock.lastCall?.[1].trimEnd()).toBe('- [ ] First task\n  - [ ] Second task')
    })

    const savedMarkdown = onContentChange.mock.lastCall?.[1] ?? ''
    await user.keyboard('{Shift>}{Tab}{/Shift}')

    await waitFor(() => {
      expect(onContentChange.mock.lastCall?.[1].trimEnd()).toBe('- [ ] First task\n- [ ] Second task')
    })

    unmount()
    renderEditorPanel(savedMarkdown)

    const reloadedTextbox = await screen.findByRole('textbox', { name: /editor for draft\.md/i })
    expect(reloadedTextbox.querySelector('ul[data-type="taskList"] > li > div > ul[data-type="taskList"] > li')).toHaveTextContent('Second task')
  })

  it('shows tab and document placeholders during initial workspace restoration instead of a stale tab', () => {
    render(
      <EditorPanel
        openTabs={[createOpenTab('Restored later')]}
        activeTabId="tab-1"
        isInitialWorkspaceRestorePending
        panelSize={50}
        onCloseTab={() => undefined}
        onSelectTab={() => undefined}
        onContentChange={() => undefined}
      />,
    )

    expect(screen.getByTestId('panel-editor')).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByRole('status', { name: 'Restoring workspace' })).toHaveTextContent('Restoring workspace')
    expect(screen.getByTestId('editor-restoration-placeholder')).toBeInTheDocument()
    expect(screen.queryByRole('tab', { name: 'draft.md' })).not.toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: /editor for draft\.md/i })).not.toBeInTheDocument()
  })
})
