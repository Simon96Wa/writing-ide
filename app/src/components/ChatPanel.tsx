import { CopyIcon, CopySuccessIcon } from './CopyIcon'
import {
  ActionBarPrimitive,
  AttachmentPrimitive,
  BranchPickerPrimitive,
  ComposerPrimitive,
  MessagePrimitive,
  MessagePartPrimitive,
  SelectionToolbarPrimitive,
  ThreadListItemPrimitive,
  ThreadListPrimitive,
  ThreadPrimitive,
  useAui,
  useAuiState,
  useMessagePartData,
  type PartState,
} from '@assistant-ui/react'
import { useAISDKError } from '@assistant-ui/ai-sdk'
import { type FormEvent, type MouseEvent, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { MarkdownTextPrimitive } from '@assistant-ui/react-markdown'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import rehypeKatex from 'rehype-katex'
import type { Root, RootContent, PhrasingContent, Link, Text } from 'mdast'
import type { VFile } from 'vfile'
import 'katex/dist/katex.min.css'
import { getSuggestionStatusLabel } from '../assistant-ui/transcript'
import {
  REWRITE_SUGGESTIONS_DATA_NAME,
  isRewriteSuggestionsData,
  type RewriteSuggestionsData,
} from '../suggestions/structured'
import type { AssistantModelOption } from '../assistant/model-catalog'
import { getClientMessageTimestamp } from '../assistant-ui/message-timestamps'
import { FloatingPopover } from './FloatingPopover'
import type { SlashCommand } from '../settings/prompt-config'
import { GeminiModelPicker } from './GeminiModelPicker'
import {
  isWritingiAttachmentSnapshot,
  toWritingiCreateAttachment,
  WRITINGI_ATTACHMENT_DATA_NAME,
  type PendingWritingiAttachment,
  type WritingiAttachmentSnapshot,
} from '../utils/chat-attachments'

import { capturePassage, flashPassage, resolvePassage, type ChatPassage } from '../utils/passage-navigation'

type ChatNavigationMode = 'overview' | 'thread'
type PdfCitationNavigation = { excerpt: string, pageNumber?: number }
type OpenChatSource = (source: WritingiAttachmentSnapshot['source'], citation?: PdfCitationNavigation) => void
type PdfCitation = {
  claimEnd: number
  verified: boolean
  source?: WritingiAttachmentSnapshot['source']
  label?: string
  excerpt?: string
  pageNumber?: number
}
export type ImmediateSelection = WritingiAttachmentSnapshot | {
  snapshot: WritingiAttachmentSnapshot
  prompt: string
  documentSnapshot?: WritingiAttachmentSnapshot
}

type ChatPanelProps = {
  mode: ChatNavigationMode
  missingApiKeyMessage?: string | null
  apiKeyActionLabel?: string
  needsApiKeySetup?: boolean
  unavailableMessage?: string | null
  isOverviewLoading?: boolean
  isThreadLoading?: boolean
  warning: string | null
  staleSuggestionMessageIds: string[]
  composerFocusToken: number
  modelOptions: readonly ChatModelOption[]
  selectedModelId: string
  onSelectModel: (modelId: string) => void
  onOpenSettings?: () => void
  onOpenOverview: () => void
  onFocusComposer: () => void
  onBeforeThreadChange?: () => boolean
  onBeforeSend?: (prompt: string) => boolean
  slashCommands?: readonly SlashCommand[]
  hasActiveEditableDocument?: boolean
  onStartNewThread?: () => void
  pendingAttachments?: readonly PendingWritingiAttachment[]
  onRemovePendingAttachment?: (attachmentId: string) => void
  onAddChatSelection?: (text: string, passage?: ChatPassage) => void
  getAttachmentTooltipPath?: (documentId: string) => string
  onOpenAttachmentDocument?: (documentId: string, openMode?: 'preview' | 'locked') => void
  onOpenSource?: OpenChatSource
  isAttachmentSnapshotPending?: boolean
  attachmentBlockMessage?: string | null
  sendSelectionsImmediately?: boolean
  onSendSelectionsImmediatelyChange?: (enabled: boolean) => void
  immediateSelection?: ImmediateSelection | null
  onImmediateSelectionHandled?: () => void
  onImmediateSelectionUnavailable?: (selection: ImmediateSelection, reason: string) => void
}

type ChatStatusEntry = {
  id: string
  message: string
  tone: 'message' | 'warning'
}

export type ChatModelOption = AssistantModelOption

const CHAT_COMPOSER_COMPACT_WIDTH = 350
const ATTACHMENT_PREVIEW_OPEN_DELAY_MS = 50
const CHAT_ATTACHMENT_PART_GROUP = 'group-chat-attachments' as const
const EMPTY_PDF_CITATIONS: PdfCitation[] = []

const citationRemarkPlugin = (citations: PdfCitation[]) => () => (tree: Root, file: VFile) => {
  const raw = String(file.value)
  const insert = (node: Root | RootContent | PhrasingContent, offset: number, index: number): boolean => {
    if (!('children' in node) || !Array.isArray(node.children)) return false
    const children = node.children as (RootContent | PhrasingContent)[]
    for (let i = 0; i < children.length; i += 1) {
      const child = children[i]
      const start = child.position?.start.offset
      const end = child.position?.end.offset
      if (start === undefined || end === undefined || offset <= start || offset > end) continue
      if (child.type !== 'link' && insert(child, offset, index)) return true
      const marker: Link = { type: 'link', url: `https://writingi.invalid/pdf-citation/${index}`, children: [{ type: 'text', value: String(index + 1) }] }
      if (child.type === 'text' && raw.slice(start, end) === child.value && offset < end) {
        const left: Text = { ...child, value: child.value.slice(0, offset - start), position: child.position && { ...child.position, end: { ...child.position.end, offset } } }
        const right: Text = { ...child, value: child.value.slice(offset - start), position: child.position && { ...child.position, start: { ...child.position.start, offset } } }
        children.splice(i, 1, left, marker, right)
      } else if (node.type === 'root' || node.type === 'blockquote' || node.type === 'listItem') {
        children.splice(i + 1, 0, { type: 'paragraph', children: [marker] })
      } else {
        children.splice(i + 1, 0, marker)
      }
      return true
    }
    return false
  }
  citations.map((citation, index) => ({ citation, index }))
    .filter(({ citation }) => Number.isSafeInteger(citation.claimEnd) && citation.claimEnd > 0 && citation.claimEnd <= raw.length)
    .sort((a, b) => b.citation.claimEnd - a.citation.claimEnd || b.index - a.index)
    .forEach(({ citation, index }) => { insert(tree, citation.claimEnd, index) })
}

const groupChatAttachmentParts = (part: PartState) => (
  part.type === 'data' && part.name === WRITINGI_ATTACHMENT_DATA_NAME
    ? [CHAT_ATTACHMENT_PART_GROUP]
    : []
)

const ChatChromeIcon = ({
  children,
}: {
  children: ReactNode
}) => (
  <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
    {children}
  </svg>
)

const BackIcon = () => (
  <ChatChromeIcon>
    <path
      d="M11.75 4.75 6.5 10l5.25 5.25M7 10h7"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.5"
    />
  </ChatChromeIcon>
)

const NewChatIcon = () => (
  <ChatChromeIcon>
    <path
      d="M10 4.25v11.5M4.25 10h11.5"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeWidth="1.5"
    />
  </ChatChromeIcon>
)

const SectionChevronIcon = ({ expanded }: { expanded: boolean }) => (
  <span className="chat-session-section-chevron" aria-hidden="true">
    {expanded ? (
      <svg viewBox="0 0 16 16">
        <path fillRule="evenodd" clipRule="evenodd" d="M1.646 4.646a.5.5 0 0 1 .708 0L8 10.293l5.646-5.647a.5.5 0 0 1 .708.708l-6 6a.5.5 0 0 1-.708 0l-6-6a.5.5 0 0 1 0-.708z" />
      </svg>
    ) : (
      <svg viewBox="0 0 16 16">
        <path fillRule="evenodd" clipRule="evenodd" d="M4.646 1.646a.5.5 0 0 1 .708 0l6 6a.5.5 0 0 1 0 .708l-6 6a.5.5 0 0 1-.708-.708L10.293 8 4.646 2.354a.5.5 0 0 1 0-.708z" />
      </svg>
    )}
  </span>
)

const SendIcon = () => (
  <ChatChromeIcon>
    <path
      d="M16.25 10 4.5 4.75 8 10l-3.5 5.25L16.25 10Z"
      fill="currentColor"
    />
    <path
      d="M8 10h5.5"
      fill="none"
      stroke="#fffaf2"
      strokeLinecap="round"
      strokeWidth="1.2"
    />
  </ChatChromeIcon>
)

const StopIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="16"
    height="16"
    fill="currentColor"
    viewBox="0 0 16 16"
    aria-hidden="true"
    focusable="false"
  >
    <path d="M0 2a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2z" />
  </svg>
)

const TrashIcon = () => (
  <ChatChromeIcon>
    <g transform="translate(2 2)">
      <path
        d="M14 3a.7.7 0 0 1-.037.225l-1.684 10.104A2 2 0 0 1 10.305 15H5.694a2 2 0 0 1-1.973-1.671L2.037 3.225A.7.7 0 0 1 2 3c0-1.105 2.686-2 6-2s6 .895 6 2M3.215 4.207l1.493 8.957a1 1 0 0 0 .986.836h4.612a1 1 0 0 0 .986-.836l1.493-8.957C11.69 4.689 9.954 5 8 5s-3.69-.311-4.785-.793"
        fill="currentColor"
      />
    </g>
  </ChatChromeIcon>
)

