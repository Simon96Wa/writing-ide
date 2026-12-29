import { useAiActivationPrompt, type AiActivation } from './useAiActivationPrompt'
import { BubbleActionIcon } from './BubbleActionIcon'
import { ChatIcon, ExplorerIcon, HelpIcon, PromptBuilderIcon } from './WorkspaceIcons'
import { flashMenuIcon } from '../utils/flashMenuIcon'
import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type FocusEvent, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react'
import { Extension, type EditorEvents, type JSONContent } from '@tiptap/core'
import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react'
import { BubbleMenu } from '@tiptap/react/menus'
import { AllSelection, EditorState, Plugin, TextSelection } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import { Fragment, type Node as ProseMirrorNode } from '@tiptap/pm/model'
import { closeHistory } from '@tiptap/pm/history'
import { canJoin } from '@tiptap/pm/transform'
import { CharacterCount, Placeholder } from '@tiptap/extensions'
import { ListItem, TaskItem, TaskList } from '@tiptap/extension-list'
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table'
import StarterKit from '@tiptap/starter-kit'
import { TableOfContents, type TableOfContentData, type TableOfContentDataItem } from '@tiptap/extension-table-of-contents'
import { Markdown } from '@tiptap/markdown'
import { Group, Panel, Separator, type GroupImperativeHandle } from 'react-resizable-panels'
import { chatTab, promptBuilderTab, type OpenTab } from '../types/editor'
import { loadEditorSplit, saveEditorSplit } from '../types/layout'
import type { FileNode } from '../types/file-system'
import { isExplorerFavoriteEligible } from '../utils/explorer-semantic-model'
import { promptConfigStore } from '../settings/prompt-config-store'
import { PromptBuilder } from './PromptBuilder'
import type { PrioritizedPdfHighlight } from '../types/chat'
import { PdfViewerTab } from './PdfViewerTab'
import { EditorNotice } from './EditorNotice'
import { FloatingPopover } from './FloatingPopover'
import type { AssistantModelOption } from '../assistant/model-catalog'
import { SelectionChatButton } from './SelectionChatButton'
import { GeminiModelPicker } from './GeminiModelPicker'
import { getAppDeeplinkHash } from '../deeplinks'
import { GETTING_STARTED_ID } from '../onboarding/sample-workspace'
import workflowVideo from '../../../docs/writing-ide-workflow-overview-dynamic.mp4?url'
import { getSuggestionCardPlacement, type SuggestionCardPlacement } from './suggestionCardPlacement'
import {
  SKIP_SUGGESTION_TEXT_SYNC_META,
  buildWarningMessage,
  getSuggestionRanges,
  refreshSuggestionDecorations,
  documentWithoutProposals,
  suggestionDecorationsExtension,
} from '../suggestions/apply'
import { suggestionStore } from '../suggestions/store'
import type { Suggestion } from '../suggestions/types'
import {
  AI_BUBBLE_MENU_COMMANDS,
  type AiBubbleMenuCommand,
} from '../assistant-ui/ai-bubble-menu-commands'
import {
  getLockedRanges,
  lockedRangeDecorationsExtension,
  refreshLockedRangeDecorations,
  type BubbleRewriteSelection,
  type LockedRange,
} from '../assistant-ui/locked-ranges'
import { passiveSelectionExtension, refreshPassiveSelectionDecorations } from '../utils/passive-selection'
import { fingerprint, flashPassage } from '../utils/passage-navigation'
import type { EditorSelectionChatSource, PdfSelectionChatSource, WritingiAttachmentSnapshot } from '../utils/chat-attachments'
import type { BubbleAction } from '../settings/prompt-config'
import {
  ContextMenu,
  getContextMenuPosition,
  isContextMenuKeyboardEvent,
  type ContextMenuAction,
} from './ContextMenu'

type TabEditorProps = {
  tab: OpenTab
  onInvalidContent?: (tab: OpenTab) => void
  notices?: ReactNode
  isActive: boolean
  isReadOnly: boolean
  isAiFeaturesEnabled: boolean
  aiActivation?: AiActivation
  isAssistantAvailable: boolean
  modelOptions: readonly AssistantModelOption[]
  selectedModelId: string
  missingApiKeyMessage?: string | null
  onContentChange: (tabId: string, content: string) => void
  onRunAiBubbleCommand?: (command: AiBubbleMenuCommand, selection: BubbleRewriteSelection, signal: AbortSignal) => void | Promise<void>
  bubbleCommands?: readonly AiBubbleMenuCommand[]
  chatBubbleActions?: readonly BubbleAction[]
  onSendBubbleActionToChat?: (actionId: string, selection: EditorSelectionChatSource) => void
  selectionNavigation?: { requestId: string, passage: NonNullable<EditorSelectionChatSource['passage']> }
  onAddAction?: () => void
  onAddSelectionToChat?: (selection: EditorSelectionChatSource) => void
  sendSelectionsImmediately?: boolean
  onSelectModel: (modelId: string) => void
  onOpenSettings?: () => void
  panelSize: number
  saveStatus?: EditorToolbarProps['saveStatus']
  onRetrySave: EditorToolbarProps['onRetrySave']
}

type SuggestionCardInteraction =
  | { type: 'dismiss' }
  | { type: 'keep' }
  | { type: 'show'; suggestionNode: HTMLElement }

type BubbleRewriteRequestStatus = BubbleRewriteSelection & {
  status: 'running' | 'succeeded' | 'failed'
  error?: string
}

type BubbleRewriteStatusPosition = {
  top: number
  left: number
  calloutSide: 'left' | 'right'
}

const MAX_RUNNING_BUBBLE_REWRITE_REQUESTS = 3
const CHAPTER_NAVIGATION_MIN_EDITOR_WIDTH = 880
const MAX_TAB_LABEL_LENGTH = 20

type StyleOption = 'paragraph' | 'heading-1' | 'heading-2' | 'heading-3'
type CloseConfirmState = {
  action: 'close-tab' | 'close-others' | 'close-all'
  tabs: OpenTab[]
}
type TabContextMenuState = {
  tabId: string
  x: number
  y: number
  triggerElement: HTMLElement | null
}

export const hasAiBubbleMenuTextSelection = (state: EditorState) => (
  (state.selection instanceof TextSelection || state.selection instanceof AllSelection)
  && !state.selection.empty
  && Boolean(state.doc.textBetween(state.selection.from, state.selection.to, '\n').trim())
)

type ToolbarButtonProps = {
  label: string
  tooltip: string
  isActive?: boolean
  isDisabled?: boolean
  hasUnsaved?: boolean
  onClick: () => void
  children: ReactNode
}

