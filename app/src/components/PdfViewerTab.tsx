import { useAiActivationPrompt, type AiActivation } from './useAiActivationPrompt'
import { BubbleActionIcon } from './BubbleActionIcon'
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import 'pdfjs-dist/web/pdf_viewer.css'
import type { AnnotationEditorUIManager, PDFDocumentProxy } from 'pdfjs-dist'
import type { EventBus, PDFFindController, PDFLinkService, PDFViewer } from 'pdfjs-dist/web/pdf_viewer.mjs'
import type { OpenTab } from '../types/editor'
import type { PrioritizedPdfHighlight } from '../types/chat'
import type { PdfSelectionChatSource } from '../utils/chat-attachments'
import { capturePassage, flashPassage, placePassage, resolvePassage, type PdfPassage } from '../utils/passage-navigation'
import type { BubbleAction } from '../settings/prompt-config'
import { loadPdfJs, loadPdfViewer } from '../utils/pdfjs'
import { evaluatePdfPermissions, type PdfReaderPermissions } from '../utils/pdf-permissions'
import { FloatingPopover } from './FloatingPopover'
import { EditorNotice } from './EditorNotice'
import type { FloatingPopoverRect } from './floatingPopoverPosition'
import type { AssistantModelOption } from '../assistant/model-catalog'
import { SelectionChatButton } from './SelectionChatButton'
import { GeminiModelPicker } from './GeminiModelPicker'

type PdfViewerTabProps = {
  tab: OpenTab
  notices?: ReactNode
  isActive: boolean
  isReadOnly?: boolean
  onPdfMutation?: (serializePdf: () => Promise<Uint8Array>) => void
  persistedRevision?: number
  readPersistedPdf?: (tabId: string) => Promise<File>
  highlightNavigation?: { highlightId: string, pageNumber: number, requestId: string } | null
  selectionNavigation?: { requestId: string, passages: PdfPassage[] } | null
  citationNavigation?: { requestId: string, excerpt: string, pageNumber?: number } | null
  /** Session-only source choices, owned above the PDF.js document boundary. */
  selectedHighlightIds?: readonly string[]
  onHighlightContextSelectionChange?: (tabId: string, selectedHighlightIds: string[]) => void
  onSavedHighlightsChange?: (tabId: string, highlights: PrioritizedPdfHighlight[]) => void
  onSaveTab?: (tabId: string) => void | Promise<unknown>
  isSaving?: boolean
  isAiFeaturesEnabled?: boolean
  aiActivation?: AiActivation
  isAssistantAvailable?: boolean
  modelOptions?: readonly AssistantModelOption[]
  selectedModelId?: string
  missingApiKeyMessage?: string | null
  onSelectModel?: (modelId: string) => void
  onOpenSettings?: () => void
  onAddAction?: () => void
  onAddSelectionToChat?: (selection: PdfSelectionChatSource) => void
  chatBubbleActions?: readonly BubbleAction[]
  onSendBubbleActionToChat?: (actionId: string, selection: PdfSelectionChatSource) => void
  sendSelectionsImmediately?: boolean
}

const WHEEL_ZOOM_SENSITIVITY = 0.0025
const PDFJS_WHEEL_DRAWING_DELAY = 150
const PDF_LINK_FLASH_DURATION_MS = 1600
const EMPTY_SELECTED_HIGHLIGHT_IDS: readonly string[] = []
const PDFJS_HIGHLIGHT_COLORS = [
  ['Yellow', '#FFFF98'],
  ['Green', '#53FFBC'],
  ['Blue', '#80EBFF'],
  ['Pink', '#FFCBE6'],
  ['Red', '#FF4F5F'],
] as const
const DEFAULT_INK_THICKNESS = 5
const DEFAULT_TEXT_SIZE = 10
const PDFJS_HIGHLIGHT_COLOR_CONFIGURATION = [
  'yellow=#FFFF98',
  'green=#53FFBC',
  'blue=#80EBFF',
  'pink=#FFCBE6',
  'red=#FF4F5F',
  'yellow_HCM=#FFFFCC',
  'green_HCM=#53FFBC',
  'blue_HCM=#80EBFF',
  'pink_HCM=#F6B8FF',
  'red_HCM=#C50043',
].join(',')
const CHAPTER_NAVIGATION_MIN_READER_WIDTH = 880

type PdfOutlineDestination = string | unknown[]
type AnnotationToolMode = 'none' | 'highlight' | 'ink' | 'text'
type PendingAnnotationToolParams =
  | { toolMode: 'highlight', color: string }
  | { toolMode: 'ink', color: string, thickness: number }
  | { toolMode: 'text', color: string, size: number }

type PdfAnnotationStorage = {
  onSetModified: (() => void) | null
  onAnnotationEditor: ((editorType: unknown) => void) | null
  resetModified: () => void
}

type PdfAnnotationCommand = (...args: unknown[]) => unknown
type PdfAnnotationCommandParams = Record<string, unknown> & {
  cmd?: PdfAnnotationCommand
  undo?: PdfAnnotationCommand
}

type PdfOutlineNode = {
  title: string
  dest: PdfOutlineDestination | null
  items: PdfOutlineNode[]
}

type PdfOutlineNavigationItem = {
  id: string
  title: string
  dest: PdfOutlineDestination | null
  depth: number
  pageNumber: number | null
}

type PdfHighlightListItem = {
  id: string
  pageIndex: number
  pageNumber: number
  left: number
  top: number
  text: string | null
}

type PdfHighlightAnnotation = {
  id?: unknown
  annotationType?: unknown
  pageIndex?: unknown
  quadPoints?: unknown
  rect?: unknown
  overlaidText?: unknown
}

type PdfHighlightQuad = {
  left: number
  right: number
  bottom: number
  top: number
}

type PdfTextItem = {
  str?: unknown
  transform?: unknown
  width?: unknown
}

type PdfMatchedTextSegment = {
  left: number
  right: number
  baseline: number
}

type PdfHighlightIndex = {
  revision: number
  items: PdfHighlightListItem[]
}

const EMPTY_SAVED_HIGHLIGHTS: readonly PdfHighlightListItem[] = []

const clampPage = (page: number, pageCount: number) => Math.min(Math.max(Math.round(page), 1), pageCount)
const clampZoom = (value: number) => Math.min(3, Math.max(0.5, value))
const isEditableReaderTarget = (target: EventTarget | null) => target instanceof Element && Boolean(
  target.closest('input, textarea, select, [contenteditable="true"]'),
)
const isPasswordError = (error: unknown) => error instanceof Error && (error.name === 'PasswordException' || /password/i.test(error.message))
const isWorkerError = (error: unknown) => error instanceof Error && /(?:pdf\s*)?worker/i.test(`${error.name} ${error.message}`)
const isRenderingCancellation = (error: unknown) => (
  typeof error === 'object' && error !== null && 'name' in error && error.name === 'RenderingCancelledException'
)

function getExplicitDestinationPageNumber(dest: PdfOutlineDestination | null) {
  // This only reads an already explicit, numeric page index from the Outline.
  // Named destinations and page references remain exclusively PDFLinkService's
  // responsibility, as does all actual destination navigation.
  const destinationPageIndex = Array.isArray(dest) ? dest[0] : null
  if (typeof destinationPageIndex !== 'number' || !Number.isInteger(destinationPageIndex) || destinationPageIndex < 0) return null
  return destinationPageIndex + 1
}

function flattenPdfOutline(items: PdfOutlineNode[], depth = 1, parentId = 'outline'): PdfOutlineNavigationItem[] {
  return items.flatMap((item, index) => {
    const id = `${parentId}-${index}`
    const dest = typeof item.dest === 'string' || Array.isArray(item.dest) ? item.dest : null
    return [
      {
        id,
        title: item.title || 'Untitled section',
        dest,
        depth,
        pageNumber: getExplicitDestinationPageNumber(dest),
      },
      ...flattenPdfOutline(item.items ?? [], depth + 1, id),
    ]
  })
}

function getActiveOutlineItemId(items: PdfOutlineNavigationItem[], pageNumber: number | null) {
  if (!pageNumber) return null
  // Outline order is document order. Limit this product-level location marker
  // to explicit numeric destinations; resolving named destinations or page
  // references here would duplicate PDFLinkService's documented route.
  return items.reduce<string | null>((activeId, item) => (
    item.pageNumber !== null && item.pageNumber <= pageNumber ? item.id : activeId
  ), null)
}

function getHighlightPosition(annotation: PdfHighlightAnnotation) {
  const points = annotation.quadPoints
  const pointValues: ArrayLike<unknown> | null = Array.isArray(points)
    ? points
    : ArrayBuffer.isView(points) ? points as unknown as ArrayLike<unknown> : null
  if (pointValues) {
    const coordinates = Array.from(pointValues).filter((point): point is number => typeof point === 'number' && Number.isFinite(point))
    if (coordinates.length >= 8) {
      const xs = coordinates.filter((_point, index) => index % 2 === 0)
      const ys = coordinates.filter((_point, index) => index % 2 === 1)
      return { left: Math.min(...xs), top: Math.max(...ys) }
    }
  }
  const rect = annotation.rect
  if (Array.isArray(rect) && rect.length >= 4 && rect.every((coordinate) => typeof coordinate === 'number' && Number.isFinite(coordinate))) {
    return { left: Math.min(rect[0], rect[2]), top: Math.max(rect[1], rect[3]) }
  }
  return { left: 0, top: 0 }
}

function getHighlightText(annotation: PdfHighlightAnnotation) {
  if (typeof annotation.overlaidText !== 'string') return null
  const text = annotation.overlaidText.trim()
  return text || null
}

type PdfSelectionSnapshot = {
  passages?: PdfPassage[]
  text: string
  anchorRect: FloatingPopoverRect | null
}

type PdfSelectionMenuAction = {
  id: string
  label: string
  onSelect: () => void
}

function getHighlightQuads(annotation: PdfHighlightAnnotation): PdfHighlightQuad[] | null {
  const points = annotation.quadPoints
  const pointValues: ArrayLike<unknown> | null = Array.isArray(points)
    ? points
    : ArrayBuffer.isView(points) ? points as unknown as ArrayLike<unknown> : null
  if (!pointValues || pointValues.length < 8 || pointValues.length % 8 !== 0) return null

  const coordinates = Array.from(pointValues)
  if (!coordinates.every((coordinate): coordinate is number => typeof coordinate === 'number' && Number.isFinite(coordinate))) return null

  const quads: PdfHighlightQuad[] = []
  for (let offset = 0; offset < coordinates.length; offset += 8) {
    const [x1, y1, x2, y2, x3, y3, x4, y4] = coordinates.slice(offset, offset + 8)
    const tolerance = 0.5
    if (
      Math.abs(y1 - y2) > tolerance
      || Math.abs(y3 - y4) > tolerance
      || Math.abs(x1 - x3) > tolerance
      || Math.abs(x2 - x4) > tolerance
    ) return null
    const left = Math.min(x1, x2, x3, x4)
    const right = Math.max(x1, x2, x3, x4)
    const bottom = Math.min(y1, y2, y3, y4)
    const top = Math.max(y1, y2, y3, y4)
    if (right <= left || top <= bottom) return null
    quads.push({ left, right, bottom, top })
  }
  return quads
}

function getIntervalCoverage(intervals: Array<{ left: number, right: number }>, width: number) {
  if (intervals.length === 0) return 0
  intervals.sort((left, right) => left.left - right.left)
  let covered = 0
  let current = intervals[0]
  for (const interval of intervals.slice(1)) {
    if (interval.left <= current.right) {
      current = { left: current.left, right: Math.max(current.right, interval.right) }
      continue
    }
    covered += current.right - current.left
    current = interval
  }
  return (covered + current.right - current.left) / width
}

function doesTextBaselineIntersectQuads(
  transform: number[],
  width: number,
  quads: PdfHighlightQuad[],
) {
  const [a, b, , , e, f] = transform
  const scale = Math.hypot(a, b)
  if (scale === 0) return false
  const endX = e + a / scale * width
  const endY = f + b / scale * width
  const left = Math.min(e, endX)
  const right = Math.max(e, endX)
  const bottom = Math.min(f, endY)
  const top = Math.max(f, endY)
  return quads.some((quad) => (
    left <= quad.right
    && right >= quad.left
    && bottom <= quad.top
    && top >= quad.bottom
  ))
}

function isBridgedWhitespaceQuad(quad: PdfHighlightQuad, segments: PdfMatchedTextSegment[]) {
  const width = quad.right - quad.left
  const height = quad.top - quad.bottom
  if (width > Math.max(3, height * 0.35)) return false

  const boundaryTolerance = 0.75
  const sameLineSegments = segments.filter(({ baseline }) => (
    baseline >= quad.bottom - boundaryTolerance
    && baseline <= quad.top + boundaryTolerance
  ))
  const hasLeftNeighbor = sameLineSegments.some(({ right }) => (
    right >= quad.left - boundaryTolerance
    && right <= quad.right
  ))
  const hasRightNeighbor = sameLineSegments.some(({ left }) => (
    left >= quad.left
    && left <= quad.right + boundaryTolerance
  ))
  return hasLeftNeighbor && hasRightNeighbor
}