const ThreadActionsIcon = () => (
  <ChatChromeIcon>
    <circle cx="4" cy="10" r="1.2" fill="currentColor" />
    <circle cx="10" cy="10" r="1.2" fill="currentColor" />
    <circle cx="16" cy="10" r="1.2" fill="currentColor" />
  </ChatChromeIcon>
)

const ChatThreadEmpty = () => {
  const isEmpty = useAuiState((state) => state.thread.messages.length === 0)

  if (!isEmpty) return null

  return (
    <div className="panel-empty" data-testid="chat-empty-state">
      No messages yet. Ask a question to start the chat.
    </div>
  )
}

const ChatHydrationPlaceholder = ({ scope }: { scope: 'overview' | 'thread' }) => (
  <div
    className="chat-hydration-placeholder"
    data-testid={`chat-${scope}-loading-state`}
    role="status"
    aria-live="polite"
    aria-busy="true"
  >
    <span className="chat-hydration-indicator" aria-hidden="true" />
    <span>{scope === 'overview' ? 'Loading chat sessions…' : 'Loading chat session…'}</span>
  </div>
)

const ChatCitation = ({ citation, number, onOpenSource }: {
  citation: PdfCitation, number: number, onOpenSource?: OpenChatSource,
}) => {
  const [open, setOpen] = useState(false)
  const anchorRef = useRef<HTMLButtonElement>(null)
  if (!citation.verified || !citation.source || !citation.excerpt || !citation.label) {
    return <span className="chat-citation-unverified">[Unverified source]</span>
  }
  return <>
    <button ref={anchorRef} type="button" className="chat-citation" aria-label={`Source ${number}`}
      aria-description={`${citation.label}${citation.pageNumber ? `, page ${citation.pageNumber}` : ''}: ${citation.excerpt}. Excerpt verified; interpretation is not verified.`}
      onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)} onBlur={() => setOpen(false)}
      onClick={() => onOpenSource?.(citation.source!, { excerpt: citation.excerpt!, pageNumber: citation.pageNumber })}>
      [{number}]
    </button>
    <FloatingPopover anchorRef={anchorRef} open={open} role="tooltip" className="chat-citation-preview">
      <strong>{citation.label}{citation.pageNumber ? `, page ${citation.pageNumber}` : ''}</strong>
      <p>{citation.excerpt}</p>
      <small>Excerpt verified; interpretation is not verified.</small>
    </FloatingPopover>
  </>
}

const ChatMessageText = ({ onOpenSource }: { onOpenSource?: OpenChatSource }) => {
  const citations = useAuiState((state) => {
    const part = state.message.content.find((entry) => entry.type === 'data' && entry.name === 'pdf-citations')
    const data = part?.type === 'data' ? part.data : null
    return data && typeof data === 'object' && 'citations' in data && Array.isArray(data.citations)
      ? data.citations as PdfCitation[] : EMPTY_PDF_CITATIONS
  })
  const remarkPlugins = useMemo(() => [remarkGfm, remarkMath, citationRemarkPlugin(citations)], [citations])
  const markdownComponents = useMemo(() => ({
    a: ({ children, href, ...props }: React.ComponentProps<'a'>) => {
      const match = href?.match(/^https:\/\/writingi\.invalid\/pdf-citation\/(\d+)$/)
      if (match && citations[Number(match[1])]) return <ChatCitation citation={citations[Number(match[1])]} number={Number(match[1]) + 1} onOpenSource={onOpenSource} />
      return <a {...props} className="chat-markdown-link" href={href} target="_blank" rel="noopener noreferrer">{children}</a>
    },
  }), [citations, onOpenSource])
  return (
    <>
      <div data-aui-quote-selectable="true">
        <MarkdownTextPrimitive
          className="chat-markdown"
          remarkPlugins={remarkPlugins}
          rehypePlugins={[rehypeKatex]}
          defer
          components={markdownComponents}
        />
      </div>
      <MessagePartPrimitive.InProgress>
        <span className="chat-streaming-indicator" role="status" aria-label="Assistant response is streaming">
          <span aria-hidden="true" /><span aria-hidden="true" /><span aria-hidden="true" />
        </span>
      </MessagePartPrimitive.InProgress>
    </>
  )
}

const ChatSetupNotice = ({
  message,
  actionLabel,
  onOpenSettings,
}: {
  message: string
  actionLabel: string
  onOpenSettings?: () => void
}) => (
  <div className="chat-setup-notice panel-warning" data-testid="chat-setup-notice">
    <span>{message}</span>
    {onOpenSettings ? (
      <button
        type="button"
        className="action-button action-button--text"
        onClick={onOpenSettings}
      >
        {actionLabel}
      </button>
    ) : null}
  </div>
)

const ChatSuggestionData = ({
  staleSuggestionMessageIds,
}: {
  staleSuggestionMessageIds: string[]
}) => {
  const part = useMessagePartData<RewriteSuggestionsData>(REWRITE_SUGGESTIONS_DATA_NAME)
  const messageId = useAuiState((state) => state.message.id)

  if (!part || !isRewriteSuggestionsData(part.data)) {
    return null
  }

  const isStale = staleSuggestionMessageIds.includes(messageId)
  const batchState = isStale ? 'stale' : 'fresh'

  return (
    <>
      {part.data.reasoning ? (
        <p className="chat-suggestion-reasoning">{part.data.reasoning}</p>
      ) : null}
      <p className={`chat-suggestion-status ${isStale ? 'is-stale' : 'is-fresh'}`}>
        {getSuggestionStatusLabel(part.data.suggestions.length, batchState)}
      </p>
    </>
  )
}

function sourceAction(
  source: WritingiAttachmentSnapshot['source'],
  openDocument: (id: string) => void,
  openSource: ChatPanelProps['onOpenSource'],
) {
  const activate = () => {
    if (source.kind === 'active-document' || source.kind === 'explorer-document') {
      openDocument(source.documentId)
    } else if (source.kind === 'chat-selection') {
      const passage = source.passage
      if (!passage) return
      const message = document.querySelector(`.chat-thread [data-message-id="${CSS.escape(passage.messageId)}"]`)
      const root = message?.querySelectorAll('[data-aui-quote-selectable]')[passage.part]
      const view = root?.closest<HTMLElement>('.chat-thread')
      const range = root && resolvePassage(root, passage)
      if (view && range) flashPassage(view, [range])
    } else {
      openSource?.(source)
    }
  }
  return {
    tabIndex: 0,
    onClick: activate,
    onKeyDown: (event: React.KeyboardEvent) => {
      if (event.target !== event.currentTarget || (event.key !== 'Enter' && event.key !== ' ')) return
      event.preventDefault()
      activate()
    },
  }
}

const ChatWritingiAttachmentData = ({
  getAttachmentTooltipPath,
  onDocumentAttachmentClick,
  onDocumentAttachmentDoubleClick,
  onOpenSource,
}: {
  getAttachmentTooltipPath?: (documentId: string) => string
  onDocumentAttachmentClick: (documentId: string) => void
  onDocumentAttachmentDoubleClick: (documentId: string) => void
  onOpenSource?: OpenChatSource
}) => {
  const part = useMessagePartData<WritingiAttachmentSnapshot>(WRITINGI_ATTACHMENT_DATA_NAME)
  if (!part || !isWritingiAttachmentSnapshot(part.data)) return null
  const isTextSelection = part.data.source.kind === 'editor-selection'
    || part.data.source.kind === 'pdf-selection'
    || part.data.source.kind === 'chat-selection'
  const pdfHighlightSource = part.data.source.kind === 'pdf-highlight' ? part.data.source : null
  const pdfHighlightPageNumber = pdfHighlightSource?.pageNumber ?? null
  const isPdfHighlight = pdfHighlightPageNumber !== null
  const isDocumentAttachment = part.data.source.kind === 'active-document'
    || part.data.source.kind === 'explorer-document'
  const documentId = isDocumentAttachment ? part.data.source.documentId : undefined
  const descriptionId = `chat-history-attachment-description-${part.data.id}`

  return (
    <div
      className="chat-attachment-card chat-attachment-card--history"
      aria-label={isPdfHighlight
        ? `Attached PDF Highlight ${part.data.label}, page ${pdfHighlightPageNumber}`
        : `Attached source ${part.data.label}`}
      aria-describedby={descriptionId}
      data-tooltip={isDocumentAttachment
        ? getAttachmentTooltipPath?.(documentId!) ?? documentId
        : part.data.text}
      data-tooltip-multiline={isDocumentAttachment ? undefined : 'true'}
      data-tooltip-placement="top"
      {...sourceAction(part.data.source, onDocumentAttachmentClick, onOpenSource)}
      onDoubleClick={isDocumentAttachment
        ? () => onDocumentAttachmentDoubleClick(documentId!)
        : undefined}
    >
      <span className="chat-attachment-card-label">{part.data.label}</span>
      <span className={isTextSelection ? 'chat-attachment-card-preview' : 'chat-attachment-card-kind'}>
        {isTextSelection
          ? part.data.text
          : isPdfHighlight
            ? `PDF · Page ${pdfHighlightPageNumber}`
            : 'Document snapshot'}
      </span>
      <span id={descriptionId} className="sr-only">{part.data.text}</span>
    </div>
  )
}