function useIsTextTruncated(value: string) {
  const elementRef = useRef<HTMLSpanElement>(null)
  const [isTruncated, setIsTruncated] = useState(false)

  const measure = useCallback(() => {
    const element = elementRef.current
    if (!element) {
      return
    }

    const nextIsTruncated = element.scrollWidth > element.clientWidth
    setIsTruncated((current) => current === nextIsTruncated ? current : nextIsTruncated)
  }, [])

  useLayoutEffect(() => {
    const element = elementRef.current
    if (!element) {
      return
    }

    measure()
    const resizeObserver = new ResizeObserver(measure)
    resizeObserver.observe(element)
    window.addEventListener('resize', measure)

    return () => {
      resizeObserver.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [measure, value])

  return { elementRef, isTruncated }
}

type EditorTabButtonProps = {
  tab: OpenTab
  isActive: boolean
  onClick: () => void
  onDoubleClick: () => void
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void
}

function EditorTabButton({ tab, isActive, onClick, onDoubleClick, onKeyDown }: EditorTabButtonProps) {
  const displayName = tab.name.length > MAX_TAB_LABEL_LENGTH
    ? `${tab.name.slice(0, MAX_TAB_LABEL_LENGTH)}...`
    : tab.name
  const { elementRef, isTruncated } = useIsTextTruncated(displayName)
  const hasTruncatedLabel = displayName !== tab.name || isTruncated

  return (
    <button
      type="button"
      role="tab"
      data-tab-id={tab.id}
      aria-selected={isActive}
      className="tab-button"
      data-tooltip={hasTruncatedLabel ? tab.name : undefined}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      onKeyDown={onKeyDown}
    >
      {tab.isDirty && <span className="tab-dirty" aria-hidden="true" />}
      {(tab === chatTab || tab.kind === 'prompt-builder') && (
        <svg className="tab-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
          {tab === chatTab
            ? <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            : <path d="M4 3h12l4 4v14H4z M8 11h8M8 15h8M8 19h5" />}
        </svg>
      )}
      <span ref={elementRef} className="tab-label">{displayName}</span>
    </button>
  )
}

const getSuggestionsForTab = (
  suggestionState: ReturnType<typeof suggestionStore.getState>,
  tab: Pick<OpenTab, 'id' | 'name'>,
  options?: { isActive?: boolean },
): Suggestion[] => {
  if (!suggestionState.suggestions.length) {
    return []
  }

  const documentSuggestions = suggestionState.suggestions.filter(
    (suggestion) => suggestion.documentId === tab.id,
  )
  if (documentSuggestions.length) {
    return documentSuggestions
  }

  if (suggestionState.activeBatchDocumentId) {
    return suggestionState.activeBatchDocumentId === tab.id ? suggestionState.suggestions : []
  }

  if (suggestionState.activeBatchDocumentName) {
    return suggestionState.activeBatchDocumentName === tab.name ? suggestionState.suggestions : []
  }

  return options?.isActive ? suggestionState.suggestions : []
}

const toolbarButtonMouseDown = (event: MouseEvent<HTMLButtonElement>) => {
  event.preventDefault()
}

type ChapterNavigationProps = {
  items: TableOfContentData
  isCollapsed: boolean
  isNarrow: boolean
  onNavigate: (item: TableOfContentDataItem) => void
  onToggle: () => void
}

function ChapterNavigation({ items, isCollapsed, isNarrow, onNavigate, onToggle }: ChapterNavigationProps) {
  if (!items.length) {
    return null
  }

  return (
    <div
      className={`editor-chapter-navigation${isCollapsed ? ' is-collapsed' : ''}${isNarrow ? ' is-narrow' : ''}`}
      data-testid="editor-chapter-navigation"
    >
      <button
        type="button"
        className={`editor-chapter-navigation-toggle${isCollapsed ? '' : ' is-active'}`}
        aria-label={isCollapsed ? 'Show chapter navigation' : 'Hide chapter navigation'}
        aria-expanded={!isCollapsed}
        data-tooltip={isCollapsed ? 'Show chapter navigation' : 'Hide chapter navigation'}
        onMouseDown={toolbarButtonMouseDown}
        onClick={onToggle}
      >
        <svg aria-hidden="true" focusable="false" viewBox="0 0 20 20">
          <path d="M4 5h12M4 10h12M4 15h12" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.7" />
        </svg>
      </button>
      <nav className="editor-chapter-navigation-list" aria-label="Chapter navigation" hidden={isCollapsed}>
        <ol>
          {items.map((item) => (
            <li key={item.id} style={{ '--chapter-navigation-level': item.originalLevel } as React.CSSProperties}>
              <button
                type="button"
                data-heading-level={item.originalLevel}
                data-tooltip={item.textContent}
                aria-current={item.isActive ? 'location' : undefined}
                onMouseDown={toolbarButtonMouseDown}
                onClick={() => onNavigate(item)}
              >
                {item.textContent}
              </button>
            </li>
          ))}
        </ol>
      </nav>
    </div>
  )
}

const getSuggestionCardInteraction = (
  target: EventTarget | null,
  surface: HTMLElement | null,
  hoverCard: HTMLElement | null,
): SuggestionCardInteraction => {
  if (!surface || !(target instanceof Node)) {
    return { type: 'keep' }
  }

  if (hoverCard?.contains(target)) {
    return { type: 'keep' }
  }

  if (target instanceof Element) {
    const suggestionNode = target.closest<HTMLElement>('[data-suggestion-id]')
    if (suggestionNode && surface.contains(suggestionNode)) {
      return { type: 'show', suggestionNode }
    }
  }

  return surface.contains(target) ? { type: 'dismiss' } : { type: 'keep' }
}

const getCombinedRect = (elements: HTMLElement[]): DOMRect | null => {
  if (!elements.length) {
    return null
  }

  const rects = elements.map((element) => element.getBoundingClientRect())
  const top = Math.min(...rects.map((rect) => rect.top))
  const left = Math.min(...rects.map((rect) => rect.left))
  const right = Math.max(...rects.map((rect) => rect.right))
  const bottom = Math.max(...rects.map((rect) => rect.bottom))

  return new DOMRect(left, top, right - left, bottom - top)
}

const findSuggestionNodes = (surface: HTMLElement, suggestionId: string) =>
  Array.from(surface.querySelectorAll<HTMLElement>(`[data-suggestion-id="${suggestionId}"]`))

type ConvertibleList = {
  node: ProseMirrorNode
  position: number
}

const getCurrentConvertibleList = (editor: Editor): ConvertibleList | null => {
  const { $from } = editor.state.selection

  for (let depth = $from.depth; depth > 0; depth -= 1) {
    const node = $from.node(depth)
    if (node.type.name === 'bulletList' || node.type.name === 'orderedList') {
      return { node, position: $from.before(depth) }
    }
  }

  return null
}

const canConvertCurrentListToTaskList = (editor: Editor) => {
  const list = getCurrentConvertibleList(editor)
  const taskList = editor.schema.nodes.taskList
  const taskItem = editor.schema.nodes.taskItem

  if (!list || !taskList || !taskItem) {
    return false
  }

  return taskList.validContent(Fragment.fromArray(
    list.node.content.content.map((item) => taskItem.create({ checked: false }, item.content)),
  ))
}

const convertCurrentListToTaskList = (editor: Editor) => {
  const list = getCurrentConvertibleList(editor)
  const taskList = editor.schema.nodes.taskList
  const taskItem = editor.schema.nodes.taskItem

  if (!list || !taskList || !taskItem) {
    return false
  }

  const replacement = taskList.create(
    null,
    list.node.content.content.map((item) => taskItem.create({ checked: false }, item.content)),
  )

  return editor.chain().focus().command(({ tr }) => {
    tr.replaceWith(list.position, list.position + list.node.nodeSize, replacement)
    tr.setSelection(TextSelection.near(tr.doc.resolve(list.position + 3)))
    return true
  }).run()
}

type StandardListType = 'bulletList' | 'orderedList'

const getCurrentTaskList = (editor: Editor): ConvertibleList | null => {
  const { $from } = editor.state.selection

  for (let depth = $from.depth; depth > 0; depth -= 1) {
    const node = $from.node(depth)
    if (node.type.name === 'taskList') {
      return { node, position: $from.before(depth) }
    }
  }

  return null
}

const canConvertCurrentTaskListToList = (editor: Editor, listType: StandardListType) => {
  const taskList = getCurrentTaskList(editor)
  const list = editor.schema.nodes[listType]
  const listItem = editor.schema.nodes.listItem

  if (!taskList || !list || !listItem) {
    return false
  }

  return list.validContent(Fragment.fromArray(
    taskList.node.content.content.map((item) => listItem.create(null, item.content)),
  ))
}

const convertCurrentTaskListToList = (editor: Editor, listType: StandardListType) => {
  const taskList = getCurrentTaskList(editor)
  const list = editor.schema.nodes[listType]
  const listItem = editor.schema.nodes.listItem

  if (!taskList || !list || !listItem) {
    return false
  }

  const replacement = list.create(
    null,
    taskList.node.content.content.map((item) => listItem.create(null, item.content)),
  )

  return editor.chain().focus().command(({ tr }) => {
    tr.replaceWith(taskList.position, taskList.position + taskList.node.nodeSize, replacement)
    tr.setSelection(TextSelection.near(tr.doc.resolve(taskList.position + 3)))
    return true
  }).run()
}

type IndentableListItemType = 'listItem' | 'taskItem'

const getCurrentListItemType = (editor: Editor): IndentableListItemType | null => {
  if (editor.isActive('taskItem')) return 'taskItem'
  if (editor.isActive('listItem')) return 'listItem'
  return null
}

const canIndentCurrentListItem = (editor: Editor) => {
  const itemType = getCurrentListItemType(editor)
  return itemType !== null && editor.can().chain().focus().sinkListItem(itemType).run()
}

const canOutdentCurrentListItem = (editor: Editor) => {
  const itemType = getCurrentListItemType(editor)
  return itemType !== null && editor.can().chain().focus().liftListItem(itemType).run()
}

const indentCurrentListItem = (editor: Editor) => {
  const itemType = getCurrentListItemType(editor)
  return itemType !== null && editor.chain().focus().sinkListItem(itemType).run()
}

const outdentCurrentListItem = (editor: Editor) => {
  const itemType = getCurrentListItemType(editor)
  return itemType !== null && editor.chain().focus().liftListItem(itemType).run()
}

const ToolbarButton = forwardRef<HTMLButtonElement, ToolbarButtonProps>(({
  label,
  tooltip,
  isActive = false,
  isDisabled = false,
  hasUnsaved = false,
  onClick,
  children,
}, ref) => (
  <button
    ref={ref}
    type="button"
    className={`editor-toolbar-button ${isActive ? 'is-active' : ''} ${hasUnsaved ? 'has-unsaved' : ''}`}
    aria-label={label}
    aria-pressed={isActive}
    disabled={isDisabled}
    data-tooltip={tooltip}
    onMouseDown={toolbarButtonMouseDown}
    onClick={onClick}
  >
    {children}
  </button>
))
ToolbarButton.displayName = 'ToolbarButton'

const Icon = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
    {children}
  </svg>
)

const UndoIcon = () => (
  <Icon>
    <path d="M8.5 6 4.5 10l4 4" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" />
    <path d="M5 10h6a4 4 0 1 1 0 8" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" />
  </Icon>
)

const RedoIcon = () => (
  <Icon>
    <path d="m11.5 6 4 4-4 4" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" />
    <path d="M15 10H9a4 4 0 1 0 0 8" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" />
  </Icon>
)

const TextStyleIcon = () => (
  <Icon>
    <path d="M4 6h12" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.7" />
    <path d="M10 6v8" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.7" />
    <path d="M7.5 14h5" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.7" />
  </Icon>
)

const BoldIcon = () => (
  <Icon>
    <path d="M7 4.5h4.3a3.2 3.2 0 0 1 0 6.4H7z" fill="none" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.7" />
    <path d="M7 10.9h5a3.3 3.3 0 0 1 0 6.6H7z" fill="none" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.7" />
  </Icon>
)

const ItalicIcon = () => (
  <Icon>
    <path d="M12.5 4.5h-4" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.7" />
    <path d="M11.5 4.5 8.5 15.5" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.7" />
    <path d="M11.5 15.5h-4" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.7" />
  </Icon>
)

const StrikeIcon = () => (
  <Icon>
    <path d="M5.5 10h9" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.7" />
    <path d="M12.8 5.8c-.7-.8-1.8-1.3-3.2-1.3-2 0-3.4 1-3.4 2.5 0 3.8 7.5 1.8 7.5 5.7 0 1.7-1.5 2.8-3.8 2.8-1.6 0-3.1-.5-4.1-1.6" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
  </Icon>
)

const LinkIcon = () => (
  <Icon>
    <path d="M7.4 12.6 5.8 14.2a2.4 2.4 0 1 1-3.4-3.4L4 9.2" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" />
    <path d="m12.6 7.4 1.6-1.6a2.4 2.4 0 1 1 3.4 3.4L16 10.8" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" />
    <path d="m7 13 6-6" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.7" />
  </Icon>
)

const BulletListIcon = () => (
  <Icon>
    <circle cx="5" cy="6" r="1.2" fill="currentColor" />
    <circle cx="5" cy="10" r="1.2" fill="currentColor" />
    <circle cx="5" cy="14" r="1.2" fill="currentColor" />
    <path d="M8.5 6h6.5M8.5 10h6.5M8.5 14h6.5" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.7" />
  </Icon>
)

const OrderedListIcon = () => (
  <Icon>
    <path d="M4 5.2v3.2M3.4 8.4H5.4M3.8 11c0-.9.5-1.3 1.2-1.3s1.2.4 1.2 1.2c0 1.2-2.1 1.3-2.1 2.7H6.2M3.7 15.1c.4.3.8.4 1.3.4 1 0 1.5-.4 1.5-1.1 0-.6-.5-1-1.2-1H4.2" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.35" />
    <path d="M9 6h6M9 10h6M9 14h6" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.7" />
  </Icon>
)

const TaskListIcon = () => (
  <Icon>
    <rect x="3.5" y="4.5" width="3.5" height="3.5" rx=".6" fill="none" stroke="currentColor" strokeWidth="1.5" />
    <path d="m4.2 6.2 1 1 1.7-2" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.3" />
    <rect x="3.5" y="11.5" width="3.5" height="3.5" rx=".6" fill="none" stroke="currentColor" strokeWidth="1.5" />
    <path d="M10 6.25h6M10 13.25h6" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.7" />
  </Icon>
)

const IndentListItemIcon = () => (
  <Icon>
    <circle cx="4.5" cy="6" r="1.1" fill="currentColor" />
    <circle cx="4.5" cy="14" r="1.1" fill="currentColor" />
    <path d="M7.5 6h8M7.5 14h8M6.5 10h5.5M10 8l2 2-2 2" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6" />
  </Icon>
)

const OutdentListItemIcon = () => (
  <Icon>
    <circle cx="4.5" cy="6" r="1.1" fill="currentColor" />
    <circle cx="4.5" cy="14" r="1.1" fill="currentColor" />
    <path d="M7.5 6h8M7.5 14h8M10 10h5.5M10 8l-2 2 2 2" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6" />
  </Icon>
)

const BlockquoteIcon = () => (
  <Icon>
    <path d="M5 6.5h3v3.2H5zM12 6.5h3v3.2h-3z" fill="none" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.5" />
    <path d="M5 9.7c0 2.2.9 3.6 2.7 4.1M12 9.7c0 2.2.9 3.6 2.7 4.1" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.5" />
  </Icon>
)

const InlineCodeIcon = () => (
  <Icon>
    <path d="m7.5 5-4 5 4 5M12.5 5l4 5-4 5" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" />
  </Icon>
)

const CodeBlockIcon = () => (
  <Icon>
    <path d="m7 5-4 5 4 5M13 5l4 5-4 5M11.5 4 8.5 16" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
  </Icon>
)

const HorizontalRuleIcon = () => (
  <Icon>
    <path d="M3.5 10h13" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.7" />
  </Icon>
)

const TableIcon = () => (
  <Icon>
    <rect x="3.5" y="4" width="13" height="12" rx="1" fill="none" stroke="currentColor" strokeWidth="1.5" />
    <path d="M3.5 8h13M8 4v12M12.5 4v12" fill="none" stroke="currentColor" strokeWidth="1.5" />
  </Icon>
)

const styleLabels: Record<StyleOption, string> = {
  paragraph: 'P',
  'heading-1': 'H1',
  'heading-2': 'H2',
  'heading-3': 'H3',
}

const getCurrentStyle = (editor: Editor): StyleOption => {
  if (editor.isActive('heading', { level: 1 })) return 'heading-1'
  if (editor.isActive('heading', { level: 2 })) return 'heading-2'
  if (editor.isActive('heading', { level: 3 })) return 'heading-3'
  return 'paragraph'
}

const hasExtension = (editor: Editor, name: string) =>
  editor.extensionManager.extensions.some((extension) => extension.name === name)

const isEditorEmpty = (editor: Editor): boolean => editor.isEmpty && !editor.getText().trim()

type EditorClickCoordinates = {
  clientX: number
  clientY: number
}

export const getGutterClickPosition = (
  editor: Editor,
  { clientX, clientY }: EditorClickCoordinates,
): number | null => {
  const editorBounds = editor.view.dom.getBoundingClientRect()
  const hasUsableHorizontalBounds = editorBounds.right > editorBounds.left
  const horizontalPadding = 1
  const horizontalPosition = hasUsableHorizontalBounds
    ? Math.min(
      Math.max(clientX, editorBounds.left + horizontalPadding),
      editorBounds.right - horizontalPadding,
    )
    : clientX

  return editor.view.posAtCoords({
    left: horizontalPosition,
    top: clientY,
  })?.pos ?? null
}

export const getBlankEditorAreaFocusPosition = (
  editor: Editor,
  coordinates: EditorClickCoordinates,
): 'start' | 'end' | number => {
  if (isEditorEmpty(editor)) {
    return 'start'
  }

  return getGutterClickPosition(editor, coordinates) ?? 'end'
}

const selectionHasAncestorNode = (state: EditorState, nodeName: string): boolean => {
  const nodeType = state.schema.nodes[nodeName]

  if (!nodeType) {
    return false
  }

  const { $from, $to } = state.selection
  const positions = [$from, $to]

  return positions.some(($pos) => {
    for (let depth = $pos.depth; depth > 0; depth -= 1) {
      if ($pos.node(depth).type === nodeType) {
        return true
      }
    }

    return false
  })
}

const getLinkTarget = (target: EventTarget | null): HTMLAnchorElement | null => {
  if (!(target instanceof Element)) {
    return null
  }

  return target.closest<HTMLAnchorElement>('a[href]')
}

const isModifierOpenClick = (event: MouseEvent<HTMLElement>) => (event.metaKey || event.ctrlKey) && event.button === 0

type EditorToolbarProps = {
  editor: Editor
  activeTab: OpenTab
  isReadOnly: boolean
  panelSize: number
  suggestionActionCount: number
  onAcceptAll: () => void
  onRejectAll: () => void
  saveStatus?: 'saving' | 'saved' | 'error' | 'paused'
  onRetrySave: (tabId: string) => void | Promise<unknown>
}

const EditorToolbar = ({
  editor,
  activeTab,
  isReadOnly,
  panelSize,
  suggestionActionCount,
  onAcceptAll,
  onRejectAll,
  saveStatus,
  onRetrySave,
}: EditorToolbarProps) => {
  const toolbarShellRef = useRef<HTMLDivElement | null>(null)
  const toolbarScrollRef = useRef<HTMLDivElement | null>(null)
  const bulkActionsRef = useRef<HTMLDivElement | null>(null)
  const styleButtonRef = useRef<HTMLButtonElement | null>(null)
  const linkButtonRef = useRef<HTMLButtonElement | null>(null)
  const tableButtonRef = useRef<HTMLButtonElement | null>(null)
  const [isStyleMenuOpen, setIsStyleMenuOpen] = useState(false)
  const [isLinkPopoverOpen, setIsLinkPopoverOpen] = useState(false)
  const [isTableMenuOpen, setIsTableMenuOpen] = useState(false)
  const [linkValue, setLinkValue] = useState('')
  const supportsStrike = hasExtension(editor, 'strike')
  const supportsLink = hasExtension(editor, 'link')
  const toolbarState = useEditorState({
    editor,
    selector: ({ editor: currentEditor }) => ({
      canAddColumn: currentEditor.can().chain().focus().addColumnAfter().run(),
      canAddRow: currentEditor.can().chain().focus().addRowAfter().run(),
      canDeleteColumn: currentEditor.can().chain().focus().deleteColumn().run(),
      canDeleteRow: currentEditor.can().chain().focus().deleteRow().run(),
      canDeleteTable: currentEditor.can().chain().focus().deleteTable().run(),
      canOutdentListItem: canOutdentCurrentListItem(currentEditor),
      canIndentListItem: canIndentCurrentListItem(currentEditor),
      canToggleBlockquote: currentEditor.can().chain().focus().toggleBlockquote().run(),
      canToggleBold: currentEditor.can().chain().focus().toggleBold().run(),
      canToggleBulletList: currentEditor.can().chain().focus().toggleBulletList().run(),
      canToggleCode: currentEditor.can().chain().focus().toggleCode().run(),
      canToggleCodeBlock: currentEditor.can().chain().focus().toggleCodeBlock().run(),
      canToggleHeaderRow: currentEditor.can().chain().focus().toggleHeaderRow().run(),
      canToggleItalic: currentEditor.can().chain().focus().toggleItalic().run(),
      canToggleOrderedList: currentEditor.can().chain().focus().toggleOrderedList().run(),
      canToggleStrike: currentEditor.can().chain().focus().toggleStrike().run(),
      canToggleTaskList: currentEditor.can().chain().focus().toggleTaskList().run(),
      canSetHorizontalRule: currentEditor.can().chain().focus().setHorizontalRule().run(),
      currentLink: (currentEditor.getAttributes('link').href as string | undefined) ?? '',
      currentStyle: getCurrentStyle(currentEditor),
      isBlockquoteActive: currentEditor.isActive('blockquote'),
      isBoldActive: currentEditor.isActive('bold'),
      isBulletListActive: currentEditor.isActive('bulletList'),
      isCodeActive: currentEditor.isActive('code'),
      isCodeBlockActive: currentEditor.isActive('codeBlock'),
      isEditable: currentEditor.isEditable,
      isItalicActive: currentEditor.isActive('italic'),
      isLinkActive: currentEditor.isActive('link'),
      isOrderedListActive: currentEditor.isActive('orderedList'),
      isStrikeActive: currentEditor.isActive('strike'),
      isTableHeaderActive: currentEditor.isActive('tableHeader'),
      isTaskListActive: currentEditor.isActive('taskList'),
      canConvertCurrentListToTaskList: canConvertCurrentListToTaskList(currentEditor),
      canConvertCurrentTaskListToBulletList: canConvertCurrentTaskListToList(currentEditor, 'bulletList'),
      canConvertCurrentTaskListToOrderedList: canConvertCurrentTaskListToList(currentEditor, 'orderedList'),
      canRedo: currentEditor.can().redo(),
      canUndo: currentEditor.can().undo(),
    }),
  })
  const {
    canAddColumn,
    canAddRow,
    canConvertCurrentListToTaskList: canConvertListToTaskList,
    canConvertCurrentTaskListToBulletList: canConvertTaskListToBulletList,
    canConvertCurrentTaskListToOrderedList: canConvertTaskListToOrderedList,
    canDeleteColumn,
    canDeleteRow,
    canDeleteTable,
    canIndentListItem,
    canOutdentListItem,
    canRedo,
    canSetHorizontalRule,
    canToggleBlockquote,
    canToggleBold,
    canToggleBulletList,
    canToggleCode,
    canToggleCodeBlock,
    canToggleHeaderRow,
    canToggleItalic,
    canToggleOrderedList,
    canToggleStrike,
    canToggleTaskList,
    canUndo,
    currentLink,
    currentStyle,
    isBlockquoteActive,
    isBoldActive,
    isBulletListActive,
    isCodeActive,
    isCodeBlockActive,
    isEditable,
    isItalicActive,
    isLinkActive,
    isOrderedListActive,
    isStrikeActive,
    isTableHeaderActive,
    isTaskListActive,
  } = toolbarState
  const isEditingDisabled = isReadOnly || !isEditable

  useEffect(() => {
    setIsStyleMenuOpen(false)
    setIsLinkPopoverOpen(false)
    setIsTableMenuOpen(false)
    setLinkValue('')
  }, [activeTab.id, editor])

  useEffect(() => {
    if (!isStyleMenuOpen && !isLinkPopoverOpen && !isTableMenuOpen) return
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target
      if (
        target instanceof Node
        && (
          toolbarShellRef.current?.contains(target)
          || (target instanceof Element && Boolean(target.closest('.editor-toolbar-popover')))
        )
      ) {
        return
      }
      setIsStyleMenuOpen(false)
      setIsLinkPopoverOpen(false)
      setIsTableMenuOpen(false)
    }
    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [isLinkPopoverOpen, isStyleMenuOpen, isTableMenuOpen])

  const syncToolbarScrollToBulkActions = () => {
    const toolbar = toolbarScrollRef.current
    const bulkActions = bulkActionsRef.current

    if (!toolbar || !bulkActions) {
      return false
    }

    const overflowWidth = toolbar.scrollWidth - toolbar.clientWidth
    if (overflowWidth <= 0) {
      return false
    }

    const nextScrollLeft = Math.min(
      overflowWidth,
      Math.max(0, bulkActions.offsetLeft + bulkActions.offsetWidth - toolbar.clientWidth),
    )

    if (nextScrollLeft !== toolbar.scrollLeft) {
      toolbar.scrollLeft = nextScrollLeft
      return true
    }

    return false
  }

  useLayoutEffect(() => {
    if (!suggestionActionCount) {
      return
    }

    syncToolbarScrollToBulkActions()
  }, [activeTab.id, panelSize, suggestionActionCount])

  useEffect(() => {
    if (!suggestionActionCount) {
      return
    }

    const toolbar = toolbarScrollRef.current
    const bulkActions = bulkActionsRef.current

    if (!toolbar || !bulkActions || typeof ResizeObserver === 'undefined') {
      return
    }

    const observer = new ResizeObserver(() => {
      syncToolbarScrollToBulkActions()
    })

    observer.observe(toolbar)
    observer.observe(bulkActions)

    return () => observer.disconnect()
  }, [panelSize, suggestionActionCount])

  const openLinkPopover = () => {
    if (isEditingDisabled) {
      return
    }
    setLinkValue(currentLink)
    setIsStyleMenuOpen(false)
    setIsLinkPopoverOpen(true)
  }

  const applyStyle = (style: StyleOption) => {
    if (isEditingDisabled) {
      return
    }
    const chain = editor.chain().focus()
    if (style === 'paragraph') chain.setParagraph().run()
    if (style === 'heading-1') chain.setHeading({ level: 1 }).run()
    if (style === 'heading-2') chain.setHeading({ level: 2 }).run()
    if (style === 'heading-3') chain.setHeading({ level: 3 }).run()
    setIsStyleMenuOpen(false)
  }

  const applyLink = () => {
    if (isEditingDisabled) {
      return
    }
    const nextUrl = linkValue.trim()
    if (!nextUrl) {
      editor.chain().focus().extendMarkRange('link').unsetLink().run()
      setIsLinkPopoverOpen(false)
      return
    }
    editor.chain().focus().extendMarkRange('link').setLink({ href: nextUrl }).run()
    setIsLinkPopoverOpen(false)
  }

  const removeLink = () => {
    if (isEditingDisabled) {
      return
    }
    editor.chain().focus().extendMarkRange('link').unsetLink().run()
    setIsLinkPopoverOpen(false)
  }

  const applyTableAction = (action: 'insert' | 'add-row' | 'delete-row' | 'add-column' | 'delete-column' | 'toggle-header-row' | 'delete-table') => {
    if (isEditingDisabled) {
      return
    }

    const chain = editor.chain().focus()
    if (action === 'insert') chain.insertTable({ rows: 2, cols: 2, withHeaderRow: true }).run()
    if (action === 'add-row') chain.addRowAfter().run()
    if (action === 'delete-row') chain.deleteRow().run()
    if (action === 'add-column') chain.addColumnAfter().run()
    if (action === 'delete-column') chain.deleteColumn().run()
    if (action === 'toggle-header-row') chain.toggleHeaderRow().run()
    if (action === 'delete-table') chain.deleteTable().run()
  }

  return (
    <div ref={toolbarShellRef} className="editor-toolbar-shell">
      <div ref={toolbarScrollRef} className="editor-toolbar-scroll" role="toolbar" aria-label="Editor formatting toolbar">
        <div className="editor-toolbar">
          <div className="editor-toolbar-group" aria-label="History controls">
            <ToolbarButton
              label="Undo"
              tooltip="Undo"
              isDisabled={isEditingDisabled || !canUndo}
              onClick={() => editor.chain().focus().undo().run()}
            >
              <UndoIcon />
            </ToolbarButton>
            <ToolbarButton
              label="Redo"
              tooltip="Redo"
              isDisabled={isEditingDisabled || !canRedo}
              onClick={() => editor.chain().focus().redo().run()}
            >
              <RedoIcon />
            </ToolbarButton>
          </div>
          <div className="editor-toolbar-separator" aria-hidden="true" />
          <div className="editor-toolbar-group editor-toolbar-group--menu" aria-label="Text style">
            <button
              ref={styleButtonRef}
              type="button"
              className={`editor-toolbar-button ${isStyleMenuOpen ? 'is-active' : ''}`}
              aria-label="Text style"
              aria-haspopup="menu"
              aria-expanded={isStyleMenuOpen}
              data-tooltip={`Text Style: ${styleLabels[currentStyle]}`}
              disabled={isEditingDisabled}
              onMouseDown={toolbarButtonMouseDown}
              onClick={() => {
                setIsLinkPopoverOpen(false)
                setIsStyleMenuOpen((current) => !current)
              }}
            >
              <TextStyleIcon />
              <span className="editor-toolbar-style-indicator" aria-hidden="true">
                {styleLabels[currentStyle]}
              </span>
            </button>
          </div>
          <div className="editor-toolbar-separator" aria-hidden="true" />
          <div className="editor-toolbar-group editor-toolbar-group--menu" aria-label="Text formatting">
            <ToolbarButton
              label="Bold"
              tooltip="Bold"
              isActive={isBoldActive}
              isDisabled={isEditingDisabled || !canToggleBold}
              onClick={() => editor.chain().focus().toggleBold().run()}
            >
              <BoldIcon />
            </ToolbarButton>
            <ToolbarButton
              label="Italic"
              tooltip="Italic"
              isActive={isItalicActive}
              isDisabled={isEditingDisabled || !canToggleItalic}
              onClick={() => editor.chain().focus().toggleItalic().run()}
            >
              <ItalicIcon />
            </ToolbarButton>
            {supportsStrike ? (
              <ToolbarButton
                label="Strikethrough"
                tooltip="Strikethrough"
                isActive={isStrikeActive}
                isDisabled={isEditingDisabled || !canToggleStrike}
                onClick={() => editor.chain().focus().toggleStrike().run()}
              >
                <StrikeIcon />
              </ToolbarButton>
            ) : null}
            {supportsLink ? (
              <ToolbarButton
                ref={linkButtonRef}
                label="Link"
                tooltip="Edit Link"
                isActive={isLinkActive || isLinkPopoverOpen}
                isDisabled={isEditingDisabled}
                onClick={openLinkPopover}
              >
                <LinkIcon />
              </ToolbarButton>
            ) : null}
          </div>
          <div className="editor-toolbar-separator" aria-hidden="true" />
          <div className="editor-toolbar-group" aria-label="Lists">
            <ToolbarButton
              label="Bullet list"
              tooltip="Bullet List"
              isActive={isBulletListActive}
              isDisabled={isEditingDisabled || !(canConvertTaskListToBulletList || canToggleBulletList)}
              onClick={() => {
                if (!convertCurrentTaskListToList(editor, 'bulletList')) {
                  editor.chain().focus().toggleBulletList().run()
                }
              }}
            >
              <BulletListIcon />
            </ToolbarButton>
            <ToolbarButton
              label="Ordered list"
              tooltip="Ordered List"
              isActive={isOrderedListActive}
              isDisabled={isEditingDisabled || !(canConvertTaskListToOrderedList || canToggleOrderedList)}
              onClick={() => {
                if (!convertCurrentTaskListToList(editor, 'orderedList')) {
                  editor.chain().focus().toggleOrderedList().run()
                }
              }}
            >
              <OrderedListIcon />
            </ToolbarButton>
            <ToolbarButton
              label="Task list"
              tooltip="Task List"
              isActive={isTaskListActive}
              isDisabled={isEditingDisabled || !(
                canConvertListToTaskList
                || canToggleTaskList
              )}
              onClick={() => {
                if (!convertCurrentListToTaskList(editor)) {
                  editor.chain().focus().toggleTaskList().run()
                }
              }}
            >
              <TaskListIcon />
            </ToolbarButton>
            <ToolbarButton
              label="Indent list item"
              tooltip="Indent List Item"
              isDisabled={isEditingDisabled || !canIndentListItem}
              onClick={() => indentCurrentListItem(editor)}
            >
              <IndentListItemIcon />
            </ToolbarButton>
            <ToolbarButton
              label="Outdent list item"
              tooltip="Outdent List Item"
              isDisabled={isEditingDisabled || !canOutdentListItem}
              onClick={() => outdentCurrentListItem(editor)}
            >
              <OutdentListItemIcon />
            </ToolbarButton>
          </div>
          <div className="editor-toolbar-separator" aria-hidden="true" />
          <div className="editor-toolbar-group" aria-label="Blocks">
            <ToolbarButton
              label="Blockquote"
              tooltip="Blockquote"
              isActive={isBlockquoteActive}
              isDisabled={isEditingDisabled || !canToggleBlockquote}
              onClick={() => editor.chain().focus().toggleBlockquote().run()}
            >
              <BlockquoteIcon />
            </ToolbarButton>
            <ToolbarButton
              label="Inline code"
              tooltip="Inline Code"
              isActive={isCodeActive}
              isDisabled={isEditingDisabled || !canToggleCode}
              onClick={() => editor.chain().focus().toggleCode().run()}
            >
              <InlineCodeIcon />
            </ToolbarButton>
            <ToolbarButton
              label="Code block"
              tooltip="Code Block"
              isActive={isCodeBlockActive}
              isDisabled={isEditingDisabled || !canToggleCodeBlock}
              onClick={() => editor.chain().focus().toggleCodeBlock().run()}
            >
              <CodeBlockIcon />
            </ToolbarButton>
            <ToolbarButton
              label="Horizontal rule"
              tooltip="Horizontal Rule"
              isDisabled={isEditingDisabled || !canSetHorizontalRule}
              onClick={() => editor.chain().focus().setHorizontalRule().run()}
            >
              <HorizontalRuleIcon />
            </ToolbarButton>
          </div>
          <div className="editor-toolbar-separator" aria-hidden="true" />
          <div className="editor-toolbar-group editor-toolbar-group--menu" aria-label="Table controls">
            <button
              ref={tableButtonRef}
              type="button"
              className={`editor-toolbar-button ${isTableMenuOpen ? 'is-active' : ''}`}
              aria-label="Table options"
              aria-haspopup="menu"
              aria-expanded={isTableMenuOpen}
              data-tooltip="Insert or edit table"
              disabled={isEditingDisabled}
              onMouseDown={toolbarButtonMouseDown}
              onClick={() => {
                setIsStyleMenuOpen(false)
                setIsLinkPopoverOpen(false)
                setIsTableMenuOpen((current) => !current)
              }}
            >
              <TableIcon />
            </button>
          </div>
          {!isReadOnly ? (
            <>
              <div className="editor-toolbar-separator" aria-hidden="true" />
              <div className="editor-toolbar-group editor-save-status" aria-label="Save status">
                <span role="status" aria-live="polite">
                  {saveStatus === 'saving' ? 'Saving…' : saveStatus === 'error' ? 'Could not save' : saveStatus === 'paused' ? 'Auto-save paused' : 'Saved'}
                </span>
                {saveStatus === 'error' || saveStatus === 'paused' ? (
                  <button type="button" onClick={() => void onRetrySave(activeTab.id)}>
                    {saveStatus === 'paused' ? 'Save (may overwrite external changes)' : 'Retry'}
                  </button>
                ) : null}
              </div>
            </>
          ) : null}
          {suggestionActionCount > 0 ? (
            <>
              <div className="editor-toolbar-separator" aria-hidden="true" />
              <div
                ref={bulkActionsRef}
                className="editor-toolbar-group editor-toolbar-group--bulk-actions"
                aria-label="Suggestions"
              >
                <button
                  type="button"
                  className="editor-toolbar-action-button"
                  aria-label="Accept all suggestions"
                  disabled={isReadOnly}
                  onClick={onAcceptAll}
                >
                  Accept All
                </button>
                <button
                  type="button"
                  className="editor-toolbar-action-button is-secondary"
                  aria-label="Reject all suggestions"
                  disabled={isReadOnly}
                  onClick={onRejectAll}
                >
                  Reject All
                </button>
              </div>
            </>
          ) : null}
        </div>
      </div>
      <FloatingPopover anchorRef={styleButtonRef} ariaLabel="Text style options" className="editor-toolbar-popover" open={isStyleMenuOpen} role="menu">
              <button type="button" role="menuitemradio" aria-checked={currentStyle === 'paragraph'} onMouseDown={toolbarButtonMouseDown} onClick={() => applyStyle('paragraph')}>
                Normal Text
              </button>
              <button type="button" role="menuitemradio" aria-checked={currentStyle === 'heading-1'} onMouseDown={toolbarButtonMouseDown} onClick={() => applyStyle('heading-1')}>
                Heading 1
              </button>
              <button type="button" role="menuitemradio" aria-checked={currentStyle === 'heading-2'} onMouseDown={toolbarButtonMouseDown} onClick={() => applyStyle('heading-2')}>
                Heading 2
              </button>
              <button type="button" role="menuitemradio" aria-checked={currentStyle === 'heading-3'} onMouseDown={toolbarButtonMouseDown} onClick={() => applyStyle('heading-3')}>
                Heading 3
              </button>
      </FloatingPopover>
      <FloatingPopover anchorRef={linkButtonRef} ariaLabel="Edit link" className="editor-toolbar-popover editor-toolbar-popover--link" open={isLinkPopoverOpen} role="dialog">
              <label className="editor-link-field">
                <span>URL</span>
                <input
                  type="url"
                  value={linkValue}
                  placeholder="https://example.com"
                  onChange={(event) => setLinkValue(event.target.value)}
                />
              </label>
              <div className="editor-link-actions">
                <button type="button" onClick={applyLink}>
                  OK
                </button>
                <button type="button" className="is-secondary" onClick={() => setIsLinkPopoverOpen(false)}>
                  Cancel
                </button>
                {isLinkActive || currentLink ? (
                  <button type="button" className="is-secondary" onClick={removeLink}>
                    Remove
                  </button>
                ) : null}
              </div>
      </FloatingPopover>
      <FloatingPopover anchorRef={tableButtonRef} ariaLabel="Table options" className="editor-toolbar-popover editor-toolbar-popover--table" open={isTableMenuOpen} role="menu">
              <button type="button" role="menuitem" onMouseDown={toolbarButtonMouseDown} onClick={() => applyTableAction('insert')}>
                Insert table
              </button>
              <button type="button" role="menuitem" disabled={!canAddRow} onMouseDown={toolbarButtonMouseDown} onClick={() => applyTableAction('add-row')}>
                Add row
              </button>
              <button type="button" role="menuitem" disabled={!canDeleteRow} onMouseDown={toolbarButtonMouseDown} onClick={() => applyTableAction('delete-row')}>
                Remove row
              </button>
              <button type="button" role="menuitem" disabled={!canAddColumn} onMouseDown={toolbarButtonMouseDown} onClick={() => applyTableAction('add-column')}>
                Add column
              </button>
              <button type="button" role="menuitem" disabled={!canDeleteColumn} onMouseDown={toolbarButtonMouseDown} onClick={() => applyTableAction('delete-column')}>
                Remove column
              </button>
              <button type="button" role="menuitemcheckbox" aria-checked={isTableHeaderActive} disabled={!canToggleHeaderRow} onMouseDown={toolbarButtonMouseDown} onClick={() => applyTableAction('toggle-header-row')}>
                Toggle header row
              </button>
              <button type="button" role="menuitem" disabled={!canDeleteTable} onMouseDown={toolbarButtonMouseDown} onClick={() => applyTableAction('delete-table')}>
                Delete table
              </button>
      </FloatingPopover>
    </div>
  )
}

const documentMarkdown = (editor: Editor) => {
  if (!Object.keys(getSuggestionRanges(editor.state)).length) return editor.getMarkdown()
  const { doc } = documentWithoutProposals(editor.state)
  return editor.markdown?.serialize(doc.toJSON()) ?? ''
}

const applySuggestionChanges = (
  editor: Editor,
  suggestions: Suggestion[],
): { appliedIds: string[]; droppedIds: string[]; warning: string | null } => {
  const liveRanges = getSuggestionRanges(editor.state)
  const resolved = suggestions.flatMap((suggestion) => {
    const range = liveRanges[suggestion.id]
    if (!range) return []
    return [{ suggestion, from: range.from, to: range.split }]
  })
  const appliedIds = resolved.map(({ suggestion }) => suggestion.id)
  const missing = suggestions.filter((item) => !liveRanges[item.id]).map((item) => item.id)
  const preview = documentWithoutProposals(editor.state, appliedIds)
  // Remove the previews outside history first, so undo restores only originals.
  // Validate the full batch before dispatching either transaction.
  const projected = editor.state.apply(preview)
  if (!projected.doc.eq(preview.doc)) {
    return { appliedIds: [], droppedIds: [], warning: 'The suggestion overlaps a locked range.' }
  }
  const transaction = closeHistory(projected.tr)

  const replaceWithSuggestionContent = (replacement: string, from: number, to: number) => {
    const parsed = editor.markdown?.parse(replacement)
    if (!parsed || !replacement) {
      transaction.insertText(replacement, from, to)
      return true
    }

    const parsedDocument = editor.schema.nodeFromJSON(parsed)
    const isInlineParagraph =
      parsedDocument.childCount === 1 && parsedDocument.firstChild?.type.name === 'paragraph'

    if (isInlineParagraph) {
      transaction.replaceWith(from, to, parsedDocument.firstChild!.content)
      return true
    }

    const $from = transaction.doc.resolve(from)
    const $to = transaction.doc.resolve(to)
    const replacesWholeTextblocks =
      $from.parent.isTextblock &&
      $from.parentOffset === 0 &&
      $to.parent.isTextblock &&
      $to.parentOffset === $to.parent.content.size

    if (!replacesWholeTextblocks) return false
    transaction.replaceWith(from - 1, to + 1, parsedDocument.content)
    return true
  }

  for (const { suggestion, from, to } of resolved.sort((left, right) => right.from - left.from)) {
    if (!replaceWithSuggestionContent(suggestion.textReplacement, preview.mapping.map(from), preview.mapping.map(to))) {
      return { appliedIds: [], droppedIds: [], warning: 'This Markdown suggestion requires whole paragraphs.' }
    }
  }

  if (preview.docChanged) editor.view.dispatch(preview)
  if (transaction.docChanged) editor.view.dispatch(transaction)

  return {
    appliedIds,
    droppedIds: missing,
    warning: buildWarningMessage({ ids: missing, missing: missing.length, ambiguous: 0 }),
  }
}

// Keep headings first so Tiptap's list keymap can lift them on Backspace.
const MarkdownListItem = ListItem.extend({
  content: '(paragraph | heading) block*',
  parseMarkdown: (token, helpers) => {
    // Marked can split a nested list's trailing NBSP into a separate paragraph.
    // That switches Tiptap to block parsing and leaves the parent text unwrapped.
    const children = token.tokens
    const last = children?.at(-1)
    if (children?.at(-2)?.type === 'list' && last?.type === 'paragraph' && /^\u00a0+$/.test(last.raw ?? '')) {
      token = { ...token, tokens: children.slice(0, -1) }
    }
    const parsed = ListItem.config.parseMarkdown?.(token, helpers)
    if (!parsed || Array.isArray(parsed) || !('type' in parsed) || parsed.type !== 'listItem') {
      return parsed ?? []
    }

    const content: JSONContent[] = [...(parsed.content ?? [])]
    if (content[0]?.type !== 'paragraph' && content[0]?.type !== 'heading') {
      content.unshift({ type: 'paragraph', content: [] })
    }

    return { ...parsed, content }
  },
})

const adjacentListTypes = new Set(['bulletList', 'orderedList', 'taskList'])

const onboardingVideo = Extension.create({
  name: 'onboardingVideo',
  addProseMirrorPlugins() {
    return [new Plugin({
      props: {
        decorations(state) {
          let position: number | null = null
          state.doc.forEach((node, offset) => {
            if (position === null && node.type.name === 'paragraph') position = offset + node.nodeSize
          })
          if (position === null) return DecorationSet.empty
          return DecorationSet.create(state.doc, [Decoration.widget(position, () => {
            const video = document.createElement('video')
            video.className = 'onboarding-video'
            video.controls = true
            video.preload = 'metadata'
            video.setAttribute('aria-label', 'Writing IDE workflow overview')
            video.src = workflowVideo
            return video
          }, { key: 'onboarding-video', stopEvent: () => true })])
        },
      },
    })]
  },
})

const joinAdjacentLists = Extension.create({
  name: 'joinAdjacentLists',
  addProseMirrorPlugins() {
    return [new Plugin({
      appendTransaction(transactions, _oldState, newState) {
        if (!transactions.some((transaction) => transaction.docChanged)) return null

        const boundaries: number[] = []
        const visit = (parent: ProseMirrorNode, contentStart: number) => {
          let previous: ProseMirrorNode | null = null
          parent.forEach((child, offset) => {
            const boundary = contentStart + offset
            if (previous && adjacentListTypes.has(child.type.name) && previous.sameMarkup(child)
              && canJoin(newState.doc, boundary)) {
              boundaries.push(boundary)
            }
            visit(child, boundary + 1)
            previous = child
          })
        }
        visit(newState.doc, 0)
        if (boundaries.length === 0) return null

        const transaction = newState.tr
        for (const boundary of boundaries.reverse()) {
          if (canJoin(transaction.doc, boundary)) transaction.join(boundary)
        }
        return transaction
      },
    })]
  },
})

const TabEditor = ({
  tab,
  onInvalidContent,
  notices,
  isActive,
  isReadOnly,
  isAiFeaturesEnabled,
  aiActivation,
  isAssistantAvailable,
  modelOptions,
  selectedModelId,
  missingApiKeyMessage,
  onContentChange,
  onRunAiBubbleCommand,
  bubbleCommands = AI_BUBBLE_MENU_COMMANDS,
  chatBubbleActions = [],
  onSendBubbleActionToChat,
  selectionNavigation,
  onAddAction,
  onAddSelectionToChat,
  sendSelectionsImmediately = false,
  onSelectModel,
  onOpenSettings,
  panelSize,
  saveStatus,
  onRetrySave,
}: TabEditorProps) => {
  const isActiveRef = useRef(isActive)
  const handledSelectionNavigationRef = useRef<string | null>(null)
  const editorRef = useRef<Editor | null>(null)
  const correctShortcutRef = useRef<(() => void) | null>(null)
  const surfaceRef = useRef<HTMLDivElement | null>(null)
  const suggestionCardRef = useRef<HTMLDivElement | null>(null)
  const suggestionDismissTimer = useRef<number | undefined>(undefined)
  const lastEmittedContentRef = useRef(tab.content)
  const invalidContentRef = useRef(false)
  const activeSuggestionIdRef = useRef<string | null>(null)
  const lockedRangesRef = useRef<LockedRange[]>([])
  const nextLockedRangeIdRef = useRef(0)
  const requestAbortControllersRef = useRef(new Map<string, AbortController>())
  const requestDismissTimersRef = useRef(new Map<string, number>())
  const collapsedBeforeNarrowRef = useRef(true)
  const wasNarrowRef = useRef(false)
  const [activeSuggestionId, setActiveSuggestionId] = useState<string | null>(null)
  const [suggestionCardPosition, setSuggestionCardPosition] = useState<SuggestionCardPlacement | null>(null)
  const [reviewFocusRequest, setReviewFocusRequest] = useState(0)
  const [wordCount, setWordCount] = useState(0)
  const [lockedRanges, setLockedRanges] = useState<BubbleRewriteRequestStatus[]>([])
  const [requestStatusPositions, setRequestStatusPositions] = useState<Record<string, BubbleRewriteStatusPosition>>({})
  const [bubbleMenuSelection, setBubbleMenuSelection] = useState({ from: 0, to: 0 })
  const [editInstruction, setEditInstruction] = useState<string | null>(null)
  const [chapterNavigationItems, setChapterNavigationItems] = useState<TableOfContentData>([])
  const [isChapterNavigationCollapsed, setIsChapterNavigationCollapsed] = useState(true)
  const [isChapterNavigationNarrow, setIsChapterNavigationNarrow] = useState(false)
  const suggestionState = useSyncExternalStore(suggestionStore.subscribe, suggestionStore.getState)
  const suggestions = getSuggestionsForTab(suggestionState, tab, { isActive })
  const activeSuggestion = activeSuggestionId
    ? suggestions.find((suggestion) => suggestion.id === activeSuggestionId) ?? null
    : null
  const runningLockedRanges = lockedRanges.filter((range) => range.status === 'running')
  const isAtBubbleRewriteCapacity = (
    runningLockedRanges.length >= MAX_RUNNING_BUBBLE_REWRITE_REQUESTS
  )
  lockedRangesRef.current = runningLockedRanges
  const handleChapterNavigationUpdate = useCallback((items: TableOfContentData) => {
    setChapterNavigationItems(items.filter((item) => item.originalLevel >= 1 && item.originalLevel <= 3))
  }, [])
  const extensions = useMemo(
    () => [
      StarterKit.configure({
        listItem: false,
        link: {
          openOnClick: false,
          autolink: true,
          defaultProtocol: 'https',
        },
      }),
      MarkdownListItem,
      joinAdjacentLists,
      TaskList,
      TaskItem.configure({
        nested: true,
        a11y: {
          checkboxLabel: (node) => node.textContent || 'Empty task item',
        },
      }),
      Table.configure({
        resizable: false,
      }),
      TableRow,
      TableHeader,
      TableCell,
      TableOfContents.configure({
        anchorTypes: ['heading'],
        onUpdate: handleChapterNavigationUpdate,
        scrollParent: () => surfaceRef.current ?? window,
      }),
      Markdown,
      ...(tab.id === GETTING_STARTED_ID ? [onboardingVideo] : []),
      Placeholder.configure({
        placeholder: 'Write something...',
        emptyEditorClass: 'is-editor-empty',
      }),
      CharacterCount.configure({
        wordCounter: (text) => text.split(/\s+/).filter(Boolean).length,
      }),
      passiveSelectionExtension.configure({
        isEnabled: () => isActiveRef.current,
      }),
      lockedRangeDecorationsExtension.configure({
        getLockedRanges: () => lockedRangesRef.current,
      }),
      suggestionDecorationsExtension.configure({
        isEnabled: () => isActiveRef.current,
        getActiveSuggestionId: () => activeSuggestionIdRef.current,
        getSuggestions: () => getSuggestionsForTab(suggestionStore.getState(), tab, { isActive: isActiveRef.current }),
      }),
    ],
    [handleChapterNavigationUpdate, tab.id, tab.name],
  )
  const loadedEditor = useEditor(
    {
      shouldRerenderOnTransaction: false,
      extensions,
      content: tab.content,
      contentType: 'markdown',
      enableContentCheck: true,
      onContentError: ({ editor }) => {
        // Tiptap retains the invalid document for recovery. Keep startup plugins
        // from transforming it before React can close this tab.
        editor.view.updateState(EditorState.create({ schema: editor.schema }))
        invalidContentRef.current = true
      },
      editorProps: {
        attributes: {
          'aria-label': `Editor for ${tab.name}`,
          role: 'textbox',
          spellcheck: 'true',
        },
        handleKeyDown: (view, event) => {
          if (
            event.key === 'Enter'
            && event.shiftKey
            && (event.ctrlKey || event.metaKey)
            && !event.altKey
            && view.hasFocus()
          ) {
            correctShortcutRef.current?.()
            return true
          }

          // Let the table extension own Tab within a cell so it can navigate
          // between cells (and add a row after the final cell).
          if (event.key === 'Tab' && selectionHasAncestorNode(view.state, 'table')) {
            return false
          }

          if (
            event.key === 'Tab'
            && !selectionHasAncestorNode(view.state, 'listItem')
            && !selectionHasAncestorNode(view.state, 'taskItem')
          ) {
            if (!event.shiftKey && selectionHasAncestorNode(view.state, 'paragraph')) {
              return editorRef.current?.commands.toggleBulletList() ?? false
            }

            return true
          }

          return false
        },
      },
    },
    [tab.id],
  )
  const editor = invalidContentRef.current ? null : loadedEditor

  useEffect(() => {
    if (invalidContentRef.current) onInvalidContent?.(tab)
  }, [onInvalidContent, tab])

  useEffect(() => {
    isActiveRef.current = isActive
  }, [isActive])

  useLayoutEffect(() => {
    const surface = surfaceRef.current
    if (!surface) return undefined

    const updateNarrowState = () => {
      const nextIsNarrow = surface.clientWidth > 0 && surface.clientWidth < CHAPTER_NAVIGATION_MIN_EDITOR_WIDTH
      if (nextIsNarrow === wasNarrowRef.current) {
        setIsChapterNavigationNarrow(nextIsNarrow)
        return
      }

      if (nextIsNarrow) {
        collapsedBeforeNarrowRef.current = isChapterNavigationCollapsed
        setIsChapterNavigationCollapsed(true)
      } else {
        setIsChapterNavigationCollapsed(collapsedBeforeNarrowRef.current)
      }

      wasNarrowRef.current = nextIsNarrow
      setIsChapterNavigationNarrow(nextIsNarrow)
    }

    updateNarrowState()
    const resizeObserver = new ResizeObserver(updateNarrowState)
    resizeObserver.observe(surface)
    window.addEventListener('resize', updateNarrowState)
    return () => {
      resizeObserver.disconnect()
      window.removeEventListener('resize', updateNarrowState)
    }
  }, [isChapterNavigationCollapsed])

  useEffect(() => {
    if (!isChapterNavigationNarrow || isChapterNavigationCollapsed) return undefined

    const closeOverlayOnEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsChapterNavigationCollapsed(true)
      }
    }

    document.addEventListener('keydown', closeOverlayOnEscape)
    return () => document.removeEventListener('keydown', closeOverlayOnEscape)
  }, [isChapterNavigationCollapsed, isChapterNavigationNarrow])

  useEffect(() => {
    editorRef.current = editor ?? null
  }, [editor])

  useEffect(() => () => {
    requestAbortControllersRef.current.forEach((controller) => controller.abort())
    requestAbortControllersRef.current.clear()
    requestDismissTimersRef.current.forEach((timer) => window.clearTimeout(timer))
    requestDismissTimersRef.current.clear()
  }, [])

  useEffect(() => {
    if (editor) {
      editor.setEditable(isActive && !isReadOnly)
    }
  }, [editor, isActive, isReadOnly])

  useEffect(() => {
    if (!editor) return undefined

    const syncWordCount = () => {
      if (editor.isDestroyed) return

      const countWords = editor.storage.characterCount?.words
      if (!countWords) return

      const nextWordCount = countWords({ node: documentWithoutProposals(editor.state).doc })
      setWordCount((current) => current === nextWordCount ? current : nextWordCount)
    }

    let timer: number | undefined
    const handleTransaction = ({ transaction }: EditorEvents['transaction']) => {
      if (transaction.before === editor.state.doc) return
      window.clearTimeout(timer)
      timer = window.setTimeout(syncWordCount, 150)
    }
    syncWordCount()
    editor.on('transaction', handleTransaction)
    return () => {
      window.clearTimeout(timer)
      editor.off('transaction', handleTransaction)
    }
  }, [editor])

  useEffect(() => {
    if (!isActive || !suggestionState.suggestions.length) return
    if (suggestionState.activeBatchDocumentId || suggestionState.activeBatchDocumentName) return
    suggestionStore.assignActiveBatchDocument({
      documentId: tab.id,
      documentName: tab.name,
    })
  }, [
    isActive,
    suggestionState.activeBatchDocumentId,
    suggestionState.activeBatchDocumentName,
    suggestionState.suggestions.length,
    tab.id,
    tab.name,
  ])

  useEffect(() => {
    if (!editor) return
    refreshSuggestionDecorations(editor.state, editor.view.dispatch)
  }, [editor, isActive])

  useEffect(() => {
    if (!editor) return
    refreshLockedRangeDecorations(editor.state, editor.view.dispatch)
  }, [editor, lockedRanges])

  useEffect(() => {
    if (!editor) return undefined

    const syncRunningRangePositions = () => {
      const currentRangesById = new Map(getLockedRanges(editor.state).map((range) => [range.id, range]))
      setLockedRanges((current) => {
        let changed = false
        const next = current.map((request) => {
          const mappedRange = request.status === 'running' ? currentRangesById.get(request.id) : undefined
          if (!mappedRange || (mappedRange.from === request.from && mappedRange.to === request.to)) {
            return request
          }
          changed = true
          return { ...request, from: mappedRange.from, to: mappedRange.to }
        })
        return changed ? next : current
      })
    }

    editor.on('transaction', syncRunningRangePositions)
    return () => {
      editor.off('transaction', syncRunningRangePositions)
    }
  }, [editor])

  useLayoutEffect(() => {
    if (!editor || !lockedRanges.length) {
      setRequestStatusPositions({})
      return undefined
    }

    const surface = surfaceRef.current
    if (!surface) return undefined

    const updatePositions = () => {
      const surfaceRect = surface.getBoundingClientRect()
      const nextPositions = Object.fromEntries(lockedRanges.flatMap((range) => {
        try {
          const rangeStart = editor.view.coordsAtPos(range.from)
          const preferredLeft = rangeStart.left - surfaceRect.left + surface.scrollLeft - 34
          const useLeftGutter = preferredLeft >= 8
          return [[range.id, {
            top: rangeStart.top - surfaceRect.top + surface.scrollTop - 2,
            left: useLeftGutter
              ? preferredLeft
              : rangeStart.right - surfaceRect.left + surface.scrollLeft + 8,
            calloutSide: useLeftGutter ? 'left' : 'right',
          } satisfies BubbleRewriteStatusPosition]]
        } catch {
          return []
        }
      }))
      setRequestStatusPositions(nextPositions)
    }

    updatePositions()
    const resizeObserver = new ResizeObserver(updatePositions)
    resizeObserver.observe(surface)
    surface.addEventListener('scroll', updatePositions, { passive: true })
    window.addEventListener('resize', updatePositions)
    return () => {
      resizeObserver.disconnect()
      surface.removeEventListener('scroll', updatePositions)
      window.removeEventListener('resize', updatePositions)
    }
  }, [editor, lockedRanges, tab.content])

  useEffect(() => () => {
    requestAbortControllersRef.current.forEach((controller) => controller.abort())
    requestDismissTimersRef.current.forEach((timer) => window.clearTimeout(timer))
  }, [])

  useEffect(() => {
    if (!editor) return
    if (tab.content === lastEmittedContentRef.current) return
    if (documentMarkdown(editor) !== tab.content) {
      editor
        .chain()
        .setMeta('addToHistory', false)
        .setMeta(SKIP_SUGGESTION_TEXT_SYNC_META, true)
        .setContent(tab.content, { emitUpdate: false, contentType: 'markdown' })
        .run()
      lastEmittedContentRef.current = tab.content
      refreshSuggestionDecorations(editor.state, editor.view.dispatch)
    }
  }, [editor, tab.content])

  useEffect(() => {
    if (editor && isActive && !isReadOnly) {
      // Tiptap can normalize the loaded Markdown while it creates or reactivates
      // an editor. That is editor setup, not a user edit, so establish the
      // editor's current serialization as the baseline before subscribing.
      lastEmittedContentRef.current = documentMarkdown(editor)
      const handler = () => {
        const nextContent = documentMarkdown(editor)
        if (nextContent === lastEmittedContentRef.current) {
          return
        }
        lastEmittedContentRef.current = nextContent
        onContentChange(tab.id, nextContent)
      }
      editor.on('update', handler)
      return () => {
        editor.off('update', handler)
      }
    }
    return undefined
  }, [editor, isActive, isReadOnly, onContentChange, tab.id])

  useEffect(() => {
    if (editor && isActive) {
      const handler = () => {
        const { from, to } = editor.state.selection
        setBubbleMenuSelection((current) => (
          current.from === from && current.to === to ? current : { from, to }
        ))
        setEditInstruction(null)
      }
      editor.on('selectionUpdate', handler)
      return () => {
        editor.off('selectionUpdate', handler)
      }
    }
    return undefined
  }, [editor, isActive])

  useEffect(() => {
    if (!editor || !isActive || !selectionNavigation || handledSelectionNavigationRef.current === selectionNavigation.requestId) return
    const frame = requestAnimationFrame(() => {
      if (editor.isDestroyed) return
      const passage = selectionNavigation.passage
      const clean = documentWithoutProposals(editor.state)
      if (passage.to > clean.doc.content.size || fingerprint(clean.doc.toString()) !== passage.fingerprint) return
      const positions = clean.mapping.invert()
      const from = positions.map(passage.from, 1)
      const to = positions.map(passage.to, -1)
      const start = editor.view.domAtPos(from, 1)
      const end = editor.view.domAtPos(to, -1)
      const range = document.createRange()
      range.setStart(start.node, start.offset)
      range.setEnd(end.node, end.offset)
      const surface = editor.view.dom.closest<HTMLElement>('.editor-surface')
      if (surface && !range.collapsed) {
        handledSelectionNavigationRef.current = selectionNavigation.requestId
        flashPassage(surface, [range])
      }
    })
    return () => cancelAnimationFrame(frame)
  }, [editor, isActive, selectionNavigation])

  useEffect(() => {
    if (!editor || !isActive) return undefined

    const refresh = () => {
      refreshPassiveSelectionDecorations(editor.state, editor.view.dispatch)
    }

    refresh()
    editor.on('selectionUpdate', refresh)
    editor.on('focus', refresh)
    editor.on('blur', refresh)
    return () => {
      editor.off('selectionUpdate', refresh)
      editor.off('focus', refresh)
      editor.off('blur', refresh)
    }
  }, [editor, isActive])

  useEffect(() => {
    if (!editor || !isActive || isReadOnly || !isEditorEmpty(editor)) return undefined

    const focusEmptyEditor = () => {
      if (editor.isDestroyed || !isActiveRef.current || !isEditorEmpty(editor)) return
      editor.commands.focus('start')
    }

    const timeoutId = window.setTimeout(focusEmptyEditor, 0)
    return () => {
      window.clearTimeout(timeoutId)
    }
  }, [editor, isActive, isReadOnly, tab.id, tab.content])

  useEffect(() => {
    activeSuggestionIdRef.current = activeSuggestionId
  }, [activeSuggestionId])

  useEffect(() => {
    if (activeSuggestionId && !activeSuggestion) {
      setActiveSuggestionId(null)
      setSuggestionCardPosition(null)
    }
  }, [activeSuggestion, activeSuggestionId])

  useEffect(() => {
    if (!editor) return
    refreshSuggestionDecorations(editor.state, editor.view.dispatch)
  }, [editor, activeSuggestionId])

  useEffect(() => () => window.clearTimeout(suggestionDismissTimer.current), [])

  useLayoutEffect(() => {
    if (!reviewFocusRequest) return
    suggestionCardRef.current?.focus()
  }, [reviewFocusRequest])

  useLayoutEffect(() => {
    if (!activeSuggestionId || !activeSuggestion) {
      if (suggestionCardPosition !== null) {
        setSuggestionCardPosition(null)
      }
      return undefined
    }

    const surface = surfaceRef.current
    const suggestionCard = suggestionCardRef.current
    if (!surface || !suggestionCard) return undefined

    const syncHoverPosition = () => {
      const suggestionNodes = findSuggestionNodes(surface, activeSuggestionId)
      const anchorRect = getCombinedRect(suggestionNodes)
      if (!anchorRect) {
        setSuggestionCardPosition(null)
        return
      }

      const nextPosition = getSuggestionCardPlacement({
        anchorRect,
        surfaceRect: surface.getBoundingClientRect(),
        cardSize: {
          width: suggestionCard.getBoundingClientRect().width,
          height: suggestionCard.getBoundingClientRect().height,
        },
        scroll: {
          top: surface.scrollTop,
          left: surface.scrollLeft,
        },
        viewport: {
          width: surface.clientWidth,
          height: surface.clientHeight,
        },
      })

      setSuggestionCardPosition((current) => {
        if (
          current &&
          current.top === nextPosition.top &&
          current.left === nextPosition.left &&
          current.placement === nextPosition.placement
        ) {
          return current
        }
        return nextPosition
      })
    }

    syncHoverPosition()

    const resizeObserver = new ResizeObserver(syncHoverPosition)
    resizeObserver.observe(surface)
    resizeObserver.observe(suggestionCard)

    findSuggestionNodes(surface, activeSuggestionId).forEach((node) => resizeObserver.observe(node))

    surface.addEventListener('scroll', syncHoverPosition, { passive: true })
    window.addEventListener('resize', syncHoverPosition)
    return () => {
      resizeObserver.disconnect()
      surface.removeEventListener('scroll', syncHoverPosition)
      window.removeEventListener('resize', syncHoverPosition)
    }
  }, [suggestionCardPosition, activeSuggestion, activeSuggestionId, suggestions, tab.content])

  const editButton = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => {
    const menu = editButton.current?.parentElement
    if (!editor || !menu) return
    const observer = new ResizeObserver(() => {
      if (!editor.isDestroyed && menu.isConnected) {
        editor.view.dispatch(editor.state.tr.setMeta('editorAiBubbleMenu', 'updatePosition'))
      }
    })
    observer.observe(menu)
    return () => observer.disconnect()
  }, [editor, onRunAiBubbleCommand])

  const { prompt: activationPrompt } = useAiActivationPrompt(
    isActive && bubbleMenuSelection.from !== bubbleMenuSelection.to ? bubbleMenuSelection : null,
    aiActivation,
  )
  const hasActivationPrompt = Boolean(activationPrompt)
  const shouldShowAiBubbleMenu = useCallback(({ state }: { state: EditorState }) => (
    isActive
    && (isAiFeaturesEnabled || hasActivationPrompt)
    && !isReadOnly
    && Boolean(editor?.isEditable)
    // Node selections (notably a horizontal rule selected for deletion) are
    // document-structure operations, never text a writer can rewrite.
    && hasAiBubbleMenuTextSelection(state)
    && ![...getLockedRanges(state), ...Object.values(getSuggestionRanges(state))]
      .some((range) => state.selection.from < range.to && state.selection.to > range.from)
  ), [editor, isActive, hasActivationPrompt, isAiFeaturesEnabled, isReadOnly, lockedRanges, suggestionState.suggestions])

  useEffect(() => {
    if (!editor || editor.isDestroyed) return undefined
    // Keep the plugin mounted and re-evaluate the existing selection when its
    // availability changes; updating BubbleMenu options alone does not do so.
    const frame = requestAnimationFrame(() => {
      if (editor.isDestroyed) return
      const show = shouldShowAiBubbleMenu({ state: editor.state })
      editor.view.dispatch(editor.state.tr.setMeta('editorAiBubbleMenu', show ? 'show' : 'hide'))
      if (show) editor.view.dispatch(editor.state.tr.setMeta('editorAiBubbleMenu', 'updatePosition'))
    })
    return () => cancelAnimationFrame(frame)
  }, [editor, shouldShowAiBubbleMenu])

  useLayoutEffect(() => {
    correctShortcutRef.current = editor
      ? () => handleAiBubbleCommand(AI_BUBBLE_MENU_COMMANDS[0])
      : null
  })

  if (!editor) {
    return null
  }

  const handleAcceptAll = () => {
    if (isReadOnly || !suggestions.length) return
    const result = applySuggestionChanges(editor, suggestions)
    suggestionStore.removeSuggestions(result.appliedIds)
    suggestionStore.discardSuggestions(result.droppedIds)
    if (result.warning) suggestionStore.setWarning(result.warning)
    else suggestionStore.clearWarning()
  }

  const handleRejectAll = () => {
    if (isReadOnly || !suggestions.length) return
    suggestionStore.removeSuggestions(suggestions.map((suggestion) => suggestion.id))
    suggestionStore.clearWarning()
  }

  const readingTimeMinutes = wordCount === 0 ? 0 : Math.ceil(wordCount / 200)

  const setWarningFromResult = (warning: string | null) => {
    if (warning) suggestionStore.setWarning(warning)
    else suggestionStore.clearWarning()
  }

  const getSuggestionsInDocumentOrder = () => {
    const ranges = getSuggestionRanges(editor.state)
    return suggestions
      .filter((suggestion) => ranges[suggestion.id])
      .sort((left, right) => ranges[left.id].from - ranges[right.id].from)
  }

  const activateSuggestion = (suggestionId: string, options?: { scrollIntoView?: boolean }) => {
    window.clearTimeout(suggestionDismissTimer.current)
    const range = getSuggestionRanges(editor.state)[suggestionId]
    if (!range) return

    setActiveSuggestionId(suggestionId)
    setReviewFocusRequest((request) => request + 1)
    if (options?.scrollIntoView) {
      editor.chain().setTextSelection({ from: range.from, to: range.to }).scrollIntoView().run()
    }
  }

  const closeSuggestionCard = () => {
    window.clearTimeout(suggestionDismissTimer.current)
    setActiveSuggestionId(null)
    setSuggestionCardPosition(null)
  }

  const getRemainingSuggestionIdAfter = (suggestionId: string) => {
    const inOrder = getSuggestionsInDocumentOrder()
    const index = inOrder.findIndex((suggestion) => suggestion.id === suggestionId)
    const remaining = inOrder.filter((suggestion) => suggestion.id !== suggestionId)
    return (remaining[index] ?? remaining[index - 1])?.id ?? null
  }

  const continueReviewWith = (suggestionId: string | null) => {
    if (suggestionId) {
      activateSuggestion(suggestionId, { scrollIntoView: true })
    } else {
      closeSuggestionCard()
    }
  }

  const navigateSuggestion = (direction: -1 | 1) => {
    if (!activeSuggestion) return

    const inOrder = getSuggestionsInDocumentOrder()
    const index = inOrder.findIndex((suggestion) => suggestion.id === activeSuggestion.id)
    const next = inOrder[index + direction]
    if (next) activateSuggestion(next.id, { scrollIntoView: true })
  }

  const handleAccept = (suggestion: Suggestion) => {
    if (isReadOnly) {
      return
    }
    const nextSuggestionId = getRemainingSuggestionIdAfter(suggestion.id)
    const result = applySuggestionChanges(editor, [suggestion])
    suggestionStore.removeSuggestions(result.appliedIds)
    suggestionStore.discardSuggestions(result.droppedIds)
    setWarningFromResult(result.warning)
    continueReviewWith(nextSuggestionId)
  }

  const handleReject = (suggestion: Suggestion) => {
    if (isReadOnly) {
      return
    }
    const nextSuggestionId = getRemainingSuggestionIdAfter(suggestion.id)
    suggestionStore.removeSuggestions([suggestion.id])
    suggestionStore.clearWarning()
    continueReviewWith(nextSuggestionId)
  }

  const handleSuggestionHover = (event: MouseEvent<HTMLDivElement>) => {
    if (suggestionCardRef.current?.contains(document.activeElement)) return
    const interaction = getSuggestionCardInteraction(event.target, surfaceRef.current, suggestionCardRef.current)
    if (interaction.type !== 'dismiss') {
      window.clearTimeout(suggestionDismissTimer.current)
      if (interaction.type === 'show') setActiveSuggestionId(interaction.suggestionNode.dataset.suggestionId ?? null)
    }
  }

  const dismissSuggestionPreview = () => {
    if (!activeSuggestionId || suggestionCardRef.current?.contains(document.activeElement)) return
    window.clearTimeout(suggestionDismissTimer.current)
    // Let the pointer cross the gap between the text and its detail card.
    suggestionDismissTimer.current = window.setTimeout(closeSuggestionCard, 200)
  }

  const handleFocusCapture = (event: FocusEvent<HTMLDivElement>) => {
    if (suggestionCardRef.current?.contains(event.target as Node)) return
    closeSuggestionCard()
  }

  const handleClickCapture = (event: MouseEvent<HTMLDivElement>) => {
    const linkTarget = getLinkTarget(event.target)
    if (linkTarget && event.button === 0) {
      const appDeeplinkHash = getAppDeeplinkHash(
        linkTarget.getAttribute('href') ?? linkTarget.href,
      )

      if (appDeeplinkHash) {
        event.preventDefault()
        window.location.hash = appDeeplinkHash
        return
      }

      if (isModifierOpenClick(event)) {
        event.preventDefault()
        window.open(linkTarget.href, '_blank', 'noopener,noreferrer')
        return
      }
    }

    const interaction = getSuggestionCardInteraction(event.target, surfaceRef.current, suggestionCardRef.current)
    if (interaction.type === 'show') {
      setActiveSuggestionId(interaction.suggestionNode.dataset.suggestionId ?? null)
      return
    }
    if (interaction.type === 'dismiss') {
      closeSuggestionCard()
    }
  }

  const handleBlankEditorAreaMouseDown = (event: MouseEvent<HTMLDivElement>) => {
    if (event.button !== 0 || event.defaultPrevented) {
      return
    }

    const target = event.target instanceof HTMLElement ? event.target : null
    if (target?.closest('.ProseMirror, .suggestion-hover-card, video')) {
      return
    }

    event.preventDefault()
    editor.commands.focus(getBlankEditorAreaFocusPosition(editor, event), { scrollIntoView: false })
  }

  const handleSuggestionCardKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!activeSuggestion) return

    if (event.key === 'Escape') {
      event.preventDefault()
      closeSuggestionCard()
      return
    }

    if (event.shiftKey && ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown'].includes(event.key)) {
      event.preventDefault()
      const direction = event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 1
      navigateSuggestion(direction)
      return
    }

    if (isReadOnly) return
    if (event.key.toLowerCase() === 'a') {
      event.preventDefault()
      handleAccept(activeSuggestion)
    } else if (event.key.toLowerCase() === 'r') {
      event.preventDefault()
      handleReject(activeSuggestion)
    }
  }

  function handleAiBubbleCommand(command: AiBubbleMenuCommand) {
    if (
      !editor
      || !isAiFeaturesEnabled
      || !isAssistantAvailable
      || !onRunAiBubbleCommand
      || !shouldShowAiBubbleMenu({ state: editor.state })
      || requestAbortControllersRef.current.size >= MAX_RUNNING_BUBBLE_REWRITE_REQUESTS
    ) {
      return
    }

    const { selection: currentSelection, doc } = editor.state
    const selectedText = currentSelection.empty ? '' : doc.textBetween(currentSelection.from, currentSelection.to, '\n')
    if (!selectedText.trim()) {
      return
    }
    const from = currentSelection instanceof AllSelection
      ? TextSelection.near(doc.resolve(currentSelection.from), 1).from
      : currentSelection.from
    const to = currentSelection instanceof AllSelection
      ? TextSelection.near(doc.resolve(currentSelection.to), -1).to
      : currentSelection.to
    const id = `bubble-lock-${nextLockedRangeIdRef.current++}`
    const selection: BubbleRewriteSelection = {
      id,
      from,
      to,
      documentId: tab.id,
      documentName: tab.name,
      selectedText,
    }
    const abortController = new AbortController()
    setBubbleMenuSelection({ from, to })
    requestAbortControllersRef.current.set(id, abortController)
    setLockedRanges((current) => [...current, { ...selection, status: 'running' }])
    editor.view.dispatch(editor.state.tr.setSelection(TextSelection.near(doc.resolve(to), -1)))
    editor.commands.focus()
    void Promise.resolve(onRunAiBubbleCommand(command, selection, abortController.signal))
      .then(() => {
        if (abortController.signal.aborted) return
        requestAbortControllersRef.current.delete(id)
        setLockedRanges((current) => current.map((range) => (
          range.id === id ? { ...range, status: 'succeeded' } : range
        )))
        requestDismissTimersRef.current.set(id, window.setTimeout(() => {
          setLockedRanges((current) => current.filter((range) => range.id !== id))
          requestDismissTimersRef.current.delete(id)
        }, 1_000))
      })
      .catch((error: unknown) => {
        if (abortController.signal.aborted) return
        requestAbortControllersRef.current.delete(id)
        const message = error instanceof Error && error.message.trim()
          ? error.message
          : 'Bubble Rewrite Request failed.'
        setLockedRanges((current) => current.map((range) => (
          range.id === id ? { ...range, status: 'failed', error: message } : range
        )))
        requestDismissTimersRef.current.set(id, window.setTimeout(() => {
          setLockedRanges((current) => current.filter((range) => range.id !== id))
          requestDismissTimersRef.current.delete(id)
        }, 5_000))
      })
  }

  const handleAddSelectionToChat = () => {
    const clean = documentWithoutProposals(editor.state)
    const { from, to } = clean.selection
    const text = from !== to ? clean.doc.textBetween(from, to, '\n') : ''
    if (!text.trim()) return

    onAddSelectionToChat?.({
      documentId: tab.id,
      documentName: tab.name,
      text,
      passage: { from, to, fingerprint: fingerprint(clean.doc.toString()) },
    })
  }

  const handleSendBubbleActionToChat = (actionId: string) => {
    const clean = documentWithoutProposals(editor.state)
    const { from, to } = clean.selection
    const text = from !== to ? clean.doc.textBetween(from, to, '\n') : ''
    if (!text.trim() || !isAssistantAvailable) return
    onSendBubbleActionToChat?.(actionId, { documentId: tab.id, documentName: tab.name, text })
  }

  const cancelBubbleRewriteRequest = (id: string) => {
    requestAbortControllersRef.current.get(id)?.abort()
    requestAbortControllersRef.current.delete(id)
    const dismissTimer = requestDismissTimersRef.current.get(id)
    if (dismissTimer !== undefined) {
      window.clearTimeout(dismissTimer)
      requestDismissTimersRef.current.delete(id)
    }
    setLockedRanges((current) => current.filter((range) => range.id !== id))
  }

  const selectionHasReservedRange = bubbleMenuSelection.from !== bubbleMenuSelection.to
    && [...runningLockedRanges, ...Object.values(getSuggestionRanges(editor.state))]
      .some((range) => bubbleMenuSelection.from < range.to && bubbleMenuSelection.to > range.from)

  const handleChapterNavigationToggle = () => {
    setIsChapterNavigationCollapsed((isCollapsed) => !isCollapsed)
  }

  const handleEditorContentClick = () => {
    setIsChapterNavigationCollapsed(true)
  }

  const handleChapterNavigationJump = (item: TableOfContentDataItem) => {
    const surface = surfaceRef.current
    if (!surface) return

    const surfaceRect = surface.getBoundingClientRect()
    const itemRect = item.dom.getBoundingClientRect()
    const top = itemRect.top - surfaceRect.top + surface.scrollTop
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

    if (typeof surface.scrollTo === 'function') {
      surface.scrollTo({ top, behavior: reducedMotion ? 'auto' : 'smooth' })
    } else {
      surface.scrollTop = top
      surface.dispatchEvent(new Event('scroll'))
    }

    if (isChapterNavigationNarrow) {
      setIsChapterNavigationCollapsed(true)
    }
  }

  const suggestionNavigation = activeSuggestion
    ? (() => {
        const inOrder = getSuggestionsInDocumentOrder()
        const index = inOrder.findIndex((suggestion) => suggestion.id === activeSuggestion.id)
        return {
          hasPrevious: index > 0,
          hasNext: index !== -1 && index < inOrder.length - 1,
        }
      })()
    : { hasPrevious: false, hasNext: false }

  return (
    <>
      <EditorToolbar
        editor={editor}
        activeTab={tab}
        isReadOnly={isReadOnly}
        panelSize={panelSize}
        suggestionActionCount={suggestions.length}
        onAcceptAll={handleAcceptAll}
        onRejectAll={handleRejectAll}
        saveStatus={saveStatus}
        onRetrySave={onRetrySave}
      />
      {notices}
    <div
      ref={surfaceRef}
      className={`editor-surface ${isActive ? 'is-active' : 'is-hidden'}`}
      onMouseOver={handleSuggestionHover}
      onMouseOut={dismissSuggestionPreview}
      onFocusCapture={handleFocusCapture}
      onClickCapture={handleClickCapture}
    >
      {lockedRanges.map((request) => {
        const position = requestStatusPositions[request.id]
        if (!position) return null
        return (
          <div
            key={request.id}
            className={`bubble-rewrite-status bubble-rewrite-status--${request.status}`}
            style={{ top: `${position.top}px`, left: `${position.left}px` }}
          >
            {request.status === 'running' ? (
              <button
                type="button"
                className="bubble-rewrite-status-button"
                aria-label="Cancel Bubble Rewrite Request"
                onClick={() => cancelBubbleRewriteRequest(request.id)}
              >
                <span className="bubble-rewrite-status-spinner" aria-hidden="true" />
                <span className="bubble-rewrite-status-stop" aria-hidden="true">■</span>
              </button>
            ) : (
              <span className="bubble-rewrite-status-outcome" aria-label={request.status === 'succeeded' ? 'Rewrite complete' : 'Rewrite failed'}>
                {request.status === 'succeeded' ? '✓' : '×'}
              </span>
            )}
            {request.status === 'failed' ? (
              <div className="bubble-rewrite-error-callout" data-placement={position.calloutSide} role="alert">
                {request.error}
              </div>
            ) : null}
          </div>
        )
      })}
      {onRunAiBubbleCommand || onAddSelectionToChat ? (
        <BubbleMenu
          editor={editor}
          pluginKey="editorAiBubbleMenu"
          className={`editor-ai-bubble-menu${selectionHasReservedRange ? ' is-reserved' : ''}`}
          shouldShow={shouldShowAiBubbleMenu}
          options={{ shift: { crossAxis: true, padding: 8 }, onHide: () => setEditInstruction(null) }}
        >
          {activationPrompt ?? (
            <>
              <div onMouseDown={(event) => event.preventDefault()}>
                <GeminiModelPicker
                  modelOptions={modelOptions}
                  selectedModelId={selectedModelId}
                  isDisabled={!isAssistantAvailable}
                  missingApiKeyMessage={missingApiKeyMessage}
                  onSelectModel={onSelectModel}
                  onOpenSettings={onOpenSettings}
                />
              </div>
              {onRunAiBubbleCommand ? bubbleCommands.map((command) => (
                <button
                  key={command.id}
                  type="button"
                  className="editor-ai-bubble-menu-command"
                  data-tooltip={command.label}
                  disabled={!isAssistantAvailable || isAtBubbleRewriteCapacity}
                  aria-describedby={
                    isAtBubbleRewriteCapacity ? 'bubble-rewrite-capacity-message' : undefined
                  }
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => handleAiBubbleCommand(command)}
                >
                  <BubbleActionIcon mode="edit-text" />
                  {command.label}
                </button>
              )) : null}
              {onSendBubbleActionToChat ? chatBubbleActions.map((action) => (
                <button
                  key={action.id}
                  type="button"
                  className="editor-ai-bubble-menu-command"
                  data-tooltip={action.label}
                  disabled={!isAssistantAvailable}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => handleSendBubbleActionToChat(action.id)}
                >
                  <BubbleActionIcon mode="send-to-chat" />
                  {action.label}
                </button>
              )) : null}
              {isAtBubbleRewriteCapacity ? (
                <span id="bubble-rewrite-capacity-message" className="editor-ai-bubble-menu-capacity" role="status">
                  Three of three corrections are running.
                </span>
              ) : null}
              {onRunAiBubbleCommand ? (
                <button
                  type="button"
                  className="editor-ai-bubble-menu-command editor-ai-bubble-menu-chat"
                  ref={editButton}
                  aria-label="Custom edit"
                  data-tooltip="Write your own edit instructions"
                  aria-expanded={editInstruction !== null}
                  disabled={!isAssistantAvailable || isAtBubbleRewriteCapacity}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => setEditInstruction(editInstruction === null ? '' : null)}
                >
                  <svg aria-hidden="true" width="16" height="16" fill="currentColor" viewBox="0 0 16 16">
                    <path d="M15.502 1.94a.5.5 0 0 1 0 .706L14.459 3.69l-2-2L13.502.646a.5.5 0 0 1 .707 0l1.293 1.293zm-1.75 2.456-2-2L4.939 9.21a.5.5 0 0 0-.121.196l-.805 2.414a.25.25 0 0 0 .316.316l2.414-.805a.5.5 0 0 0 .196-.12l6.813-6.814z" />
                    <path fillRule="evenodd" d="M1 13.5A1.5 1.5 0 0 0 2.5 15h11a1.5 1.5 0 0 0 1.5-1.5v-6a.5.5 0 0 0-1 0v6a.5.5 0 0 1-.5.5h-11a.5.5 0 0 1-.5-.5v-11a.5.5 0 0 1 .5-.5H9a.5.5 0 0 0 0-1H2.5A1.5 1.5 0 0 0 1 2.5z" />
                  </svg>
                </button>
              ) : null}
              {onAddSelectionToChat ? (
                <SelectionChatButton onAddAction={onAddAction} sendSelectionsImmediately={sendSelectionsImmediately} onClick={handleAddSelectionToChat} />
              ) : null}
              {editInstruction !== null ? (
                <form className="bubble-edit-instruction" onSubmit={(event) => {
                  event.preventDefault()
                  const prompt = editInstruction.trim()
                  if (!prompt) return
                  handleAiBubbleCommand({ ...AI_BUBBLE_MENU_COMMANDS[0], id: 'custom-edit', label: 'Custom edit', prompt })
                }}>
                  <textarea
                    autoFocus
                    className="chat-textarea"
                    rows={1}
                    aria-label="Edit instructions"
                    placeholder="How should the selection change?"
                    value={editInstruction}
                    onChange={(event) => setEditInstruction(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.nativeEvent.isComposing) return
                      if (event.key === 'Escape') {
                        event.preventDefault()
                        setEditInstruction(null)
                        editor.commands.focus()
                      } else if (event.key === 'Enter' && !event.shiftKey) {
                        event.preventDefault()
                        event.currentTarget.form?.requestSubmit()
                      }
                    }}
                  />
                  <button type="submit" className="chat-send" aria-label="Send edit instructions" disabled={!editInstruction.trim() || !isAssistantAvailable || isAtBubbleRewriteCapacity}>
                    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20" fill="currentColor">
                      <path d="M16.25 10 4.5 4.75 8 10l-3.5 5.25L16.25 10Z" />
                    </svg>
                  </button>
                </form>
              ) : null}
            </>
          )}
        </BubbleMenu>
      ) : null}
      <ChapterNavigation
        items={isActive ? chapterNavigationItems : []}
        isCollapsed={isChapterNavigationCollapsed}
        isNarrow={isChapterNavigationNarrow}
        onNavigate={handleChapterNavigationJump}
        onToggle={handleChapterNavigationToggle}
      />
      <div className="editor-content-shell" onClick={handleEditorContentClick} onMouseDown={handleBlankEditorAreaMouseDown}>
        <EditorContent editor={editor} className="editor-content" />
        <div className="editor-document-stats" aria-label="Document statistics" aria-live="polite">
          <span>Words: {wordCount}</span>
          <span aria-hidden="true"> · </span>
          <span>{readingTimeMinutes} min read</span>
        </div>
      </div>
      {activeSuggestion ? (
        <div
          ref={suggestionCardRef}
          className="suggestion-hover-card"
          data-placement={suggestionCardPosition?.placement}
          style={
            suggestionCardPosition
              ? { top: `${suggestionCardPosition.top}px`, left: `${suggestionCardPosition.left}px` }
              : { visibility: 'hidden' }
          }
          role="dialog"
          aria-label="Suggestion details"
          aria-modal="false"
          tabIndex={-1}
          onKeyDown={handleSuggestionCardKeyDown}
          onClick={(event) => {
            const target = event.target instanceof HTMLElement ? event.target : null
            if (!target?.closest('button')) activateSuggestion(activeSuggestion.id)
          }}
        >
          <p className="suggestion-hover-meta">
            <strong>Author:</strong> {activeSuggestion.author}
          </p>
          <p className="suggestion-hover-meta">
            <strong>Reason:</strong> {activeSuggestion.reason}
          </p>
          <div className="suggestion-hover-actions">
            <button
              type="button"
              className="suggestion-hover-action-button"
              disabled={isReadOnly}
              onClick={() => handleAccept(activeSuggestion)}
            >
              Accept (A)
            </button>
            <button
              type="button"
              className="suggestion-hover-action-button is-secondary"
              disabled={isReadOnly}
              onClick={() => handleReject(activeSuggestion)}
            >
              Reject (R)
            </button>
            {(suggestionNavigation.hasPrevious || suggestionNavigation.hasNext) && <div className="suggestion-hover-navigation" role="group" aria-label="Suggestion navigation">
              <span data-tooltip="Previous suggestion (Shift + Left / Up)">
                <button
                  type="button"
                  className="suggestion-hover-navigation-button"
                  aria-label="Previous suggestion"
                disabled={!suggestionNavigation.hasPrevious}
                onClick={() => navigateSuggestion(-1)}
              >
                  <span className="suggestion-hover-navigation-icon suggestion-hover-navigation-icon--previous" aria-hidden="true" />
                </button>
              </span>
              <span data-tooltip="Next suggestion (Shift + Right / Down)">
                <button
                  type="button"
                  className="suggestion-hover-navigation-button"
                  aria-label="Next suggestion"
                disabled={!suggestionNavigation.hasNext}
                onClick={() => navigateSuggestion(1)}
              >
                  <span className="suggestion-hover-navigation-icon suggestion-hover-navigation-icon--next" aria-hidden="true" />
                </button>
              </span>
            </div>}
          </div>
        </div>
      ) : null}
    </div>
    </>
  )
}