function recoverHighlightText(annotation: PdfHighlightAnnotation, items: unknown[]) {
  const quads = getHighlightQuads(annotation)
  if (!quads) return null

  const selectedText: string[] = []
  const matchedQuadIndexes = new Set<number>()
  const matchedTextSegments: PdfMatchedTextSegment[] = []
  for (const candidate of items) {
    if (typeof candidate !== 'object' || candidate === null) continue
    const item = candidate as PdfTextItem
    if (typeof item.str !== 'string' || !item.str.trim()) continue
    if (!Array.isArray(item.transform) || item.transform.length < 6) continue
    const [a, b, , , e, f] = item.transform
    if (![a, b, e, f, item.width].every((value) => typeof value === 'number' && Number.isFinite(value))) continue
    const width = item.width as number
    if (width <= 0) continue
    if (Math.abs(b) > Math.max(0.01, Math.abs(a) * 0.01)) {
      if (doesTextBaselineIntersectQuads(item.transform, width, quads)) return null
      continue
    }
    if (a === 0) continue

    const itemLeft = a > 0 ? e : e - width
    const itemRight = a > 0 ? e + width : e
    const verticalTolerance = 0.5
    const overlaps = quads.flatMap((quad, quadIndex) => {
      if (f < quad.bottom - verticalTolerance || f > quad.top + verticalTolerance) return []
      const interval = { left: Math.max(itemLeft, quad.left), right: Math.min(itemRight, quad.right) }
      return interval.right > interval.left ? [{ ...interval, quadIndex }] : []
    })
    if (overlaps.length === 0) continue

    // Partial TextItems need character-level geometry that PDF.js does not
    // expose here. Keep those Highlights textless instead of guessing at
    // content outside the native annotation.
    if (getIntervalCoverage(overlaps, width) < 0.8) return null
    overlaps.forEach(({ quadIndex }) => matchedQuadIndexes.add(quadIndex))
    matchedTextSegments.push({ left: itemLeft, right: itemRight, baseline: f })
    selectedText.push(item.str)
  }

  const hasUnmatchedTextQuad = quads.some((quad, quadIndex) => (
    !matchedQuadIndexes.has(quadIndex)
    && !isBridgedWhitespaceQuad(quad, matchedTextSegments)
  ))
  if (hasUnmatchedTextQuad) return null
  const text = selectedText.join(' ').replace(/\s+/g, ' ').trim()
  return text || null
}

function previewHighlightText(text: string | null) {
  if (!text) return 'Text unavailable'
  return text.length > 140 ? `${text.slice(0, 139).trimEnd()}…` : text
}

function isSavedHighlight(annotation: PdfHighlightAnnotation, highlightType: number) {
  return annotation.annotationType === highlightType && typeof annotation.id === 'string' && Number.isInteger(annotation.pageIndex)
}

async function resolveSavedHighlightItems(
  pdf: PDFDocumentProxy,
  highlights: PdfHighlightAnnotation[],
) {
  const pagesByPage = new Map<number, ReturnType<PDFDocumentProxy['getPage']>>()
  const annotationsByPage = new Map<number, Promise<PdfHighlightAnnotation[]>>()
  const textItemsByPage = new Map<number, Promise<unknown[] | null>>()
  const getPage = (pageIndex: number) => {
    let page = pagesByPage.get(pageIndex)
    if (!page) {
      page = pdf.getPage(pageIndex + 1)
      pagesByPage.set(pageIndex, page)
    }
    return page
  }
  const getPageAnnotations = (pageIndex: number) => {
    let annotations = annotationsByPage.get(pageIndex)
    if (!annotations) {
      annotations = getPage(pageIndex)
        .then((page) => page.getAnnotations())
        .then((pageAnnotations) => pageAnnotations as PdfHighlightAnnotation[])
      annotationsByPage.set(pageIndex, annotations)
    }
    return annotations
  }
  const getPageTextItems = (pageIndex: number) => {
    let textItems = textItemsByPage.get(pageIndex)
    if (!textItems) {
      textItems = getPage(pageIndex)
        .then((page) => page.getTextContent())
        .then((content) => content.items as unknown[])
        .catch(() => null)
      textItemsByPage.set(pageIndex, textItems)
    }
    return textItems
  }
  const items = await Promise.all(highlights.map(async (annotation) => {
    const pageIndex = annotation.pageIndex as number
    const pageAnnotations = await getPageAnnotations(pageIndex)
    const matchingPageAnnotation = pageAnnotations.find((pageAnnotation) => pageAnnotation.id === annotation.id)
    const savedAnnotation = { ...annotation, ...matchingPageAnnotation }
    let text = getHighlightText(savedAnnotation)
    if (text === null && getHighlightQuads(savedAnnotation)) {
      const textItems = await getPageTextItems(pageIndex)
      if (textItems) text = recoverHighlightText(savedAnnotation, textItems)
    }
    return {
      id: annotation.id as string,
      pageIndex,
      pageNumber: pageIndex + 1,
      ...getHighlightPosition(savedAnnotation),
      text,
    } satisfies PdfHighlightListItem
  }))
  items.sort((left, right) => (
    left.pageNumber - right.pageNumber
    || right.top - left.top
    || left.left - right.left
    || left.id.localeCompare(right.id)
  ))
  return items
}

function SaveIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path d="M5 3h12l3 3v15H4V4a1 1 0 0 1 1-1Zm2 2v5h8V5H7Zm-1 14h12v-7H6v7Zm3-5h6v4H9v-4Z" fill="currentColor" />
  </svg>
}

function HighlighterIcon() {
  return <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
    <path fillRule="evenodd" d="M11.096.644a2 2 0 0 1 2.791.036l1.433 1.433a2 2 0 0 1 .035 2.791l-.413.435-8.07 8.995a.5.5 0 0 1-.372.166h-3a.5.5 0 0 1-.234-.058l-.412.412A.5.5 0 0 1 2.5 15h-2a.5.5 0 0 1-.354-.854l1.412-1.412A.5.5 0 0 1 1.5 12.5v-3a.5.5 0 0 1 .166-.372l8.995-8.07zm-.115 1.47L2.727 9.52l3.753 3.753 7.406-8.254zm3.585 2.17.064-.068a1 1 0 0 0-.017-1.396L13.18 1.387a1 1 0 0 0-1.396-.018l-.068.065zM5.293 13.5 2.5 10.707v1.586L3.707 13.5z" />
  </svg>
}

function HighlightListIcon() {
  return <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" focusable="false">
    <path d="M2.5 1A1.5 1.5 0 0 0 1 2.5v11A1.5 1.5 0 0 0 2.5 15h6.086a1.5 1.5 0 0 0 1.06-.44l4.915-4.914A1.5 1.5 0 0 0 15 8.586V2.5A1.5 1.5 0 0 0 13.5 1zM2 2.5a.5.5 0 0 1 .5-.5h11a.5.5 0 0 1 .5.5V8H9.5A1.5 1.5 0 0 0 8 9.5V14H2.5a.5.5 0 0 1-.5-.5zm7 11.293V9.5a.5.5 0 0 1 .5-.5h4.293z" />
  </svg>
}

function CaretDownIcon({ filled }: { filled: boolean }) {
  return <svg viewBox="2 3 12 10" aria-hidden="true" focusable="false">
    <path d={filled
      ? 'M7.247 11.14 2.451 5.658C1.885 5.013 2.345 4 3.204 4h9.592a1 1 0 0 1 .753 1.659l-4.796 5.48a1 1 0 0 1-1.506 0z'
      : 'M3.204 5h9.592L8 10.481zm-.753.659 4.796 5.48a1 1 0 0 0 1.506 0l4.796-5.48c.566-.647.106-1.659-.753-1.659H3.204a1 1 0 0 0-.753 1.659'} />
  </svg>
}

function PencilIcon() {
  return <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
    <path d="M12.146.146a.5.5 0 0 1 .708 0l3 3a.5.5 0 0 1 0 .708l-10 10a.5.5 0 0 1-.168.11l-5 2a.5.5 0 0 1-.65-.65l2-5a.5.5 0 0 1 .11-.168zM11.207 2.5 13.5 4.793 14.793 3.5 12.5 1.207zm1.586 3L10.5 3.207 4 9.707V10h.5a.5.5 0 0 1 .5.5v.5h.5a.5.5 0 0 1 .5.5v.5h.293zm-9.761 5.175-.106.106-1.528 3.821 3.821-1.528.106-.106A.5.5 0 0 1 5 12.5V12h-.5a.5.5 0 0 1-.5-.5V11h-.5a.5.5 0 0 1-.468-.325" />
  </svg>
}

function TextIcon() {
  return <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
    <path d="M2 2.5h12M8 2.5v11M5.5 13.5h5" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.5" />
  </svg>
}

type PdfChapterNavigationProps = {
  items: PdfOutlineNavigationItem[]
  activeItemId: string | null
  isCollapsed: boolean
  isNarrow: boolean
  onNavigate: (item: PdfOutlineNavigationItem) => void
  onToggle: () => void
}

function PdfChapterNavigation({ items, activeItemId, isCollapsed, isNarrow, onNavigate, onToggle }: PdfChapterNavigationProps) {
  if (!items.length) return null

  return (
    <div
      className={`pdf-chapter-navigation${isCollapsed ? ' is-collapsed' : ''}${isNarrow ? ' is-narrow' : ''}`}
      data-testid="pdf-chapter-navigation"
    >
      <button
        type="button"
        className={`pdf-chapter-navigation-toggle${isCollapsed ? '' : ' is-active'}`}
        aria-label={isCollapsed ? 'Show chapter navigation' : 'Hide chapter navigation'}
        aria-expanded={!isCollapsed}
        data-tooltip={isCollapsed ? 'Show chapter navigation' : 'Hide chapter navigation'}
        onMouseDown={(event) => event.preventDefault()}
        onClick={onToggle}
      >
        <svg aria-hidden="true" focusable="false" viewBox="0 0 20 20">
          <path d="M4 5h12M4 10h12M4 15h12" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.7" />
        </svg>
      </button>
      <nav
        className="pdf-chapter-navigation-list"
        aria-label="Chapter navigation"
        hidden={isCollapsed}
        onWheel={(event) => event.stopPropagation()}
      >
        <ol>
          {items.map((item) => (
            <li key={item.id} style={{ '--chapter-navigation-level': item.depth } as React.CSSProperties}>
              {item.dest ? (
                <button
                  type="button"
                  data-outline-depth={item.depth}
                  data-tooltip={item.title}
                  aria-current={activeItemId === item.id ? 'location' : undefined}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => onNavigate(item)}
                >
                  {item.title}
                </button>
              ) : (
                <span data-outline-depth={item.depth} data-tooltip={item.title} aria-disabled="true">{item.title}</span>
              )}
            </li>
          ))}
        </ol>
      </nav>
    </div>
  )
}

function PdfSelectionMenu({
  activationPrompt,
  children,
  anchorRect,
  actions,
  isAssistantAvailable,
  modelOptions,
  selectedModelId,
  missingApiKeyMessage,
  onSelectModel,
  onOpenSettings,
}: {
  anchorRect: FloatingPopoverRect
  activationPrompt: ReactNode
  children: ReactNode
  actions: readonly PdfSelectionMenuAction[]
  isAssistantAvailable: boolean
  modelOptions: readonly AssistantModelOption[]
  selectedModelId: string
  missingApiKeyMessage?: string | null
  onSelectModel: (modelId: string) => void
  onOpenSettings?: () => void
}) {
  return (
    <FloatingPopover
      anchorRect={anchorRect}
      ariaLabel="PDF selection menu"
      className="editor-ai-bubble-menu pdf-selection-menu"
      open
      placement="top-start"
      role="toolbar"
    >
      {activationPrompt ?? (
        <>
          <div onMouseDown={(event) => event.preventDefault()}>
            <GeminiModelPicker modelOptions={modelOptions} selectedModelId={selectedModelId} isDisabled={!isAssistantAvailable} missingApiKeyMessage={missingApiKeyMessage} onSelectModel={onSelectModel} onOpenSettings={onOpenSettings} />
          </div>
          {actions.map((action) => (
            <button
              key={action.id}
              type="button"
              className="editor-ai-bubble-menu-command"
              data-tooltip={action.label}
              onMouseDown={(event) => event.preventDefault()}
              onClick={action.onSelect}
            >
              <BubbleActionIcon mode="send-to-chat" />
              {action.label}
            </button>
          ))}
          {children}
        </>
      )}
    </FloatingPopover>
  )
}

/**
 * PDF.js owns page virtualization, selection, editor layers, and editor-mode
 * transitions. React only provides surrounding workspace controls.
 */