const ChatMessageContent = ({
  staleSuggestionMessageIds,
  getAttachmentTooltipPath,
  onDocumentAttachmentClick,
  onDocumentAttachmentDoubleClick,
  onOpenSource,
}: {
  staleSuggestionMessageIds: string[]
  getAttachmentTooltipPath?: (documentId: string) => string
  onDocumentAttachmentClick: (documentId: string) => void
  onDocumentAttachmentDoubleClick: (documentId: string) => void
  onOpenSource?: OpenChatSource
}) => (
  <div className="chat-content">
    <MessagePrimitive.GroupedParts groupBy={groupChatAttachmentParts} indicator="empty">
      {({ part, children }) => {
        switch (part.type) {
          case 'indicator':
            return <span className="chat-thinking-status" role="status"><span aria-hidden="true" />Thinking…</span>
          case CHAT_ATTACHMENT_PART_GROUP:
            return <div className="chat-history-attachments" aria-label="Message attachments">{children}</div>
          case 'text':
            return <ChatMessageText onOpenSource={onOpenSource} />
          case 'data':
            if (part.name === 'pdf-citations' && part.data && typeof part.data === 'object'
              && 'citations' in part.data && Array.isArray(part.data.citations)) {
              return part.data.citations.some((citation: unknown) => citation && typeof citation === 'object'
                && 'claimEnd' in citation && citation.claimEnd === 0 && 'verified' in citation && citation.verified === false)
                ? <span className="chat-citation-unverified">[Unverified source]</span>
                : null
            }
            if (part.name === REWRITE_SUGGESTIONS_DATA_NAME) {
              return <ChatSuggestionData staleSuggestionMessageIds={staleSuggestionMessageIds} />
            }
            if (part.name === WRITINGI_ATTACHMENT_DATA_NAME) {
              return (
                <ChatWritingiAttachmentData
                  getAttachmentTooltipPath={getAttachmentTooltipPath}
                  onDocumentAttachmentClick={onDocumentAttachmentClick}
                  onDocumentAttachmentDoubleClick={onDocumentAttachmentDoubleClick}
                  onOpenSource={onOpenSource}
                />
              )
            }
            return null
          default:
            return null
        }
      }}
    </MessagePrimitive.GroupedParts>
  </div>
)

const PencilIcon = () => (
  <svg aria-hidden="true" viewBox="0 0 16 16">
    <path d="M12.146.146a.5.5 0 0 1 .708 0l3 3a.5.5 0 0 1 0 .708l-10 10a.5.5 0 0 1-.168.11l-5 2a.5.5 0 0 1-.65-.65l2-5a.5.5 0 0 1 .11-.168zM11.207 2.5 13.5 4.793 14.793 3.5 12.5 1.207zm1.586 3L10.5 3.207 4 9.707V10h.5a.5.5 0 0 1 .5.5v.5h.5a.5.5 0 0 1 .5.5v.5h.293zm-9.761 5.175-.106.106-1.528 3.821 3.821-1.528.106-.106A.5.5 0 0 1 5 12.5V12h-.5a.5.5 0 0 1-.5-.5V11h-.5a.5.5 0 0 1-.468-.325" />
  </svg>
)

const RegenerateIcon = () => (
  <svg
    aria-hidden="true"
    width="16"
    height="16"
    fill="currentColor"
    className="bi bi-arrow-clockwise"
    viewBox="0 0 16 16"
  >
    <path fillRule="evenodd" d="M8 3a5 5 0 1 0 4.546 2.914.5.5 0 0 1 .908-.417A6 6 0 1 1 8 2z" />
    <path d="M8 4.466V.534a.25.25 0 0 1 .41-.192l2.36 1.966c.12.1.12.284 0 .384L8.41 4.658A.25.25 0 0 1 8 4.466" />
  </svg>
)

const BranchNavigationIcon = ({ direction }: { direction: 'previous' | 'next' }) => (
  <svg aria-hidden="true" focusable="false" viewBox="0 0 16 16">
    <path
      d={direction === 'previous' ? 'm9.5 3.5-4 4.5 4 4.5' : 'm6.5 3.5 4 4.5-4 4.5'}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.5"
    />
  </svg>
)

const formatMessageTime = (createdAt: Date) => new Intl.DateTimeFormat('en-US', {
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
}).format(createdAt)

const ChatMessageTime = () => {
  const metadata = useAuiState((state) => state.message.metadata)
  const clientTimestamp = getClientMessageTimestamp(metadata)

  if (clientTimestamp === null) return null

  const messageTimestamp = new Date(clientTimestamp)

  return (
    <time className="chat-message-time" dateTime={messageTimestamp.toISOString()}>
      {formatMessageTime(messageTimestamp)}
    </time>
  )
}

const ChatMessage = ({
  staleSuggestionMessageIds,
  isRunUnavailable,
  regenerateTooltip,
  getAttachmentTooltipPath,
  onDocumentAttachmentClick,
  onDocumentAttachmentDoubleClick,
  onOpenSource,
}: {
  staleSuggestionMessageIds: string[]
  isRunUnavailable: boolean
  regenerateTooltip: string
  getAttachmentTooltipPath?: (documentId: string) => string
  onDocumentAttachmentClick: (documentId: string) => void
  onDocumentAttachmentDoubleClick: (documentId: string) => void
  onOpenSource?: OpenChatSource
}) => {
  const role = useAuiState((state) => state.message.role)
  const isCopied = useAuiState((state) => state.message.isCopied)
  const isThreadRunning = useAuiState((state) => state.thread.isRunning)

  return (
    <MessagePrimitive.Root
      className={`chat-message chat-message--${role}`}
      data-testid={`chat-message-${role}`}
      role="listitem"
    >
      <div className="chat-message-bubble">
        <span className="chat-role">{role}</span>
        <ChatMessageContent
          staleSuggestionMessageIds={staleSuggestionMessageIds}
          getAttachmentTooltipPath={getAttachmentTooltipPath}
          onDocumentAttachmentClick={onDocumentAttachmentClick}
          onDocumentAttachmentDoubleClick={onDocumentAttachmentDoubleClick}
          onOpenSource={onOpenSource}
        />
      </div>
      <div className="chat-message-footer">
        <BranchPickerPrimitive.Root
          className="chat-message-branches"
          hideWhenSingleBranch
          role="group"
          aria-label="Message branches"
        >
          <BranchPickerPrimitive.Previous aria-label="Previous message branch">
            <BranchNavigationIcon direction="previous" />
          </BranchPickerPrimitive.Previous>
          <span className="chat-message-branch-position" aria-label="Selected message branch">
            <BranchPickerPrimitive.Number /> of <BranchPickerPrimitive.Count />
          </span>
          <BranchPickerPrimitive.Next aria-label="Next message branch">
            <BranchNavigationIcon direction="next" />
          </BranchPickerPrimitive.Next>
        </BranchPickerPrimitive.Root>
        <ActionBarPrimitive.Root
          className="chat-message-actions"
          hideWhenRunning={role === 'assistant'}
          autohide="always"
        >
          {role === 'user' ? <ChatMessageTime /> : null}
          <ActionBarPrimitive.Copy
            aria-label={role === 'user' ? 'Copy message' : 'Copy answer'}
            data-tooltip={role === 'user' ? 'Copy message' : 'Copy answer'}
            copiedDuration={3000}
          >
            {isCopied ? <CopySuccessIcon /> : <CopyIcon />}
          </ActionBarPrimitive.Copy>
          {role === 'user' && !isThreadRunning ? (
            <ActionBarPrimitive.Edit aria-label="Edit message" data-tooltip="Edit message" disabled={isRunUnavailable}>
              <PencilIcon />
            </ActionBarPrimitive.Edit>
          ) : null}
          {role === 'assistant' ? (
            <ActionBarPrimitive.Reload
              aria-label="Regenerate response"
              data-tooltip={regenerateTooltip}
              disabled={isRunUnavailable}
            >
              <RegenerateIcon />
            </ActionBarPrimitive.Reload>
          ) : null}
        </ActionBarPrimitive.Root>
        {role === 'assistant' ? (
          <ActionBarPrimitive.Root
            className="chat-message-time-action"
            hideWhenRunning
            autohide="always"
          >
            <ChatMessageTime />
          </ActionBarPrimitive.Root>
        ) : null}
      </div>
    </MessagePrimitive.Root>
  )
}

const ChatMessageEditComposer = ({ isRunUnavailable }: { isRunUnavailable: boolean }) => (
  <MessagePrimitive.Root
    className="chat-message chat-message--user chat-message--editing"
    data-testid="chat-message-user-editing"
    role="listitem"
  >
    <span className="chat-role">user</span>
    <ComposerPrimitive.Root className="chat-message-edit-composer">
      <ComposerPrimitive.Input
        aria-label="Edit chat message"
        className="chat-textarea"
        minRows={3}
        maxRows={8}
        submitMode="enter"
      />
      <div className="chat-message-edit-actions">
        <ComposerPrimitive.Cancel className="chat-message-edit-button" aria-label="Cancel edit">
          Cancel
        </ComposerPrimitive.Cancel>
        <ComposerPrimitive.Send className="chat-message-edit-button" aria-label="Save and resend" disabled={isRunUnavailable}>
          Save and resend
        </ComposerPrimitive.Send>
      </div>
    </ComposerPrimitive.Root>
  </MessagePrimitive.Root>
)