function selectGroupTab(tabs: OpenTab[], activeId: string | null, previousId: string | null, order: string[]) {
  if (tabs.some((tab) => tab.id === activeId)) return activeId
  if (previousId) {
    if (tabs.some((tab) => tab.id === previousId)) return previousId
    for (let index = order.indexOf(previousId) - 1; index >= 0; index--) {
      if (tabs.some((tab) => tab.id === order[index])) return order[index]
    }
  }
  return tabs[0]?.id ?? null
}

type EditorPanelProps = {
  selectionAfterCloseRef?: React.Ref<(closing: ReadonlySet<string>) => string | null>
  chatView?: ReactNode
  onCloseChat?: () => boolean
  onOpenChat?: () => void
  onOpenExplorer?: () => void
  onOpenHelp?: () => void
  openTabs: OpenTab[]
  activeTabId: string | null
  persistSplitLayout?: boolean
  splitResetVersion?: number
  restoredDocumentIds?: Readonly<Record<string, string>>
  /** True only while the app settles its first local workspace restoration. */
  isInitialWorkspaceRestorePending?: boolean
  isReadOnly?: boolean
  readOnlyNotice?: string | null
  tabWarnings?: Record<string, string>
  onDismissTabWarning?: (tabId: string) => void
  panelSize: number
  closeConfirmState?: CloseConfirmState | null
  closeConfirmTab?: OpenTab | null
  onCloseTab: (tabId: string) => void
  onInvalidContent?: (tab: OpenTab) => void
  onCloseOtherTabs?: (tabId: string) => void
  onCloseAllTabs?: (tabId: string) => void
  favorites?: FileNode[]
  onToggleFavorite?: (file: FileNode) => void
  onCancelCloseTabs?: () => void
  onCancelCloseTab?: () => void
  onDiscardAndCloseTabs?: () => void
  onDiscardAndCloseTab?: (tabId: string) => void
  onSaveTab?: (tabId: string) => void | Promise<unknown>
  tabSaveStates?: Record<string, 'saving' | 'saved' | 'error' | 'paused'>
  onSaveAndCloseTabs?: () => void | Promise<unknown>
  onSaveAndCloseTab?: (tabId: string) => void | Promise<unknown>
  onOpenPromptBuilder?: () => void
  onSelectTab: (tabId: string) => void
  onLockTab?: (tabId: string) => void
  onContentChange: (tabId: string, content: string) => void
  onPdfMutation?: (tabId: string, serializePdf: () => Promise<Uint8Array>) => void
  persistedPdfRevisions?: Readonly<Record<string, number>>
  readPersistedPdf?: (tabId: string) => Promise<File>
  sourceNavigation?: { documentId: string, requestId: string, source: WritingiAttachmentSnapshot['source'], citation?: { excerpt: string, pageNumber?: number } } | null
  /** Kept by the application for this browser session only. */
  highlightContextSelections?: Readonly<Record<string, readonly string[]>>
  onHighlightContextSelectionChange?: (tabId: string, selectedHighlightIds: string[]) => void
  onSavedHighlightsChange?: (tabId: string, highlights: PrioritizedPdfHighlight[]) => void
  isAiFeaturesEnabled?: boolean
  aiActivation?: AiActivation
  isAssistantAvailable?: boolean
  modelOptions?: readonly AssistantModelOption[]
  selectedModelId?: string
  missingApiKeyMessage?: string | null
  onRunAiBubbleCommand?: (command: AiBubbleMenuCommand, selection: BubbleRewriteSelection, signal: AbortSignal) => void | Promise<void>
  bubbleCommands?: readonly AiBubbleMenuCommand[]
  chatBubbleActions?: readonly BubbleAction[]
  onSendBubbleActionToChat?: (actionId: string, selection: EditorSelectionChatSource) => void
  onSendPdfBubbleActionToChat?: (actionId: string, selection: PdfSelectionChatSource) => void
  onAddSelectionToChat?: (selection: EditorSelectionChatSource) => void
  onAddPdfSelectionToChat?: (selection: PdfSelectionChatSource) => void
  sendSelectionsImmediately?: boolean
  onSelectModel?: (modelId: string) => void
  onOpenSettings?: () => void
}