export function PdfViewerTab({
  tab,
  notices,
  isActive,
  isReadOnly = false,
  onPdfMutation,
  persistedRevision,
  readPersistedPdf,
  highlightNavigation,
  selectionNavigation,
  citationNavigation,
  selectedHighlightIds = EMPTY_SELECTED_HIGHLIGHT_IDS,
  onHighlightContextSelectionChange,
  onSavedHighlightsChange,
  onSaveTab,
  isSaving = false,
  isAiFeaturesEnabled = false,
  aiActivation,
  isAssistantAvailable = false,
  modelOptions = [],
  selectedModelId = '',
  missingApiKeyMessage,
  onSelectModel = () => undefined,
  onOpenSettings,
  onAddAction,
  onAddSelectionToChat,
  chatBubbleActions = [],
  onSendBubbleActionToChat,
  sendSelectionsImmediately = false,
}: PdfViewerTabProps) {
  const permissionNoticeId = useId()
  const surfaceRef = useRef<HTMLDivElement>(null)
  const readerRef = useRef<HTMLDivElement>(null)
  const viewerElementRef = useRef<HTMLDivElement>(null)
  const findInputRef = useRef<HTMLInputElement>(null)
  const highlightToolRef = useRef<HTMLDivElement>(null)
  const inkToolRef = useRef<HTMLDivElement>(null)
  const textToolRef = useRef<HTMLDivElement>(null)
  const highlightMenuTriggerRef = useRef<HTMLButtonElement>(null)
  const inkMenuTriggerRef = useRef<HTMLButtonElement>(null)
  const textMenuTriggerRef = useRef<HTMLButtonElement>(null)
  const textColorInputRef = useRef<HTMLInputElement>(null)
  const onPdfMutationRef = useRef(onPdfMutation)
  const onSavedHighlightsChangeRef = useRef(onSavedHighlightsChange)
  const pdfRef = useRef<PDFDocumentProxy | null>(null)
  const indexedHighlightRevisionRef = useRef<number | null>(null)
  const pdfjsRef = useRef<typeof import('pdfjs-dist') | null>(null)
  const eventBusRef = useRef<EventBus | null>(null)
  const findControllerRef = useRef<PDFFindController | null>(null)
  const viewerRef = useRef<PDFViewer | null>(null)
  const linkServiceRef = useRef<PDFLinkService | null>(null)
  const annotationUiManagerRef = useRef<AnnotationEditorUIManager | null>(null)
  const requestedAnnotationToolModeRef = useRef<AnnotationToolMode>('none')
  const activeAnnotationToolModeRef = useRef<AnnotationToolMode>('none')
  const pendingAnnotationToolParamsRef = useRef<PendingAnnotationToolParams | null>(null)
  const suppressSynchronousAnnotationStorageMutationRef = useRef(false)
  const hasExplicitZoomRef = useRef(false)
  const hasInitialPageWidthFitRef = useRef(false)
  const isZoomUpdatingRef = useRef(false)
  const outlineItemsRef = useRef<PdfOutlineNavigationItem[]>([])
  const currentOutlinePageRef = useRef<number | null>(null)
  const viewLocationRef = useRef<string | null>(null)
  const pendingLinkOriginRef = useRef<{ location: string, destination: Promise<unknown[] | null>, timeout: number } | null>(null)
  const linkSourceRef = useRef<{ annotationId: string, pageNumber: number } | null>(null)
  const pendingReturnFlashRef = useRef<typeof linkSourceRef.current>(null)
  const pendingReturnFlashTimeoutRef = useRef<number | null>(null)
  const pendingHighlightFlashRef = useRef<{ annotationId: string, pageNumber: number } | null>(null)
  const pendingHighlightFlashTimeoutRef = useRef<number | null>(null)
  const handledHighlightNavigationRef = useRef<string | null>(null)
  const handledCitationNavigationRef = useRef<string | null>(null)
  const annotationFlashRef = useRef<{ element: Element, className: string, timeout: number } | null>(null)
  const landingMarkerTimeoutRef = useRef<number | null>(null)
  const landingMarkerRequestRef = useRef(0)
  const collapsedBeforeNarrowRef = useRef(true)
  const wasNarrowRef = useRef(false)
  const isFindOpenRef = useRef(false)
  const selectAllHighlightsRef = useRef<HTMLInputElement>(null)
  const highlightListDescriptionId = useId()
  const [pageCount, setPageCount] = useState(0)
  const [currentPage, setCurrentPage] = useState(1)
  const [pageInput, setPageInput] = useState('1')
  const [zoom, setZoom] = useState(1)
  const [status, setStatus] = useState<'loading' | 'ready' | 'password' | 'error'>('loading')
  const [errorStage, setErrorStage] = useState<string | null>(null)
  const [readOnlyReason, setReadOnlyReason] = useState<string | null>(null)
  const [readerPermissions, setReaderPermissions] = useState<PdfReaderPermissions | null>(null)
  const [highlightColor, setHighlightColor] = useState<string>(PDFJS_HIGHLIGHT_COLORS[0][1])
  const [isHighlightActive, setIsHighlightActive] = useState(false)
  const [isHighlightColorMenuOpen, setIsHighlightColorMenuOpen] = useState(false)
  const [inkColor, setInkColor] = useState<string>(PDFJS_HIGHLIGHT_COLORS[0][1])
  const [isInkColorMenuOpen, setIsInkColorMenuOpen] = useState(false)
  const [inkThickness, setInkThickness] = useState(DEFAULT_INK_THICKNESS)
  const [isDrawActive, setIsDrawActive] = useState(false)
  const [isTextActive, setIsTextActive] = useState(false)
  const [textColor, setTextColor] = useState('#000000')
  const [textSize, setTextSize] = useState(DEFAULT_TEXT_SIZE)
  const [isTextMenuOpen, setIsTextMenuOpen] = useState(false)
  const [outlineItems, setOutlineItems] = useState<PdfOutlineNavigationItem[]>([])
  const [activeOutlineItemId, setActiveOutlineItemId] = useState<string | null>(null)
  const [backLocation, setBackLocation] = useState<string | null>(null)
  const [landingMarker, setLandingMarker] = useState<{ left: number, top: number } | null>(null)
  const [isChapterNavigationCollapsed, setIsChapterNavigationCollapsed] = useState(true)
  const [isChapterNavigationNarrow, setIsChapterNavigationNarrow] = useState(false)
  const [isFindOpen, setIsFindOpen] = useState(false)
  const [isReadingGuideVisible, setIsReadingGuideVisible] = useState(false)
  const [readingGuideSide, setReadingGuideSide] = useState<'left' | 'right'>('left')
  const [findQuery, setFindQuery] = useState('')
  const [findMatches, setFindMatches] = useState({ current: 0, total: 0 })
  const [citationSearchNotice, setCitationSearchNotice] = useState<string | null>(null)
  const [isHighlightListCollapsed, setIsHighlightListCollapsed] = useState(true)
  const [highlightListStatus, setHighlightListStatus] = useState<'idle' | 'loading' | 'ready'>('idle')
  const [highlightIndex, setHighlightIndex] = useState<PdfHighlightIndex | null>(null)
  const [pdfSelection, setPdfSelection] = useState<PdfSelectionSnapshot | null>(null)

  const currentHighlightRevision = persistedRevision ?? 0

  useEffect(() => {
    const bus = eventBusRef.current
    const viewer = viewerRef.current
    if (!isActive || status !== 'ready' || !bus || !viewer || !citationNavigation
      || handledCitationNavigationRef.current === citationNavigation.requestId) return undefined
    handledCitationNavigationRef.current = citationNavigation.requestId
    const { excerpt, pageNumber } = citationNavigation
    isFindOpenRef.current = true
    setIsFindOpen(true)
    setFindQuery(excerpt)
    setFindMatches({ current: 0, total: 0 })
    const onSearchState = (event: Record<string, unknown>) => {
      if (event.rawQuery !== excerpt || event.state !== 1) return // PDF.js FindState.NOT_FOUND
      if (pageNumber && pageNumber <= pageCount) viewer.currentPageNumber = pageNumber
      setCitationSearchNotice(pageNumber && pageNumber <= pageCount
        ? `Could not locate the excerpt; opened page ${pageNumber}.`
        : 'Could not locate the excerpt in this PDF.')
      bus.off('updatefindcontrolstate', onSearchState)
    }
    bus.on('updatefindcontrolstate', onSearchState)
    bus.dispatch('find', { source: 'WritingiFindBar', type: '', query: excerpt, phraseSearch: true,
      caseSensitive: false, entireWord: false, highlightAll: true, findPrevious: false })
    return () => bus.off('updatefindcontrolstate', onSearchState)
  }, [citationNavigation, isActive, pageCount, status])
  const isHighlightListOpen = !isHighlightListCollapsed
  const savedHighlights = highlightIndex?.revision === currentHighlightRevision
    ? highlightIndex.items
    : EMPTY_SAVED_HIGHLIGHTS
  const visibleHighlightListStatus = highlightIndex?.revision === currentHighlightRevision
    ? highlightListStatus
    : 'loading'
  const selectableHighlights = savedHighlights.filter((highlight) => highlight.text !== null)
  const selectableHighlightIds = selectableHighlights.map((highlight) => highlight.id)
  const selectedHighlightIdSet = new Set(selectedHighlightIds)
  const selectedSelectableHighlightCount = selectableHighlightIds.filter((id) => selectedHighlightIdSet.has(id)).length
  const areAllSelectableHighlightsSelected = selectableHighlightIds.length > 0
    && selectedSelectableHighlightCount === selectableHighlightIds.length
  const areSomeSelectableHighlightsSelected = selectedSelectableHighlightCount > 0
    && !areAllSelectableHighlightsSelected

  onPdfMutationRef.current = onPdfMutation
  onSavedHighlightsChangeRef.current = onSavedHighlightsChange
  isFindOpenRef.current = isFindOpen

  const { canPrompt, prompt: activationPrompt } = useAiActivationPrompt(
    isActive ? pdfSelection : null,
    aiActivation,
  )
  const canShowSelectionMenu = isAiFeaturesEnabled || canPrompt
  const dismissPdfSelectionMenu = useCallback(() => setPdfSelection(null), [])

  const flashAnnotation = useCallback((annotationId: string, selector: string, className: string) => {
    const annotation = Array.from(viewerElementRef.current?.querySelectorAll(selector) ?? [])
      .find((element) => element.getAttribute('data-annotation-id') === annotationId)
    if (!annotation) return false
    if (readerRef.current) placePassage(readerRef.current, annotation.getBoundingClientRect().top)
    if (annotationFlashRef.current) {
      window.clearTimeout(annotationFlashRef.current.timeout)
      annotationFlashRef.current.element.classList.remove(annotationFlashRef.current.className)
    }
    annotation.classList.add(className)
    annotationFlashRef.current = {
      element: annotation,
      className,
      timeout: window.setTimeout(() => {
        annotation.classList.remove(className)
        annotationFlashRef.current = null
      }, PDF_LINK_FLASH_DURATION_MS),
    }
    return true
  }, [])

  const flashReturnAnnotation = useCallback(() => {
    const source = pendingReturnFlashRef.current
    if (!source) return
    if (!flashAnnotation(source.annotationId, '.linkAnnotation[data-annotation-id]', 'pdf-link-source-flash')) return
    pendingReturnFlashRef.current = null
    if (pendingReturnFlashTimeoutRef.current !== null) window.clearTimeout(pendingReturnFlashTimeoutRef.current)
    pendingReturnFlashTimeoutRef.current = null
  }, [flashAnnotation])

  const flashHighlightAnnotation = useCallback(() => {
    const source = pendingHighlightFlashRef.current
    if (!source) return
    if (!flashAnnotation(source.annotationId, '.highlightAnnotation[data-annotation-id]', 'pdf-highlight-flash')) return
    pendingHighlightFlashRef.current = null
    if (pendingHighlightFlashTimeoutRef.current !== null) window.clearTimeout(pendingHighlightFlashTimeoutRef.current)
    pendingHighlightFlashTimeoutRef.current = null
  }, [flashAnnotation])

  const navigateToSavedHighlight = useCallback((highlight: Pick<PdfHighlightListItem, 'id' | 'pageIndex' | 'pageNumber' | 'left' | 'top'>) => {
    if (pendingHighlightFlashTimeoutRef.current !== null) window.clearTimeout(pendingHighlightFlashTimeoutRef.current)
    pendingHighlightFlashRef.current = { annotationId: highlight.id, pageNumber: highlight.pageNumber }
    pendingHighlightFlashTimeoutRef.current = window.setTimeout(() => {
      pendingHighlightFlashRef.current = null
      pendingHighlightFlashTimeoutRef.current = null
    }, 5000)
    // PDFLinkService owns destination navigation and preserves zoom for null XYZ scale.
    void linkServiceRef.current?.goToDestination([
      highlight.pageIndex, { name: 'XYZ' }, highlight.left, highlight.top, null,
    ]).then(flashHighlightAnnotation).catch(() => {
      pendingHighlightFlashRef.current = null
    })
  }, [flashHighlightAnnotation])

  const capturePdfSelection = useCallback(() => {
    const reader = readerRef.current
    const selection = window.getSelection()
    if (
      !reader
      || !isActive
      || !canShowSelectionMenu
      || (!onAddSelectionToChat && (!onSendBubbleActionToChat || chatBubbleActions.length === 0))
      || status !== 'ready'
      || readerPermissions?.canCopy !== true
      || isZoomUpdatingRef.current
      || !selection
      || selection.isCollapsed
      || selection.rangeCount === 0
      || !selection.toString().trim()
    ) {
      dismissPdfSelectionMenu()
      return
    }

    const isReaderTextLayerNode = (node: Node | null) => {
      const element = node instanceof Element ? node : node?.parentElement
      const textLayer = element?.closest('.pdfViewer .textLayer')
      return Boolean(textLayer && reader.contains(textLayer))
    }
    if (!isReaderTextLayerNode(selection.anchorNode) || !isReaderTextLayerNode(selection.focusNode)) {
      dismissPdfSelectionMenu()
      return
    }

    const range = selection.getRangeAt(0)
    const rect = range.getBoundingClientRect()
    if (
      ![rect.top, rect.right, rect.bottom, rect.left].every(Number.isFinite)
      || rect.right <= rect.left
      || rect.bottom <= rect.top
    ) {
      dismissPdfSelectionMenu()
      return
    }
    const passages = Array.from(reader.querySelectorAll('.page[data-page-number] .textLayer'))
      .filter((layer) => range.intersectsNode(layer))
      .map((layer) => ({
        pageNumber: Number(layer.closest('.page')?.getAttribute('data-page-number')),
        ...capturePassage(layer, range),
      }))
      .filter(({ start, end }) => end > start)
    setPdfSelection({
      ...(passages.length ? { passages } : {}),
      text: selection.toString(),
      anchorRect: { top: rect.top, right: rect.right, bottom: rect.bottom, left: rect.left },
    })
  }, [dismissPdfSelectionMenu, isActive, canShowSelectionMenu, onAddSelectionToChat, onSendBubbleActionToChat, chatBubbleActions.length, readerPermissions?.canCopy, status])

  useEffect(() => {
    const reader = readerRef.current
    if (!reader) return undefined
    reader.addEventListener('mouseup', capturePdfSelection)
    reader.addEventListener('keyup', capturePdfSelection)
    document.addEventListener('selectionchange', capturePdfSelection)
    return () => {
      reader.removeEventListener('mouseup', capturePdfSelection)
      reader.removeEventListener('keyup', capturePdfSelection)
      document.removeEventListener('selectionchange', capturePdfSelection)
    }
  }, [capturePdfSelection])

  useEffect(() => {
    const frameId = window.requestAnimationFrame(() => {
      if (!isActive || !canShowSelectionMenu || readerPermissions?.canCopy !== true) {
        dismissPdfSelectionMenu()
        return
      }
      capturePdfSelection()
    })
    return () => window.cancelAnimationFrame(frameId)
  }, [capturePdfSelection, dismissPdfSelectionMenu, isActive, canShowSelectionMenu, readerPermissions?.canCopy])

  const hasPdfSelection = pdfSelection !== null
  useEffect(() => {
    if (!hasPdfSelection) return undefined
    const reader = readerRef.current
    const repositionMenu = () => {
      const selection = window.getSelection()
      if (!reader || !selection?.rangeCount || !reader.contains(selection.anchorNode)) {
        dismissPdfSelectionMenu()
        return
      }
      const rect = selection.getRangeAt(0).getBoundingClientRect()
      const viewport = reader.getBoundingClientRect()
      const visible = rect.bottom > viewport.top && rect.top < viewport.bottom
        && rect.right > viewport.left && rect.left < viewport.right
      setPdfSelection(current => current && { ...current, anchorRect: visible ? rect : null })
    }
    let readerSize = reader
      ? { width: reader.clientWidth, height: reader.clientHeight }
      : null
    const resizeObserver = typeof ResizeObserver === 'undefined' || !reader
      ? null
      : new ResizeObserver(() => {
          if (!reader || !readerSize) return
          const nextSize = { width: reader.clientWidth, height: reader.clientHeight }
          if (nextSize.width !== readerSize.width || nextSize.height !== readerSize.height) {
            dismissPdfSelectionMenu()
          }
          readerSize = nextSize
        })
    if (resizeObserver && reader) resizeObserver.observe(reader)
    reader?.addEventListener('scroll', repositionMenu)
    window.addEventListener('resize', dismissPdfSelectionMenu)
    return () => {
      resizeObserver?.disconnect()
      reader?.removeEventListener('scroll', repositionMenu)
      window.removeEventListener('resize', dismissPdfSelectionMenu)
    }
  }, [dismissPdfSelectionMenu, hasPdfSelection])

  const applyPageWidthFit = useCallback(() => {
    const viewer = viewerRef.current
    const reader = readerRef.current
    if (!viewer || !reader || hasExplicitZoomRef.current || hasInitialPageWidthFitRef.current) return

    const width = reader.clientWidth
    if (width <= 0) return

    // Let PDF.js calculate the initial fit once. Keeping panel layout changes
    // out of this path prevents them from refreshing/cancelling page renders.
    viewer.currentScaleValue = 'page-width'
    hasInitialPageWidthFitRef.current = true
  }, [])

  useEffect(() => {
    if (selectAllHighlightsRef.current) {
      selectAllHighlightsRef.current.indeterminate = areSomeSelectableHighlightsSelected
    }
  }, [areSomeSelectableHighlightsSelected])

  useEffect(() => {
    if (highlightIndex?.revision !== currentHighlightRevision || highlightListStatus !== 'ready' || !selectedHighlightIds.length) return
    const availableIds = new Set(selectableHighlightIds)
    const retainedIds = selectedHighlightIds.filter((id) => availableIds.has(id))
    if (retainedIds.length !== selectedHighlightIds.length) {
      onHighlightContextSelectionChange?.(tab.id, retainedIds)
    }
  }, [currentHighlightRevision, highlightIndex?.revision, highlightListStatus, onHighlightContextSelectionChange, savedHighlights, selectableHighlightIds, selectedHighlightIds, tab.id])

  const setSelectedHighlightIds = useCallback((ids: string[]) => {
    onHighlightContextSelectionChange?.(tab.id, ids)
  }, [onHighlightContextSelectionChange, tab.id])

  const requestAnnotationToolMode = useCallback((toolMode: AnnotationToolMode) => {
    const viewer = viewerRef.current
    const pdfjs = pdfjsRef.current
    requestedAnnotationToolModeRef.current = toolMode
    if (toolMode === 'none') pendingAnnotationToolParamsRef.current = null
    if (!viewer || !pdfjs) return

    const mode = toolMode === 'highlight'
      ? pdfjs.AnnotationEditorType.HIGHLIGHT
      : toolMode === 'ink'
        ? pdfjs.AnnotationEditorType.INK
        : toolMode === 'text'
          ? pdfjs.AnnotationEditorType.FREETEXT
          : pdfjs.AnnotationEditorType.NONE
    viewer.annotationEditorMode = { mode }
  }, [])

  const applyAnnotationToolParams = useCallback((params: PendingAnnotationToolParams) => {
    const pdfjs = pdfjsRef.current
    const annotationUiManager = annotationUiManagerRef.current
    if (!pdfjs || !annotationUiManager) return

    if (params.toolMode === 'highlight') {
      annotationUiManager.updateParams(pdfjs.AnnotationEditorParamsType.HIGHLIGHT_COLOR, params.color)
      return
    }
    if (params.toolMode === 'ink') {
      annotationUiManager.updateParams(pdfjs.AnnotationEditorParamsType.INK_COLOR, params.color)
      annotationUiManager.updateParams(pdfjs.AnnotationEditorParamsType.INK_THICKNESS, params.thickness)
      return
    }
    annotationUiManager.updateParams(pdfjs.AnnotationEditorParamsType.FREETEXT_COLOR, params.color)
    annotationUiManager.updateParams(pdfjs.AnnotationEditorParamsType.FREETEXT_SIZE, params.size)
  }, [])

  const exitHighlightTool = useCallback(() => requestAnnotationToolMode('none'), [requestAnnotationToolMode])
  const exitDrawTool = useCallback(() => requestAnnotationToolMode('none'), [requestAnnotationToolMode])

  const activateHighlightTool = useCallback((color: string) => {
    const pdfjs = pdfjsRef.current
    const annotationUiManager = annotationUiManagerRef.current
    const viewer = viewerRef.current
    if (isZoomUpdatingRef.current || isReadOnly || !readerPermissions?.canAnnotate || !pdfjs || !annotationUiManager || !viewer) return

    setHighlightColor(color)
    const params: PendingAnnotationToolParams = { toolMode: 'highlight', color }
    if (activeAnnotationToolModeRef.current === 'highlight') applyAnnotationToolParams(params)
    else pendingAnnotationToolParamsRef.current = params
    requestAnnotationToolMode('highlight')
  }, [applyAnnotationToolParams, isReadOnly, readerPermissions?.canAnnotate, requestAnnotationToolMode])

  const activateDrawTool = useCallback((color: string) => {
    const pdfjs = pdfjsRef.current
    const annotationUiManager = annotationUiManagerRef.current
    const viewer = viewerRef.current
    if (isZoomUpdatingRef.current || isReadOnly || !readerPermissions?.canAnnotate || !pdfjs || !annotationUiManager || !viewer) return

    setInkColor(color)
    const params: PendingAnnotationToolParams = { toolMode: 'ink', color, thickness: inkThickness }
    if (activeAnnotationToolModeRef.current === 'ink') applyAnnotationToolParams(params)
    else pendingAnnotationToolParamsRef.current = params
    requestAnnotationToolMode('ink')
  }, [applyAnnotationToolParams, inkThickness, isReadOnly, readerPermissions?.canAnnotate, requestAnnotationToolMode])

  const activateTextTool = useCallback((color = textColor) => {
    const pdfjs = pdfjsRef.current
    const annotationUiManager = annotationUiManagerRef.current
    if (isZoomUpdatingRef.current || isReadOnly || !readerPermissions?.canAnnotate || !pdfjs || !annotationUiManager || !viewerRef.current) return
    setTextColor(color)
    if (activeAnnotationToolModeRef.current === 'text') {
      if (color !== textColor) annotationUiManager.updateParams(pdfjs.AnnotationEditorParamsType.FREETEXT_COLOR, color)
    } else {
      pendingAnnotationToolParamsRef.current = { toolMode: 'text', color, size: textSize }
    }
    requestAnnotationToolMode('text')
  }, [isReadOnly, readerPermissions?.canAnnotate, requestAnnotationToolMode, textColor, textSize])

  useEffect(() => {
    if (!isHighlightColorMenuOpen && !isInkColorMenuOpen && !isTextMenuOpen) return undefined

    const closeOnOutsidePointerDown = (event: PointerEvent) => {
      if (!(event.target instanceof Node)) return
      const isInsideHighlightMenu = event.target instanceof Element
        && Boolean(event.target.closest('.pdf-highlight-color-menu--highlight'))
      const isInsideInkMenu = event.target instanceof Element
        && Boolean(event.target.closest('.pdf-highlight-color-menu--ink'))
      const isInsideTextMenu = event.target instanceof Element
        && Boolean(event.target.closest('.pdf-highlight-color-menu--text'))
      if (!highlightToolRef.current?.contains(event.target) && !isInsideHighlightMenu) {
        setIsHighlightColorMenuOpen(false)
      }
      if (!inkToolRef.current?.contains(event.target) && !isInsideInkMenu) {
        setIsInkColorMenuOpen(false)
      }
      if (!textToolRef.current?.contains(event.target) && !isInsideTextMenu) {
        setIsTextMenuOpen(false)
      }
    }
    document.addEventListener('pointerdown', closeOnOutsidePointerDown)
    return () => document.removeEventListener('pointerdown', closeOnOutsidePointerDown)
  }, [isHighlightColorMenuOpen, isInkColorMenuOpen, isTextMenuOpen])

  useEffect(() => {
    const pdfFile = tab.pdfFile
    const container = readerRef.current
    const viewerElement = viewerElementRef.current
    if (!pdfFile || !container || !viewerElement) {
      setErrorStage('file access')
      setStatus('error')
      return undefined
    }

    let disposed = false
    let loadingTask: ReturnType<typeof import('pdfjs-dist').getDocument> | null = null
    const viewerAbortController = new AbortController()
    let findController: PDFFindController | null = null
    let restoreAnnotationStorage: (() => void) | null = null
    let restoreAnnotationCommands: (() => void) | null = null
    let hasRenderingFailure = false
    const reportRenderingFailure = (event: Record<string, unknown>) => {
      // `pagerendered` is dispatched by PDF.js' public EventBus after a page
      // draw attempt. In 5.7.284 its `error` payload exposes uncancelled
      // failures, while PDF.js treats RenderingCancelledException as normal.
      if (disposed || !event.error || isRenderingCancellation(event.error)) return
      hasRenderingFailure = true
      setErrorStage('rendering')
      setStatus('error')
    }

    hasExplicitZoomRef.current = false
    hasInitialPageWidthFitRef.current = false
    isZoomUpdatingRef.current = false
    requestedAnnotationToolModeRef.current = 'none'
    activeAnnotationToolModeRef.current = 'none'
    pendingAnnotationToolParamsRef.current = null
    suppressSynchronousAnnotationStorageMutationRef.current = false

    setPageCount(0)
    setCurrentPage(1)
    setPageInput('1')
    setZoom(1)
    setStatus('loading')
    setErrorStage(null)
    setReadOnlyReason(null)
    setReaderPermissions(null)
    setHighlightColor(PDFJS_HIGHLIGHT_COLORS[0][1])
    setIsHighlightActive(false)
    setIsHighlightColorMenuOpen(false)
    setInkColor(PDFJS_HIGHLIGHT_COLORS[0][1])
    setIsInkColorMenuOpen(false)
    setInkThickness(DEFAULT_INK_THICKNESS)
    setIsDrawActive(false)
    setTextColor('#000000')
    setTextSize(DEFAULT_TEXT_SIZE)
    setIsTextMenuOpen(false)
    outlineItemsRef.current = []
    currentOutlinePageRef.current = null
    viewLocationRef.current = null
    if (pendingLinkOriginRef.current) window.clearTimeout(pendingLinkOriginRef.current.timeout)
    pendingLinkOriginRef.current = null
    linkSourceRef.current = null
    pendingReturnFlashRef.current = null
    if (pendingReturnFlashTimeoutRef.current !== null) window.clearTimeout(pendingReturnFlashTimeoutRef.current)
    pendingReturnFlashTimeoutRef.current = null
    if (annotationFlashRef.current) {
      window.clearTimeout(annotationFlashRef.current.timeout)
      annotationFlashRef.current.element.classList.remove(annotationFlashRef.current.className)
    }
    annotationFlashRef.current = null
    pendingHighlightFlashRef.current = null
    if (pendingHighlightFlashTimeoutRef.current !== null) window.clearTimeout(pendingHighlightFlashTimeoutRef.current)
    pendingHighlightFlashTimeoutRef.current = null
    if (landingMarkerTimeoutRef.current !== null) window.clearTimeout(landingMarkerTimeoutRef.current)
    landingMarkerTimeoutRef.current = null
    landingMarkerRequestRef.current += 1
    setOutlineItems([])
    setActiveOutlineItemId(null)
    setBackLocation(null)
    setLandingMarker(null)
    setIsChapterNavigationCollapsed(true)
    setIsChapterNavigationNarrow(false)
    setIsFindOpen(false)
    setIsReadingGuideVisible(false)
    setReadingGuideSide('left')
    setFindQuery('')
    setFindMatches({ current: 0, total: 0 })
    setIsHighlightListCollapsed(true)
    setHighlightListStatus('idle')
    indexedHighlightRevisionRef.current = null
    setHighlightIndex(null)
    dismissPdfSelectionMenu()
    onSavedHighlightsChangeRef.current?.(tab.id, [])

    void (async () => {
      try {
        // `pdf_viewer.mjs` reads `globalThis.pdfjsLib` during import. Load the
        // core API first, as the official PDF.js viewer bootstrap does.
        const loadedPdfJs = await loadPdfJs()
        const loadedViewer = await loadPdfViewer()
        if (disposed) return

        const pdfjs = loadedPdfJs
        const viewerModule = loadedViewer
        const viewerEventBus = new viewerModule.EventBus()
        const viewerLinkService = new viewerModule.PDFLinkService({
          eventBus: viewerEventBus,
          // Keep the workspace open when an annotation points to an external
          // URL. PDF.js applies this target to every external PDF link.
          externalLinkTarget: viewerModule.LinkTarget.BLANK,
        })
        findController = new viewerModule.PDFFindController({ linkService: viewerLinkService, eventBus: viewerEventBus })
        const scrollSelectedMatch = findController.scrollMatchIntoView.bind(findController)
        findController.scrollMatchIntoView = ({ element, pageIndex, matchIndex }) => {
          if (!element) {
            scrollSelectedMatch({ element, pageIndex, matchIndex })
            return
          }

          // PDF.js uses `block: "start"` and `inline: "center"`. Those
          // values can scroll every enclosing scrollport, including the app
          // shell. Preserve the controller's own match-state handling, but
          // confine its native scroll request to the nearest necessary move.
          const nativeScrollIntoView = element.scrollIntoView
          element.scrollIntoView = () => {
            HTMLElement.prototype.scrollIntoView.call(element, {
              block: 'nearest',
              inline: 'nearest',
            })
          }
          try {
            scrollSelectedMatch({ element, pageIndex, matchIndex })
          } finally {
            element.scrollIntoView = nativeScrollIntoView
          }
        }
        // PDF.js accepts AbortSignal at runtime to release its internal
        // observers/listeners; the generated declaration currently omits it.
        const viewerOptions = {
          container,
          viewer: viewerElement,
          eventBus: viewerEventBus,
          linkService: viewerLinkService,
          findController,
          annotationEditorMode: pdfjs.AnnotationEditorType.NONE,
          annotationEditorHighlightColors: PDFJS_HIGHLIGHT_COLOR_CONFIGURATION,
          maxCanvasPixels: 4096 * 8192,
          maxCanvasDim: 32_767,
          enableDetailCanvas: true,
          enableOptimizedPartialRendering: true,
          enablePermissions: true,
          supportsPinchToZoom: true,
          abortSignal: viewerAbortController.signal,
        }
        const viewer = new viewerModule.PDFViewer(viewerOptions)
        viewerLinkService.setViewer(viewer)

        const updateOutlineLocation = (event: Record<string, unknown>) => {
          const location = event.location
          const pageNumber = typeof location === 'object' && location !== null && 'pageNumber' in location && typeof location.pageNumber === 'number'
            ? location.pageNumber
            : null
          currentOutlinePageRef.current = pageNumber
          setActiveOutlineItemId(getActiveOutlineItemId(outlineItemsRef.current, pageNumber))
        }

        // The stock application routes editor requests through this EventBus
        // into PDFViewer. Do not call AnnotationEditorUIManager.updateMode()
        // ourselves: PDFViewer performs the paired page-layer transitions.
        viewerEventBus.on('showannotationeditorui', (event: Record<string, unknown>) => viewerEventBus.dispatch('switchannotationeditormode', event))
        viewerEventBus.on('switchannotationeditormode', (event: Record<string, unknown>) => {
          if (typeof event.mode === 'number') viewer.annotationEditorMode = { mode: event.mode }
        })
        viewerEventBus.on('annotationeditoruimanager', (event: Record<string, unknown>) => {
          const annotationUiManager = event.uiManager as AnnotationEditorUIManager
          annotationUiManagerRef.current = annotationUiManager

          // AnnotationStorage's modified callback also fires while PDF.js is
          // merely rebuilding existing editors. addCommands is the editor
          // boundary PDF.js uses for actual create/update/delete/undo actions.
          const previousAddCommands = annotationUiManager.addCommands
          const trackAnnotationCommand: AnnotationEditorUIManager['addCommands'] = (params) => {
            const commandParams = params as PdfAnnotationCommandParams
            let commandExecutedWhileRegistering = false
            const reportEditorMutation = () => {
              const pdf = pdfRef.current
              if (pdf) onPdfMutationRef.current?.(() => pdf.saveDocument())
            }
            const wrapCommand = (command: PdfAnnotationCommand | undefined) => command
              ? (...args: unknown[]) => {
                  suppressSynchronousAnnotationStorageMutationRef.current = true
                  try {
                    const result = command(...args)
                    commandExecutedWhileRegistering = true
                    reportEditorMutation()
                    return result
                  } finally {
                    queueMicrotask(() => {
                      suppressSynchronousAnnotationStorageMutationRef.current = false
                    })
                  }
                }
              : undefined

            suppressSynchronousAnnotationStorageMutationRef.current = true
            try {
              previousAddCommands.call(annotationUiManager, {
                ...commandParams,
                cmd: wrapCommand(commandParams.cmd),
                undo: wrapCommand(commandParams.undo),
              })
              // For mustExec:false PDF.js has already changed the editor before
              // registering its undo command, so no wrapped callback runs now.
              if (!commandExecutedWhileRegistering) reportEditorMutation()
            } finally {
              queueMicrotask(() => {
                suppressSynchronousAnnotationStorageMutationRef.current = false
              })
            }
          }
          annotationUiManager.addCommands = trackAnnotationCommand
          restoreAnnotationCommands = () => {
            if (annotationUiManager.addCommands === trackAnnotationCommand) annotationUiManager.addCommands = previousAddCommands
          }
        })
        viewerEventBus.on('annotationeditormodechanged', (event: Record<string, unknown>) => {
          const mode = event.mode
          const activeToolMode: AnnotationToolMode = mode === pdfjs.AnnotationEditorType.HIGHLIGHT
            ? 'highlight'
            : mode === pdfjs.AnnotationEditorType.INK
              ? 'ink'
              : mode === pdfjs.AnnotationEditorType.FREETEXT
                ? 'text'
                : 'none'
          activeAnnotationToolModeRef.current = activeToolMode
          setIsHighlightActive(activeToolMode === 'highlight')
          setIsDrawActive(activeToolMode === 'ink')
          setIsTextActive(activeToolMode === 'text')

          const pendingParams = pendingAnnotationToolParamsRef.current
          if (pendingParams?.toolMode === activeToolMode) {
            pendingAnnotationToolParamsRef.current = null
            applyAnnotationToolParams(pendingParams)
          }

          // PDF.js 6 can finish the transition from NONE into an editor mode
          // after a page refresh. The public event is therefore the source of
          // truth for the toolbar, and lets Escape cancel a pending transition.
          if (requestedAnnotationToolModeRef.current !== activeToolMode) {
            requestAnnotationToolMode(requestedAnnotationToolModeRef.current)
          }
        })
        viewerEventBus.on('annotationeditorparamschanged', (event: { details?: [number, unknown][] }) => {
          for (const [type, value] of event.details ?? []) {
            if (type === pdfjs.AnnotationEditorParamsType.FREETEXT_SIZE && typeof value === 'number') setTextSize(value)
            if (type === pdfjs.AnnotationEditorParamsType.FREETEXT_COLOR && typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)) setTextColor(value)
          }
        })
        viewerEventBus.on('pagechanging', (event: Record<string, unknown>) => {
          if (typeof event.pageNumber !== 'number') return
          setCurrentPage(event.pageNumber)
          setPageInput(String(event.pageNumber))
        })
        viewerEventBus.on('scalechanging', (event: Record<string, unknown>) => {
          dismissPdfSelectionMenu()
          if (typeof event.scale === 'number') setZoom(event.scale)
        })
        viewerEventBus.on('rotationchanging', dismissPdfSelectionMenu)
        viewerEventBus.on('pagesinit', applyPageWidthFit, { once: true })
        viewerEventBus.on('pagerendered', (event: Record<string, unknown>) => {
          reportRenderingFailure(event)
          // With a delayed PDF.js scale refresh, the old text layer may still
          // exist briefly. A rendered page means the active viewer surface has
          // caught up, so new selections can safely use its geometry.
          isZoomUpdatingRef.current = false
        })
        viewerEventBus.on('annotationlayerrendered', (event: Record<string, unknown>) => {
          if (event.pageNumber === pendingReturnFlashRef.current?.pageNumber) flashReturnAnnotation()
          if (event.pageNumber === pendingHighlightFlashRef.current?.pageNumber) flashHighlightAnnotation()
        })
        viewerEventBus.on('updateviewarea', (event: Record<string, unknown>) => {
          updateOutlineLocation(event)
          const location = event.location
          const pdfOpenParams = typeof location === 'object' && location !== null && 'pdfOpenParams' in location
            ? location.pdfOpenParams
            : null
          if (typeof pdfOpenParams !== 'string') return
          viewLocationRef.current = pdfOpenParams
          const pageNumber = typeof location === 'object' && location !== null && 'pageNumber' in location
            ? location.pageNumber
            : null
          if (pageNumber === pendingReturnFlashRef.current?.pageNumber) flashReturnAnnotation()
          const pending = pendingLinkOriginRef.current
          if (pending && pending.location !== pdfOpenParams) {
            window.clearTimeout(pending.timeout)
            pendingLinkOriginRef.current = null
            setBackLocation(pending.location)
            const markerRequest = ++landingMarkerRequestRef.current
            void pending.destination.then((destination) => {
              const reader = readerRef.current
              if (!reader || markerRequest !== landingMarkerRequestRef.current
                || Number(viewLocationRef.current?.match(/^#page=(\d+)/)?.[1]) !== pageNumber) return
              const pageView = typeof pageNumber === 'number' ? viewer.getPageView?.(pageNumber - 1) : null
              const pageRect = pageView?.div?.getBoundingClientRect()
              const readerRect = reader.getBoundingClientRect()
              const mode = destination?.[1] && typeof destination[1] === 'object' && 'name' in destination[1]
                ? destination[1].name
                : null
              const x = mode === 'XYZ' || mode === 'FitR' ? destination?.[2] : null
              const y = mode === 'XYZ' || mode === 'FitR' ? destination?.[3] : mode === 'FitH' || mode === 'FitBH' ? destination?.[2] : null
              const point = typeof y === 'number'
                ? pageView?.viewport?.convertToViewportPoint(typeof x === 'number' ? x : 0, y)
                : null
              const left = Math.max(12, Math.min(reader.clientWidth - 32, (pageRect?.left ?? readerRect.left) - readerRect.left + (point?.[0] ?? 28)))
              const targetTop = (pageRect?.top ?? readerRect.top) + (point?.[1] ?? 24)
              const previousScroll = reader.scrollTop
              placePassage(reader, targetTop)
              const top = Math.max(12, Math.min(reader.clientHeight - 32, targetTop - readerRect.top - (reader.scrollTop - previousScroll)))
              setLandingMarker({ left, top })
              if (landingMarkerTimeoutRef.current !== null) window.clearTimeout(landingMarkerTimeoutRef.current)
              landingMarkerTimeoutRef.current = window.setTimeout(() => {
                setLandingMarker(null)
                landingMarkerTimeoutRef.current = null
              }, PDF_LINK_FLASH_DURATION_MS)
            })
          }
        })
        const updateFindMatches = (event: Record<string, unknown>) => {
          if (!isFindOpenRef.current) return
          const matchesCount = event.matchesCount
          if (typeof matchesCount !== 'object' || matchesCount === null) return
          const current = 'current' in matchesCount && typeof matchesCount.current === 'number' ? matchesCount.current : 0
          const total = 'total' in matchesCount && typeof matchesCount.total === 'number' ? matchesCount.total : 0
          setFindMatches({ current, total })
        }
        viewerEventBus.on('updatefindmatchescount', updateFindMatches)
        viewerEventBus.on('updatefindcontrolstate', updateFindMatches)

        const task = pdfjs.getDocument({ data: await pdfFile.arrayBuffer() })
        loadingTask = task
        const pdf = await task.promise
        if (disposed) {
          void task.destroy()
          return
        }

        pdfRef.current = pdf
        pdfjsRef.current = pdfjs
        eventBusRef.current = viewerEventBus
        viewerRef.current = viewer
        findControllerRef.current = findController
        linkServiceRef.current = viewerLinkService
        viewerLinkService.setDocument(pdf)
        findController.setDocument(pdf)
        viewer.setDocument(pdf)
        await viewer.firstPagePromise
        if (disposed) return

        // AnnotationStorage calls onSetModified before onAnnotationEditor when
        // PDF.js materializes an existing editor. Correlating those callbacks
        // filters both initial and scroll-driven page hydration while retaining
        // storage tracking for non-editor changes such as form fields.
        const annotationStorage = pdf.annotationStorage as unknown as PdfAnnotationStorage
        const previousOnSetModified = annotationStorage.onSetModified
        const previousOnAnnotationEditor = annotationStorage.onAnnotationEditor
        let pendingStorageMutation: { fromAnnotationEditor: boolean } | null = null
        const markAnnotationModified = () => {
          previousOnSetModified?.()
          if (suppressSynchronousAnnotationStorageMutationRef.current) return

          const pendingMutation = { fromAnnotationEditor: false }
          pendingStorageMutation = pendingMutation
          queueMicrotask(() => {
            if (disposed || pendingStorageMutation !== pendingMutation) return
            pendingStorageMutation = null
            if (pendingMutation.fromAnnotationEditor) {
              annotationStorage.resetModified()
              return
            }
            onPdfMutationRef.current?.(() => pdf.saveDocument())
          })
        }
        const markAnnotationEditor = (editorType: unknown) => {
          previousOnAnnotationEditor?.(editorType)
          if (editorType !== null && pendingStorageMutation) {
            pendingStorageMutation.fromAnnotationEditor = true
          }
        }
        annotationStorage.onSetModified = markAnnotationModified
        annotationStorage.onAnnotationEditor = markAnnotationEditor
        restoreAnnotationStorage = () => {
          if (annotationStorage.onSetModified === markAnnotationModified) annotationStorage.onSetModified = previousOnSetModified
          if (annotationStorage.onAnnotationEditor === markAnnotationEditor) annotationStorage.onAnnotationEditor = previousOnAnnotationEditor
          pendingStorageMutation = null
        }

        // PDF.js exposes the embedded document structure directly. We keep
        // only navigation presentation data and leave all destination lookup,
        // page-reference handling, layout, and scrolling to PDFLinkService.
        void pdf.getOutline().then((outline) => {
          if (disposed || viewerRef.current !== viewer) return
          const flattenedOutline = flattenPdfOutline((outline ?? []) as PdfOutlineNode[])
          outlineItemsRef.current = flattenedOutline
          setOutlineItems(flattenedOutline)
          setActiveOutlineItemId(getActiveOutlineItemId(flattenedOutline, currentOutlinePageRef.current))
        }).catch(() => {
          if (disposed || viewerRef.current !== viewer) return
          outlineItemsRef.current = []
          setOutlineItems([])
          setActiveOutlineItemId(null)
        })

        const permissions = evaluatePdfPermissions(await pdf.getPermissions(), pdfjs.PermissionFlag)
        setReaderPermissions(permissions)
        setReadOnlyReason([permissions.annotationRestriction, permissions.printRestriction].filter(Boolean).join(' ') || null)
        setPageCount(pdf.numPages)
        if (!hasRenderingFailure) setStatus('ready')
      } catch (error) {
        if (!disposed) {
          setErrorStage(isPasswordError(error) ? 'password' : isWorkerError(error) ? 'worker' : 'loading or parsing')
          setStatus(isPasswordError(error) ? 'password' : 'error')
        }
      }
    })()

    return () => {
      disposed = true
      if (pendingLinkOriginRef.current) window.clearTimeout(pendingLinkOriginRef.current.timeout)
      pendingLinkOriginRef.current = null
      if (pendingReturnFlashTimeoutRef.current !== null) window.clearTimeout(pendingReturnFlashTimeoutRef.current)
      pendingReturnFlashTimeoutRef.current = null
      pendingReturnFlashRef.current = null
      if (annotationFlashRef.current) {
        window.clearTimeout(annotationFlashRef.current.timeout)
        annotationFlashRef.current.element.classList.remove(annotationFlashRef.current.className)
      }
      annotationFlashRef.current = null
      pendingHighlightFlashRef.current = null
      if (pendingHighlightFlashTimeoutRef.current !== null) window.clearTimeout(pendingHighlightFlashTimeoutRef.current)
      pendingHighlightFlashTimeoutRef.current = null
      if (landingMarkerTimeoutRef.current !== null) window.clearTimeout(landingMarkerTimeoutRef.current)
      landingMarkerTimeoutRef.current = null
      landingMarkerRequestRef.current += 1
      viewerAbortController.abort()
      restoreAnnotationStorage?.()
      restoreAnnotationCommands?.()
      isZoomUpdatingRef.current = false
      annotationUiManagerRef.current = null
      activeAnnotationToolModeRef.current = 'none'
      pendingAnnotationToolParamsRef.current = null
      suppressSynchronousAnnotationStorageMutationRef.current = false
      eventBusRef.current = null
      findController?.setDocument(null as unknown as PDFDocumentProxy)
      if (findControllerRef.current === findController) findControllerRef.current = null
      linkServiceRef.current = null
      viewerRef.current?.cleanup()
      viewerRef.current = null
      pdfRef.current = null
      pdfjsRef.current = null
      void loadingTask?.destroy()
      viewerElement.replaceChildren()
    }
  }, [applyAnnotationToolParams, applyPageWidthFit, dismissPdfSelectionMenu, flashHighlightAnnotation, flashReturnAnnotation, requestAnnotationToolMode, tab.id, tab.pdfFile])

  useEffect(() => {
    if (!isActive || status !== 'ready') return undefined
    const frame = window.requestAnimationFrame(applyPageWidthFit)
    return () => window.cancelAnimationFrame(frame)
  }, [applyPageWidthFit, isActive, status])

  useEffect(() => {
    indexedHighlightRevisionRef.current = null
    onSavedHighlightsChangeRef.current?.(tab.id, [])
  }, [persistedRevision, tab.id, tab.pdfFile])

  useEffect(() => {
    if (!isHighlightListOpen || status !== 'ready') return undefined
    const revision = currentHighlightRevision
    if (indexedHighlightRevisionRef.current === revision) return undefined
    const pdfjs = pdfjsRef.current
    if (!pdfjs) return undefined

    let cancelled = false
    let task: ReturnType<typeof pdfjs.getDocument> | null = null
    let isTaskDestroyed = false
    const destroyTask = () => {
      if (!task || isTaskDestroyed) return
      isTaskDestroyed = true
      void task.destroy()
    }
    setHighlightListStatus('loading')
    void (async () => {
      try {
        // Keep save on the original fast path. Only an explicit list opening
        // reads and parses the last successfully persisted PDF revision.
        let highlightPdf = pdfRef.current
        if (revision > 0) {
          const persistedPdf = await readPersistedPdf?.(tab.id)
          if (!persistedPdf) throw new Error('Persisted PDF reads are unavailable.')
          // File.arrayBuffer() creates an on-demand buffer that PDF.js may
          // transfer without detaching renderer or application state.
          task = pdfjs.getDocument({ data: new Uint8Array(await persistedPdf.arrayBuffer()) })
          highlightPdf = await task.promise
        }
        if (!highlightPdf || cancelled) return
        const discovered = await highlightPdf.getAnnotationsByType(
          new Set([pdfjs.AnnotationType.HIGHLIGHT]),
          new Set(),
        ) as unknown as PdfHighlightAnnotation[]
        if (cancelled) return
        const highlights = (Array.isArray(discovered) ? discovered : [])
          .filter((annotation) => isSavedHighlight(annotation, pdfjs.AnnotationType.HIGHLIGHT))
        const items = await resolveSavedHighlightItems(highlightPdf, highlights)
        if (cancelled) return
        indexedHighlightRevisionRef.current = revision
        setHighlightIndex({ revision, items })
        onSavedHighlightsChangeRef.current?.(tab.id, items.flatMap((item) => (
          item.text === null ? [] : [{ id: item.id, pageNumber: item.pageNumber, text: item.text }]
        )))
      } catch {
        if (!cancelled) {
          indexedHighlightRevisionRef.current = revision
          setHighlightIndex({ revision, items: [] })
          onSavedHighlightsChangeRef.current?.(tab.id, [])
        }
      } finally {
        destroyTask()
        if (!cancelled) setHighlightListStatus('ready')
      }
    })()

    return () => {
      cancelled = true
      destroyTask()
    }
  }, [currentHighlightRevision, isHighlightListOpen, readPersistedPdf, status, tab.id])

  useEffect(() => {
    if (!isActive || status !== 'ready' || !highlightNavigation
      || handledHighlightNavigationRef.current === highlightNavigation.requestId) return undefined
    handledHighlightNavigationRef.current = highlightNavigation.requestId
    let cancelled = false
    void (async () => {
      const { highlightId, pageNumber } = highlightNavigation
      let task: ReturnType<NonNullable<typeof pdfjsRef.current>['getDocument']> | null = null
      try {
        let pdf = pdfRef.current
        if (currentHighlightRevision > 0 && readPersistedPdf && pdfjsRef.current) {
          const file = await readPersistedPdf(tab.id)
          if (cancelled) return
          task = pdfjsRef.current.getDocument({ data: new Uint8Array(await file.arrayBuffer()) })
          pdf = await task.promise
        }
        if (!pdf || pageNumber < 1 || pageNumber > pdf.numPages) return
        const annotations = await (await pdf.getPage(pageNumber)).getAnnotations({ intent: 'display' }) as PdfHighlightAnnotation[]
        if (cancelled) return
        const annotation = annotations.find((item) => item.id === highlightId && item.annotationType === pdfjsRef.current?.AnnotationType.HIGHLIGHT)
        if (annotation) {
          navigateToSavedHighlight({ id: highlightId, pageIndex: pageNumber - 1, pageNumber, ...getHighlightPosition(annotation) })
        } else {
          if (viewerRef.current) viewerRef.current.currentPageNumber = pageNumber
        }
      } catch {
        if (!cancelled && viewerRef.current && pageNumber >= 1 && pageNumber <= viewerRef.current.pagesCount) {
          viewerRef.current.currentPageNumber = pageNumber
        }
      } finally {
        if (task) void task.destroy()
      }
    })()
    return () => { cancelled = true }
  }, [currentHighlightRevision, highlightNavigation, isActive, navigateToSavedHighlight, readPersistedPdf, status, tab.id])

  useLayoutEffect(() => {
    const reader = readerRef.current
    if (!reader) return undefined

    const updateNarrowState = () => {
      const nextIsNarrow = reader.clientWidth > 0 && reader.clientWidth < CHAPTER_NAVIGATION_MIN_READER_WIDTH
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
    window.addEventListener('resize', updateNarrowState)
    return () => {
      window.removeEventListener('resize', updateNarrowState)
    }
  }, [isChapterNavigationCollapsed])

  useEffect(() => {
    if (!isChapterNavigationNarrow || isChapterNavigationCollapsed) return undefined

    const closeOverlayOnEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') setIsChapterNavigationCollapsed(true)
    }

    document.addEventListener('keydown', closeOverlayOnEscape)
    return () => document.removeEventListener('keydown', closeOverlayOnEscape)
  }, [isChapterNavigationCollapsed, isChapterNavigationNarrow])

  useEffect(() => {
    if (isActive) viewerRef.current?.update()
    else {
      dismissPdfSelectionMenu()
      requestAnnotationToolMode('none')
      setIsHighlightColorMenuOpen(false)
      setIsInkColorMenuOpen(false)
      setIsTextMenuOpen(false)
    }
  }, [dismissPdfSelectionMenu, isActive, requestAnnotationToolMode])

  useEffect(() => {
    const onFindShortcut = (event: KeyboardEvent) => {
      if (!isActive || event.defaultPrevented || (!event.ctrlKey && !event.metaKey) || event.altKey) return
      const surface = surfaceRef.current
      const isFindInputActive = document.activeElement === findInputRef.current
      if (!surface?.contains(document.activeElement) && !isFindInputActive) return
      const key = event.key.toLowerCase()
      if (key === 'f') {
        event.preventDefault()
        const wasFindOpen = isFindOpenRef.current
        isFindOpenRef.current = true
        setIsFindOpen(true)
        if (wasFindOpen) {
          findInputRef.current?.focus()
          findInputRef.current?.select()
        }
      } else if (key === 'g') {
        event.preventDefault()
        eventBusRef.current?.dispatch('find', {
          source: 'WritingiFindBar', type: 'again', query: findQuery, phraseSearch: true,
          caseSensitive: false, entireWord: false, highlightAll: true, findPrevious: event.shiftKey,
        })
      }
    }
    document.addEventListener('keydown', onFindShortcut)
    return () => document.removeEventListener('keydown', onFindShortcut)
  }, [findQuery, isActive])

  useEffect(() => {
    if (isFindOpen) findInputRef.current?.focus()
  }, [isFindOpen])

  useEffect(() => {
    const reader = readerRef.current
    if (!reader) return undefined

    const onWheel = (event: WheelEvent) => {
      const viewer = viewerRef.current
      if (!event.ctrlKey || !viewer) return
      event.preventDefault()
      dismissPdfSelectionMenu()
      const sensitivity = event.deltaMode === WheelEvent.DOM_DELTA_LINE
        ? WHEEL_ZOOM_SENSITIVITY * 40
        : WHEEL_ZOOM_SENSITIVITY
      hasExplicitZoomRef.current = true
      isZoomUpdatingRef.current = true
      // Let PDF.js update every interdependent surface and preserve pointer
      // anchoring. The drawing delay coalesces the expensive redraws upstream.
      viewer.updateScale({
        scaleFactor: Math.exp(-event.deltaY * sensitivity),
        origin: [event.clientX, event.clientY],
        drawingDelay: PDFJS_WHEEL_DRAWING_DELAY,
      })
    }
    reader.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      reader.removeEventListener('wheel', onWheel)
    }
  }, [dismissPdfSelectionMenu])

  const navigateTo = (page: number) => {
    const viewer = viewerRef.current
    if (viewer && pageCount) viewer.currentPageNumber = clampPage(page, pageCount)
  }

  const navigateToOutlineItem = (item: PdfOutlineNavigationItem) => {
    if (!item.dest) return
    // Do not resolve, translate, or scroll this destination ourselves.
    // PDFLinkService owns the documented named/explicit destination route.
    setActiveOutlineItemId(item.id)
    const request = ++landingMarkerRequestRef.current
    void linkServiceRef.current?.goToDestination(item.dest).then(() => {
      const reader = readerRef.current
      if (reader && request === landingMarkerRequestRef.current) {
        placePassage(reader, reader.getBoundingClientRect().top)
      }
    }).catch(() => undefined)
    if (isChapterNavigationNarrow) setIsChapterNavigationCollapsed(true)
  }

  const handledSelectionRequest = useRef<string | null>(null)
  useEffect(() => {
    const viewer = viewerRef.current
    const reader = readerRef.current
    const bus = eventBusRef.current
    if (!viewer || !reader || !bus || !isActive || status !== 'ready' || !selectionNavigation
      || handledSelectionRequest.current === selectionNavigation.requestId) return
    const { passages, requestId } = selectionNavigation
    const first = passages[0]
    if (!first || first.pageNumber > pageCount) return
    const reveal = () => {
      const ranges: Range[] = []
      for (const passage of passages) {
        const layer = viewer.getPageView(passage.pageNumber - 1)?.div?.querySelector('.textLayer')
        if (!layer?.textContent) continue
        const range = resolvePassage(layer, passage)
        if (!range) return
        ranges.push(range)
      }
      if (ranges.length !== passages.length) return
      handledSelectionRequest.current = requestId
      bus.off('textlayerrendered', reveal)
      flashPassage(reader, ranges)
    }
    bus.on('textlayerrendered', reveal)
    viewer.currentPageNumber = first.pageNumber
    reveal()
    const timeout = window.setTimeout(() => bus.off('textlayerrendered', reveal), 5000)
    return () => {
      window.clearTimeout(timeout)
      bus.off('textlayerrendered', reveal)
    }
  }, [isActive, pageCount, selectionNavigation, status])

  const navigateToHighlight = navigateToSavedHighlight

  const setViewerScale = (nextZoom: number) => {
    const viewer = viewerRef.current
    if (!viewer) return
    hasExplicitZoomRef.current = true
    dismissPdfSelectionMenu()
    const boundedZoom = clampZoom(nextZoom)
    viewer.currentScale = boundedZoom
    setZoom(boundedZoom)
  }

  const rotateViewer = useCallback(() => {
    const viewer = viewerRef.current
    if (!viewer) return
    // `pagesRotation` is PDF.js' view-only rotation property: it refreshes
    // virtualized page surfaces without changing the document bytes.
    viewer.pagesRotation = (viewer.pagesRotation + 90) % 360
    dismissPdfSelectionMenu()
    window.getSelection()?.removeAllRanges()
    // PDF.js refreshes virtualized page surfaces during rotation, which can
    // otherwise leave focus on the document body after the first shortcut.
    // Keep ownership with the reader so repeated R presses continue to work.
    readerRef.current?.focus()
  }, [dismissPdfSelectionMenu])

  useEffect(() => {
    const reader = readerRef.current
    if (!reader || !isActive) return undefined

    const onKeyDown = (event: KeyboardEvent) => {
      const activeElement = document.activeElement
      if (event.key === 'Escape') {
        if (pdfSelection) {
          event.preventDefault()
          dismissPdfSelectionMenu()
          return
        }
        // PDF.js owns editor keyboard handling. Its v6 UI manager receives
        // keydown on window, so capture it before that handler and leave mode
        // transitions to PDFViewer.annotationEditorMode.
        if (isEditableReaderTarget(event.target)) return
        // The tool buttons live in the surrounding PDF surface rather than
        // inside the scrollable reader, and retain focus after a click.
        const surface = surfaceRef.current
        const isReaderFocused = activeElement instanceof Node && Boolean(surface?.contains(activeElement))
        const isReaderTarget = event.target instanceof Node && Boolean(surface?.contains(event.target))
        if (!isReaderFocused && !isReaderTarget) return
        if (isHighlightColorMenuOpen || isInkColorMenuOpen || isTextMenuOpen) {
          event.preventDefault()
          setIsHighlightColorMenuOpen(false)
          setIsInkColorMenuOpen(false)
          setIsTextMenuOpen(false)
          return
        }
        if (!isHighlightActive && !isDrawActive && !isTextActive && requestedAnnotationToolModeRef.current === 'none') return
        event.preventDefault()
        requestAnnotationToolMode('none')
        return
      } else if (event.altKey && event.shiftKey && !event.ctrlKey && !event.metaKey && event.key.toLowerCase() === 'h') {
        if (!activeElement || !reader.contains(activeElement) || isEditableReaderTarget(event.target)) return
        event.preventDefault()
        activateHighlightTool(highlightColor)
      } else if (event.altKey && event.shiftKey && !event.ctrlKey && !event.metaKey && event.key.toLowerCase() === 'd') {
        if (!activeElement || !reader.contains(activeElement) || isEditableReaderTarget(event.target)) return
        event.preventDefault()
        activateDrawTool(inkColor)
      } else if (event.altKey && event.shiftKey && !event.ctrlKey && !event.metaKey && event.key.toLowerCase() === 't') {
        if (!activeElement || !reader.contains(activeElement) || isEditableReaderTarget(event.target)) return
        event.preventDefault()
        activateTextTool()
      } else if (!event.ctrlKey && !event.altKey && !event.metaKey && !event.shiftKey && event.key.toLowerCase() === 'r') {
        if (!activeElement || !reader.contains(activeElement) || isEditableReaderTarget(event.target)) return
        event.preventDefault()
        rotateViewer()
      }
    }

    // Capture the event before PDF.js' editor layer consumes it.
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [activateDrawTool, activateHighlightTool, activateTextTool, dismissPdfSelectionMenu, highlightColor, inkColor, isActive, isDrawActive, isHighlightActive, isTextActive, isHighlightColorMenuOpen, isInkColorMenuOpen, isTextMenuOpen, pdfSelection, requestAnnotationToolMode, rotateViewer])

  const dispatchFind = (type: '' | 'again', findPrevious = false, query = findQuery) => {
    eventBusRef.current?.dispatch('find', {
      source: 'WritingiFindBar', type, query, phraseSearch: true,
      caseSensitive: false, entireWord: false, highlightAll: true, findPrevious,
    })
  }

  const closeFind = () => {
    // PDF.js can emit a final match-count event after `findbarclose`; ignore
    // it so a re-opened toolbar always starts with an empty result state.
    isFindOpenRef.current = false
    eventBusRef.current?.dispatch('findbarclose', { source: 'WritingiFindBar' })
    setFindQuery('')
    setFindMatches({ current: 0, total: 0 })
    setIsFindOpen(false)
    readerRef.current?.focus()
  }

  const openFind = () => {
    isFindOpenRef.current = true
    setFindQuery('')
    setFindMatches({ current: 0, total: 0 })
    setIsFindOpen(true)
  }

  const canAnnotate = !isReadOnly && readerPermissions?.canAnnotate === true
  const canSave = !isReadOnly && readerPermissions?.canSave === true
  const pdfSelectionActions: PdfSelectionMenuAction[] = pdfSelection && onSendBubbleActionToChat
    ? chatBubbleActions.map((action) => ({
      id: action.id,
      label: action.label,
      onSelect: () => {
        onSendBubbleActionToChat(action.id, {
          documentId: tab.id,
          documentName: tab.name,
          text: pdfSelection.text,
        })
        dismissPdfSelectionMenu()
      },
    }))
    : []

  return <div ref={surfaceRef} className={`pdf-viewer-surface${isActive ? ' is-active' : ' is-hidden'}`} aria-hidden={!isActive}>
    <div className="pdf-viewer-toolbar" role="toolbar" aria-label="PDF reader controls">
      <div className="pdf-viewer-toolbar-controls">
        <button type="button" className={`editor-toolbar-button pdf-toolbar-find${isFindOpen ? ' is-active' : ''}`} aria-label="Find in PDF" aria-pressed={isFindOpen} data-tooltip={isFindOpen ? 'Close Find' : 'Find in PDF'} onClick={() => isFindOpen ? closeFind() : openFind()}>
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="none" viewBox="0 0 16 16" aria-hidden="true">
            <circle cx="7" cy="7" r="4.5" stroke="currentColor" />
            <path d="m10.5 10.5 3 3" stroke="currentColor" strokeLinecap="round" />
          </svg>
        </button>
        <div className={`pdf-toolbar-find-panel${isFindOpen ? ' is-open' : ''}`} role="search" aria-label="Find in PDF" aria-hidden={!isFindOpen}>
          <div className="pdf-toolbar-find-input">
            <input ref={findInputRef} type="search" aria-label="Find in PDF" placeholder="Find in PDF" value={findQuery} onChange={(event) => {
              const query = event.target.value
              setFindQuery(query)
              setFindMatches({ current: 0, total: 0 })
              dispatchFind('', false, query)
            }} onKeyDown={(event) => {
              if (event.key === 'Escape') {
                event.preventDefault()
                closeFind()
              } else if (event.key === 'Enter') {
                event.preventDefault()
                dispatchFind('again', event.shiftKey)
              }
            }} />
            {findQuery ? <button type="button" className="pdf-toolbar-find-clear" aria-label="Clear search" onClick={() => {
              setFindQuery('')
              setFindMatches({ current: 0, total: 0 })
              dispatchFind('', false, '')
              findInputRef.current?.focus()
            }}>×</button> : null}
          </div>
          <output aria-live="polite">{findMatches.total ? `${findMatches.current} of ${findMatches.total}` : findQuery ? 'No results' : '0 results'}</output>
          <button type="button" aria-label="Previous result" onClick={() => dispatchFind('again', true)} disabled={!findQuery}>‹</button>
          <button type="button" aria-label="Next result" onClick={() => dispatchFind('again')} disabled={!findQuery}>›</button>
        </div>
        <div className="pdf-toolbar-actions">
        <button type="button" className={`editor-toolbar-button${isReadingGuideVisible ? ' is-active' : ''}`} aria-label="Reading Guide" aria-pressed={isReadingGuideVisible} data-tooltip="Reading Guide" onClick={() => setIsReadingGuideVisible((visible) => !visible)}>
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" className="bi bi-eyeglasses" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M4 6a2 2 0 1 1 0 4 2 2 0 0 1 0-4m2.625.547a3 3 0 0 0-5.584.953H.5a.5.5 0 0 0 0 1h.541A3 3 0 0 0 7 8a1 1 0 0 1 2 0 3 3 0 0 0 5.959.5h.541a.5.5 0 0 0 0-1h-.541a3 3 0 0 0-5.584-.953A2 2 0 0 0 8 6c-.532 0-1.016.208-1.375.547M14 8a2 2 0 1 1-4 0 2 2 0 0 1 4 0" />
          </svg>
        </button>
        <div className="pdf-viewer-toolbar-separator" aria-hidden="true" />
        <div ref={highlightToolRef} className="pdf-highlight-tool">
          <button type="button" className={`editor-toolbar-button${isHighlightActive ? ' is-active' : ''}`} aria-label="Highlight" aria-pressed={isHighlightActive} data-tooltip="Highlight (Alt+Shift+H)" aria-describedby={!canAnnotate ? permissionNoticeId : undefined} disabled={!canAnnotate} onClick={() => isHighlightActive ? exitHighlightTool() : activateHighlightTool(highlightColor)}>
            <HighlighterIcon />
          </button>
          <button ref={highlightMenuTriggerRef} type="button" className={`editor-toolbar-button pdf-highlight-tool-caret${isHighlightColorMenuOpen ? ' is-active' : ''}`} aria-label="Choose highlight color" aria-haspopup="menu" aria-expanded={isHighlightColorMenuOpen} data-tooltip="Choose highlight color" aria-describedby={!canAnnotate ? permissionNoticeId : undefined} disabled={!canAnnotate} onClick={() => setIsHighlightColorMenuOpen((isOpen) => !isOpen)}>
            <CaretDownIcon filled={isHighlightColorMenuOpen} />
          </button>
          <FloatingPopover anchorRef={highlightMenuTriggerRef} ariaLabel="Highlight color" className="pdf-highlight-color-menu pdf-highlight-color-menu--highlight" open={isHighlightColorMenuOpen} role="menu">
            {PDFJS_HIGHLIGHT_COLORS.map(([name, color]) => <button key={name} type="button" role="menuitemradio" className={`pdf-highlight-color${highlightColor === color ? ' is-selected' : ''}`} aria-label={`${name} highlight`} aria-checked={highlightColor === color} data-tooltip={`${name} highlight`} style={{ backgroundColor: color }} disabled={!canAnnotate} onClick={() => {
              activateHighlightTool(color)
              setIsHighlightColorMenuOpen(false)
            }} />)}
          </FloatingPopover>
        </div>
        <div ref={inkToolRef} className="pdf-highlight-tool pdf-ink-tool">
          <button type="button" className={`editor-toolbar-button${isDrawActive ? ' is-active' : ''}`} aria-label="Draw" aria-pressed={isDrawActive} data-tooltip="Draw (Alt+Shift+D)" aria-describedby={!canAnnotate ? permissionNoticeId : undefined} disabled={!canAnnotate} onClick={() => isDrawActive ? exitDrawTool() : activateDrawTool(inkColor)}>
            <PencilIcon />
          </button>
          <button ref={inkMenuTriggerRef} type="button" className={`editor-toolbar-button pdf-highlight-tool-caret${isInkColorMenuOpen ? ' is-active' : ''}`} aria-label="Choose ink color" aria-haspopup="menu" aria-expanded={isInkColorMenuOpen} data-tooltip="Choose ink color" aria-describedby={!canAnnotate ? permissionNoticeId : undefined} disabled={!canAnnotate} onClick={() => setIsInkColorMenuOpen((isOpen) => !isOpen)}>
            <CaretDownIcon filled={isInkColorMenuOpen} />
          </button>
          <FloatingPopover anchorRef={inkMenuTriggerRef} ariaLabel="Ink color" className="pdf-highlight-color-menu pdf-highlight-color-menu--ink" open={isInkColorMenuOpen} role="menu">
            {PDFJS_HIGHLIGHT_COLORS.map(([name, color]) => <button key={name} type="button" role="menuitemradio" className={`pdf-highlight-color${inkColor === color ? ' is-selected' : ''}`} aria-label={`${name} ink`} aria-checked={inkColor === color} data-tooltip={`${name} ink`} style={{ backgroundColor: color }} disabled={!canAnnotate} onClick={() => {
              activateDrawTool(color)
              setIsInkColorMenuOpen(false)
            }} />)}
            <label className="pdf-ink-menu-control">
              <span>Thickness <output>{inkThickness}</output></span>
              <input type="range" aria-label="Ink thickness" min="1" max="10" step="1" value={inkThickness} disabled={!canAnnotate} onChange={(event) => {
                const thickness = Number(event.target.value)
                if (!Number.isInteger(thickness) || thickness < 1 || thickness > 10) return
                setInkThickness(thickness)
                const pdfjs = pdfjsRef.current
                if (pdfjs) annotationUiManagerRef.current?.updateParams(pdfjs.AnnotationEditorParamsType.INK_THICKNESS, thickness)
              }} />
            </label>
          </FloatingPopover>
        </div>
        <div ref={textToolRef} className="pdf-highlight-tool pdf-text-tool">
          <button type="button" className={`editor-toolbar-button${isTextActive ? ' is-active' : ''}`} aria-label="Text" aria-pressed={isTextActive} data-tooltip="Text (Alt+Shift+T)" aria-describedby={!canAnnotate ? permissionNoticeId : undefined} disabled={!canAnnotate} onClick={() => isTextActive ? requestAnnotationToolMode('none') : activateTextTool()}>
            <TextIcon />
          </button>
          <button ref={textMenuTriggerRef} type="button" className={`editor-toolbar-button pdf-highlight-tool-caret${isTextMenuOpen ? ' is-active' : ''}`} aria-label="Choose text style" aria-haspopup="menu" aria-expanded={isTextMenuOpen} data-tooltip="Text color and size" aria-describedby={!canAnnotate ? permissionNoticeId : undefined} disabled={!canAnnotate} onClick={() => setIsTextMenuOpen((isOpen) => !isOpen)}>
            <CaretDownIcon filled={isTextMenuOpen} />
          </button>
          <FloatingPopover anchorRef={textMenuTriggerRef} ariaLabel="Text style" className="pdf-highlight-color-menu pdf-highlight-color-menu--text" open={isTextMenuOpen} role="menu">
            <label className="pdf-text-menu-color" onClick={(event) => {
              const input = textColorInputRef.current
              if (!input || input.disabled || event.target === input) return
              event.preventDefault()
              if (typeof input.showPicker === 'function') input.showPicker()
              else input.click()
            }}>
              <span>Color</span>
              <input ref={textColorInputRef} type="color" aria-label="Text color" value={textColor} disabled={!canAnnotate} onChange={(event) => activateTextTool(event.target.value)} />
            </label>
            <label className="pdf-ink-menu-control">
              <span>Size <output>{textSize}</output></span>
              <input type="range" aria-label="Text size" min="5" max="100" step="1" value={textSize} disabled={!canAnnotate} onChange={(event) => {
                const size = Number(event.target.value)
                if (!Number.isInteger(size) || size < 5 || size > 100) return
                setTextSize(size)
                const pdfjs = pdfjsRef.current
                if (pdfjs) annotationUiManagerRef.current?.updateParams(pdfjs.AnnotationEditorParamsType.FREETEXT_SIZE, size)
              }} />
            </label>
          </FloatingPopover>
        </div>
        </div>
        <div className="pdf-page-navigation-controls">
          <div className="pdf-toolbar-zoom">
            <button type="button" className="editor-toolbar-button" aria-label="Zoom out" data-tooltip="Zoom out" onClick={() => setViewerScale(zoom - 0.1)}>−</button>
            <button type="button" className="editor-toolbar-button" aria-label="Zoom in" data-tooltip="Zoom in" onClick={() => setViewerScale(zoom + 0.1)}>+</button>
          </div>
          <label className="pdf-page-input">
            <span className="sr-only">PDF page</span>
            <input type="number" aria-label="PDF page" min={1} max={pageCount || undefined} value={pageInput} onChange={(event) => setPageInput(event.target.value)} onFocus={(event) => event.currentTarget.select()} onBlur={(event) => {
              const requestedPage = Number(event.currentTarget.value)
              if (Number.isInteger(requestedPage) && requestedPage >= 1 && requestedPage <= pageCount) navigateTo(requestedPage)
              else setPageInput(String(currentPage))
            }} onKeyDown={(event) => {
              if (event.key === 'Enter') event.currentTarget.blur()
            }} />
            <span>/ {pageCount || '—'}</span>
          </label>
          <button type="button" className="editor-toolbar-button pdf-toolbar-rotate" aria-label="Rotate clockwise" data-tooltip="Rotate clockwise" onClick={rotateViewer}>
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16" aria-hidden="true">
              <g transform="rotate(90 8 8)">
                <path fillRule="evenodd" d="M8 3a5 5 0 1 0 4.546 2.914.5.5 0 0 1 .908-.417A6 6 0 1 1 8 2z" />
                <path d="M8 4.466V.534a.25.25 0 0 1 .41-.192l2.36 1.966c.12.1.12.284 0 .384L8.41 4.658A.25.25 0 0 1 8 4.466" />
              </g>
            </svg>
          </button>
        </div>
        <button type="button" className="editor-toolbar-button pdf-toolbar-save" aria-label="Save PDF" data-tooltip={!canSave ? readerPermissions?.annotationRestriction ?? 'Checking PDF modification permission' : isSaving ? 'Saving PDF' : 'Save PDF'} aria-describedby={!canSave ? permissionNoticeId : undefined} onClick={() => {
          // Match PDF.js' stock downloadOrSave boundary: commit an active
          // annotation editor before serializing and reject duplicate saves.
          annotationUiManagerRef.current?.endCurrentEditing()
          void onSaveTab?.(tab.id)
        }} disabled={!tab.isDirty || !canSave || isSaving}>
          <SaveIcon />
        </button>
      </div>
    </div>
    {notices}
    {citationSearchNotice ? <EditorNotice key={citationSearchNotice} message={citationSearchNotice} onDismiss={() => setCitationSearchNotice(null)} /> : null}
    {pdfSelection?.anchorRect && (isAiFeaturesEnabled || activationPrompt) && (onAddSelectionToChat || pdfSelectionActions.length) ? (
      <PdfSelectionMenu activationPrompt={activationPrompt} anchorRect={pdfSelection.anchorRect} actions={pdfSelectionActions} isAssistantAvailable={isAssistantAvailable} modelOptions={modelOptions} selectedModelId={selectedModelId} missingApiKeyMessage={missingApiKeyMessage} onSelectModel={onSelectModel} onOpenSettings={onOpenSettings}>
        {onAddSelectionToChat ? (
          <SelectionChatButton onAddAction={onAddAction ? () => {
            dismissPdfSelectionMenu()
            onAddAction()
          } : undefined} sendSelectionsImmediately={sendSelectionsImmediately} onClick={() => {
            onAddSelectionToChat({
              documentId: tab.id,
              documentName: tab.name,
              text: pdfSelection.text,
              passages: pdfSelection.passages,
            })
            dismissPdfSelectionMenu()
          }} />
        ) : null}
      </PdfSelectionMenu>
    ) : null}
    {/* Legacy find bar retained here temporarily for reference.
      <input ref={findInputRef} type="search" aria-label="Find in PDF" value={findQuery} onChange={(event) => {
        const query = event.target.value
        setFindQuery(query)
        setFindMatches({ current: 0, total: 0 })
        dispatchFind('', false, query)
      }} onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault()
          closeFind()
        } else if (event.key === 'Enter') {
          event.preventDefault()
          dispatchFind('again', event.shiftKey)
        }
      }} />
      <output aria-live="polite">{findMatches.total ? `${findMatches.current} of ${findMatches.total}` : findQuery ? 'No results' : '0 results'}</output>
      <button type="button" aria-label="Previous result" onClick={() => dispatchFind('again', true)} disabled={!findQuery}>‹</button>
      <button type="button" aria-label="Next result" onClick={() => dispatchFind('again')} disabled={!findQuery}>›</button>
      <button type="button" aria-label="Close Find" onClick={closeFind}>×</button>
    */}
    {readOnlyReason ? <p id={permissionNoticeId} className="pdf-viewer-notice" role="status">{readOnlyReason}</p> : null}
    {status === 'loading' ? <p className="pdf-viewer-status" role="status">Loading PDF…</p> : null}
    {status === 'password' ? <p className="pdf-viewer-status" role="alert">This password-protected PDF is unsupported.</p> : null}
    {status === 'error' ? <p className="pdf-viewer-status" role="alert">Could not load or render this PDF during {errorStage ?? 'an unknown'} stage. The workspace remains available.</p> : null}
    <div className="pdf-viewer-pages-shell">
      <PdfChapterNavigation
        items={outlineItems}
        activeItemId={activeOutlineItemId}
        isCollapsed={isChapterNavigationCollapsed}
        isNarrow={isChapterNavigationNarrow}
        onNavigate={navigateToOutlineItem}
        onToggle={() => setIsChapterNavigationCollapsed((isCollapsed) => !isCollapsed)}
      />
      <div className={`pdf-highlight-list${isHighlightListCollapsed ? ' is-collapsed' : ''}${isChapterNavigationNarrow ? ' is-narrow' : ''}`}>
        <button
          type="button"
          className={`pdf-highlight-list-toggle${isHighlightListOpen ? ' is-active' : ''}`}
          aria-label={isHighlightListOpen ? 'Hide PDF Highlight List' : 'Show PDF Highlight List'}
          aria-expanded={isHighlightListOpen}
          aria-controls={`${highlightListDescriptionId}-panel`}
          data-tooltip={isHighlightListOpen ? 'Hide PDF Highlight List' : 'Show PDF Highlight List'}
          disabled={status !== 'ready'}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => setIsHighlightListCollapsed((isCollapsed) => !isCollapsed)}
        >
          <HighlightListIcon />
        </button>
        <aside
          id={`${highlightListDescriptionId}-panel`}
          className="pdf-highlight-list-panel"
          aria-label="PDF Highlight List"
          hidden={isHighlightListCollapsed}
          onWheel={(event) => event.stopPropagation()}
        >
          <h2 className="sr-only">PDF Highlight List</h2>
          {visibleHighlightListStatus === 'loading' ? <p role="status">Loading saved Highlights…</p> : null}
          {visibleHighlightListStatus === 'ready' && !savedHighlights.length ? <p>No saved Highlights in this PDF.</p> : null}
          {savedHighlights.length ? (
            <>
              <label className="pdf-highlight-list-select-all">
                <input
                  ref={selectAllHighlightsRef}
                  type="checkbox"
                  aria-label="Select all Highlight context"
                  checked={areAllSelectableHighlightsSelected}
                  disabled={!selectableHighlightIds.length}
                  onChange={() => setSelectedHighlightIds(
                    areAllSelectableHighlightsSelected ? [] : selectableHighlightIds,
                  )}
                />
                Select all context
              </label>
              <ol>
                {savedHighlights.map((highlight, index) => {
                  const descriptionId = `${highlightListDescriptionId}-${index}`
                  const unavailableText = 'Text unavailable for this saved Highlight.'
                  const contextLabel = `Include ${previewHighlightText(highlight.text)} as context`
                  const canSelectHighlight = highlight.text !== null
                  return (
                    <li key={highlight.id}>
                      <input
                        type="checkbox"
                        className="pdf-highlight-list-context-checkbox"
                        aria-label={contextLabel}
                        aria-describedby={descriptionId}
                        checked={canSelectHighlight && selectedHighlightIdSet.has(highlight.id)}
                        disabled={!canSelectHighlight}
                        onChange={() => setSelectedHighlightIds(
                          selectedHighlightIdSet.has(highlight.id)
                            ? selectedHighlightIds.filter((id) => id !== highlight.id)
                            : [...selectedHighlightIds, highlight.id],
                        )}
                      />
                      <button
                        type="button"
                        aria-describedby={descriptionId}
                        data-tooltip={highlight.text ?? unavailableText}
                        onClick={() => navigateToHighlight(highlight)}
                      >
                        <span className="pdf-highlight-list-page">Page {highlight.pageNumber}</span>
                        <span>{previewHighlightText(highlight.text)}</span>
                      </button>
                      <span id={descriptionId} className="sr-only">{highlight.text ?? unavailableText}</span>
                    </li>
                  )
                })}
              </ol>
            </>
          ) : null}
        </aside>
      </div>
      {backLocation ? (
        <button
          type="button"
          className="pdf-back-to-source"
          aria-label="Back to top"
          data-tooltip="Back to top"
          onClick={() => {
            landingMarkerRequestRef.current += 1
            if (landingMarkerTimeoutRef.current !== null) window.clearTimeout(landingMarkerTimeoutRef.current)
            landingMarkerTimeoutRef.current = null
            setLandingMarker(null)
            pendingReturnFlashRef.current = linkSourceRef.current
            if (pendingReturnFlashTimeoutRef.current !== null) window.clearTimeout(pendingReturnFlashTimeoutRef.current)
            pendingReturnFlashTimeoutRef.current = null
            if (pendingReturnFlashRef.current) {
              pendingReturnFlashTimeoutRef.current = window.setTimeout(() => {
                pendingReturnFlashRef.current = null
                pendingReturnFlashTimeoutRef.current = null
              }, 5000)
            }
            linkServiceRef.current?.setHash(backLocation.slice(1))
            setBackLocation(null)
          }}
        >
          <svg aria-hidden="true" focusable="false" viewBox="0 0 20 20">
            <path d="M10 16V4m-5 5 5-5 5 5" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" />
          </svg>
        </button>
      ) : null}
      <div
        ref={readerRef}
        className="pdf-viewer-pages"
        tabIndex={-1}
        aria-label={`PDF reader for ${tab.name}`}
        onPointerDownCapture={() => {
          // PDF.js shares editor defaults across viewers. Restore this tab's
          // defaults before drawing, without restyling a selected annotation.
          if (annotationUiManagerRef.current?.hasSelection) return
          if (isHighlightActive) applyAnnotationToolParams({ toolMode: 'highlight', color: highlightColor })
          if (isDrawActive) applyAnnotationToolParams({ toolMode: 'ink', color: inkColor, thickness: inkThickness })
          if (isTextActive) applyAnnotationToolParams({ toolMode: 'text', color: textColor, size: textSize })
        }}
        onPointerMove={(event) => {
          if (!isReadingGuideVisible) return
          const bounds = event.currentTarget.getBoundingClientRect()
          setReadingGuideSide(event.clientX < bounds.left + bounds.width / 2 ? 'left' : 'right')
        }}
        onClickCapture={(event) => {
          const anchor = event.target instanceof Element ? event.target.closest('.annotationLayer .linkAnnotation[data-internal-link] a') : null
          const href = anchor?.getAttribute('href')
          const location = viewLocationRef.current
          if (!anchor || !href?.startsWith('#') || href.length < 2 || !location) return
          landingMarkerRequestRef.current += 1
          if (landingMarkerTimeoutRef.current !== null) window.clearTimeout(landingMarkerTimeoutRef.current)
          landingMarkerTimeoutRef.current = null
          setLandingMarker(null)
          const annotationId = anchor.closest('.linkAnnotation')?.getAttribute('data-annotation-id')
          const pageNumber = Number(anchor.closest('.page')?.getAttribute('data-page-number') ?? location.match(/^#page=(\d+)/)?.[1])
          linkSourceRef.current = annotationId && Number.isInteger(pageNumber) && pageNumber > 0
            ? { annotationId, pageNumber }
            : null
          const hash = unescape(href.slice(1))
          let explicitDestination: unknown = null
          try { explicitDestination = JSON.parse(hash) } catch { /* Named destination. */ }
          const destination = (Array.isArray(explicitDestination)
            ? Promise.resolve(explicitDestination as unknown[])
            : pdfRef.current?.getDestination(hash) ?? Promise.resolve(null)).catch(() => null)
          if (pendingLinkOriginRef.current) window.clearTimeout(pendingLinkOriginRef.current.timeout)
          const pending = {
            location,
            destination,
            timeout: window.setTimeout(() => {
              if (pendingLinkOriginRef.current === pending) pendingLinkOriginRef.current = null
            }, 5000),
          }
          pendingLinkOriginRef.current = pending
        }}
        onClick={() => {
          setIsChapterNavigationCollapsed(true)
          setIsHighlightListCollapsed(true)
        }}
      >
        <div ref={viewerElementRef} className="pdfViewer" style={{ letterSpacing: 'normal', wordSpacing: 'normal' }} />
      </div>
      {landingMarker ? <div className="pdf-link-landing-marker" style={{ left: landingMarker.left, top: landingMarker.top }} aria-hidden="true" /> : null}
      {isReadingGuideVisible ? <>
        <div className="pdf-reading-guide" aria-hidden="true" />
        <div className={`pdf-reading-guide-tools is-${readingGuideSide}`} aria-label="Reading Guide annotation tools">
          <button type="button" className={`editor-toolbar-button${isHighlightActive ? ' is-active' : ''}`} aria-label="Highlight" aria-pressed={isHighlightActive} data-tooltip="Highlight (Alt+Shift+H)" aria-describedby={!canAnnotate ? permissionNoticeId : undefined} disabled={!canAnnotate} onClick={() => isHighlightActive ? exitHighlightTool() : activateHighlightTool(highlightColor)}>
            <HighlighterIcon />
          </button>
          <button type="button" className={`editor-toolbar-button${isDrawActive ? ' is-active' : ''}`} aria-label="Draw" aria-pressed={isDrawActive} data-tooltip="Draw (Alt+Shift+D)" aria-describedby={!canAnnotate ? permissionNoticeId : undefined} disabled={!canAnnotate} onClick={() => isDrawActive ? exitDrawTool() : activateDrawTool(inkColor)}>
            <PencilIcon />
          </button>
          <button type="button" className={`editor-toolbar-button${isTextActive ? ' is-active' : ''}`} aria-label="Text" aria-pressed={isTextActive} data-tooltip="Text (Alt+Shift+T)" aria-describedby={!canAnnotate ? permissionNoticeId : undefined} disabled={!canAnnotate} onClick={() => isTextActive ? requestAnnotationToolMode('none') : activateTextTool()}>
            <TextIcon />
          </button>
        </div>
      </> : null}
    </div>
  </div>
}