const getElementWidth = (element: HTMLElement | null) => {
  if (!element) {
    return window.innerWidth
  }

  const rectWidth = element.getBoundingClientRect().width
  if (rectWidth > 0) {
    return rectWidth
  }

  if (element.clientWidth > 0) {
    return element.clientWidth
  }

  if (element.offsetWidth > 0) {
    return element.offsetWidth
  }

  return window.innerWidth
}

const ChatComposer = ({
  isComposerUnavailable = false,
  isSendBlocked = false,
  missingApiKeyMessage = null,
  composerFocusToken,
  modelOptions,
  selectedModelId,
  onBeforeSend,
  slashCommands = [],
  hasActiveEditableDocument = true,
  onSelectModel,
  onOpenSettings,
  onLayoutChange,
  sendSelectionsImmediately = false,
  onSendSelectionsImmediatelyChange,
  pendingAttachments,
  onRemovePendingAttachment,
  getAttachmentTooltipPath,
  onDocumentAttachmentClick,
  onDocumentAttachmentDoubleClick,
  onOpenSource,
}: {
  isComposerUnavailable?: boolean
  isSendBlocked?: boolean
  missingApiKeyMessage?: string | null
  composerFocusToken: number
  modelOptions: readonly ChatModelOption[]
  selectedModelId: string
  onBeforeSend?: (prompt: string) => boolean
  slashCommands?: readonly SlashCommand[]
  hasActiveEditableDocument?: boolean
  onSelectModel: (modelId: string) => void
  onOpenSettings?: () => void
  onLayoutChange: (isCompact: boolean) => void
  sendSelectionsImmediately?: boolean
  onSendSelectionsImmediatelyChange?: (enabled: boolean) => void
  pendingAttachments: readonly PendingWritingiAttachment[]
  onRemovePendingAttachment?: (attachmentId: string) => void
  getAttachmentTooltipPath?: (documentId: string) => string
  onDocumentAttachmentClick: (documentId: string) => void
  onDocumentAttachmentDoubleClick: (documentId: string) => void
  onOpenSource?: OpenChatSource
}) => {
  const inputRef = useRef<HTMLTextAreaElement | null>(null)
  const attachmentStripRef = useRef<HTMLDivElement | null>(null)
  const composerFooterRef = useRef<HTMLDivElement | null>(null)
  const previousAttachmentStripRef = useRef<{ key: string, count: number } | null>(null)
  const isStreaming = useAuiState((state) => state.thread.isRunning)
  const canSend = useAuiState((state) => state.composer.canSend)
  const composerText = useAuiState((state) => state.composer.text)
  const composerAttachments = useAuiState((state) => state.composer.attachments)
  const aui = useAui()
  const slashCommandItems = useMemo(() => [
    { id: 'edit', type: 'slash-command', label: '/edit', description: 'Suggestions' },
    ...slashCommands.map((command) => ({ id: command.name, type: 'slash-command', label: `/${command.name}`, description: command.mode === 'chat' ? 'Chat answer' : 'Suggestions' })),
  ], [slashCommands])
  const slashCommandAdapter = useMemo(() => ({
    categories: () => [],
    categoryItems: () => [],
    search: (query: string) => slashCommandItems.filter((item) => item.id.toLowerCase().includes(query.toLowerCase())),
  }), [slashCommandItems])
  const isKnownSlashCommand = useCallback((prompt: string) => {
    const commandName = /^\/([a-z][a-z0-9-]*)(?:\s|$)/i.exec(prompt.trimStart())?.[1]?.toLowerCase()
    return slashCommandItems.some(({ id }) => id.toLowerCase() === commandName)
  }, [slashCommandItems])
  const isSlashCommandBlocked = !hasActiveEditableDocument && isKnownSlashCommand(composerText)
  const [isComposerCompact, setIsComposerCompact] = useState(false)
  const composerDisabled = isComposerUnavailable
  const sendButtonLabel = isStreaming ? 'Sending...' : 'Send'
  const pendingReadyAttachments = pendingAttachments.flatMap((attachment) => (
    attachment.status === 'ready' ? [attachment.snapshot] : []
  ))
  const desiredAttachmentIds = pendingReadyAttachments.map(({ id }) => id).join('\u0000')
  const composerAttachmentIds = composerAttachments.map(({ id }) => id).join('\u0000')
  // Keep the PDF placeholder until the composer has adopted the new snapshot.
  const attachmentPlaceholders = pendingAttachments.map((attachment) => (
    attachment.status === 'ready' ? { ...attachment.snapshot, status: 'reading' as const } : attachment
  )).filter((item) => item.status === 'error' || (
    item.source.documentKind === 'pdf' && !composerAttachments.some(({ id }) => id === item.id)
  ))
  const attachmentStripItemIds = pendingAttachments.flatMap((attachment) => (
    attachment.status === 'ready' ? [attachment.snapshot.id]
      : attachment.status === 'error' || attachment.source.documentKind === 'pdf' ? [attachment.id] : []
  ))
  const attachmentStripKey = attachmentStripItemIds.join('\u0000')

  useEffect(() => {
    const desiredIds = new Set(pendingReadyAttachments.map(({ id }) => id))
    const currentWritingiAttachments = composerAttachments.filter((attachment) => (
      attachment.content?.some((part) => (
        part.type === 'data'
        && part.name === WRITINGI_ATTACHMENT_DATA_NAME
        && isWritingiAttachmentSnapshot(part.data)
      ))
    ))

    for (const attachment of currentWritingiAttachments) {
      if (!desiredIds.has(attachment.id)) {
        void aui.composer.attachment({ id: attachment.id }).remove()
      }
    }

    const currentIds = new Set(composerAttachments.map(({ id }) => id))
    for (const snapshot of pendingReadyAttachments) {
      if (!currentIds.has(snapshot.id)) {
        void aui.composer.addAttachment(toWritingiCreateAttachment(snapshot))
      }
    }
  // Joined identity keys keep the app manifest projection stable across store snapshots.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aui, composerAttachmentIds, desiredAttachmentIds])

  useEffect(() => {
    if (composerFocusToken > 0 && !composerDisabled) {
      inputRef.current?.focus()
    }
  }, [composerDisabled, composerFocusToken])

  useEffect(() => {
    const previous = previousAttachmentStripRef.current
    previousAttachmentStripRef.current = {
      key: attachmentStripKey,
      count: attachmentStripItemIds.length,
    }

    if (!previous || attachmentStripItemIds.length <= previous.count || attachmentStripKey === previous.key) {
      return
    }

    const frame = window.requestAnimationFrame(() => {
      const strip = attachmentStripRef.current
      if (strip) {
        strip.scrollLeft = strip.scrollWidth
      }
    })

    return () => window.cancelAnimationFrame(frame)
  }, [attachmentStripItemIds.length, attachmentStripKey])

  useEffect(() => {
    const syncComposerLayout = () => {
      const nextIsCompact = getElementWidth(composerFooterRef.current) < CHAT_COMPOSER_COMPACT_WIDTH
      setIsComposerCompact(nextIsCompact)
      onLayoutChange(nextIsCompact)
    }

    syncComposerLayout()

    const composerFooter = composerFooterRef.current
    const resizeObserver =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(() => {
            syncComposerLayout()
          })

    if (composerFooter && resizeObserver) {
      resizeObserver.observe(composerFooter)
    }

    window.addEventListener('resize', syncComposerLayout)

    return () => {
      resizeObserver?.disconnect()
      window.removeEventListener('resize', syncComposerLayout)
    }
  }, [onLayoutChange])

  const getPromptFromForm = (form: HTMLFormElement | null) => {
    const input = form?.querySelector<HTMLTextAreaElement>('#chat-input')
    return input?.value ?? composerText
  }

  const shouldBlockSend = (form: HTMLFormElement | null) => {
    const prompt = getPromptFromForm(form)
    if (
      composerDisabled
      || isSendBlocked
      || (!hasActiveEditableDocument && isKnownSlashCommand(prompt))
      || !canSend
    ) {
      return true
    }

    return onBeforeSend?.(prompt) === false
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    if (shouldBlockSend(event.currentTarget)) {
      event.preventDefault()
    }
  }

  return (
    <ComposerPrimitive.Unstable_TriggerPopoverRoot>
    <ComposerPrimitive.Root className="chat-input" onSubmit={(event) => void handleSubmit(event)}>
      <label htmlFor="chat-input" className="sr-only">
        Chat input
      </label>
      <div ref={attachmentStripRef} className="chat-composer-attachments" aria-label="Pending attachments">
        <ComposerPrimitive.Attachments>
          {({ attachment }) => {
            const snapshot = attachment.content?.flatMap((part) => (
              part.type === 'data'
              && part.name === WRITINGI_ATTACHMENT_DATA_NAME
              && isWritingiAttachmentSnapshot(part.data)
                ? [part.data]
                : []
            ))[0]
            if (!snapshot || !pendingReadyAttachments.some(({ id }) => id === snapshot.id)) return null
            const isTextSelection = snapshot.source.kind === 'editor-selection'
              || snapshot.source.kind === 'pdf-selection'
              || snapshot.source.kind === 'chat-selection'
            const pdfHighlightSource = snapshot.source.kind === 'pdf-highlight' ? snapshot.source : null
            const pdfHighlightPageNumber = pdfHighlightSource?.pageNumber ?? null
            const isPdfHighlight = pdfHighlightPageNumber !== null
            const isDocumentAttachment = snapshot.source.kind === 'active-document'
              || snapshot.source.kind === 'explorer-document'
            const documentId = isDocumentAttachment ? snapshot.source.documentId : undefined
            const descriptionId = `chat-composer-attachment-description-${snapshot.id}`

            return (
              <AttachmentPrimitive.Root
                className="chat-attachment-card chat-attachment-card--composer"
                aria-label={isPdfHighlight
                  ? `Attached PDF Highlight ${snapshot.label}, page ${pdfHighlightPageNumber}`
                  : undefined}
                aria-describedby={isPdfHighlight ? descriptionId : undefined}
                data-tooltip={isDocumentAttachment
                  ? getAttachmentTooltipPath?.(documentId!) ?? documentId
                  : snapshot.text}
                data-tooltip-multiline={isDocumentAttachment ? undefined : 'true'}
                data-tooltip-placement="top"
                {...sourceAction(snapshot.source, onDocumentAttachmentClick, onOpenSource)}
                onDoubleClick={isDocumentAttachment
                  ? () => onDocumentAttachmentDoubleClick(documentId!)
                  : undefined}
              >
                <span className="chat-attachment-card-label"><AttachmentPrimitive.Name /></span>
                {isTextSelection ? (
                  <span className="chat-attachment-card-preview">{snapshot.text}</span>
                ) : isPdfHighlight ? (
                  <span className="chat-attachment-card-kind">PDF · Page {pdfHighlightPageNumber}</span>
                ) : null}
                <AttachmentPrimitive.Remove
                  className="chat-attachment-remove"
                  aria-label={`Remove ${snapshot.label} attachment`}
                  aria-describedby={descriptionId}
                  onClick={(event) => {
                    event.stopPropagation()
                    onRemovePendingAttachment?.(snapshot.id)
                  }}
                  onDoubleClick={(event) => event.stopPropagation()}
                >
                  x
                </AttachmentPrimitive.Remove>
                <span id={descriptionId} className="sr-only">{snapshot.text}</span>
              </AttachmentPrimitive.Root>
            )
          }}
        </ComposerPrimitive.Attachments>
        {attachmentPlaceholders.map((attachment) => (
          <div
            key={attachment.id}
            className={`chat-attachment-card chat-attachment-card--${attachment.status}`}
            role={attachment.status === 'error' ? 'alert' : 'status'}
          >
            <span className="chat-attachment-card-label">{attachment.label}</span>
            <span className="chat-attachment-card-kind">
              {attachment.status === 'error' ? attachment.error : 'Reading snapshot…'}
            </span>
            <button
              type="button"
              className="chat-attachment-remove"
              aria-label={`Remove ${attachment.label} attachment`}
              onClick={() => onRemovePendingAttachment?.(attachment.id)}
            >
              x
            </button>
          </div>
        ))}
      </div>
      <ComposerPrimitive.Input
        ref={inputRef}
        id="chat-input"
        className="chat-textarea"
        minRows={3}
        maxRows={8}
        placeholder="Ask a question, or type / for commands..."
        submitMode="enter"
        disabled={composerDisabled}
      />
      <ComposerPrimitive.Unstable_TriggerPopover
        char="/"
        adapter={slashCommandAdapter}
        matcher={(text, _char, cursor) => {
          const prefix = text.slice(0, cursor)
          return /^\/[a-z0-9-]*$/i.test(prefix) ? { query: prefix.slice(1), offset: 0, endOffset: cursor } : null
        }}
        className="chat-slash-command-list"
        aria-label="Chat commands"
      >
        <ComposerPrimitive.Unstable_TriggerPopover.Action
          removeOnExecute
          onExecute={(item) => {
            aui.composer.setText(`/${item.id} ${composerText.replace(/^\/[a-z0-9-]*/i, '').trimStart()}`)
            inputRef.current?.focus()
          }}
        />
        <ComposerPrimitive.Unstable_TriggerPopoverItems>
          {(items) => items.map((item, index) => (
            <ComposerPrimitive.Unstable_TriggerPopoverItem key={item.id} item={item} index={index}>
              <span>{item.label}</span><span>{item.description}</span>
            </ComposerPrimitive.Unstable_TriggerPopoverItem>
          ))}
        </ComposerPrimitive.Unstable_TriggerPopoverItems>
      </ComposerPrimitive.Unstable_TriggerPopover>
      {isSlashCommandBlocked ? (
        <div className="chat-composer-command-warning panel-warning" role="status">
          Select an editable Document before sending a slash command.
        </div>
      ) : null}
      <div
        ref={composerFooterRef}
        className="chat-composer-footer"
        data-layout={isComposerCompact ? 'compact' : 'default'}
        data-testid="chat-composer-footer"
      >
        <div className="chat-composer-footer-row">
          <button
            type="button"
            className="editor-toolbar-ai-switch chat-immediate-selection-toggle"
            role="switch"
            aria-checked={sendSelectionsImmediately}
            aria-label="Send selections immediately"
            data-tooltip="Send selections immediately"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onSendSelectionsImmediatelyChange?.(!sendSelectionsImmediately)}
          >
            <span className="editor-toolbar-ai-switch__label">Auto<span className="chat-immediate-selection-label-extra"> send</span></span>
            <span className="editor-toolbar-ai-switch__track" aria-hidden="true">
              <span className="editor-toolbar-ai-switch__thumb" />
            </span>
          </button>
          <div className="chat-composer-actions">
            <GeminiModelPicker
              modelOptions={modelOptions}
              selectedModelId={selectedModelId}
              isDisabled={composerDisabled}
              missingApiKeyMessage={missingApiKeyMessage}
              showLabel={!isComposerCompact}
              onSelectModel={onSelectModel}
              onOpenSettings={onOpenSettings}
            />
            {isStreaming ? (
              <ComposerPrimitive.Cancel
                className="chat-send chat-cancel"
                aria-label="Stop generating"
                data-display={isComposerCompact ? 'icon-only' : 'label'}
              >
                <span className="chat-send-icon chat-stop-icon" aria-hidden="true">
                  <StopIcon />
                </span>
                <span className="chat-send-label">Stop</span>
              </ComposerPrimitive.Cancel>
            ) : (
              <ComposerPrimitive.Send
                className="chat-send"
                aria-label={sendButtonLabel}
                data-display={isComposerCompact ? 'icon-only' : 'label'}
                disabled={composerDisabled || isSendBlocked || isSlashCommandBlocked || !canSend}
                onClick={(event) => {
                  if (shouldBlockSend(event.currentTarget.form)) {
                    event.preventDefault()
                    event.stopPropagation()
                  }
                }}
              >
                <span className="chat-send-icon" aria-hidden="true">
                  <SendIcon />
                </span>
                <span className="chat-send-label">{sendButtonLabel}</span>
              </ComposerPrimitive.Send>
            )}
          </div>
        </div>
      </div>
    </ComposerPrimitive.Root>
    </ComposerPrimitive.Unstable_TriggerPopoverRoot>
  )
}

const formatThreadCreatedAt = (createdAt: unknown, fallback: Date | undefined) => {
  const timestamp = typeof createdAt === 'number' ? createdAt : fallback?.getTime()
  if (timestamp === undefined || !Number.isFinite(timestamp)) return ''
  return new Intl.DateTimeFormat('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(timestamp))
}

const ChatThreadListItem = ({
  confirmingThreadId,
  editedTitle,
  editingThreadId,
  isCompact,
  isLoading,
  onBeforeThreadChange,
  onConfirmDelete,
  onEditTitle,
  onStartRename,
  onStopRename,
}: {
  confirmingThreadId: string | null
  editedTitle: string
  editingThreadId: string | null
  isCompact: boolean
  isLoading: boolean
  onBeforeThreadChange?: () => boolean
  onConfirmDelete: (threadId: string | null) => void
  onEditTitle: (title: string) => void
  onStartRename: (threadId: string, title: string) => void
  onStopRename: () => void
}) => {
  const aui = useAui()
  const overflowMenuTriggerRef = useRef<HTMLButtonElement | null>(null)
  const [isOverflowMenuOpen, setIsOverflowMenuOpen] = useState(false)
  const thread = useAuiState((state) => state.threadListItem)
  const isActive = useAuiState((state) => state.threads.mainThreadId === state.threadListItem.id)
  const title = thread.title ?? 'New chat'
  const isConfirmingDelete = confirmingThreadId === thread.id
  const isEditing = editingThreadId === thread.id
  const createdAtLabel = formatThreadCreatedAt(thread.custom?.createdAt, thread.lastMessageAt)
  const guardThreadChange = (event: MouseEvent<HTMLButtonElement>, activeOnly = false) => {
    if ((!activeOnly || isActive) && onBeforeThreadChange?.() === false) {
      event.preventDefault()
      event.stopPropagation()
      return false
    }
    return true
  }

  const startRename = () => {
    onConfirmDelete(null)
    onStartRename(thread.id, title)
  }

  const requestDelete = () => {
    onConfirmDelete(isConfirmingDelete ? null : thread.id)
  }

  useEffect(() => {
    if (!isOverflowMenuOpen) return undefined

    const closeOnOutsidePointerDown = (event: PointerEvent) => {
      if (!(event.target instanceof Node)) return
      const isInsideMenu = event.target instanceof Element
        && Boolean(event.target.closest('.chat-thread-overflow-menu'))
      if (!overflowMenuTriggerRef.current?.contains(event.target) && !isInsideMenu) {
        setIsOverflowMenuOpen(false)
      }
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setIsOverflowMenuOpen(false)
      overflowMenuTriggerRef.current?.focus()
    }

    window.addEventListener('pointerdown', closeOnOutsidePointerDown)
    window.addEventListener('keydown', closeOnEscape)
    return () => {
      window.removeEventListener('pointerdown', closeOnOutsidePointerDown)
      window.removeEventListener('keydown', closeOnEscape)
    }
  }, [isOverflowMenuOpen])

  const archiveAction = thread.status === 'archived' ? (
    <ThreadListItemPrimitive.Unarchive
      className="chat-thread-action"
      aria-label={`Restore ${title}`}
      disabled={isLoading}
    >
      Restore
    </ThreadListItemPrimitive.Unarchive>
  ) : (
    <ThreadListItemPrimitive.Archive
      className="chat-thread-action"
      aria-label={`Archive ${title}`}
      disabled={isLoading}
      onClick={(event) => { guardThreadChange(event, true) }}
    >
      Archive
    </ThreadListItemPrimitive.Archive>
  )

  return (
    <ThreadListItemPrimitive.Root
      className="chat-thread-tile"
      data-thread-id={thread.id}
      data-confirming-delete={isConfirmingDelete ? 'true' : 'false'}
      role="listitem"
    >
      <div className={`chat-thread-tile-row ${isEditing ? 'is-editing' : ''}`}>
        {isEditing ? (
          <form
            className="chat-thread-rename-form"
            onSubmit={(event) => {
              event.preventDefault()
              const normalizedTitle = editedTitle.replace(/\s+/g, ' ').trim().slice(0, 80)
              if (!normalizedTitle) return
              aui.threadListItem.rename(normalizedTitle)
              onStopRename()
            }}
          >
            <label className="sr-only" htmlFor={`thread-title-${thread.id}`}>Rename {title}</label>
            <input
              id={`thread-title-${thread.id}`}
              className="chat-thread-rename-input"
              value={editedTitle}
              onChange={(event) => onEditTitle(event.target.value)}
              autoFocus
            />
            <button type="submit" className="chat-thread-action">Save</button>
            <button type="button" className="chat-thread-action" onClick={onStopRename}>Cancel</button>
          </form>
        ) : (
          <ThreadListItemPrimitive.Trigger
            className="chat-thread-tile-main"
            disabled={isLoading}
            onClick={(event) => { guardThreadChange(event) }}
          >
            <span className="chat-thread-tile-title"><ThreadListItemPrimitive.Title fallback="New chat" /></span>
            {createdAtLabel ? <span className="chat-thread-tile-date">{createdAtLabel}</span> : null}
            {thread.isRunning ? (
              <span className="chat-thread-generating-status" role="status" aria-label={`${title} is generating`}>
                <span>Generating</span>
                <span className="chat-thread-generating-dots" aria-hidden="true"><span /><span /><span /></span>
              </span>
            ) : null}
          </ThreadListItemPrimitive.Trigger>
        )}
        <div className={`chat-thread-delete-actions ${isEditing ? 'is-editing' : ''} ${isConfirmingDelete ? 'is-confirming' : ''}`}>
          {!isEditing && isCompact && !isConfirmingDelete ? (
            <>
              <button
                ref={overflowMenuTriggerRef}
                type="button"
                className="chat-thread-overflow-trigger"
                aria-label={`Thread actions for ${title}`}
                aria-haspopup="menu"
                aria-expanded={isOverflowMenuOpen}
                disabled={isLoading}
                onClick={() => setIsOverflowMenuOpen((isOpen) => !isOpen)}
                onKeyDown={(event) => {
                  if (event.key === 'ArrowRight') {
                    event.preventDefault()
                    setIsOverflowMenuOpen(true)
                  }
                }}
              >
                <ThreadActionsIcon />
              </button>
              <FloatingPopover
                anchorRef={overflowMenuTriggerRef}
                ariaLabel={`Actions for ${title}`}
                className="context-menu chat-thread-overflow-menu"
                open={isOverflowMenuOpen}
                placement="bottom-end"
                role="menu"
              >
                <button
                  type="button"
                  className="context-menu__item"
                  role="menuitem"
                  onClick={() => {
                    setIsOverflowMenuOpen(false)
                    startRename()
                  }}
                >
                  Rename
                </button>
                {thread.status === 'archived' ? (
                  <ThreadListItemPrimitive.Unarchive
                    className="context-menu__item"
                    role="menuitem"
                    aria-label={`Restore ${title}`}
                    disabled={isLoading}
                    onClick={() => setIsOverflowMenuOpen(false)}
                  >
                    Restore
                  </ThreadListItemPrimitive.Unarchive>
                ) : (
                  <ThreadListItemPrimitive.Archive
                    className="context-menu__item"
                    role="menuitem"
                    aria-label={`Archive ${title}`}
                    disabled={isLoading}
                    onClick={(event) => {
                      if (guardThreadChange(event, true)) setIsOverflowMenuOpen(false)
                    }}
                  >
                    Archive
                  </ThreadListItemPrimitive.Archive>
                )}
                <button
                  type="button"
                  className="context-menu__item"
                  role="menuitem"
                  onClick={() => {
                    setIsOverflowMenuOpen(false)
                    requestDelete()
                  }}
                >
                  Delete
                </button>
              </FloatingPopover>
            </>
          ) : !isEditing && !isCompact ? (
            <>
              <button type="button" className="chat-thread-action" aria-label={`Rename ${title}`} disabled={isLoading} onClick={startRename}>Rename</button>
              {archiveAction}
            </>
          ) : null}
          {!isCompact || isEditing ? (
            <button
              type="button"
              className="chat-thread-delete-icon"
              aria-label={`Delete ${title}`}
              data-tooltip="Delete"
              disabled={isLoading}
              onClick={requestDelete}
            >
              <TrashIcon />
            </button>
          ) : null}
          <ThreadListItemPrimitive.Delete
            className="chat-thread-delete-cta"
            hidden={!isConfirmingDelete}
            aria-hidden={!isConfirmingDelete}
            tabIndex={isConfirmingDelete ? 0 : -1}
            disabled={isLoading}
            onClick={(event) => {
              if (guardThreadChange(event, true)) onConfirmDelete(null)
            }}
          >
            <TrashIcon />
            Delete
          </ThreadListItemPrimitive.Delete>
        </div>
      </div>
    </ThreadListItemPrimitive.Root>
  )
}

const ChatOverview = ({
  isLoading = false,
  isCompact = false,
  needsApiKeySetup = false,
  onOpenSettings,
  onBeforeThreadChange,
}: {
  isLoading?: boolean
  isCompact?: boolean
  needsApiKeySetup?: boolean
  onOpenSettings?: () => void
  onBeforeThreadChange?: () => boolean
}) => {
  const [confirmingThreadId, setConfirmingThreadId] = useState<string | null>(null)
  const [editingThreadId, setEditingThreadId] = useState<string | null>(null)
  const [editedTitle, setEditedTitle] = useState('')
  const [areArchivedThreadsExpanded, setAreArchivedThreadsExpanded] = useState(false)
  const overviewRef = useRef<HTMLDivElement | null>(null)
  const threadCount = useAuiState((state) => state.threads.threadIds.length)
  const archivedThreadCount = useAuiState((state) => state.threads.archivedThreadIds.length)

  useEffect(() => {
    if (isLoading) {
      setConfirmingThreadId(null)
      setEditingThreadId(null)
    }
  }, [isLoading])

  useEffect(() => {
    if (!confirmingThreadId) {
      return
    }

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target
      if (!(target instanceof HTMLElement)) {
        return
      }

      const activeTile = overviewRef.current?.querySelector<HTMLElement>(
        `[data-thread-id="${confirmingThreadId}"]`,
      )

      if (activeTile?.contains(target)) {
        return
      }

      setConfirmingThreadId(null)
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setConfirmingThreadId(null)
      }
    }

    window.addEventListener('pointerdown', handlePointerDown)
    window.addEventListener('keydown', handleKeyDown)

    return () => {
      window.removeEventListener('pointerdown', handlePointerDown)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [confirmingThreadId])

  const renderThreadItem = () => (
    <ChatThreadListItem
      confirmingThreadId={confirmingThreadId}
      editedTitle={editedTitle}
      editingThreadId={editingThreadId}
      isCompact={isCompact}
      isLoading={isLoading}
      onBeforeThreadChange={onBeforeThreadChange}
      onConfirmDelete={setConfirmingThreadId}
      onEditTitle={setEditedTitle}
      onStartRename={(threadId, title) => {
        setEditedTitle(title)
        setEditingThreadId(threadId)
      }}
      onStopRename={() => setEditingThreadId(null)}
    />
  )

  return (
    <div ref={overviewRef} className="chat-overview" data-testid="chat-thread-overview">
      {isLoading ? (
        <ChatHydrationPlaceholder scope="overview" />
      ) : threadCount + archivedThreadCount ? (
        <ThreadListPrimitive.Root>
          <section className="chat-session-section" aria-labelledby="threads-heading">
            <h2 id="threads-heading" className="chat-session-section-title">Threads</h2>
            {threadCount ? (
              <div className="chat-overview-list" role="list" aria-label="Chat threads">
                <ThreadListPrimitive.Items>{renderThreadItem}</ThreadListPrimitive.Items>
              </div>
            ) : <p className="chat-session-empty">No chat threads.</p>}
          </section>
          {archivedThreadCount ? (
            <section className="chat-session-section" aria-labelledby="archived-sessions-heading">
              <h2 id="archived-sessions-heading" className="chat-session-section-title">
                <button
                  type="button"
                  className="chat-session-section-toggle"
                  aria-expanded={areArchivedThreadsExpanded}
                  onClick={() => setAreArchivedThreadsExpanded((expanded) => !expanded)}
                >
                  <SectionChevronIcon expanded={areArchivedThreadsExpanded} />
                  Archived
                </button>
              </h2>
              {areArchivedThreadsExpanded ? (
                <div className="chat-overview-list" role="list" aria-label="Archived chat threads">
                  <ThreadListPrimitive.Items archived>{renderThreadItem}</ThreadListPrimitive.Items>
                </div>
              ) : null}
            </section>
          ) : null}
        </ThreadListPrimitive.Root>
      ) : (
        <div className="panel-empty" data-testid="chat-overview-empty-state">
          {needsApiKeySetup ? (
            <>
              <strong>Set up AI chat</strong>
              <p>Add a Gemini API key to send messages and receive AI responses.</p>
              {onOpenSettings ? <button type="button" className="action-button action-button--text" onClick={onOpenSettings}>Add API Key</button> : null}
            </>
          ) : 'No chat threads yet. Start a new message to create one.'}
        </div>
      )}
    </div>
  )
}

const ChatDetailHeader = ({
  onOpenOverview,
  onBeforeThreadChange,
  onFocusComposer,
  onStartNewThread,
}: {
  onOpenOverview: () => void
  onBeforeThreadChange?: () => boolean
  onFocusComposer: () => void
  onStartNewThread?: () => void
}) => {
  const activeTitle = useAuiState((state) => (
    state.threads.threadItems.find((item) => item.id === state.threads.mainThreadId)?.title ?? 'New chat'
  ))

  return (
    <div className="chat-navigation-shell" data-testid="chat-thread-detail-header">
      <div className="chat-navigation-bar">
        <div className="chat-navigation-group">
          <button
            type="button"
            className="action-button action-button--icon action-button--chrome"
            aria-label="Back"
            data-tooltip="Back"
            onClick={onOpenOverview}
          >
            <BackIcon />
          </button>
          <span className="chat-thread-detail-title">{activeTitle}</span>
        </div>
        <ThreadListPrimitive.New
          className="action-button action-button--icon action-button--chrome"
          aria-label="New Chat"
          data-tooltip="New Chat"
          onClick={(event) => {
            if (onBeforeThreadChange?.() === false) {
              event.preventDefault()
              return
            }
            onStartNewThread?.()
            onFocusComposer()
          }}
        >
          <NewChatIcon />
        </ThreadListPrimitive.New>
      </div>
    </div>
  )
}

const ChatOverviewHeader = ({
  onBeforeThreadChange,
  onFocusComposer,
  onStartNewThread,
}: Pick<ChatPanelProps, 'onBeforeThreadChange' | 'onFocusComposer' | 'onStartNewThread'>) => (
  <div className="chat-navigation-shell" data-testid="chat-thread-overview-header">
    <div className="chat-navigation-bar">
      <div className="chat-navigation-group">
        <span className="chat-thread-detail-title">Sessions</span>
      </div>
      <ThreadListPrimitive.New
        className="action-button action-button--icon action-button--chrome"
        aria-label="New Chat"
        data-tooltip="New Chat"
        onClick={(event) => {
          if (onBeforeThreadChange?.() === false) {
            event.preventDefault()
            return
          }
          onStartNewThread?.()
          onFocusComposer()
        }}
      >
        <NewChatIcon />
      </ThreadListPrimitive.New>
    </div>
  </div>
)

const ChatStatusOverlay = ({
  entries,
}: {
  entries: ChatStatusEntry[]
}) => {
  const [dismissedIds, setDismissedIds] = useState<string[]>([])

  useEffect(() => {
    const activeIds = new Set(entries.map((entry) => entry.id))
    setDismissedIds((previous) => previous.filter((id) => activeIds.has(id)))
  }, [entries])

  const visibleEntries = entries.filter((entry) => !dismissedIds.includes(entry.id))

  if (!visibleEntries.length) {
    return null
  }

  return (
    <div className="chat-status-overlay" data-testid="chat-status-overlay">
      {visibleEntries.map((entry) => (
        <div
          key={entry.id}
          className={entry.tone === 'warning' ? 'panel-warning chat-status-banner' : 'panel-message chat-status-banner'}
          role="status"
        >
          <span className="chat-status-banner-text">{entry.message}</span>
          <button
            type="button"
            className="chat-status-dismiss"
            aria-label="Dismiss status message"
            onClick={() => {
              setDismissedIds((previous) => (
                previous.includes(entry.id) ? previous : [...previous, entry.id]
              ))
            }}
          >
            x
          </button>
        </div>
      ))}
    </div>
  )
}

export function ChatPanel({
  mode,
  missingApiKeyMessage = null,
  apiKeyActionLabel = 'Add API Key',
  needsApiKeySetup = false,
  unavailableMessage = null,
  isOverviewLoading = false,
  isThreadLoading = false,
  warning,
  staleSuggestionMessageIds,
  composerFocusToken,
  modelOptions,
  selectedModelId,
  onSelectModel,
  onOpenSettings,
  onOpenOverview,
  onFocusComposer,
  onBeforeThreadChange,
  onBeforeSend,
  slashCommands = [],
  hasActiveEditableDocument = true,
  onStartNewThread,
  pendingAttachments = [],
  onRemovePendingAttachment,
  onAddChatSelection,
  getAttachmentTooltipPath,
  onOpenAttachmentDocument,
  onOpenSource,
  isAttachmentSnapshotPending = false,
  attachmentBlockMessage = null,
  sendSelectionsImmediately = false,
  onSendSelectionsImmediatelyChange,
  immediateSelection = null,
  onImmediateSelectionHandled,
  onImmediateSelectionUnavailable,
}: ChatPanelProps) {
  const aui = useAui()
  const hasSavedThreads = useAuiState((state) => state.threads.threadIds.length + state.threads.archivedThreadIds.length > 0)
  const showSetupInOverview = needsApiKeySetup && mode === 'overview' && !hasSavedThreads
  const isImmediateThreadRunning = useAuiState((state) => state.thread.isRunning)
  const immediateMainThreadId = useAuiState((state) => state.threads.mainThreadId)
  const isMainNewThread = useAuiState((state) => state.threads.mainThreadId === state.threads.newThreadId)
  const startedNewThreadForSelectionRef = useRef<string | null>(null)
  const handledSelectionRef = useRef<string | null>(null)
  const cancelledForSelectionRef = useRef<string | null>(null)
  const targetForSelectionRef = useRef<{ selectionId: string, threadId: string } | null>(null)
  useEffect(() => {
    if (!immediateSelection) return
    const selectionSnapshot = 'snapshot' in immediateSelection ? immediateSelection.snapshot : immediateSelection
    const selectionPrompt = 'snapshot' in immediateSelection ? immediateSelection.prompt : null
    const documentSnapshot = 'snapshot' in immediateSelection ? immediateSelection.documentSnapshot : undefined
    if (handledSelectionRef.current === selectionSnapshot.id) return
    if (isOverviewLoading || isThreadLoading) return
    const unavailable = missingApiKeyMessage || unavailableMessage
    if (unavailable) {
      handledSelectionRef.current = selectionSnapshot.id
      onImmediateSelectionUnavailable?.(immediateSelection, unavailable)
      return
    }
    if ((mode === 'overview' || selectionPrompt !== null) && startedNewThreadForSelectionRef.current !== selectionSnapshot.id) {
      startedNewThreadForSelectionRef.current = selectionSnapshot.id
      onStartNewThread?.()
      if (!isMainNewThread) {
        aui.threads.switchToNewThread()
        return
      }
    }
    // A remote new Thread has no remoteId until its first user turn. The
    // controlled App mode therefore stays on overview through that append.
    if ((mode === 'overview' || selectionPrompt !== null) && !isMainNewThread) return
    if (!immediateMainThreadId) return
    const target = targetForSelectionRef.current
    if (target?.selectionId === selectionSnapshot.id && target.threadId !== immediateMainThreadId) {
      handledSelectionRef.current = selectionSnapshot.id
      onImmediateSelectionUnavailable?.(immediateSelection, selectionPrompt === null
        ? 'The selected Chat Thread changed. Selection added to the Composer.'
        : 'The selected Chat Thread changed. Action not sent.')
      return
    }
    targetForSelectionRef.current = { selectionId: selectionSnapshot.id, threadId: immediateMainThreadId }
    const thread = aui.thread.getState()
    if (thread.isLoading) return
    if (thread.isDisabled || !thread.capabilities.attachments || (thread.isRunning && !thread.capabilities.cancel)) {
      handledSelectionRef.current = selectionSnapshot.id
      onImmediateSelectionUnavailable?.(immediateSelection, selectionPrompt === null
        ? 'Immediate sending is unavailable in this Thread. Selection added to the Composer.'
        : 'Immediate sending is unavailable in this Thread. Action not sent.')
      return
    }
    if (thread.isRunning) {
      if (cancelledForSelectionRef.current !== selectionSnapshot.id) {
        cancelledForSelectionRef.current = selectionSnapshot.id
        aui.thread.cancelRun()
      }
      return
    }
    handledSelectionRef.current = selectionSnapshot.id
    aui.thread.append({
      content: [
        { type: 'data', name: WRITINGI_ATTACHMENT_DATA_NAME, data: selectionSnapshot },
        ...(documentSnapshot ? [{ type: 'data' as const, name: WRITINGI_ATTACHMENT_DATA_NAME, data: documentSnapshot }] : []),
        ...(selectionPrompt !== null || thread.messages.length === 0
          ? [{ type: 'text' as const, text: selectionPrompt ?? 'Briefly explain and analyze this passage.' }]
          : []),
      ],
      runConfig: aui.composer.getState().runConfig,
    })
    onImmediateSelectionHandled?.()
  }, [aui, immediateMainThreadId, immediateSelection, isImmediateThreadRunning, isMainNewThread, isOverviewLoading, isThreadLoading, missingApiKeyMessage, mode, onImmediateSelectionHandled, onImmediateSelectionUnavailable, onStartNewThread, unavailableMessage])
  const error = useAISDKError()
  const errorMessage = error?.message ?? null
  const [isComposerCompact, setIsComposerCompact] = useState(false)
  const pendingAttachmentOpenTimeoutsRef = useRef(new Map<string, number>())
  const handleComposerLayoutChange = useCallback((isCompact: boolean) => {
    setIsComposerCompact(isCompact)
  }, [])

  useEffect(() => () => {
    pendingAttachmentOpenTimeoutsRef.current.forEach((timeoutId) => window.clearTimeout(timeoutId))
    pendingAttachmentOpenTimeoutsRef.current.clear()
  }, [])

  const handleDocumentAttachmentClick = useCallback((documentId: string) => {
    const existingTimeout = pendingAttachmentOpenTimeoutsRef.current.get(documentId)
    if (existingTimeout !== undefined) {
      window.clearTimeout(existingTimeout)
    }
    const timeoutId = window.setTimeout(() => {
      onOpenAttachmentDocument?.(documentId, 'preview')
      pendingAttachmentOpenTimeoutsRef.current.delete(documentId)
    }, ATTACHMENT_PREVIEW_OPEN_DELAY_MS)
    pendingAttachmentOpenTimeoutsRef.current.set(documentId, timeoutId)
  }, [onOpenAttachmentDocument])

  const handleDocumentAttachmentDoubleClick = useCallback((documentId: string) => {
    const pendingTimeout = pendingAttachmentOpenTimeoutsRef.current.get(documentId)
    if (pendingTimeout !== undefined) {
      window.clearTimeout(pendingTimeout)
      pendingAttachmentOpenTimeoutsRef.current.delete(documentId)
    }
    onOpenAttachmentDocument?.(documentId, 'locked')
  }, [onOpenAttachmentDocument])
  const selectedModelLabel = modelOptions.find(({ id }) => id === selectedModelId)?.label ?? selectedModelId
  const regenerateTooltip = `Regenerate answer (${selectedModelLabel})`
  const isHydrating = isOverviewLoading || isThreadLoading
  const statusEntries = useMemo<ChatStatusEntry[]>(() => {
    const entries: ChatStatusEntry[] = []

    if (errorMessage && !missingApiKeyMessage && !unavailableMessage) {
      entries.push({
        id: `error:${errorMessage}`,
        message: errorMessage,
        tone: 'message',
      })
    }

    if (warning) {
      entries.push({
        id: `warning:${warning}`,
        message: warning,
        tone: 'warning',
      })
    }

    return entries
  }, [errorMessage, missingApiKeyMessage, unavailableMessage, warning])

  return (
    <section
      className="panel panel--chat"
      data-testid="panel-chat"
      onKeyDown={(event) => {
        if (!(event.target instanceof HTMLTextAreaElement)) return
        const key = event.key.toLowerCase()
        if (key === 'backspace' || key === 'delete' || key === 'escape'
          || ((event.ctrlKey || event.metaKey) && (key === 'a' || key === 'z' || key === 'y'))) {
          // PDF.js handles these editor shortcuts on window even when a chat textarea has focus.
          event.stopPropagation()
        }
      }}
    >
      {mode === 'thread' ? (
        <ChatDetailHeader
          onOpenOverview={onOpenOverview}
          onBeforeThreadChange={onBeforeThreadChange}
          onFocusComposer={onFocusComposer}
          onStartNewThread={onStartNewThread}
        />
      ) : (
        <ChatOverviewHeader
          onBeforeThreadChange={onBeforeThreadChange}
          onFocusComposer={onFocusComposer}
          onStartNewThread={onStartNewThread}
        />
      )}
      <div className="panel-body chat-panel-body">
        <ThreadPrimitive.Root className="chat-body">
          {mode === 'thread' && onAddChatSelection ? (
            <SelectionToolbarPrimitive.Root className="editor-ai-bubble-menu" role="toolbar" aria-label="Chat selection menu">
              <button type="button" className="editor-ai-bubble-menu-command" onClick={() => {
                const selection = window.getSelection()
                const text = selection?.toString()
                if (!text?.trim()) return
                const root = selection?.anchorNode?.parentElement?.closest('[data-aui-quote-selectable]')
                const message = root?.closest<HTMLElement>('[data-message-id]')
                if (!selection || !root || !message?.dataset.messageId) return
                onAddChatSelection(text, {
                  ...capturePassage(root, selection.getRangeAt(0)),
                  messageId: message.dataset.messageId,
                  part: Array.from(message.querySelectorAll('[data-aui-quote-selectable]')).indexOf(root),
                })
                selection?.removeAllRanges()
              }}>Add to chat</button>
            </SelectionToolbarPrimitive.Root>
          ) : null}
          {missingApiKeyMessage && !showSetupInOverview ? (
            <ChatSetupNotice
              message={missingApiKeyMessage}
              actionLabel={apiKeyActionLabel}
              onOpenSettings={onOpenSettings}
            />
          ) : null}
          {unavailableMessage ? (
            <div
              className="chat-setup-notice panel-warning"
              role="status"
              data-testid="chat-availability-notice"
            >
              {unavailableMessage}
            </div>
          ) : null}
          {mode === 'overview' ? (
            <div className="chat-navigation-content chat-navigation-content--overview">
              <ChatStatusOverlay entries={statusEntries} />
              <ChatOverview
                isLoading={isOverviewLoading}
                isCompact={isComposerCompact}
                needsApiKeySetup={needsApiKeySetup}
                onOpenSettings={onOpenSettings}
                onBeforeThreadChange={onBeforeThreadChange}
              />
            </div>
          ) : (
            <div className="chat-navigation-content chat-navigation-content--thread">
              <ChatStatusOverlay entries={statusEntries} />
              {isThreadLoading ? (
                <ChatHydrationPlaceholder scope="thread" />
              ) : (
                <ThreadPrimitive.Viewport
                  className="chat-thread"
                  role="log"
                  aria-live="polite"
                  aria-busy="false"
                  autoScroll
                >
                  <ChatThreadEmpty />
                  <ThreadPrimitive.Messages>
                    {({ message }) =>
                      message.composer.isEditing ? (
                        <ChatMessageEditComposer isRunUnavailable={Boolean(missingApiKeyMessage || unavailableMessage || isHydrating)} />
                      ) : (
                        <ChatMessage
                          staleSuggestionMessageIds={staleSuggestionMessageIds}
                          isRunUnavailable={Boolean(missingApiKeyMessage || unavailableMessage || isHydrating)}
                          regenerateTooltip={regenerateTooltip}
                          getAttachmentTooltipPath={getAttachmentTooltipPath}
                          onDocumentAttachmentClick={handleDocumentAttachmentClick}
                          onDocumentAttachmentDoubleClick={handleDocumentAttachmentDoubleClick}
                          onOpenSource={onOpenSource}
                        />
                      )
                    }
                  </ThreadPrimitive.Messages>
                </ThreadPrimitive.Viewport>
              )}
            </div>
          )}
          <ChatComposer
            isComposerUnavailable={isHydrating}
            isSendBlocked={Boolean(
              missingApiKeyMessage
              || unavailableMessage
              || isHydrating
              || isAttachmentSnapshotPending
              || attachmentBlockMessage
            )}
            missingApiKeyMessage={missingApiKeyMessage}
            composerFocusToken={composerFocusToken}
            modelOptions={modelOptions}
            selectedModelId={selectedModelId}
            onBeforeSend={onBeforeSend}
            slashCommands={slashCommands}
            hasActiveEditableDocument={hasActiveEditableDocument}
            onSelectModel={onSelectModel}
            onOpenSettings={onOpenSettings}
            onLayoutChange={handleComposerLayoutChange}
            sendSelectionsImmediately={sendSelectionsImmediately}
            onSendSelectionsImmediatelyChange={onSendSelectionsImmediatelyChange}
            pendingAttachments={pendingAttachments}
            onRemovePendingAttachment={onRemovePendingAttachment}
            getAttachmentTooltipPath={getAttachmentTooltipPath}
            onDocumentAttachmentClick={handleDocumentAttachmentClick}
            onDocumentAttachmentDoubleClick={handleDocumentAttachmentDoubleClick}
            onOpenSource={onOpenSource}
          />
        </ThreadPrimitive.Root>
      </div>
    </section>
  )
}