type EditorConfirmDialogAction = {
  label: string
  onClick: () => void | Promise<unknown>
  secondary?: boolean
}

export function EditorConfirmDialog({
  title,
  description,
  labelledBy,
  describedBy,
  listItems = [],
  actions,
}: {
  title: string
  description: ReactNode
  labelledBy: string
  describedBy: string
  listItems?: ReactNode[]
  actions: EditorConfirmDialogAction[]
}) {
  return (
    <div className="editor-confirm-overlay" role="presentation">
      <div
        className="editor-confirm-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
      >
        <h3 id={labelledBy}>{title}</h3>
        <p id={describedBy}>{description}</p>
        {listItems.length ? (
          <ul className="editor-confirm-list">
            {listItems.map((item, index) => (
              <li key={index}>
                {item}
              </li>
            ))}
          </ul>
        ) : null}
        <div className="editor-confirm-actions">
          {actions.map((action) => (
            <button
              key={action.label}
              type="button"
              className={action.secondary ? 'is-secondary' : undefined}
              onClick={() => void action.onClick()}
            >
              {action.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

export function EditorPanel({
  selectionAfterCloseRef,
  chatView,
  onCloseChat,
  onOpenChat,
  onOpenExplorer,
  onOpenHelp,
  openTabs: documents,
  activeTabId,
  persistSplitLayout = false,
  splitResetVersion = 0,
  restoredDocumentIds,
  isInitialWorkspaceRestorePending = false,
  isReadOnly = false,
  readOnlyNotice = null,
  tabWarnings,
  onDismissTabWarning,
  panelSize,
  closeConfirmState = null,
  closeConfirmTab = null,
  onCloseTab,
  onInvalidContent,
  onCloseOtherTabs = () => undefined,
  onCloseAllTabs = () => undefined,
  favorites = [],
  onToggleFavorite,
  onCancelCloseTabs,
  onCancelCloseTab,
  onDiscardAndCloseTabs,
  onDiscardAndCloseTab,
  onSaveTab = () => undefined,
  tabSaveStates = {},
  onSaveAndCloseTabs,
  onSaveAndCloseTab,
  onOpenPromptBuilder,
  onSelectTab,
  onLockTab,
  onContentChange,
  onPdfMutation,
  persistedPdfRevisions = {},
  readPersistedPdf,
  sourceNavigation,
  highlightContextSelections = {},
  onHighlightContextSelectionChange,
  onSavedHighlightsChange,
  isAiFeaturesEnabled = false,
  aiActivation,
  isAssistantAvailable = false,
  modelOptions = [],
  selectedModelId = '',
  missingApiKeyMessage = null,
  onRunAiBubbleCommand,
  bubbleCommands = AI_BUBBLE_MENU_COMMANDS,
  chatBubbleActions = [],
  onSendBubbleActionToChat,
  onSendPdfBubbleActionToChat,
  onAddSelectionToChat,
  onAddPdfSelectionToChat,
  sendSelectionsImmediately = false,
  onSelectModel = () => undefined,
  onOpenSettings,
}: EditorPanelProps) {

  const panelRef = useRef<HTMLElement | null>(null)
  const splitGroupRef = useRef<GroupImperativeHandle | null>(null)
  const previousSplitResetVersion = useRef(splitResetVersion)
  const focusTabAfterMoveRef = useRef<string | null>(null)
  const focusAfterCloseRef = useRef<string | null>(null)
  const sourceTarget = useMemo(() => {
    if (!sourceNavigation) return null
    const { source, requestId, citation } = sourceNavigation
    if (citation) return { citation: { ...citation, requestId } }
    if (source.kind === 'pdf-highlight') return { highlight: { ...source, requestId } }
    if (source.kind === 'pdf-selection' && source.passages) return { selection: { passages: source.passages, requestId } }
    if (source.kind === 'editor-selection' && source.passage) return { editorSelection: { passage: source.passage, requestId } }
    return null
  }, [sourceNavigation])

  const [tabContextMenu, setTabContextMenu] = useState<TabContextMenuState | null>(null)
  const [draggedTabId, setDraggedTabId] = useState<string | null>(null)
  const [tabDrop, setTabDrop] = useState<{ id: string; after: boolean } | null>(null)
  const [initialSplit] = useState(() => persistSplitLayout ? loadEditorSplit() : null)
  const [tabOrder, setTabOrder] = useState<string[]>(initialSplit?.tabOrder ?? [])
  const [rightTabIds, setRightTabIds] = useState<string[]>(initialSplit?.rightTabIds ?? [])
  const [leftActiveTabId, setLeftActiveTabId] = useState<string | null>(initialSplit?.leftActiveTabId ?? activeTabId)
  const [rightActiveTabId, setRightActiveTabId] = useState<string | null>(initialSplit?.rightActiveTabId ?? null)
  const [splitWidth, setSplitWidth] = useState(initialSplit?.leftWidth ?? 50)
  const leftWidth = `calc((100% - var(--panel-handle-width)) * ${splitWidth / 100})`
  const rightWidth = `calc((100% - var(--panel-handle-width)) * ${(100 - splitWidth) / 100})`
  const [savedSplitWidth, setSavedSplitWidth] = useState(initialSplit?.leftWidth ?? 50)
  const previousPersistenceScope = useRef(persistSplitLayout)
  const hasChat = Boolean(chatView)
  const [hadChat, setHadChat] = useState(initialSplit?.chatOpen ?? false)
  const [newActionId, setNewActionId] = useState<string>()
  const hasPromptBuilder = documents.some((tab) => tab.kind === 'prompt-builder')
  const [hadPromptBuilder, setHadPromptBuilder] = useState(initialSplit?.tabOrder?.includes(promptBuilderTab.id) ?? false)
  // Assign the new Chat before remembering the active tab of either group.
  if (hasChat !== hadChat && !isInitialWorkspaceRestorePending) {
    setHadChat(hasChat)
    if (hasChat && !rightTabIds.includes(chatTab.id)) setRightTabIds([...rightTabIds, chatTab.id])
  }
  if (hasPromptBuilder !== hadPromptBuilder && !isInitialWorkspaceRestorePending) {
    setHadPromptBuilder(hasPromptBuilder)
    if (!hasPromptBuilder) setNewActionId(undefined)
    const builder = documents.find((tab) => tab.kind === 'prompt-builder')
    if (builder && !rightTabIds.includes(builder.id)) setRightTabIds((ids) => [...ids, builder.id])
  }
  const handleAddAction = () => {
    if (hasPromptBuilder) onSelectTab(promptBuilderTab.id)
    else onOpenPromptBuilder?.()
    setNewActionId(promptConfigStore.addBubbleAction())
  }

  // Keep mounted views in document order when the tab strip is rearranged.
  const views = useMemo(() => hasChat ? [...documents, chatTab] : documents, [documents, hasChat])
  const openTabs = useMemo(() => {
    const order = new Map(tabOrder.map((id, index) => [restoredDocumentIds?.[id] ?? id, index]))
    return [...views].sort((a, b) => (order.get(a.id) ?? Infinity) - (order.get(b.id) ?? Infinity))
  }, [views, tabOrder, restoredDocumentIds])
  const selectedTabId = openTabs.some((tab) => tab.id === activeTabId) ? activeTabId : openTabs[0]?.id
  const rightTabs = openTabs.filter((tab) => rightTabIds.includes(tab.id))
  const leftTabs = openTabs.filter((tab) => !rightTabIds.includes(tab.id))
  const split = rightTabs.length > 0 && leftTabs.length > 0
  const selectedLeft = selectGroupTab(leftTabs, activeTabId, leftActiveTabId, tabOrder)
  const selectedRight = selectGroupTab(rightTabs, activeTabId, rightActiveTabId, tabOrder)
  useImperativeHandle(selectionAfterCloseRef, () => (closing) => {
    const activeRight = rightTabIds.includes(activeTabId ?? '')
    const remaining = (activeRight ? rightTabs : leftTabs).filter((tab) => !closing.has(tab.id))
    const other = (activeRight ? leftTabs : rightTabs).filter((tab) => !closing.has(tab.id))
    return selectGroupTab(remaining, activeTabId, activeTabId, tabOrder)
      ?? selectGroupTab(other, null, activeRight ? selectedLeft : selectedRight, tabOrder)
  })
  useLayoutEffect(() => {
    const tabId = focusTabAfterMoveRef.current
    if (!tabId) return
    const tabButton = Array.from(panelRef.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]') ?? [])
      .find((button) => button.dataset.tabId === tabId)
    if (tabButton) {
      focusTabAfterMoveRef.current = null
      tabButton.focus()
    }
  }, [rightTabIds, openTabs])
  useLayoutEffect(() => {
    const closedTabId = focusAfterCloseRef.current
    if (!closedTabId || openTabs.some((tab) => tab.id === closedTabId)) return
    focusAfterCloseRef.current = null
    const buttons = Array.from(panelRef.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]') ?? [])
    const target = buttons.find((button) => button.dataset.tabId === activeTabId) ?? buttons[0] ?? panelRef.current
    target?.focus()
  }, [openTabs, activeTabId])
  useLayoutEffect(() => {
    if (!restoredDocumentIds) return
    setRightTabIds((ids) => ids.map((id) => restoredDocumentIds[id] ?? id))
    setLeftActiveTabId((id) => id ? restoredDocumentIds[id] ?? id : null)
    setRightActiveTabId((id) => id ? restoredDocumentIds[id] ?? id : null)
  }, [restoredDocumentIds])
  useEffect(() => {
    if (previousSplitResetVersion.current === splitResetVersion) return
    previousSplitResetVersion.current = splitResetVersion
    splitGroupRef.current?.setLayout({ 'editor-left': 50, 'editor-right': 50 })
    setSplitWidth(50)
    setSavedSplitWidth(50)
    if (hasChat) setRightTabIds([chatTab.id])
  }, [splitResetVersion, hasChat])
  useEffect(() => {
    if (isInitialWorkspaceRestorePending) return
    setLeftActiveTabId(selectedLeft)
    setRightActiveTabId(selectedRight)
  }, [isInitialWorkspaceRestorePending, selectedLeft, selectedRight])
  useLayoutEffect(() => {
    if (isInitialWorkspaceRestorePending) return
    setRightTabIds((ids) => {
      const current = ids.filter((id) => openTabs.some((tab) => tab.id === id))
      // Utility tabs keep their default side until a Document opens.
      if (current.length === openTabs.length && documents.some((tab) => tab.kind !== 'prompt-builder')) return []
      return current.length === ids.length ? ids : current
    })
  }, [isInitialWorkspaceRestorePending, openTabs, documents])
  useEffect(() => {
    if (isInitialWorkspaceRestorePending) return
    const ids = openTabs.map((tab) => tab.id)
    setTabOrder((current) => current.length === ids.length && current.every((id, index) => id === ids[index]) ? current : ids)
  }, [isInitialWorkspaceRestorePending, openTabs])
  useEffect(() => {
    if (previousPersistenceScope.current !== persistSplitLayout) {
      previousPersistenceScope.current = persistSplitLayout
      const restored = persistSplitLayout ? loadEditorSplit() : null
      setTabOrder(restored?.tabOrder?.map((id) => restoredDocumentIds?.[id] ?? id) ?? [])
      setRightTabIds(restored?.rightTabIds.map((id) => restoredDocumentIds?.[id] ?? id) ?? (hasChat ? [chatTab.id] : []))
      setLeftActiveTabId(restored?.leftActiveTabId ? restoredDocumentIds?.[restored.leftActiveTabId] ?? restored.leftActiveTabId : activeTabId)
      setRightActiveTabId(restored?.rightActiveTabId ? restoredDocumentIds?.[restored.rightActiveTabId] ?? restored.rightActiveTabId : null)
      const width = restored?.leftWidth ?? 50
      splitGroupRef.current?.setLayout({ 'editor-left': width, 'editor-right': 100 - width })
      setSplitWidth(width)
      setSavedSplitWidth(width)
      return
    }
    if (!persistSplitLayout || isInitialWorkspaceRestorePending) return
    saveEditorSplit({
      chatOpen: hasChat,
      tabOrder: openTabs.map((tab) => tab.id),
      rightTabIds: rightTabIds.filter((id) => openTabs.some((tab) => tab.id === id)),
      leftActiveTabId: selectedLeft,
      rightActiveTabId: selectedRight,
      leftWidth: savedSplitWidth,
    })
  }, [persistSplitLayout, isInitialWorkspaceRestorePending, openTabs, rightTabIds, selectedLeft, selectedRight, savedSplitWidth, activeTabId, restoredDocumentIds, hasChat])
  const resolvedCloseConfirmState = closeConfirmState
    ?? (closeConfirmTab ? { action: 'close-tab' as const, tabs: [closeConfirmTab] } : null)
  const handleCancelClose = () => {
    focusTabAfterMoveRef.current = null
    focusAfterCloseRef.current = null
    const cancelClose = onCancelCloseTabs ?? onCancelCloseTab
    cancelClose?.()
  }
  const handleDiscardClose = onDiscardAndCloseTabs
    ?? (closeConfirmTab && onDiscardAndCloseTab
      ? () => onDiscardAndCloseTab(closeConfirmTab.id)
      : () => undefined)
  const handleSaveClose = onSaveAndCloseTabs
    ?? (closeConfirmTab && onSaveAndCloseTab
      ? () => onSaveAndCloseTab(closeConfirmTab.id)
      : () => undefined)
  useEffect(() => {
    if (tabContextMenu && !openTabs.some((tab) => tab.id === tabContextMenu.tabId)) {
      setTabContextMenu(null)
    }
  }, [openTabs, tabContextMenu])

  const closeTabContextMenu = () => {
    setTabContextMenu(null)
  }

  const handleTabClick = (tabId: string) => {
    closeTabContextMenu()
    onSelectTab(tabId)
  }

  const handleTabClose = (tabId: string) => {
    closeTabContextMenu()
    if (split && (rightTabIds.includes(tabId) ? rightTabs : leftTabs).length === 1) {
      focusAfterCloseRef.current = tabId
    }
    if (tabId === chatTab.id) onCloseChat?.()
    else onCloseTab(tabId)
  }

  const openTabContextMenu = (tabId: string, position: { x: number; y: number }, triggerElement: HTMLElement) => {
    setTabContextMenu({
      tabId,
      ...position,
      triggerElement,
    })
  }

  const handleTabContextMenu = (event: MouseEvent<HTMLDivElement>, tabId: string) => {
    const triggerElement = event.currentTarget.querySelector<HTMLElement>('[role="tab"]')
    if (!triggerElement) return
    event.preventDefault()
    event.stopPropagation()
    openTabContextMenu(tabId, { x: event.clientX, y: event.clientY }, triggerElement)
  }

  const handleTabKeyboardContextMenu = (event: KeyboardEvent<HTMLButtonElement>, tabId: string) => {
    if (!isContextMenuKeyboardEvent(event)) return
    event.preventDefault()
    event.stopPropagation()
    openTabContextMenu(tabId, getContextMenuPosition(event.currentTarget), event.currentTarget)
  }

  const handleCloseOthers = (tabId: string) => {
    closeTabContextMenu()
    if (split) focusTabAfterMoveRef.current = tabId
    if (chatView && tabId !== chatTab.id && !onCloseChat?.()) return
    onCloseOtherTabs(tabId)
  }

  const handleCloseAll = (tabId: string) => {
    closeTabContextMenu()
    if (split) focusAfterCloseRef.current = tabId
    if (chatView && !onCloseChat?.()) return
    onCloseAllTabs(tabId)
  }

  const closeConfirmTabs = resolvedCloseConfirmState?.tabs ?? []
  const isMultiCloseConfirm = closeConfirmTabs.length > 1
  const closeConfirmCopy = resolvedCloseConfirmState
    ? resolvedCloseConfirmState.action === 'close-all'
      ? {
          saveLabel: 'Save and close all',
          headingText: 'Closing all tabs will discard them.',
        }
      : resolvedCloseConfirmState.action === 'close-others'
        ? {
            saveLabel: 'Save and close others',
            headingText: 'Closing the other tabs will discard them.',
          }
        : {
            saveLabel: 'Save and close',
            headingText: 'What would you like to do?',
          }
    : null

  const moveTab = (tabId: string, side: 'left' | 'right') => {
    focusTabAfterMoveRef.current = tabId
    if (side === 'left') {
      const current = split ? rightTabIds : openTabs.map((tab) => tab.id)
      setRightTabIds(current.filter((id) => id !== tabId))
    } else {
      setRightTabIds((ids) => [...ids, tabId])
    }
    onLockTab?.(tabId)
    onSelectTab(tabId)
    closeTabContextMenu()
  }

  const reorderTab = (tabId: string, targetId: string, after: boolean) => {
    if (tabId === targetId) return
    const ids = openTabs.map((tab) => tab.id).filter((id) => id !== tabId)
    const targetIndex = ids.indexOf(targetId)
    if (targetIndex < 0) return
    ids.splice(targetIndex + (after ? 1 : 0), 0, tabId)
    setTabOrder(ids)
  }

  const dropTarget = (side: 'left' | 'right'): React.HTMLAttributes<HTMLDivElement> => {
    if (!draggedTabId || !openTabs.some((tab) => tab.id === draggedTabId)) return {}
    const targetTabs = side === 'right' ? rightTabs : leftTabs
    const lastTab = targetTabs.at(-1)
    return {
      onDragOver: (event) => {
        event.preventDefault()
        if (lastTab && lastTab.id !== draggedTabId) setTabDrop({ id: lastTab.id, after: true })
      },
      onDragLeave: () => setTabDrop(null),
      onDrop: (event) => {
        event.preventDefault()
        if (lastTab) reorderTab(draggedTabId, lastTab.id, true)
        setTabDrop(null)
        setDraggedTabId(null)
        if (!targetTabs.some((tab) => tab.id === draggedTabId)) moveTab(draggedTabId, side)
      },
    }
  }

  const contextMenuTab = openTabs.find((tab) => tab.id === tabContextMenu?.tabId)
  const contextGroupTabs = !split ? openTabs : rightTabIds.includes(tabContextMenu?.tabId ?? '') ? rightTabs : leftTabs
  const contextTabIndex = contextGroupTabs.findIndex((tab) => tab.id === tabContextMenu?.tabId)
  const tabContextMenuActions: ContextMenuAction[] = tabContextMenu
    ? [
      { id: 'close', label: 'Close', onSelect: () => handleTabClose(tabContextMenu.tabId) },
      { id: 'close-others', label: 'Close Others', onSelect: () => handleCloseOthers(tabContextMenu.tabId) },
      { id: 'close-all', label: 'Close All', onSelect: () => handleCloseAll(tabContextMenu.tabId) },
      ...(contextTabIndex > 0 ? [{
        id: 'move-left', label: 'Move left', onSelect: () => {
          focusTabAfterMoveRef.current = tabContextMenu.tabId
          reorderTab(tabContextMenu.tabId, contextGroupTabs[contextTabIndex - 1].id, false)
          closeTabContextMenu()
        },
      }] : []),
      ...(contextTabIndex >= 0 && contextTabIndex < contextGroupTabs.length - 1 ? [{
        id: 'move-right', label: 'Move right', onSelect: () => {
          focusTabAfterMoveRef.current = tabContextMenu.tabId
          reorderTab(tabContextMenu.tabId, contextGroupTabs[contextTabIndex + 1].id, true)
          closeTabContextMenu()
        },
      }] : []),
      ...(openTabs.length > 1 ? [{
        id: 'move-group',
        label: split ? 'Move to other group' : 'Move to new group',
        onSelect: () => moveTab(tabContextMenu.tabId, rightTabIds.includes(tabContextMenu.tabId) ? 'left' : 'right'),
      }] : []),
      ...(contextMenuTab && contextMenuTab !== chatTab && contextMenuTab.kind !== 'prompt-builder' && isExplorerFavoriteEligible({
        name: contextMenuTab.name,
        isFolder: false,
        isPlaceholder: false,
        canFavorite: Boolean(onToggleFavorite),
      }) ? [{
        id: 'toggle-favorite',
        label: favorites.some((favorite) => (favorite.documentId ?? favorite.id) === contextMenuTab.id)
          ? 'Remove from Favorites'
          : 'Add to Favorites',
        onSelect: () => onToggleFavorite?.({ id: contextMenuTab.id, name: contextMenuTab.name, kind: 'file' }),
      }] : []),
    ]
    : []



  return (
    <section
      ref={panelRef}
      tabIndex={-1}
      className={`panel panel--editor${split ? ' panel--editor-split' : ''}`}
      data-testid="panel-editor"
      data-panel-size={panelSize}
      aria-busy={isInitialWorkspaceRestorePending ? 'true' : 'false'}
    >
      {draggedTabId && !split && (
        <div
          className="editor-drop-edge"
          {...dropTarget('right')}
        >
          <span aria-hidden="true">+</span>
          <span>Split right</span>
        </div>
      )}
      {split ? (
        <Group
          className="editor-split-resize"
          orientation="horizontal"
          groupRef={splitGroupRef}
          defaultLayout={{ 'editor-left': savedSplitWidth, 'editor-right': 100 - savedSplitWidth }}
          onLayoutChange={(layout) => setSplitWidth(layout['editor-left'])}
          onLayoutChanged={(layout) => setSavedSplitWidth(layout['editor-left'])}
        >
          <Panel id="editor-left" minSize="15%" />
          <Separator className="panel-handle editor-split-handle" aria-label="Resize document groups" />
          <Panel id="editor-right" minSize="15%" />
        </Group>
      ) : null}
      <div className="editor-chrome">
        <div className="panel-header panel-header--editor">
          {isInitialWorkspaceRestorePending ? (
            <div className="editor-tabs editor-tabs--restoration" aria-hidden="true">
              <span className="workspace-restoration-tab" />
              <span className="workspace-restoration-tab workspace-restoration-tab--short" />
            </div>
          ) : openTabs.length ? (
            <div className="editor-tab-groups">
              {(split ? [leftTabs, rightTabs] : [openTabs]).map((tabs, groupIndex) => (
            <div
              key={groupIndex}
              className="editor-tabs"
              role="tablist"
              aria-label={split ? (groupIndex === 0 ? 'Left group tabs' : 'Right group tabs') : 'Open tabs'}
              style={split ? {
                flex: `0 0 ${groupIndex === 0 ? leftWidth : rightWidth}`,
                marginLeft: groupIndex === 1 ? 'var(--panel-handle-width)' : undefined,
              } : undefined}
              {...dropTarget(groupIndex === 0 ? 'left' : 'right')}
            >
              {tabs.map((tab) => {
                const isActive = split ? tab.id === (groupIndex === 0 ? selectedLeft : selectedRight) : tab.id === selectedTabId
                const isPreview = !tab.isPinned
                return (
                  <div
                    key={tab.id}
                    className={`editor-tab ${isActive ? 'is-active' : ''} ${isPreview ? 'is-preview' : 'is-locked'}${tabDrop?.id === tab.id ? (tabDrop.after ? ' is-drop-after' : ' is-drop-before') : ''}`}
                    data-tab-state={isPreview ? 'preview' : 'locked'}
                    draggable={openTabs.length > 1}
                    onDragStart={(event) => {
                      event.dataTransfer.effectAllowed = 'move'
                      setDraggedTabId(tab.id)
                    }}
                    onDragEnd={() => { setDraggedTabId(null); setTabDrop(null) }}
                    onDragOver={(event) => {
                      if (!draggedTabId) return
                      event.preventDefault()
                      event.stopPropagation()
                      if (draggedTabId === tab.id) { setTabDrop(null); return }
                      const rect = event.currentTarget.getBoundingClientRect()
                      const after = event.clientX > rect.left + rect.width / 2
                      setTabDrop((current) => current?.id === tab.id && current.after === after ? current : { id: tab.id, after })
                    }}
                    onDragLeave={(event) => {
                      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setTabDrop(null)
                    }}
                    onDrop={(event) => {
                      if (!draggedTabId) return
                      event.preventDefault()
                      event.stopPropagation()
                      setTabDrop(null)
                      if (draggedTabId === tab.id) { setDraggedTabId(null); return }
                      const rect = event.currentTarget.getBoundingClientRect()
                      reorderTab(draggedTabId, tab.id, event.clientX > rect.left + rect.width / 2)
                      if (rightTabIds.includes(draggedTabId) !== rightTabIds.includes(tab.id)) {
                        moveTab(draggedTabId, rightTabIds.includes(tab.id) ? 'right' : 'left')
                      }
                      setDraggedTabId(null)
                    }}
                    onContextMenu={(event) => handleTabContextMenu(event, tab.id)}
                  >
                    <EditorTabButton
                      tab={tab}
                      isActive={isActive}
                      onClick={() => handleTabClick(tab.id)}
                      onDoubleClick={() => {
                        if (isPreview) onLockTab?.(tab.id)
                      }}
                      onKeyDown={(event) => handleTabKeyboardContextMenu(event, tab.id)}
                    />
                    <button
                      type="button"
                      className="tab-close"
                      aria-label={`Close ${tab.name}`}
                      onClick={() => handleTabClose(tab.id)}
                    >
                      <span aria-hidden="true">x</span>
                    </button>
                  </div>
                )
              })}
            </div>
              ))}
            </div>
          ) : (
            <div className="editor-tabs editor-tabs--empty" aria-hidden="true" />
          )}
        </div>
      </div>
      <div className="panel-body panel-body--editor">
        <div className={`editor-stack${split ? ' editor-stack--split' : ''}`}>
          {isInitialWorkspaceRestorePending ? (
            <div
              className="workspace-restoration-placeholder workspace-restoration-placeholder--editor"
              data-testid="editor-restoration-placeholder"
            >
              <div className="workspace-restoration-status" role="status" aria-live="polite" aria-label="Restoring workspace">
                Restoring workspace…
              </div>
              <div className="workspace-restoration-document" aria-hidden="true">
                <span className="workspace-restoration-line" />
                <span className="workspace-restoration-line" />
                <span className="workspace-restoration-line workspace-restoration-line--short" />
                <span className="workspace-restoration-line" />
              </div>
            </div>
          ) : openTabs.length ? (
            <>
              {views.map((tab) => {
                const warning = tabWarnings?.[tab.id]
                const notices = warning || readOnlyNotice ? <>
                  {warning ? <EditorNotice key={warning} message={warning} onDismiss={() => onDismissTabWarning?.(tab.id)} /> : null}
                  {readOnlyNotice && readOnlyNotice !== warning ? <EditorNotice key={readOnlyNotice} message={readOnlyNotice} /> : null}
                </> : null
                const isRight = rightTabIds.includes(tab.id)
                const isVisible = split ? tab.id === (isRight ? selectedRight : selectedLeft) : tab.id === selectedTabId
                return (
                <div
                  key={tab.id}
                  className={`editor-view-slot${tab.kind === 'pdf' || tab === chatTab ? ' editor-view-slot--full' : ''}`}
                  hidden={!isVisible}
                  style={split ? {
                    left: isRight ? `calc(${leftWidth} + var(--panel-handle-width))` : 0,
                    right: isRight ? 0 : undefined,
                    width: isRight ? undefined : leftWidth,
                  } : undefined}
                  onFocusCapture={() => { if (tab.id !== activeTabId) onSelectTab(tab.id) }}
                  onPointerDownCapture={() => { if (tab.id !== activeTabId) onSelectTab(tab.id) }}
                >
                {tab === chatTab
                  ? chatView
                  : tab.kind === 'prompt-builder'
                  ? <div className={`editor-tab-content editor-tab-content--prompt-builder ${isVisible ? 'is-active' : ''}`} hidden={!isVisible}><PromptBuilder newActionId={newActionId} /></div>
                  : tab.kind === 'pdf'
                  ? <PdfViewerTab
                      tab={tab}
                      notices={notices}
                      isActive={isVisible}
                      isReadOnly={isReadOnly}
                      onPdfMutation={(serializePdf) => onPdfMutation?.(tab.id, serializePdf)}
                      persistedRevision={persistedPdfRevisions[tab.id]}
                      readPersistedPdf={readPersistedPdf}
                      highlightNavigation={sourceNavigation?.documentId === tab.id ? sourceTarget?.highlight : null}
                      selectionNavigation={sourceNavigation?.documentId === tab.id ? sourceTarget?.selection : null}
                      citationNavigation={sourceNavigation?.documentId === tab.id ? sourceTarget?.citation : null}
                      selectedHighlightIds={highlightContextSelections[tab.id]}
                      onHighlightContextSelectionChange={onHighlightContextSelectionChange}
                      onSavedHighlightsChange={onSavedHighlightsChange}
                      onSaveTab={onSaveTab}
                      isSaving={tabSaveStates[tab.id] === 'saving'}
                      isAiFeaturesEnabled={isAiFeaturesEnabled}
                      aiActivation={aiActivation}
                      isAssistantAvailable={isAssistantAvailable}
                      modelOptions={modelOptions}
                      selectedModelId={selectedModelId}
                      missingApiKeyMessage={missingApiKeyMessage}
                      onSelectModel={onSelectModel}
                      onOpenSettings={onOpenSettings}
                      onAddAction={onOpenPromptBuilder ? handleAddAction : undefined}
                      onAddSelectionToChat={onAddPdfSelectionToChat}
                      chatBubbleActions={chatBubbleActions}
                      onSendBubbleActionToChat={onSendPdfBubbleActionToChat}
                      sendSelectionsImmediately={sendSelectionsImmediately}
                    />
                  : (
                      <TabEditor
                        tab={tab}
                        onInvalidContent={onInvalidContent}
                        notices={notices}
                        isActive={isVisible}
                        isReadOnly={isReadOnly}
                        isAiFeaturesEnabled={isAiFeaturesEnabled}
                        aiActivation={aiActivation}
                        isAssistantAvailable={isAssistantAvailable}
                        modelOptions={modelOptions}
                        selectedModelId={selectedModelId}
                        missingApiKeyMessage={missingApiKeyMessage}
                        onContentChange={onContentChange}
                        onRunAiBubbleCommand={onRunAiBubbleCommand}
                        bubbleCommands={bubbleCommands}
                        chatBubbleActions={chatBubbleActions}
                        onSendBubbleActionToChat={onSendBubbleActionToChat}
                        selectionNavigation={sourceNavigation?.documentId === tab.id ? sourceTarget?.editorSelection : undefined}
                        onAddAction={onOpenPromptBuilder ? handleAddAction : undefined}
                        onAddSelectionToChat={onAddSelectionToChat}
                        sendSelectionsImmediately={sendSelectionsImmediately}
                        onSelectModel={onSelectModel}
                        onOpenSettings={onOpenSettings}
                        panelSize={panelSize}
                        saveStatus={tabSaveStates[tab.id]}
                        onRetrySave={onSaveTab}
                      />
                    )
                }
                </div>
              )})}
            </>
          ) : (
            <div className="editor-welcome">
              <p>Open a file from the Explorer to start writing.</p>
              <img src="/favicon.svg" alt="" />
              {([
                ['explorer', 'Open Explorer', ExplorerIcon, onOpenExplorer],
                ['chat', 'Open Chat', ChatIcon, onOpenChat],
                ['prompt-builder', 'Open Prompt Builder', PromptBuilderIcon, onOpenPromptBuilder],
                ['help', 'Open Onboarding & Help', HelpIcon, onOpenHelp],
              ] as const).map(([target, label, ActionIcon, open]) => (
                <button
                  key={target}
                  type="button"
                  className="action-button"
                  onClick={() => {
                    flashMenuIcon(target)
                    open?.()
                  }}
                >
                  <ActionIcon /> {label}
                </button>
              ))}
            </div>
          )}
        </div>
        {tabContextMenu ? (
          <ContextMenu
            label="Editor tab actions"
            position={tabContextMenu}
            actions={tabContextMenuActions}
            returnFocusTo={tabContextMenu.triggerElement}
            className="editor-tab-context-menu"
            onDismiss={closeTabContextMenu}
          />
        ) : null}
        {resolvedCloseConfirmState && closeConfirmCopy ? (
          <EditorConfirmDialog
            title="Unsaved changes"
            labelledBy="unsaved-close-title"
            describedBy="unsaved-close-description"
            description={isMultiCloseConfirm ? (
              `These files have unsaved changes. ${closeConfirmCopy.headingText}`
            ) : (
              <>
                <strong>{closeConfirmTabs[0]?.name}</strong> has unsaved changes. {closeConfirmCopy.headingText}
              </>
            )}
            listItems={isMultiCloseConfirm
              ? closeConfirmTabs.map((tab) => <strong>{tab.name}</strong>)
              : []}
            actions={[
              { label: closeConfirmCopy.saveLabel, onClick: handleSaveClose },
              { label: 'Discard changes', onClick: handleDiscardClose, secondary: true },
              { label: 'Cancel', onClick: handleCancelClose, secondary: true },
            ]}
          />
        ) : null}
      </div>
    </section>
  )
}
