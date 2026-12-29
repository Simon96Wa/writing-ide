import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode, useState } from 'react'
import { AiFeaturesToggle } from './AiFeaturesToggle'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PdfViewerTab } from './PdfViewerTab'
import { loadPdfJs, loadPdfViewer } from '../utils/pdfjs'
import { createLocalMultiPagePdfFile } from './fixtures/pdf-fixtures'

type Listener = (event: Record<string, unknown>) => void

class MockEventBus {
  private readonly listeners = new Map<string, Set<Listener>>()

  on(name: string, listener: Listener) {
    const listeners = this.listeners.get(name) ?? new Set<Listener>()
    listeners.add(listener)
    this.listeners.set(name, listeners)
  }

  off(name: string, listener: Listener) {
    this.listeners.get(name)?.delete(listener)
  }

  dispatch = vi.fn((name: string, event: Record<string, unknown>) => {
    this.listeners.get(name)?.forEach((listener) => listener(event))
  })
}

const updateParams = vi.fn()
const highlightSelection = vi.fn()
const endCurrentEditing = vi.fn()
const addCommands = vi.fn()
const mockUiManager = { updateParams, highlightSelection, endCurrentEditing, addCommands }
const viewerInstances: MockPDFViewer[] = []
const linkServiceInstances: MockPDFLinkService[] = []
const findControllerInstances: MockPDFFindController[] = []
let deferAnnotationEditorModeChanges = false
let simulateExistingAnnotationHydration = false

function makeAnnotationStorage() {
  let modified = false
  const annotationStorage = {
    onSetModified: null as (() => void) | null,
    onAnnotationEditor: null as ((editorType: string | null) => void) | null,
    markModified(source: 'form' | 'editor' = 'form') {
      if (!modified) {
        modified = true
        annotationStorage.onSetModified?.()
      }
      if (source === 'editor') annotationStorage.onAnnotationEditor?.('highlight')
    },
    resetModified: vi.fn(() => {
      modified = false
    }),
  }
  return annotationStorage
}

type MockPdf = {
  annotationStorage: ReturnType<typeof makeAnnotationStorage>
}

class MockPDFFindController {
  setDocument = vi.fn()
  scrollMatchIntoView = ({ element }: { element: HTMLElement }) => {
    element.scrollIntoView({ block: 'start', inline: 'center' })
  }

  constructor() {
    findControllerInstances.push(this)
  }
}

class MockPDFLinkService {
  setViewer = vi.fn()
  setDocument = vi.fn()
  setHash = vi.fn()
  goToDestination = vi.fn(async () => undefined)
  readonly externalLinkTarget: number | undefined

  constructor({ externalLinkTarget }: { externalLinkTarget?: number } = {}) {
    this.externalLinkTarget = externalLinkTarget
    linkServiceInstances.push(this)
  }
}

class MockPDFViewer {
  firstPagePromise: Promise<unknown> = Promise.resolve({})
  private scale = 1
  private scaleValue = ''
  pageNumber = 1
  private rotation = 0
  private activeAnnotationEditorMode = 0
  readonly annotationModes: number[] = []
  readonly pendingAnnotationModes: number[] = []
  readonly scaleWrites: number[] = []
  readonly scaleValueWrites: string[] = []
  readonly scaleUpdates: Array<{ drawingDelay?: number, scaleFactor?: number, origin?: number[] }> = []
  readonly rotationWrites: number[] = []
  readonly eventBus: MockEventBus
  readonly permissionsEnabled: boolean | undefined
  readonly abortSignal: AbortSignal | undefined
  private pdf: MockPdf | null = null

  constructor(options: { eventBus: MockEventBus, enablePermissions?: boolean, abortSignal?: AbortSignal }) {
    this.eventBus = options.eventBus
    this.permissionsEnabled = options.enablePermissions
    this.abortSignal = options.abortSignal
    viewerInstances.push(this)
  }

  setDocument = (pdf: unknown) => {
    this.pdf = pdf as MockPdf | null
    if (pdf) {
      this.eventBus.dispatch('annotationeditoruimanager', { uiManager: mockUiManager })
      this.eventBus.dispatch('pagesinit', { source: this })
    }
  }

  update = vi.fn()
  cleanup = vi.fn()
  getPageView = vi.fn(() => ({
    div: document.querySelector('.pdfViewer'),
    viewport: { convertToViewportPoint: (x: number, y: number) => [x, 800 - y] },
  }))

  get currentScale() {
    return this.scale
  }

  set currentScale(scale: number) {
    this.scale = scale
    this.scaleValue = String(scale)
    this.scaleWrites.push(scale)
    this.eventBus.dispatch('scalechanging', { scale })
  }

  get currentScaleValue() {
    return this.scaleValue
  }

  set currentScaleValue(value: string) {
    this.scaleValue = value
    this.scaleValueWrites.push(value)
  }

  updateScale(options: { drawingDelay?: number, scaleFactor?: number, origin?: number[] }) {
    this.scaleUpdates.push(options)
    if (options.scaleFactor) this.currentScale *= options.scaleFactor
  }

  set currentPageNumber(page: number) {
    this.pageNumber = page
    this.eventBus.dispatch('pagechanging', { pageNumber: page })
  }

  get currentPageNumber() {
    return this.pageNumber
  }

  get pagesRotation() {
    return this.rotation
  }

  set pagesRotation(rotation: number) {
    this.rotation = rotation
    this.rotationWrites.push(rotation)
  }

  set annotationEditorMode({ mode }: { mode: number }) {
    if (this.activeAnnotationEditorMode === mode) return
    this.annotationModes.push(mode)
    if (deferAnnotationEditorModeChanges) {
      this.pendingAnnotationModes.push(mode)
      return
    }
    this.completeAnnotationEditorMode(mode)
  }

  completeNextAnnotationEditorMode() {
    const mode = this.pendingAnnotationModes.shift()
    if (mode === undefined) throw new Error('No deferred annotation editor mode transition')
    this.completeAnnotationEditorMode(mode)
  }

  private completeAnnotationEditorMode(mode: number) {
    if (simulateExistingAnnotationHydration && this.activeAnnotationEditorMode === 0 && mode !== 0) {
      this.pdf?.annotationStorage.markModified('editor')
    }
    this.activeAnnotationEditorMode = mode
    this.eventBus.dispatch('annotationeditormodechanged', { mode })
  }
}

vi.mock('../utils/pdfjs', () => ({
  loadPdfJs: vi.fn(),
  loadPdfViewer: vi.fn(),
}))

const getPermissions = vi.fn<() => Promise<Set<number> | number[] | null>>(async () => null)
const saveDocument = vi.fn(async () => new Uint8Array([37, 80, 68, 70]))
const getPage = vi.fn(async (_pageNumber = 1) => ({ getViewport: ({ scale }: { scale: number }) => ({ width: 600 * scale, height: 800 * scale }) }))
const getOutline = vi.fn<() => Promise<unknown>>(async () => null)
const getDestination = vi.fn(async () => [6, { name: 'XYZ' }, 318, 600, null])
const getDestinations = vi.fn(async () => ({}))
const getAnnotationsByType = vi.fn<() => Promise<unknown>>(async () => [])
const pdfInstances: Array<MockPdf> = []
const makePdf = (pageCount = 8) => {
  const pdf = {
    numPages: pageCount,
    getPage,
    getPermissions,
    getOutline,
    getDestination,
    getDestinations,
    getAnnotationsByType,
    saveDocument,
    destroy: vi.fn(),
    annotationStorage: makeAnnotationStorage(),
  }
  pdfInstances.push(pdf)
  return pdf
}
const getDocument = vi.fn(() => ({ promise: Promise.resolve(makePdf()), destroy: vi.fn() }))
const tab = (name = 'report.pdf', isDirty = false) => ({ id: name, name, content: '', isDirty, isPinned: false, kind: 'pdf' as const, pdfFile: createLocalMultiPagePdfFile(name) })

function appendSelectionTarget(textContent = 'A selected PDF sentence') {
  const textLayer = document.createElement('div')
  textLayer.className = 'textLayer'
  const text = document.createElement('span')
  text.textContent = textContent
  textLayer.append(text)
  const page = document.createElement('div')
  page.className = 'page'
  page.dataset.pageNumber = '1'
  page.append(textLayer)
  document.querySelector('.pdfViewer')?.append(page)
  const range = document.createRange()
  range.selectNodeContents(text)
  Object.defineProperty(range, 'getBoundingClientRect', {
    configurable: true,
    value: () => new DOMRect(100, 120, 180, 20),
  })
  document.getSelection()?.removeAllRanges()
  document.getSelection()?.addRange(range)
  return text
}

async function chooseHighlightColor(user: ReturnType<typeof userEvent.setup>, color: string) {
  await user.click(screen.getByRole('button', { name: 'Choose highlight color' }))
  await user.click(screen.getByRole('menuitemradio', { name: `${color} highlight` }))
}

async function chooseInkColor(user: ReturnType<typeof userEvent.setup>, color: string) {
  await user.click(screen.getByRole('button', { name: 'Choose ink color' }))
  await user.click(screen.getByRole('menuitemradio', { name: `${color} ink` }))
}

describe('PdfViewerTab', () => {
  beforeEach(() => {
    viewerInstances.length = 0
    linkServiceInstances.length = 0
    findControllerInstances.length = 0
    pdfInstances.length = 0
    deferAnnotationEditorModeChanges = false
    simulateExistingAnnotationHydration = false
    mockUiManager.addCommands = addCommands
    updateParams.mockReset()
    highlightSelection.mockReset()
    endCurrentEditing.mockReset()
    addCommands.mockReset()
    getPermissions.mockClear()
    getPage.mockReset()
    getPage.mockImplementation(async () => ({ getViewport: ({ scale }: { scale: number }) => ({ width: 600 * scale, height: 800 * scale }) }))
    saveDocument.mockClear()
    getOutline.mockReset()
    getOutline.mockResolvedValue(null)
    getDestination.mockClear()
    getDestinations.mockClear()
    getAnnotationsByType.mockReset()
    getAnnotationsByType.mockResolvedValue([])
    getDocument.mockReset()
    getDocument.mockImplementation(() => ({ promise: Promise.resolve(makePdf()), destroy: vi.fn() }))
    vi.mocked(loadPdfJs).mockResolvedValue({
      getDocument,
      AnnotationType: { HIGHLIGHT: 9 },
      AnnotationEditorType: { NONE: 0, FREETEXT: 3, HIGHLIGHT: 9, INK: 15 },
      AnnotationEditorParamsType: { INK_COLOR: 21, INK_THICKNESS: 22, INK_OPACITY: 23, HIGHLIGHT_COLOR: 31 },
      PermissionFlag: { MODIFY_CONTENTS: 8, PRINT: 4, PRINT_HIGH_QUALITY: 2048, COPY: 16 },
    } as never)
    vi.mocked(loadPdfViewer).mockResolvedValue({
      EventBus: MockEventBus,
      LinkTarget: { BLANK: 2 },
      PDFLinkService: MockPDFLinkService,
      PDFFindController: MockPDFFindController,
      PDFViewer: MockPDFViewer,
    } as never)
  })

  it('opens external PDF links in a new browser tab', async () => {
    render(<PdfViewerTab tab={tab('external-links.pdf')} isActive />)

    await waitFor(() => expect(linkServiceInstances).toHaveLength(1))

    expect(linkServiceInstances[0].externalLinkTarget).toBe(2)
  })

  it('searches a cited excerpt and falls back to its physical page when PDF.js cannot locate it', async () => {
    render(<PdfViewerTab tab={tab('paper.pdf')} isActive citationNavigation={{ requestId: 'citation-1', excerpt: 'Original excerpt', pageNumber: 2 }} />)
    await waitFor(() => expect(viewerInstances[0]?.eventBus.dispatch).toHaveBeenCalledWith('find', expect.objectContaining({ query: 'Original excerpt' })))
    act(() => viewerInstances[0].eventBus.dispatch('updatefindcontrolstate', { state: 1, rawQuery: 'Original excerpt', matchesCount: { current: 0, total: 0 } }))
    expect(viewerInstances[0].currentPageNumber).toBe(2)
    expect(await screen.findByText(/could not locate the excerpt/i)).toBeInTheDocument()
  })

  it('returns to the entry position after named and explicit internal PDF links', async () => {
    const onPdfMutation = vi.fn()
    render(<PdfViewerTab tab={tab('linked-citations.pdf')} isActive onPdfMutation={onPdfMutation} />)
    const reader = await screen.findByLabelText('PDF reader for linked-citations.pdf')
    Object.defineProperty(reader, 'clientWidth', { configurable: true, value: 800 })
    Object.defineProperty(reader, 'clientHeight', { configurable: true, value: 600 })
    const viewer = viewerInstances.at(-1)!
    const annotationLayer = document.createElement('div')
    annotationLayer.className = 'annotationLayer'
    const annotation = document.createElement('section')
    annotation.className = 'linkAnnotation'
    annotation.getBoundingClientRect = () => new DOMRect(10, 450, 20, 10)
    annotation.setAttribute('data-internal-link', '')
    annotation.setAttribute('data-annotation-id', 'citation-link')
    const link = document.createElement('a')
    link.href = '#cite.example'
    link.onclick = () => false
    annotation.append(link)
    annotationLayer.append(annotation)
    document.querySelector('.pdfViewer')?.append(annotationLayer)

    act(() => viewer.eventBus.dispatch('updateviewarea', {
      location: { pageNumber: 2, pdfOpenParams: '#page=2&zoom=100,42,650' },
    }))
    fireEvent.click(link)
    expect(screen.queryByRole('button', { name: 'Back to top' })).not.toBeInTheDocument()
    act(() => viewer.eventBus.dispatch('updateviewarea', {
      location: { pageNumber: 7, pdfOpenParams: '#page=7&zoom=100,25,720' },
    }))
    await waitFor(() => expect(document.querySelector('.pdf-link-landing-marker')).toBeInTheDocument())
    expect(document.querySelector('.pdf-link-landing-marker')).toHaveStyle({ left: '318px', top: '200px' })
    expect(getDestination).toHaveBeenCalledWith('cite.example')
    const backButton = screen.getByRole('button', { name: 'Back to top' })
    expect(backButton).toHaveAttribute('data-tooltip', 'Back to top')
    fireEvent.click(backButton)
    expect(linkServiceInstances.at(-1)?.setHash).toHaveBeenCalledWith('page=2&zoom=100,42,650')
    expect(screen.queryByRole('button', { name: 'Back to top' })).not.toBeInTheDocument()
    expect(document.querySelector('.pdf-link-landing-marker')).not.toBeInTheDocument()
    act(() => viewer.eventBus.dispatch('updateviewarea', {
      location: { pageNumber: 2, pdfOpenParams: '#page=2&zoom=100,42,650' },
    }))
    expect(annotation).toHaveClass('pdf-link-source-flash')
    expect(reader.scrollTop).toBe(250)
    await waitFor(() => expect(annotation).not.toHaveClass('pdf-link-source-flash'), { timeout: 2500 })

    link.href = '#%5B8%2C%7B%22name%22%3A%22XYZ%22%7D%2C120%2C700%2Cnull%5D'
    fireEvent.click(link)
    act(() => viewer.eventBus.dispatch('updateviewarea', {
      location: { pageNumber: 9, pdfOpenParams: '#page=9&zoom=100,10,550' },
    }))
    await waitFor(() => expect(document.querySelector('.pdf-link-landing-marker')).toBeInTheDocument())
    await waitFor(() => expect(document.querySelector('.pdf-link-landing-marker')).not.toBeInTheDocument(), { timeout: 2500 })
    fireEvent.click(screen.getByRole('button', { name: 'Back to top' }))
    expect(linkServiceInstances.at(-1)?.setHash).toHaveBeenLastCalledWith('page=2&zoom=100,42,650')
    expect(onPdfMutation).not.toHaveBeenCalled()
  })

  it('does not inspect Highlights until the list opens, then lists them in reading order and navigates without changing zoom', async () => {
    getAnnotationsByType.mockResolvedValueOnce([
      { id: 'later', annotationType: 9, pageIndex: 1, quadPoints: [30, 400, 90, 400, 30, 380, 90, 380] },
      { id: 'first', annotationType: 9, pageIndex: 0, quadPoints: [20, 700, 80, 700, 20, 680, 80, 680] },
      { id: 'second', annotationType: 9, pageIndex: 0, quadPoints: [20, 500, 80, 500, 20, 480, 80, 480] },
      { id: 'ink', annotationType: 15, pageIndex: 0, quadPoints: [20, 650, 80, 650, 20, 630, 80, 630] },
      { id: 'textless', annotationType: 9, pageIndex: 2, quadPoints: [20, 400, 80, 400, 20, 380, 80, 380] },
    ])
    getPage.mockImplementation(async (pageNumber: number) => ({
      getViewport: ({ scale }: { scale: number }) => ({ width: 600 * scale, height: 800 * scale }),
      getAnnotations: async () => ({
        1: [
          { id: 'first', annotationType: 9, overlaidText: 'First saved Highlight' },
          { id: 'second', annotationType: 9, overlaidText: 'Second saved Highlight' },
          { id: 'ink', annotationType: 15, overlaidText: 'Not a Highlight' },
        ],
        2: [{ id: 'later', annotationType: 9, overlaidText: 'Later page Highlight' }],
        3: [{ id: 'textless', annotationType: 9 }],
      }[pageNumber] ?? []),
    }))
    const user = userEvent.setup()
    render(<PdfViewerTab tab={tab('saved-highlights.pdf')} isActive />)
    await screen.findByLabelText('PDF reader for saved-highlights.pdf')

    expect(getAnnotationsByType).not.toHaveBeenCalled()
    await user.click(await screen.findByRole('button', { name: 'Show PDF Highlight List' }))

    const list = await screen.findByRole('complementary', { name: 'PDF Highlight List' })
    const rows = Array.from(list.querySelectorAll('button'))
    expect(rows.map((row) => row.textContent)).toEqual([
      expect.stringContaining('First saved Highlight'),
      expect.stringContaining('Second saved Highlight'),
      expect.stringContaining('Later page Highlight'),
      expect.stringContaining('Text unavailable'),
    ])
    expect(list).not.toHaveTextContent('Not a Highlight')
    expect(rows[0]).toHaveAccessibleDescription('First saved Highlight')
    expect(rows[3]).toHaveAccessibleDescription('Text unavailable for this saved Highlight.')

    const scaleWritesBeforeNavigation = viewerInstances.at(-1)?.scaleWrites.length
    await user.click(rows[1]!)
    expect(linkServiceInstances.at(-1)?.goToDestination).toHaveBeenCalledWith([0, { name: 'XYZ' }, 20, 500, null])
    expect(viewerInstances.at(-1)?.scaleWrites).toHaveLength(scaleWritesBeforeNavigation ?? 0)

    const annotation = document.createElement('section')
    annotation.className = 'highlightAnnotation'
    annotation.setAttribute('data-annotation-id', 'second')
    document.querySelector('.pdfViewer')?.append(annotation)
    act(() => viewerInstances.at(-1)?.eventBus.dispatch('annotationlayerrendered', { pageNumber: 1 }))
    expect(annotation).toHaveClass('pdf-highlight-flash')
  })

  it('navigates to and flashes a Highlight requested by chat, including a repeated click', async () => {
    getPage.mockImplementation(async () => ({
      getAnnotations: async () => [{ id: 'chat-highlight', annotationType: 9, quadPoints: [30, 700, 90, 700, 30, 680, 90, 680] }],
      getViewport: ({ scale }: { scale: number }) => ({ width: 600 * scale, height: 800 * scale }),
    }))
    const pdfTab = tab('chat-highlight.pdf')
    const { rerender } = render(<PdfViewerTab tab={pdfTab} isActive />)
    await screen.findByLabelText('PDF reader for chat-highlight.pdf')
    const annotation = document.createElement('section')
    annotation.className = 'highlightAnnotation'
    annotation.setAttribute('data-annotation-id', 'chat-highlight')
    document.querySelector('.pdfViewer')?.append(annotation)

    rerender(<PdfViewerTab tab={pdfTab} isActive highlightNavigation={{ highlightId: 'chat-highlight', pageNumber: 2, requestId: 'first' }} />)
    await waitFor(() => expect(linkServiceInstances.at(-1)?.goToDestination).toHaveBeenCalledWith([1, { name: 'XYZ' }, 30, 700, null]))
    await waitFor(() => expect(annotation).toHaveClass('pdf-highlight-flash'))

    rerender(<PdfViewerTab tab={pdfTab} isActive highlightNavigation={{ highlightId: 'chat-highlight', pageNumber: 2, requestId: 'second' }} />)
    await waitFor(() => expect(linkServiceInstances.at(-1)?.goToDestination).toHaveBeenCalledTimes(2))
    expect(saveDocument).not.toHaveBeenCalled()
  })

  it('shows an existing PDF selection after enabling AI features in StrictMode', async () => {
    const pdfTab = tab('selection.pdf')
    const onAddSelectionToChat = vi.fn()
    function Panel() {
      const [enabled, setEnabled] = useState(false)
      const [dismissed, setDismissed] = useState(false)
      const [settingsOpen, setSettingsOpen] = useState(false)
      return <>
        {settingsOpen && <button onClick={() => setSettingsOpen(false)}>Close settings</button>}
        <AiFeaturesToggle isEnabled={enabled} onToggle={() => setEnabled(!enabled)} />
        <PdfViewerTab
          tab={pdfTab}
          isActive
          isAiFeaturesEnabled={enabled}
          missingApiKeyMessage="Missing key"
          aiActivation={enabled || dismissed || settingsOpen ? undefined : { onToggle: () => setSettingsOpen(true), onDismiss: () => setDismissed(true) }}
          onAddSelectionToChat={onAddSelectionToChat}
        />
      </>
    }
    render(<StrictMode><Panel /></StrictMode>)
    await screen.findByLabelText('PDF reader for selection.pdf')
    fireEvent.mouseUp(appendSelectionTarget('Already selected PDF text.'))
    const user = userEvent.setup()
    const menu = await screen.findByRole('toolbar', { name: 'PDF selection menu' })
    expect(menu).not.toHaveTextContent('Add API Key')
    const toggle = within(menu).getByRole('switch', { name: 'AI Features' })
    expect(toggle).not.toHaveAttribute('data-tooltip')
    await user.click(toggle)
    fireEvent(document, new Event('selectionchange'))
    expect(menu).not.toBeInTheDocument()
    expect(screen.queryByRole('toolbar', { name: 'PDF selection menu' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Close settings' }))
    fireEvent.mouseUp(appendSelectionTarget('New selection after settings.'))
    await user.click(screen.getByRole('button', { name: 'Dismiss AI prompt for all tabs' }))
    fireEvent.mouseUp(appendSelectionTarget('Another selection.'))
    expect(screen.queryByRole('toolbar', { name: 'PDF selection menu' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('switch', { name: 'AI Features' }))
    expect(await screen.findByRole('toolbar', { name: 'PDF selection menu' })).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Add to chat' }))
    expect(onAddSelectionToChat).toHaveBeenCalledWith(expect.objectContaining({ text: 'Another selection.' }))
  })

  it('adds an exact active-reader selection through an accessible action menu', async () => {
    const onAddSelectionToChat = vi.fn()
    const user = userEvent.setup()
    const pdfTab = tab('selection.pdf')
    const { rerender } = render(
      <PdfViewerTab
        tab={pdfTab}
        isActive
        isAiFeaturesEnabled
        onAddSelectionToChat={onAddSelectionToChat}
      />,
    )

    await screen.findByLabelText('PDF reader for selection.pdf')
    rerender(<PdfViewerTab tab={pdfTab} isActive isAiFeaturesEnabled={false} onAddSelectionToChat={onAddSelectionToChat} />)
    const selectedText = 'Exact PDF text.\nSecond line.'
    fireEvent.mouseUp(appendSelectionTarget(selectedText))
    expect(screen.queryByRole('toolbar', { name: 'PDF selection menu' })).not.toBeInTheDocument()

    rerender(<PdfViewerTab tab={pdfTab} isActive isAiFeaturesEnabled onAddSelectionToChat={onAddSelectionToChat} />)
    expect(getDocument).toHaveBeenCalledOnce()

    const menu = await screen.findByRole('toolbar', { name: 'PDF selection menu' })
    // PDF.js updates its text-layer DOM during selection handling to support
    // copy and browser-specific selection rendering. That housekeeping must
    // not invalidate the still-current selection snapshot.
    const selectionSupport = document.createElement('div')
    selectionSupport.className = 'endOfContent'
    document.querySelector('.pdfViewer .textLayer')?.append(selectionSupport)
    await act(async () => { await Promise.resolve() })
    expect(screen.getByRole('toolbar', { name: 'PDF selection menu' })).toBeInTheDocument()

    expect(within(menu).getByRole('button', { name: 'Add to chat' })).toBeEnabled()
    rerender(<PdfViewerTab tab={pdfTab} isActive isAiFeaturesEnabled sendSelectionsImmediately onAddSelectionToChat={onAddSelectionToChat} />)
    const sendToChat = within(screen.getByRole('toolbar', { name: 'PDF selection menu' })).getByRole('button', { name: 'Send to chat' })
    fireEvent.mouseDown(sendToChat)
    await user.click(sendToChat)

    expect(onAddSelectionToChat).toHaveBeenCalledWith({
      documentId: 'selection.pdf',
      documentName: 'selection.pdf',
      text: selectedText,
      passages: [{ pageNumber: 1, start: 0, end: selectedText.length, fingerprint: expect.any(Number) }],
    })
    expect(screen.queryByRole('toolbar', { name: 'PDF selection menu' })).not.toBeInTheDocument()
    expect(saveDocument).not.toHaveBeenCalled()
  })

  it('changes the shared model from the PDF selection menu and retains the selection for chat', async () => {
    const user = userEvent.setup()
    const onSelectModel = vi.fn()
    const onAddSelectionToChat = vi.fn()
    render(<PdfViewerTab tab={tab('selection.pdf')} isActive isAiFeaturesEnabled isAssistantAvailable
      modelOptions={[{ id: 'flash', label: 'Flash', shortLabel: 'Flash' }, { id: 'pro', label: 'Pro', shortLabel: 'Pro' }]}
      selectedModelId="flash" onSelectModel={onSelectModel} onAddSelectionToChat={onAddSelectionToChat} />)
    await screen.findByLabelText('PDF reader for selection.pdf')
    fireEvent.mouseUp(appendSelectionTarget('Selected PDF text.'))
    const menu = await screen.findByRole('toolbar', { name: 'PDF selection menu' })
    const picker = within(menu).getByRole('button', { name: 'Gemini model' })
    expect(picker.compareDocumentPosition(within(menu).getByRole('button', { name: 'Add to chat' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    await user.click(picker)
    await user.click(screen.getByRole('menuitemradio', { name: 'Pro' }))
    expect(onSelectModel).toHaveBeenCalledWith('pro')
    await user.click(within(menu).getByRole('button', { name: 'Add to chat' }))
    expect(onAddSelectionToChat).toHaveBeenCalledWith(expect.objectContaining({ text: 'Selected PDF text.' }))
  })

  it('gates the PDF selection menu to copy-permitted text selections inside the active reader', async () => {
    getPermissions.mockResolvedValueOnce(new Set([8, 4]))
    const { rerender } = render(
      <PdfViewerTab tab={tab('protected.pdf')} isActive isAiFeaturesEnabled onAddSelectionToChat={vi.fn()} />,
    )
    await screen.findByLabelText('PDF reader for protected.pdf')

    fireEvent.mouseUp(appendSelectionTarget())
    expect(screen.queryByRole('toolbar', { name: 'PDF selection menu' })).not.toBeInTheDocument()

    getPermissions.mockResolvedValueOnce(new Set([16]))
    rerender(<PdfViewerTab tab={tab('copy-only.pdf')} isActive isReadOnly isAiFeaturesEnabled onAddSelectionToChat={vi.fn()} />)
    await screen.findByLabelText('PDF reader for copy-only.pdf')
    fireEvent.mouseUp(appendSelectionTarget())
    expect(await screen.findByRole('toolbar', { name: 'PDF selection menu' })).toBeInTheDocument()

    document.getSelection()?.removeAllRanges()
    fireEvent(document, new Event('selectionchange'))
    expect(screen.queryByRole('toolbar', { name: 'PDF selection menu' })).not.toBeInTheDocument()

    const outside = document.createElement('span')
    outside.textContent = 'Outside PDF reader'
    document.body.append(outside)
    const range = document.createRange()
    range.selectNodeContents(outside)
    document.getSelection()?.addRange(range)
    fireEvent.mouseUp(outside)
    expect(screen.queryByRole('toolbar', { name: 'PDF selection menu' })).not.toBeInTheDocument()
    outside.remove()
  })

  it('tracks the PDF selection through scrolling and dismisses it on Escape or deactivation', async () => {
    const { rerender } = render(
      <PdfViewerTab tab={tab('stale-selection.pdf')} isActive isAiFeaturesEnabled onAddSelectionToChat={vi.fn()} />,
    )
    const reader = await screen.findByLabelText('PDF reader for stale-selection.pdf')
    const openMenu = async () => {
      fireEvent.mouseUp(appendSelectionTarget())
      await screen.findByRole('toolbar', { name: 'PDF selection menu' })
    }

    await openMenu()
    reader.getBoundingClientRect = () => new DOMRect(0, 50, 500, 400)
    const range = window.getSelection()!.getRangeAt(0)
    let top = 90
    Object.defineProperty(range, 'getBoundingClientRect', { value: () => new DOMRect(100, top, 180, 20) })
    fireEvent.scroll(reader)
    expect(screen.getByRole('toolbar', { name: 'PDF selection menu' })).toHaveStyle({ top: '82px' })
    top = 20
    fireEvent.scroll(reader)
    expect(screen.queryByRole('toolbar', { name: 'PDF selection menu' })).not.toBeInTheDocument()

    top = 120
    fireEvent.scroll(reader)
    expect(screen.getByRole('toolbar', { name: 'PDF selection menu' })).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('toolbar', { name: 'PDF selection menu' })).not.toBeInTheDocument()

    await openMenu()
    act(() => viewerInstances.at(-1)?.eventBus.dispatch('pagerendered', { pageNumber: 1 }))
    expect(screen.getByRole('toolbar', { name: 'PDF selection menu' })).toBeInTheDocument()

    act(() => viewerInstances.at(-1)?.eventBus.dispatch('updateviewarea', {
      location: { pageNumber: 1, left: 0, top: 0 },
    }))
    expect(screen.getByRole('toolbar', { name: 'PDF selection menu' })).toBeInTheDocument()

    rerender(<PdfViewerTab tab={tab('stale-selection.pdf')} isActive={false} isAiFeaturesEnabled onAddSelectionToChat={vi.fn()} />)
    expect(screen.queryByRole('toolbar', { name: 'PDF selection menu' })).not.toBeInTheDocument()

    rerender(<PdfViewerTab tab={tab('stale-selection.pdf')} isActive isAiFeaturesEnabled onAddSelectionToChat={vi.fn()} />)
    await waitFor(() => expect(screen.queryByText('Loading PDF…')).not.toBeInTheDocument())
    await openMenu()
    rerender(<PdfViewerTab tab={tab('stale-selection.pdf')} isActive isAiFeaturesEnabled={false} onAddSelectionToChat={vi.fn()} />)
    expect(screen.queryByRole('toolbar', { name: 'PDF selection menu' })).not.toBeInTheDocument()
  })

  it('keeps the complete saved Highlight text in the row tooltip', async () => {
    const completeText = `${'Complete Highlight text '.repeat(10)}for the shared tooltip.`
    const getTextContent = vi.fn()
    getAnnotationsByType.mockResolvedValueOnce([
      { id: 'long', annotationType: 9, pageIndex: 0, quadPoints: [20, 700, 80, 700, 20, 680, 80, 680] },
    ])
    getPage.mockImplementation(async () => ({
      getViewport: ({ scale }: { scale: number }) => ({ width: 600 * scale, height: 800 * scale }),
      getAnnotations: async () => [{ id: 'long', annotationType: 9, overlaidText: completeText }],
      getTextContent,
    }))
    const user = userEvent.setup()
    render(<PdfViewerTab tab={tab('highlight-tooltip.pdf')} isActive />)

    await user.click(await screen.findByRole('button', { name: 'Show PDF Highlight List' }))

    const list = await screen.findByRole('complementary', { name: 'PDF Highlight List' })
    expect(within(list).getByRole('button', { name: /Page 1/ })).toHaveAttribute('data-tooltip', completeText)
    expect(getTextContent).not.toHaveBeenCalled()
  })

  it('recovers saved Highlight context from page text when PDF.js omits Form-XObject overlaidText', async () => {
    const getTextContent = vi.fn(async () => ({
      items: [{
        str: 'Recovered Form XObject text',
        dir: 'ltr',
        transform: [18, 0, 0, 18, 72, 720],
        width: 244,
        height: 18,
        fontName: 'g_d0_f1',
        hasEOL: false,
      }, {
        str: 'Second recovered line',
        dir: 'ltr',
        transform: [18, 0, 0, 18, 72, 680],
        width: 190,
        height: 18,
        fontName: 'g_d0_f1',
        hasEOL: false,
      }],
      styles: {},
      lang: null,
    }))
    getAnnotationsByType.mockResolvedValueOnce([
      { id: 'form-highlight', annotationType: 9, pageIndex: 0, quadPoints: [70, 740, 330, 740, 70, 716, 330, 716] },
      { id: 'second-form-highlight', annotationType: 9, pageIndex: 0, quadPoints: [70, 700, 280, 700, 70, 676, 280, 676] },
    ])
    getPage.mockImplementation(async () => ({
      getViewport: ({ scale }: { scale: number }) => ({ width: 600 * scale, height: 800 * scale }),
      getAnnotations: async () => [{
        id: 'form-highlight',
        annotationType: 9,
        quadPoints: [70, 740, 330, 740, 70, 716, 330, 716],
        overlaidText: '',
      }, {
        id: 'second-form-highlight',
        annotationType: 9,
        quadPoints: [70, 700, 280, 700, 70, 676, 280, 676],
        overlaidText: '',
      }],
      getTextContent,
    }))
    const onSavedHighlightsChange = vi.fn()
    const user = userEvent.setup()
    render(
      <PdfViewerTab
        tab={tab('form-xobject-highlight.pdf')}
        isActive
        onSavedHighlightsChange={onSavedHighlightsChange}
      />,
    )

    await user.click(await screen.findByRole('button', { name: 'Show PDF Highlight List' }))

    expect(await screen.findByRole('checkbox', { name: 'Include Recovered Form XObject text as context' })).toBeEnabled()
    expect(screen.getByRole('checkbox', { name: 'Include Second recovered line as context' })).toBeEnabled()
    expect(getTextContent).toHaveBeenCalledOnce()
    expect(onSavedHighlightsChange).toHaveBeenLastCalledWith('form-xobject-highlight.pdf', [
      { id: 'form-highlight', pageNumber: 1, text: 'Recovered Form XObject text' },
      { id: 'second-form-highlight', pageNumber: 1, text: 'Second recovered line' },
    ])
  })

  it('keeps a saved Highlight textless when unsupported text geometry intersects its QuadPoints', async () => {
    getAnnotationsByType.mockResolvedValueOnce([
      { id: 'mixed-geometry', annotationType: 9, pageIndex: 0, quadPoints: [70, 740, 190, 740, 70, 716, 190, 716] },
    ])
    getPage.mockImplementation(async () => ({
      getViewport: ({ scale }: { scale: number }) => ({ width: 600 * scale, height: 800 * scale }),
      getAnnotations: async () => [{
        id: 'mixed-geometry',
        annotationType: 9,
        quadPoints: [70, 740, 190, 740, 70, 716, 190, 716],
        overlaidText: '',
      }],
      getTextContent: async () => ({
        items: [
          { str: 'Safe', transform: [18, 0, 0, 18, 72, 720], width: 40 },
          { str: 'Vertical', transform: [0, 18, -18, 0, 120, 720], width: 60 },
        ],
        styles: {},
        lang: null,
      }),
    }))
    const user = userEvent.setup()
    render(<PdfViewerTab tab={tab('mixed-highlight-geometry.pdf')} isActive />)

    await user.click(await screen.findByRole('button', { name: 'Show PDF Highlight List' }))

    expect(await screen.findByRole('checkbox', { name: 'Include Text unavailable as context' })).toBeDisabled()
    const row = screen.getByRole('button', { name: /Page 1/ })
    await user.click(row)
    expect(linkServiceInstances.at(-1)?.goToDestination).toHaveBeenCalledWith([0, { name: 'XYZ' }, 70, 740, null])
  })

  it('does not expose partial text when any saved Highlight QuadPoint row is unmatched', async () => {
    const quadPoints = [
      70, 740, 190, 740, 70, 716, 190, 716,
      70, 700, 190, 700, 70, 676, 190, 676,
    ]
    getAnnotationsByType.mockResolvedValueOnce([
      { id: 'partial-lines', annotationType: 9, pageIndex: 0, quadPoints },
    ])
    getPage.mockImplementation(async () => ({
      getViewport: ({ scale }: { scale: number }) => ({ width: 600 * scale, height: 800 * scale }),
      getAnnotations: async () => [{ id: 'partial-lines', annotationType: 9, quadPoints, overlaidText: '' }],
      getTextContent: async () => ({
        items: [{ str: 'Only first line', transform: [18, 0, 0, 18, 72, 720], width: 110 }],
        styles: {},
        lang: null,
      }),
    }))
    const user = userEvent.setup()
    render(<PdfViewerTab tab={tab('partial-highlight-lines.pdf')} isActive />)

    await user.click(await screen.findByRole('button', { name: 'Show PDF Highlight List' }))

    expect(await screen.findByRole('checkbox', { name: 'Include Text unavailable as context' })).toBeDisabled()
  })

  it('recovers text across narrow whitespace QuadPoints between matched words', async () => {
    const quadPoints = [
      70, 740, 100, 740, 70, 716, 100, 716,
      100, 740, 104, 740, 100, 716, 104, 716,
      104, 740, 140, 740, 104, 716, 140, 716,
    ]
    getAnnotationsByType.mockResolvedValueOnce([
      { id: 'whitespace-gap', annotationType: 9, pageIndex: 0, quadPoints },
    ])
    getPage.mockImplementation(async () => ({
      getViewport: ({ scale }: { scale: number }) => ({ width: 600 * scale, height: 800 * scale }),
      getAnnotations: async () => [{ id: 'whitespace-gap', annotationType: 9, quadPoints, overlaidText: '' }],
      getTextContent: async () => ({
        items: [
          { str: 'First', transform: [18, 0, 0, 18, 72, 720], width: 28 },
          { str: ' ', transform: [18, 0, 0, 18, 100, 720], width: 0.4 },
          { str: 'second', transform: [18, 0, 0, 18, 104, 720], width: 36 },
        ],
        styles: {},
        lang: null,
      }),
    }))
    const user = userEvent.setup()
    render(<PdfViewerTab tab={tab('whitespace-highlight-gap.pdf')} isActive />)

    await user.click(await screen.findByRole('button', { name: 'Show PDF Highlight List' }))

    expect(await screen.findByRole('checkbox', { name: 'Include First second as context' })).toBeEnabled()
  })

  it('defers an empty read-only Highlight lookup until the list opens', async () => {
    const user = userEvent.setup()
    render(<PdfViewerTab tab={tab('empty-highlights.pdf')} isActive isReadOnly />)
    await screen.findByLabelText('PDF reader for empty-highlights.pdf')

    expect(getAnnotationsByType).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Show PDF Highlight List' }))
    await waitFor(() => expect(getAnnotationsByType).toHaveBeenCalledOnce())
    expect(await screen.findByText('No saved Highlights in this PDF.')).toBeInTheDocument()
  })

  it('keeps clicks inside the Highlight list open and dismisses it when the PDF reader is clicked', async () => {
    const user = userEvent.setup()
    render(<PdfViewerTab tab={tab('dismiss-highlight-list.pdf')} isActive />)

    const reader = await screen.findByLabelText('PDF reader for dismiss-highlight-list.pdf')
    await user.click(screen.getByRole('button', { name: 'Show PDF Highlight List' }))
    const list = await screen.findByRole('complementary', { name: 'PDF Highlight List' })

    const bubbledWheel = vi.fn()
    document.addEventListener('wheel', bubbledWheel)
    fireEvent.wheel(list, { deltaY: 120 })
    document.removeEventListener('wheel', bubbledWheel)
    expect(bubbledWheel).not.toHaveBeenCalled()

    await user.click(list)
    expect(list).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Hide PDF Highlight List' })).toHaveAttribute('aria-expanded', 'true')

    await user.click(reader)

    expect(screen.queryByRole('complementary', { name: 'PDF Highlight List' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Show PDF Highlight List' })).toHaveAttribute('aria-expanded', 'false')
  })

  it('keeps the Highlight list open when chapter navigation opens', async () => {
    getOutline.mockResolvedValueOnce([
      { title: 'Introduction', dest: [0, { name: 'Fit' }], items: [] },
    ])
    const user = userEvent.setup()
    render(<PdfViewerTab tab={tab('parallel-navigation.pdf')} isActive />)

    await user.click(await screen.findByRole('button', { name: 'Show PDF Highlight List' }))
    await user.click(await screen.findByRole('button', { name: 'Show chapter navigation' }))

    expect(screen.getByRole('complementary', { name: 'PDF Highlight List' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Hide PDF Highlight List' })).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('navigation', { name: 'Chapter navigation' })).not.toHaveAttribute('hidden')
  })

  it('selects text-bearing saved Highlights as context without mutating the PDF', async () => {
    getAnnotationsByType.mockResolvedValueOnce([
      { id: 'eligible', annotationType: 9, pageIndex: 0 },
      { id: 'textless', annotationType: 9, pageIndex: 0 },
    ])
    getPage.mockImplementation(async () => ({
      getViewport: ({ scale }: { scale: number }) => ({ width: 600 * scale, height: 800 * scale }),
      getAnnotations: async () => [
        { id: 'eligible', annotationType: 9, overlaidText: 'Usable context' },
        { id: 'textless', annotationType: 9 },
      ],
    }))
    const onHighlightContextSelectionChange = vi.fn()
    const onPdfMutation = vi.fn()
    const user = userEvent.setup()
    render(
      <PdfViewerTab
        tab={tab('context.pdf')}
        isActive
        isReadOnly
        onPdfMutation={onPdfMutation}
        onHighlightContextSelectionChange={onHighlightContextSelectionChange}
      />,
    )
    await screen.findByLabelText('PDF reader for context.pdf')

    await user.click(await screen.findByRole('button', { name: 'Show PDF Highlight List' }))
    const eligible = await screen.findByRole('checkbox', { name: 'Include Usable context as context' })
    const textless = screen.getByRole('checkbox', { name: 'Include Text unavailable as context' })

    expect(eligible).not.toBeChecked()
    expect(textless).toBeDisabled()
    expect(textless).toHaveAccessibleDescription('Text unavailable for this saved Highlight.')
    await user.click(eligible)

    expect(onHighlightContextSelectionChange).toHaveBeenLastCalledWith('context.pdf', ['eligible'])
    expect(onPdfMutation).not.toHaveBeenCalled()
    expect(saveDocument).not.toHaveBeenCalled()
  })

  it('keeps complete selected Highlight text for an attachment without a truncation warning', async () => {
    const completeText = 'A'.repeat(30001)
    getAnnotationsByType.mockResolvedValueOnce([
      { id: 'large', annotationType: 9, pageIndex: 0 },
    ])
    getPage.mockImplementation(async () => ({
      getViewport: ({ scale }: { scale: number }) => ({ width: 600 * scale, height: 800 * scale }),
      getAnnotations: async () => [{ id: 'large', annotationType: 9, overlaidText: completeText }],
    }))
    const onSavedHighlightsChange = vi.fn()
    const user = userEvent.setup()
    render(
      <PdfViewerTab
        tab={tab('large-context.pdf')}
        isActive
        selectedHighlightIds={['large']}
        onSavedHighlightsChange={onSavedHighlightsChange}
      />,
    )

    await user.click(await screen.findByRole('button', { name: 'Show PDF Highlight List' }))

    expect(screen.queryByText(/Selected Highlight context will be truncated/)).not.toBeInTheDocument()
    expect(onSavedHighlightsChange).toHaveBeenLastCalledWith('large-context.pdf', [
      { id: 'large', pageNumber: 1, text: completeText },
    ])
  })

  it('selects all eligible Highlight context and exposes partial selection', async () => {
    getAnnotationsByType.mockResolvedValue([
      { id: 'first', annotationType: 9, pageIndex: 0 },
      { id: 'second', annotationType: 9, pageIndex: 0 },
      { id: 'textless', annotationType: 9, pageIndex: 0 },
    ])
    getPage.mockImplementation(async () => ({
      getViewport: ({ scale }: { scale: number }) => ({ width: 600 * scale, height: 800 * scale }),
      getAnnotations: async () => [
        { id: 'first', annotationType: 9, overlaidText: 'First context' },
        { id: 'second', annotationType: 9, overlaidText: 'Second context' },
        { id: 'textless', annotationType: 9 },
      ],
    }))
    const onHighlightContextSelectionChange = vi.fn()
    const user = userEvent.setup()
    const props = {
      tab: tab('aggregate-context.pdf'),
      isActive: true,
      selectedHighlightIds: ['first'],
      onHighlightContextSelectionChange,
    }
    const { rerender } = render(<PdfViewerTab {...props} />)
    await screen.findByLabelText('PDF reader for aggregate-context.pdf')
    await user.click(await screen.findByRole('button', { name: 'Show PDF Highlight List' }))

    const selectAll = await screen.findByRole('checkbox', { name: 'Select all Highlight context' })
    expect(selectAll).not.toBeChecked()
    expect(selectAll).toHaveProperty('indeterminate', true)
    await user.click(selectAll)
    expect(onHighlightContextSelectionChange).toHaveBeenLastCalledWith('aggregate-context.pdf', ['first', 'second'])

    rerender(<PdfViewerTab {...props} selectedHighlightIds={['first', 'second']} />)
    expect(selectAll).toBeChecked()
    expect(selectAll).toHaveProperty('indeterminate', false)
    await user.click(selectAll)
    expect(onHighlightContextSelectionChange).toHaveBeenLastCalledWith('aggregate-context.pdf', [])

    await user.click(screen.getByRole('button', { name: 'Hide PDF Highlight List' }))
    await user.click(screen.getByRole('button', { name: 'Show PDF Highlight List' }))
    expect(screen.getByRole('checkbox', { name: 'Include First context as context' })).toBeChecked()
  })

  it('delegates a named PDF outline destination directly to PDF.js', async () => {
    getOutline.mockResolvedValueOnce([
      { title: 'Introduction', dest: 'intro-destination', items: [] },
    ])
    const user = userEvent.setup()
    render(<PdfViewerTab tab={tab('outline.pdf')} isActive />)

    await user.click(await screen.findByRole('button', { name: 'Show chapter navigation' }))
    await user.click(screen.getByRole('button', { name: 'Introduction' }))

    expect(linkServiceInstances.at(-1)?.goToDestination).toHaveBeenCalledWith('intro-destination')
    expect(getDestinations).not.toHaveBeenCalled()
  })

  it('keeps every embedded outline depth and delegates explicit destinations unchanged', async () => {
    const destination = [2, { name: 'XYZ' }, 24, 780]
    getOutline.mockResolvedValueOnce([
      {
        title: 'Part one',
        dest: [0, { name: 'Fit' }],
        items: [{
          title: 'Section',
          dest: null,
          items: [{
            title: 'Deep destination',
            dest: destination,
            items: [{ title: 'Six levels', dest: null, items: [] }],
          }],
        }],
      },
    ])
    const user = userEvent.setup()
    render(<PdfViewerTab tab={tab('deep-outline.pdf')} isActive />)

    await user.click(await screen.findByRole('button', { name: 'Show chapter navigation' }))
    const navigation = screen.getByRole('navigation', { name: 'Chapter navigation' })
    const deepDestination = screen.getByRole('button', { name: 'Deep destination' })

    expect(screen.getByText('Six levels')).toHaveAttribute('aria-disabled', 'true')
    expect(deepDestination).toHaveAttribute('data-outline-depth', '3')
    expect(deepDestination.closest('li')).toHaveStyle({ '--chapter-navigation-level': '3' })
    await user.click(deepDestination)
    expect(linkServiceInstances.at(-1)?.goToDestination).toHaveBeenCalledWith(destination)
    expect(navigation).toBeInTheDocument()
  })

  it('does not expose PDF chapter navigation when the document has no embedded outline', async () => {
    render(<PdfViewerTab tab={tab('without-outline.pdf')} isActive />)

    await screen.findByLabelText('PDF reader for without-outline.pdf')
    await waitFor(() => expect(getOutline).toHaveBeenCalledOnce())
    expect(screen.queryByRole('button', { name: 'Show chapter navigation' })).not.toBeInTheDocument()
  })

  it('keeps the PDF.js document loaded when changing away from and back to its tab', async () => {
    const pdfTab = tab('retained-tab.pdf')
    const { rerender } = render(
      <PdfViewerTab tab={pdfTab} isActive />,
    )
    await screen.findByLabelText('PDF reader for retained-tab.pdf')
    await waitFor(() => expect(viewerInstances).toHaveLength(1))

    rerender(<PdfViewerTab tab={pdfTab} isActive={false} />)
    rerender(<PdfViewerTab tab={pdfTab} isActive />)

    expect(viewerInstances[0]?.cleanup).not.toHaveBeenCalled()
    expect(viewerInstances).toHaveLength(1)
    expect(pdfInstances).toHaveLength(1)
  })

  it('reads a persisted PDF revision only when requested without remounting the active renderer or resetting its tool and view state', async () => {
    const persistedTab = tab('persisted-highlights.pdf')
    const snapshotDestroy = vi.fn()
    const snapshotPdf = {
      getAnnotationsByType: vi.fn(async () => [
        { id: 'saved', annotationType: 9, pageIndex: 0, quadPoints: [20, 700, 80, 700, 20, 680, 80, 680] },
      ]),
      getPage: vi.fn(async () => ({
        getAnnotations: async () => [{ id: 'saved', annotationType: 9, overlaidText: 'Newly saved Highlight' }],
      })),
    }
    const onSavedHighlightsChange = vi.fn()
    const readPersistedPdf = vi.fn(async () => new File(['%PDF'], 'persisted-highlights.pdf', { type: 'application/pdf' }))
    const user = userEvent.setup()
    const { rerender } = render(
      <PdfViewerTab tab={persistedTab} isActive onSavedHighlightsChange={onSavedHighlightsChange} />,
    )
    await screen.findByLabelText('PDF reader for persisted-highlights.pdf')
    await user.click(screen.getByRole('button', { name: 'Draw' }))
    act(() => {
      const viewer = viewerInstances.at(-1)
      if (!viewer) throw new Error('Expected PDF viewer')
      viewer.currentPageNumber = 4
      viewer.currentScale = 1.7
      viewer.pagesRotation = 90
    })
    getDocument.mockReturnValueOnce({ promise: Promise.resolve(snapshotPdf), destroy: snapshotDestroy } as never)

    rerender(
      <PdfViewerTab
        tab={persistedTab}
        isActive
        persistedRevision={1}
        readPersistedPdf={readPersistedPdf}
        onSavedHighlightsChange={onSavedHighlightsChange}
      />,
    )

    await act(async () => { await new Promise((resolve) => window.setTimeout(resolve, 25)) })
    expect(getDocument).toHaveBeenCalledTimes(1)
    await screen.findByRole('button', { name: 'Show PDF Highlight List' })
    expect(snapshotPdf.getAnnotationsByType).not.toHaveBeenCalled()
    expect(snapshotPdf.getPage).not.toHaveBeenCalled()
    expect(readPersistedPdf).not.toHaveBeenCalled()
    expect(viewerInstances).toHaveLength(1)
    expect(viewerInstances.at(-1)?.currentPageNumber).toBe(4)
    expect(viewerInstances.at(-1)?.currentScale).toBe(1.7)
    expect(viewerInstances.at(-1)?.pagesRotation).toBe(90)
    expect(screen.getByRole('button', { name: 'Draw' })).toHaveAttribute('aria-pressed', 'true')
    await user.click(screen.getByRole('button', { name: 'Show PDF Highlight List' }))
    await waitFor(() => expect(getDocument).toHaveBeenCalledTimes(2))
    expect(readPersistedPdf).toHaveBeenCalledOnce()
    expect(snapshotPdf.getAnnotationsByType).toHaveBeenCalledOnce()
    await waitFor(() => expect(snapshotPdf.getPage).toHaveBeenCalledOnce())
    expect(onSavedHighlightsChange).toHaveBeenLastCalledWith('persisted-highlights.pdf', [
      { id: 'saved', pageNumber: 1, text: 'Newly saved Highlight' },
    ])
    expect(snapshotDestroy).toHaveBeenCalled()

    const nextSnapshotDestroy = vi.fn()
    const nextSnapshotPdf = {
      getAnnotationsByType: vi.fn(async () => []),
      getPage: vi.fn(),
    }
    getDocument.mockReturnValueOnce({ promise: Promise.resolve(nextSnapshotPdf), destroy: nextSnapshotDestroy } as never)

    rerender(
      <PdfViewerTab
        tab={persistedTab}
        isActive
        persistedRevision={2}
        readPersistedPdf={readPersistedPdf}
        onSavedHighlightsChange={onSavedHighlightsChange}
      />,
    )

    await waitFor(() => expect(getDocument).toHaveBeenCalledTimes(3))
    expect(screen.getByRole('button', { name: 'Hide PDF Highlight List' })).toHaveAttribute('aria-expanded', 'true')
    expect(readPersistedPdf).toHaveBeenCalledTimes(2)
    expect(nextSnapshotPdf.getAnnotationsByType).toHaveBeenCalledOnce()
    expect(nextSnapshotDestroy).toHaveBeenCalled()
  })

  it('does not read or refresh selected Highlight context while the persisted list stays closed', async () => {
    const persistedTab = tab('selected-snapshot-context.pdf')
    const snapshotDestroy = vi.fn()
    const snapshotPdf = {
      getAnnotationsByType: vi.fn(async () => [
        { id: 'unselected', annotationType: 9, pageIndex: 0 },
        { id: 'selected', annotationType: 9, pageIndex: 1 },
      ]),
      getPage: vi.fn(async (pageNumber: number) => ({
        getAnnotations: async () => [{
          id: pageNumber === 2 ? 'selected' : 'unselected',
          annotationType: 9,
          overlaidText: pageNumber === 2 ? 'Selected saved context' : 'Unselected saved context',
        }],
      })),
    }
    const onSavedHighlightsChange = vi.fn()
    const selectedHighlightIds = ['selected']
    const readPersistedPdf = vi.fn(async () => new File(['%PDF'], 'selected-snapshot-context.pdf', { type: 'application/pdf' }))
    const user = userEvent.setup()
    const { rerender } = render(
      <PdfViewerTab tab={persistedTab} isActive onSavedHighlightsChange={onSavedHighlightsChange} />,
    )
    await screen.findByLabelText('PDF reader for selected-snapshot-context.pdf')
    getDocument.mockReturnValueOnce({ promise: Promise.resolve(snapshotPdf), destroy: snapshotDestroy } as never)

    rerender(
      <PdfViewerTab
        tab={persistedTab}
        isActive
        persistedRevision={1}
        readPersistedPdf={readPersistedPdf}
        selectedHighlightIds={selectedHighlightIds}
        onSavedHighlightsChange={onSavedHighlightsChange}
      />,
    )

    await act(async () => { await new Promise((resolve) => window.setTimeout(resolve, 25)) })
    expect(getDocument).toHaveBeenCalledTimes(1)
    expect(snapshotPdf.getAnnotationsByType).not.toHaveBeenCalled()
    expect(snapshotPdf.getPage).not.toHaveBeenCalled()
    expect(readPersistedPdf).not.toHaveBeenCalled()
    expect(onSavedHighlightsChange).toHaveBeenLastCalledWith('selected-snapshot-context.pdf', [])
    expect(screen.getByRole('button', { name: 'Show PDF Highlight List' })).toHaveAttribute('aria-expanded', 'false')

    await user.click(screen.getByRole('button', { name: 'Show PDF Highlight List' }))
    await waitFor(() => expect(onSavedHighlightsChange).toHaveBeenLastCalledWith(
      'selected-snapshot-context.pdf',
      [
        { id: 'unselected', pageNumber: 1, text: 'Unselected saved context' },
        { id: 'selected', pageNumber: 2, text: 'Selected saved context' },
      ],
    ))
    expect(snapshotPdf.getPage).toHaveBeenCalledTimes(2)
    expect(readPersistedPdf).toHaveBeenCalledOnce()
    expect(snapshotDestroy).toHaveBeenCalled()
  })

  it('keeps URL-only outline nodes visible without external navigation', async () => {
    getOutline.mockResolvedValueOnce([
      { title: 'External reference', dest: null, url: 'https://example.test', items: [] },
    ])
    const user = userEvent.setup()
    render(<PdfViewerTab tab={tab('url-outline.pdf')} isActive />)

    await user.click(await screen.findByRole('button', { name: 'Show chapter navigation' }))

    expect(screen.getByText('External reference')).toHaveAttribute('aria-disabled', 'true')
    expect(screen.queryByRole('button', { name: 'External reference' })).not.toBeInTheDocument()
    expect(linkServiceInstances.at(-1)?.goToDestination).not.toHaveBeenCalled()
  })

  it('updates the active explicit outline item from PDF.js updateviewarea document data', async () => {
    getOutline.mockResolvedValueOnce([
      { title: 'Opening', dest: [0, { name: 'Fit' }], items: [] },
      { title: 'Middle', dest: [2, { name: 'XYZ' }, 0, 800], items: [] },
    ])
    const user = userEvent.setup()
    render(<PdfViewerTab tab={tab('active-outline.pdf')} isActive />)

    await user.click(await screen.findByRole('button', { name: 'Show chapter navigation' }))
    act(() => viewerInstances.at(-1)?.eventBus.dispatch('updateviewarea', {
      location: { pageNumber: 3, left: 0, top: 80 },
    }))

    await waitFor(() => expect(screen.getByRole('button', { name: 'Middle' })).toHaveAttribute('aria-current', 'location'))
    expect(screen.getByRole('button', { name: 'Opening' })).not.toHaveAttribute('aria-current')
  })

  it('dismisses the narrow chapter-navigation overlay with Escape', async () => {
    getOutline.mockResolvedValueOnce([
      { title: 'Introduction', dest: [0, { name: 'Fit' }], items: [] },
    ])
    const user = userEvent.setup()
    render(<PdfViewerTab tab={tab('narrow-outline.pdf')} isActive />)
    const reader = await screen.findByLabelText('PDF reader for narrow-outline.pdf')
    Object.defineProperty(reader, 'clientWidth', { configurable: true, value: 640 })
    fireEvent(window, new Event('resize'))

    const toggle = await screen.findByRole('button', { name: 'Show chapter navigation' })
    await user.click(toggle)
    expect(screen.getByTestId('pdf-chapter-navigation')).toHaveClass('is-narrow')
    expect(screen.getByRole('navigation', { name: 'Chapter navigation' })).not.toHaveAttribute('hidden')

    await user.keyboard('{Escape}')
    expect(document.querySelector('.pdf-chapter-navigation-list')).toHaveAttribute('hidden')
  })

  it('uses the reader-width breakpoint for the Highlight List layout', async () => {
    render(<PdfViewerTab tab={tab('responsive-highlight-list.pdf')} isActive />)
    const reader = await screen.findByLabelText('PDF reader for responsive-highlight-list.pdf')
    const highlightList = screen.getByRole('button', { name: 'Show PDF Highlight List' }).parentElement

    Object.defineProperty(reader, 'clientWidth', { configurable: true, value: 1000 })
    fireEvent(window, new Event('resize'))
    expect(highlightList).not.toHaveClass('is-narrow')

    Object.defineProperty(reader, 'clientWidth', { configurable: true, value: 640 })
    fireEvent(window, new Event('resize'))
    expect(highlightList).toHaveClass('is-narrow')
  })

  it('contains an invalid destination failure without disrupting reader controls', async () => {
    getOutline.mockResolvedValueOnce([
      { title: 'Broken destination', dest: [], items: [] },
    ])
    const user = userEvent.setup()
    render(<PdfViewerTab tab={tab('invalid-outline.pdf')} isActive />)
    await user.click(await screen.findByRole('button', { name: 'Show chapter navigation' }))
    linkServiceInstances.at(-1)?.goToDestination.mockRejectedValueOnce(new Error('Invalid destination'))

    await user.click(screen.getByRole('button', { name: 'Broken destination' }))

    expect(screen.getByLabelText('PDF page')).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Zoom in' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Zoom out' })).toHaveAttribute('data-tooltip', 'Zoom out')
    expect(screen.getByRole('button', { name: 'Zoom in' })).toHaveAttribute('data-tooltip', 'Zoom in')
  })

  it('exposes an icon-based Highlight tool and its collapsed color palette in the PDF header', async () => {
    render(<PdfViewerTab tab={tab('highlight.pdf')} isActive />)
    await screen.findByLabelText('PDF reader for highlight.pdf')

    expect(screen.getByRole('button', { name: 'Highlight' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Highlight' })).toHaveTextContent('')
    const colorMenuButton = screen.getByRole('button', { name: 'Choose highlight color' })
    expect(colorMenuButton).toHaveAttribute('aria-expanded', 'false')
    await userEvent.setup().click(colorMenuButton)
    expect(colorMenuButton).toHaveAttribute('aria-expanded', 'true')
    const palette = screen.getByRole('menu', { name: 'Highlight color' })
    expect(Array.from(palette.querySelectorAll('button')).map((button) => button.getAttribute('aria-label'))).toEqual([
      'Yellow highlight', 'Green highlight', 'Blue highlight', 'Pink highlight', 'Red highlight',
    ])
    expect(colorMenuButton.querySelector('path')).toHaveAttribute('d', 'M7.247 11.14 2.451 5.658C1.885 5.013 2.345 4 3.204 4h9.592a1 1 0 0 1 .753 1.659l-4.796 5.48a1 1 0 0 1-1.506 0z')
    expect(screen.queryByRole('toolbar', { name: 'PDF selection menu' })).not.toBeInTheDocument()
  })

  it('activates Draw in PDF.js Ink mode with the selected palette color and thickness', async () => {
    const user = userEvent.setup()
    render(<PdfViewerTab tab={tab('native-ink.pdf')} isActive />)
    await screen.findByLabelText('PDF reader for native-ink.pdf')

    await chooseInkColor(user, 'Blue')
    await user.click(screen.getByRole('button', { name: 'Choose ink color' }))
    expect(screen.getByLabelText('Ink thickness')).toHaveValue('5')
    fireEvent.change(screen.getByLabelText('Ink thickness'), { target: { value: '4' } })

    expect(screen.getByRole('button', { name: 'Draw' })).toHaveAttribute('aria-pressed', 'true')
    expect(viewerInstances.at(-1)?.annotationModes).toEqual([15])
    expect(updateParams).toHaveBeenCalledWith(21, '#80EBFF')
    expect(updateParams).toHaveBeenCalledWith(22, 4)
    expect(screen.queryByLabelText('Ink opacity')).not.toBeInTheDocument()
  })

  it.each([
    ['Yellow', '#FFFF98'], ['Green', '#53FFBC'], ['Blue', '#80EBFF'], ['Pink', '#FFCBE6'], ['Red', '#FF4F5F'],
  ])('uses the %s PDF Highlight Palette color for native Ink', async (name, color) => {
    const user = userEvent.setup()
    render(<PdfViewerTab tab={tab(`${name}-ink.pdf`)} isActive />)
    await screen.findByLabelText(`PDF reader for ${name}-ink.pdf`)

    await chooseInkColor(user, name)

    expect(updateParams).toHaveBeenCalledWith(21, color)
    expect(viewerInstances.at(-1)?.annotationModes).toEqual([15])
  })

  it('marks every completed Ink stroke dirty without serializing until Save PDF is clicked', async () => {
    const onPdfMutation = vi.fn()
    const user = userEvent.setup()
    render(<PdfViewerTab tab={tab('repeated-ink.pdf')} isActive onPdfMutation={onPdfMutation} />)
    await screen.findByLabelText('PDF reader for repeated-ink.pdf')
    await user.click(screen.getByRole('button', { name: 'Draw' }))

    mockUiManager.addCommands({})
    mockUiManager.addCommands({})

    expect(saveDocument).not.toHaveBeenCalled()
    expect(onPdfMutation).toHaveBeenCalledTimes(2)
    const serializeLatestPdf = onPdfMutation.mock.calls.at(-1)?.[0]
    await expect(serializeLatestPdf()).resolves.toEqual(new Uint8Array([37, 80, 68, 70]))
    expect(saveDocument).toHaveBeenCalledOnce()
    expect(viewerInstances.at(-1)?.annotationModes).toEqual([15])
    expect(screen.getByRole('button', { name: 'Draw' })).toHaveAttribute('aria-pressed', 'true')
  })

  it.each(['Highlight', 'Draw'] as const)('does not mark the PDF dirty when %s only hydrates existing annotations', async (toolName) => {
    const onPdfMutation = vi.fn()
    const user = userEvent.setup()
    simulateExistingAnnotationHydration = true
    render(<PdfViewerTab tab={tab(`hydrate-${toolName}.pdf`)} isActive onPdfMutation={onPdfMutation} />)
    await screen.findByLabelText(`PDF reader for hydrate-${toolName}.pdf`)
    const toolButton = screen.getByRole('button', { name: toolName })
    await waitFor(() => expect(toolButton).toBeEnabled())

    await user.click(toolButton)

    expect(onPdfMutation).not.toHaveBeenCalled()
    expect(pdfInstances.at(-1)?.annotationStorage.resetModified).toHaveBeenCalledOnce()

    mockUiManager.addCommands({})
    expect(onPdfMutation).toHaveBeenCalledOnce()
  })

  it('does not mark the PDF dirty when scrolling hydrates an existing Highlight on another page', async () => {
    const onPdfMutation = vi.fn()
    const user = userEvent.setup()
    simulateExistingAnnotationHydration = true
    render(<PdfViewerTab tab={tab('scroll-hydration.pdf')} isActive onPdfMutation={onPdfMutation} />)
    await screen.findByLabelText('PDF reader for scroll-hydration.pdf')
    const highlightButton = screen.getByRole('button', { name: 'Highlight' })
    await waitFor(() => expect(highlightButton).toBeEnabled())
    await user.click(highlightButton)
    const storage = pdfInstances.at(-1)?.annotationStorage
    if (!storage) throw new Error('Expected annotation storage')
    await waitFor(() => expect(storage.resetModified).toHaveBeenCalledOnce())
    onPdfMutation.mockClear()
    storage.resetModified.mockClear()

    storage.markModified('editor')

    await waitFor(() => expect(storage.resetModified).toHaveBeenCalledOnce())
    expect(onPdfMutation).not.toHaveBeenCalled()

    mockUiManager.addCommands({})
    expect(onPdfMutation).toHaveBeenCalledOnce()
  })

  it('reports an executed editor command and its undo once while retaining non-editor storage tracking', async () => {
    const onPdfMutation = vi.fn()
    const registeredCommand: { current?: { undo?: () => void } } = {}
    addCommands.mockImplementation((params: unknown) => {
      const command = params as { cmd?: () => void, undo?: () => void, mustExec?: boolean }
      registeredCommand.current = command
      if (command.mustExec) command.cmd?.()
    })
    render(<PdfViewerTab tab={tab('editor-command-lifecycle.pdf')} isActive onPdfMutation={onPdfMutation} />)
    await screen.findByLabelText('PDF reader for editor-command-lifecycle.pdf')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Highlight' })).toBeEnabled())
    const storage = pdfInstances.at(-1)?.annotationStorage
    if (!storage) throw new Error('Expected annotation storage')

    mockUiManager.addCommands({
      cmd: () => storage.markModified(),
      undo: () => storage.markModified(),
      mustExec: true,
    })

    expect(onPdfMutation).toHaveBeenCalledOnce()
    onPdfMutation.mockClear()
    storage.resetModified()
    registeredCommand.current?.undo?.()
    expect(onPdfMutation).toHaveBeenCalledOnce()

    await Promise.resolve()
    onPdfMutation.mockClear()
    storage.resetModified()
    storage.markModified()
    await waitFor(() => expect(onPdfMutation).toHaveBeenCalledOnce())
  })

  it('applies tool parameters after PDF.js completes a mode switch', async () => {
    const user = userEvent.setup()
    render(<PdfViewerTab tab={tab('deferred-tool-params.pdf')} isActive />)
    await screen.findByLabelText('PDF reader for deferred-tool-params.pdf')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Highlight' })).toBeEnabled())
    await user.click(screen.getByRole('button', { name: 'Highlight' }))
    updateParams.mockClear()
    deferAnnotationEditorModeChanges = true

    await chooseInkColor(user, 'Blue')

    expect(updateParams).not.toHaveBeenCalled()
    const viewer = viewerInstances.at(-1)
    if (!viewer) throw new Error('Expected PDF viewer')
    act(() => viewer.completeNextAnnotationEditorMode())
    expect(updateParams).toHaveBeenNthCalledWith(1, 21, '#80EBFF')
    expect(updateParams).toHaveBeenNthCalledWith(2, 22, 5)
  })

  it('keeps both split readers in Highlight mode with their own colors until Escape in the focused reader', async () => {
    const user = userEvent.setup()
    render(<>
      <PdfViewerTab tab={tab('left.pdf')} isActive />
      <PdfViewerTab tab={tab('right.pdf')} isActive />
    </>)
    const left = await screen.findByLabelText('PDF reader for left.pdf')
    const right = await screen.findByLabelText('PDF reader for right.pdf')
    const [leftTool, rightTool] = await screen.findAllByRole('button', { name: 'Highlight' })
    await user.click(leftTool)
    await user.click(screen.getAllByRole('button', { name: 'Choose highlight color' })[1])
    await user.click(screen.getByRole('menuitemradio', { name: 'Blue highlight' }))

    updateParams.mockClear()
    fireEvent.pointerDown(left)
    expect(updateParams).toHaveBeenLastCalledWith(31, '#FFFF98')
    fireEvent.pointerDown(right)
    expect(updateParams).toHaveBeenLastCalledWith(31, '#80EBFF')
    right.focus()
    await user.keyboard('{Escape}')
    expect(leftTool).toHaveAttribute('aria-pressed', 'true')
    expect(rightTool).toHaveAttribute('aria-pressed', 'false')
  })

  it('activates the selected Highlight palette color in PDF.js and retains the tool for repeated selections', async () => {
    const onPdfMutation = vi.fn()
    const user = userEvent.setup()
    render(<PdfViewerTab tab={tab('native-highlight.pdf')} isActive onPdfMutation={onPdfMutation} />)
    await screen.findByLabelText('PDF reader for native-highlight.pdf')
    await chooseHighlightColor(user, 'Blue')

    expect(updateParams).toHaveBeenCalledWith(31, '#80EBFF')
    await waitFor(() => expect(viewerInstances.at(-1)?.annotationModes).toEqual([9]))
    expect(screen.getByRole('button', { name: 'Highlight' })).toHaveAttribute('aria-pressed', 'true')
    await user.click(screen.getByRole('button', { name: 'Choose highlight color' }))
    expect(screen.getByRole('menuitemradio', { name: 'Blue highlight' })).toHaveAttribute('aria-checked', 'true')
    expect(highlightSelection).not.toHaveBeenCalled()

    mockUiManager.addCommands({})
    expect(saveDocument).not.toHaveBeenCalled()
    expect(onPdfMutation).toHaveBeenCalledOnce()
  })

  it.each([
    ['Yellow', '#FFFF98'], ['Green', '#53FFBC'], ['Blue', '#80EBFF'], ['Pink', '#FFCBE6'], ['Red', '#FF4F5F'],
  ])('uses the %s palette color for native Highlights', async (name, color) => {
    const user = userEvent.setup()
    render(<PdfViewerTab tab={tab(`${name}.pdf`)} isActive />)
    await screen.findByLabelText(`PDF reader for ${name}.pdf`)

    await chooseHighlightColor(user, name)

    expect(updateParams).toHaveBeenCalledWith(31, color)
    expect(viewerInstances.at(-1)?.annotationModes).toEqual([9])
  })

  it('marks every completed native Highlight dirty without leaving active mode', async () => {
    const onPdfMutation = vi.fn()
    const user = userEvent.setup()
    render(<PdfViewerTab tab={tab('repeated-highlight.pdf')} isActive onPdfMutation={onPdfMutation} />)
    await screen.findByLabelText('PDF reader for repeated-highlight.pdf')
    await chooseHighlightColor(user, 'Yellow')

    mockUiManager.addCommands({})
    mockUiManager.addCommands({})

    expect(saveDocument).not.toHaveBeenCalled()
    expect(onPdfMutation).toHaveBeenCalledTimes(2)
    expect(viewerInstances.at(-1)?.annotationModes).toEqual([9])
  })

  it('activates Highlight with Alt+Shift+H and exits with Escape or a tab switch', async () => {
    const highlightTab = tab('highlight-shortcuts.pdf')
    const { rerender } = render(<PdfViewerTab tab={highlightTab} isActive />)
    const reader = await screen.findByLabelText('PDF reader for highlight-shortcuts.pdf')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Highlight' })).toBeEnabled())
    reader.focus()

    const activate = new KeyboardEvent('keydown', { key: 'H', altKey: true, shiftKey: true, bubbles: true, cancelable: true })
    document.dispatchEvent(activate)
    expect(activate.defaultPrevented).toBe(true)
    expect(viewerInstances.at(-1)?.annotationModes).toEqual([9])
    await waitFor(() => expect(screen.getByRole('button', { name: 'Highlight' })).toHaveAttribute('aria-pressed', 'true'))

    const escape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
    document.dispatchEvent(escape)
    expect(escape.defaultPrevented).toBe(true)
    expect(viewerInstances.at(-1)?.annotationModes).toEqual([9, 0])
    await waitFor(() => expect(screen.getByRole('button', { name: 'Highlight' })).toHaveAttribute('aria-pressed', 'false'))

    fireEvent.keyDown(reader, { key: 'H', altKey: true, shiftKey: true })
    rerender(<PdfViewerTab tab={highlightTab} isActive={false} />)
    await waitFor(() => expect(viewerInstances.at(-1)?.annotationModes).toEqual([9, 0, 9, 0]))
  })

  it('activates Draw with Alt+Shift+D and exits it with Escape or a tab switch', async () => {
    const drawTab = tab('draw-shortcuts.pdf')
    const { rerender } = render(<PdfViewerTab tab={drawTab} isActive />)
    const reader = await screen.findByLabelText('PDF reader for draw-shortcuts.pdf')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Draw' })).toBeEnabled())
    reader.focus()

    const activate = new KeyboardEvent('keydown', { key: 'D', altKey: true, shiftKey: true, bubbles: true, cancelable: true })
    document.dispatchEvent(activate)
    expect(activate.defaultPrevented).toBe(true)
    expect(viewerInstances.at(-1)?.annotationModes).toEqual([15])
    await waitFor(() => expect(screen.getByRole('button', { name: 'Draw' })).toHaveAttribute('aria-pressed', 'true'))

    const escape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
    document.dispatchEvent(escape)
    expect(escape.defaultPrevented).toBe(true)
    expect(viewerInstances.at(-1)?.annotationModes).toEqual([15, 0])
    await waitFor(() => expect(screen.getByRole('button', { name: 'Draw' })).toHaveAttribute('aria-pressed', 'false'))

    fireEvent.keyDown(reader, { key: 'D', altKey: true, shiftKey: true })
    rerender(<PdfViewerTab tab={drawTab} isActive={false} />)
    await waitFor(() => expect(viewerInstances.at(-1)?.annotationModes).toEqual([15, 0, 15, 0]))
  })

  it('cancels a PDF.js editor-mode transition that completes after Escape', async () => {
    const user = userEvent.setup()
    render(<PdfViewerTab tab={tab('pending-escape.pdf')} isActive />)
    await screen.findByLabelText('PDF reader for pending-escape.pdf')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Highlight' })).toBeEnabled())
    const viewer = viewerInstances.at(-1)
    if (!viewer) throw new Error('Expected PDF viewer')
    deferAnnotationEditorModeChanges = true

    await user.click(screen.getByRole('button', { name: 'Highlight' }))
    expect(screen.getByRole('button', { name: 'Highlight' })).toHaveAttribute('aria-pressed', 'false')
    await user.keyboard('{Escape}')

    act(() => viewer.completeNextAnnotationEditorMode())
    expect(viewer.annotationModes).toEqual([9, 0])
    act(() => viewer.completeNextAnnotationEditorMode())
    await waitFor(() => expect(screen.getByRole('button', { name: 'Highlight' })).toHaveAttribute('aria-pressed', 'false'))
  })

  it('exits active annotation tools when PDF.js owns focus and consumes Escape', async () => {
    const user = userEvent.setup()
    render(<PdfViewerTab tab={tab('editor-focus-escape.pdf')} isActive />)
    const reader = await screen.findByLabelText('PDF reader for editor-focus-escape.pdf')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Highlight' })).toBeEnabled())

    const pdfEditor = document.createElement('div')
    pdfEditor.className = 'annotationEditor'
    pdfEditor.tabIndex = -1
    reader.querySelector('.pdfViewer')?.append(pdfEditor)

    await user.click(screen.getByRole('button', { name: 'Highlight' }))
    pdfEditor.focus()
    pdfEditor.addEventListener('keydown', (event) => event.stopPropagation())
    const highlightEscape = fireEvent.keyDown(pdfEditor, { key: 'Escape', cancelable: true })

    expect(highlightEscape).toBe(false)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Highlight' })).toHaveAttribute('aria-pressed', 'false'))

    await user.click(screen.getByRole('button', { name: 'Draw' }))
    pdfEditor.focus()
    const drawEscape = fireEvent.keyDown(pdfEditor, { key: 'Escape', cancelable: true })

    expect(drawEscape).toBe(false)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Draw' })).toHaveAttribute('aria-pressed', 'false'))
  })

  it('does not claim Highlight or Draw shortcuts from editable annotation content or Find', async () => {
    const user = userEvent.setup()
    render(<PdfViewerTab tab={tab('highlight-shortcut-guards.pdf')} isActive />)
    const reader = await screen.findByLabelText('PDF reader for highlight-shortcut-guards.pdf')
    const annotationEditor = document.createElement('div')
    annotationEditor.className = 'annotationEditor'
    annotationEditor.contentEditable = 'true'
    reader.append(annotationEditor)

    const editorShortcut = new KeyboardEvent('keydown', { key: 'H', altKey: true, shiftKey: true, bubbles: true, cancelable: true })
    annotationEditor.dispatchEvent(editorShortcut)
    expect(editorShortcut.defaultPrevented).toBe(false)
    expect(viewerInstances.at(-1)?.annotationModes).toEqual([])

    const editorDrawShortcut = new KeyboardEvent('keydown', { key: 'D', altKey: true, shiftKey: true, bubbles: true, cancelable: true })
    annotationEditor.dispatchEvent(editorDrawShortcut)
    expect(editorDrawShortcut.defaultPrevented).toBe(false)
    expect(viewerInstances.at(-1)?.annotationModes).toEqual([])

    await user.click(screen.getByRole('button', { name: 'Find in PDF' }))
    const find = screen.getByRole('searchbox', { name: 'Find in PDF' })
    const findShortcut = new KeyboardEvent('keydown', { key: 'H', altKey: true, shiftKey: true, bubbles: true, cancelable: true })
    find.dispatchEvent(findShortcut)
    expect(findShortcut.defaultPrevented).toBe(false)
    expect(viewerInstances.at(-1)?.annotationModes).toEqual([])

    const findDrawShortcut = new KeyboardEvent('keydown', { key: 'D', altKey: true, shiftKey: true, bubbles: true, cancelable: true })
    find.dispatchEvent(findDrawShortcut)
    expect(findDrawShortcut.defaultPrevented).toBe(false)
    expect(viewerInstances.at(-1)?.annotationModes).toEqual([])
  })

  it('delegates paging and zooming to the standard PDF.js viewer', async () => {
    const user = userEvent.setup()
    render(<PdfViewerTab tab={tab('controls.pdf')} isActive />)
    await screen.findByLabelText('PDF reader for controls.pdf')
    const viewer = viewerInstances.at(-1)!

    await user.click(screen.getByRole('button', { name: 'Zoom in' }))
    expect(viewer.currentScale).toBeCloseTo(1.1)

    const pageInput = screen.getByLabelText('PDF page')
    await user.clear(pageInput)
    await user.type(pageInput, '2{Enter}')
    expect(viewer.currentPageNumber).toBe(2)
  })

  it('selects the page number on focus and applies or restores it on blur', async () => {
    const user = userEvent.setup()
    render(<PdfViewerTab tab={tab('page-input.pdf')} isActive />)
    await screen.findByLabelText('PDF reader for page-input.pdf')
    const viewer = viewerInstances.at(-1)!
    const pageInput = screen.getByLabelText('PDF page') as HTMLInputElement
    const select = vi.spyOn(pageInput, 'select')

    await user.click(pageInput)
    expect(select).toHaveBeenCalledOnce()
    await user.clear(pageInput)
    await user.type(pageInput, '2')
    await user.tab()
    expect(viewer.currentPageNumber).toBe(2)

    await user.click(pageInput)
    await user.clear(pageInput)
    await user.type(pageInput, '999')
    await user.tab()
    expect(viewer.currentPageNumber).toBe(2)
    expect(pageInput).toHaveValue(2)
  })

  it('enables PDF.js permission enforcement in the reader', async () => {
    render(<PdfViewerTab tab={tab('permissions-enabled.pdf')} isActive />)

    await screen.findByLabelText('PDF reader for permissions-enabled.pdf')

    expect(viewerInstances.at(-1)?.permissionsEnabled).toBe(true)
  })

  it('keeps annotation and saving available when the PDF grants the required permissions', async () => {
    getPermissions.mockResolvedValueOnce([8, 4])
    render(<PdfViewerTab tab={tab('annotation-allowed.pdf', true)} isActive />)
    await screen.findByLabelText('PDF reader for annotation-allowed.pdf')
    await waitFor(() => expect(getPermissions).toHaveBeenCalled())
    const text = appendSelectionTarget()

    fireEvent.mouseUp(text)

    expect(await screen.findByRole('button', { name: 'Highlight' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Draw' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Text' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Save PDF' })).toBeEnabled()
    expect(screen.queryByRole('button', { name: 'Print PDF' })).not.toBeInTheDocument()
  })

  it('keeps forbidden annotation controls disabled and explains the restrictions', async () => {
    getPermissions.mockResolvedValueOnce([])
    render(<PdfViewerTab tab={tab('annotation-forbidden.pdf', true)} isActive />)
    await screen.findByLabelText('PDF reader for annotation-forbidden.pdf')
    await waitFor(() => expect(getPermissions).toHaveBeenCalled())
    const text = appendSelectionTarget()

    fireEvent.mouseUp(text)

    expect(await screen.findByRole('button', { name: 'Highlight' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Draw' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Text' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Save PDF' })).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Print PDF' })).not.toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('does not permit content modifications')
    expect(screen.getByRole('status')).toHaveTextContent('does not permit printing')
  })

  it('keeps the workspace read-only gate authoritative even when PDF permissions allow modification', async () => {
    getPermissions.mockResolvedValueOnce([8, 4])
    render(<PdfViewerTab tab={tab('sample-workspace.pdf', true)} isActive isReadOnly />)
    await screen.findByLabelText('PDF reader for sample-workspace.pdf')
    await waitFor(() => expect(getPermissions).toHaveBeenCalled())
    const text = appendSelectionTarget()

    fireEvent.mouseUp(text)

    expect(await screen.findByRole('button', { name: 'Highlight' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Draw' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Text' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Save PDF' })).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Print PDF' })).not.toBeInTheDocument()
  })

  it('toggles Find from the reader header, clears its transient query, and restores reader focus when closed', async () => {
    const user = userEvent.setup()
    render(<PdfViewerTab tab={tab('find.pdf')} isActive />)
    const reader = await screen.findByLabelText('PDF reader for find.pdf')

    const findButton = screen.getByRole('button', { name: 'Find in PDF' })
    await user.click(findButton)
    const search = screen.getByRole('searchbox', { name: 'Find in PDF' })
    expect(search).toHaveFocus()
    expect(findButton).toHaveAttribute('aria-pressed', 'true')
    await user.type(search, 'temporary query')

    await user.click(findButton)
    expect(screen.queryByRole('searchbox', { name: 'Find in PDF' })).not.toBeInTheDocument()
    expect(findButton).toHaveAttribute('aria-pressed', 'false')
    expect(reader).toHaveFocus()

    await user.click(findButton)
    expect(screen.getByRole('searchbox', { name: 'Find in PDF' })).toHaveValue('')
  })

  it('sends Find queries and next/previous navigation through its tab-local PDF.js EventBus', async () => {
    const user = userEvent.setup()
    render(<PdfViewerTab tab={tab('find-results.pdf')} isActive />)
    await screen.findByLabelText('PDF reader for find-results.pdf')
    const eventBus = viewerInstances.at(-1)!.eventBus

    await user.click(screen.getByRole('button', { name: 'Find in PDF' }))
    await user.type(screen.getByRole('searchbox', { name: 'Find in PDF' }), 'fixture')
    expect(eventBus.dispatch).toHaveBeenLastCalledWith('find', expect.objectContaining({ query: 'fixture', type: '', highlightAll: true }))

    eventBus.dispatch('updatefindmatchescount', { matchesCount: { current: 2, total: 3 } })
    expect(await screen.findByText('2 of 3')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Next result' }))
    expect(eventBus.dispatch).toHaveBeenLastCalledWith('find', expect.objectContaining({ query: 'fixture', type: 'again', highlightAll: true, findPrevious: false }))
    await user.click(screen.getByRole('button', { name: 'Previous result' }))
    expect(eventBus.dispatch).toHaveBeenLastCalledWith('find', expect.objectContaining({ query: 'fixture', type: 'again', highlightAll: true, findPrevious: true }))

    await user.click(screen.getByRole('button', { name: 'Find in PDF' }))
    eventBus.dispatch('updatefindmatchescount', { matchesCount: { current: 13, total: 73 } })
    await user.click(screen.getByRole('button', { name: 'Find in PDF' }))
    expect(screen.getByRole('searchbox', { name: 'Find in PDF' })).toHaveValue('')
    expect(screen.queryByText('13 of 73')).not.toBeInTheDocument()
  })

  it('confines PDF.js selected-match scrolling to the reader instead of moving the app shell', async () => {
    const nativeScrollIntoView = vi.mocked(HTMLElement.prototype.scrollIntoView)
    nativeScrollIntoView.mockClear()
    render(<PdfViewerTab tab={tab('find-scroll.pdf')} isActive />)
    await screen.findByLabelText('PDF reader for find-scroll.pdf')
    const match = document.createElement('span')

    findControllerInstances.at(-1)?.scrollMatchIntoView({ element: match })

    expect(nativeScrollIntoView).toHaveBeenCalledWith({ block: 'nearest', inline: 'nearest' })
  })

  it('owns Find keyboard shortcuts only while its active reader has focus and disposes the controller with a replaced tab', async () => {
    const { rerender } = render(<PdfViewerTab tab={tab('keyboard-find.pdf')} isActive />)
    const reader = await screen.findByLabelText('PDF reader for keyboard-find.pdf')
    reader.focus()
    const find = new KeyboardEvent('keydown', { key: 'f', ctrlKey: true, bubbles: true, cancelable: true })
    document.dispatchEvent(find)
    expect(find.defaultPrevented).toBe(true)
    const search = await screen.findByRole('searchbox', { name: 'Find in PDF' }) as HTMLInputElement
    expect(search).toHaveFocus()

    await userEvent.setup().type(search, 'fixture')
    search.setSelectionRange(2, 2)
    reader.focus()
    const repeatFind = new KeyboardEvent('keydown', { key: 'f', ctrlKey: true, bubbles: true, cancelable: true })
    document.dispatchEvent(repeatFind)
    expect(repeatFind.defaultPrevented).toBe(true)
    expect(search).toHaveFocus()
    expect(search.selectionStart).toBe(0)
    expect(search.selectionEnd).toBe('fixture'.length)

    const eventBus = viewerInstances.at(-1)!.eventBus
    const next = new KeyboardEvent('keydown', { key: 'g', ctrlKey: true, bubbles: true, cancelable: true })
    document.dispatchEvent(next)
    expect(next.defaultPrevented).toBe(true)
    expect(eventBus.dispatch).toHaveBeenLastCalledWith('find', expect.objectContaining({ type: 'again', findPrevious: false }))

    rerender(<PdfViewerTab tab={tab('replacement-find.pdf')} isActive />)
    await screen.findByLabelText('PDF reader for replacement-find.pdf')
    expect(findControllerInstances).toHaveLength(2)
    expect(findControllerInstances[0].setDocument).toHaveBeenLastCalledWith(null)
  })

  it('rotates the active PDF viewer clockwise without creating a PDF mutation', async () => {
    const onPdfMutation = vi.fn()
    const onSaveTab = vi.fn()
    const user = userEvent.setup()
    render(<PdfViewerTab tab={tab('rotated.pdf')} isActive onPdfMutation={onPdfMutation} onSaveTab={onSaveTab} />)
    const reader = await screen.findByLabelText('PDF reader for rotated.pdf')
    const viewer = viewerInstances.at(-1)!

    await user.click(screen.getByRole('button', { name: 'Rotate clockwise' }))
    expect(viewer.pagesRotation).toBe(90)
    expect(screen.queryByRole('button', { name: 'Rotate counter-clockwise' })).not.toBeInTheDocument()
    expect(reader).toHaveFocus()

    fireEvent.keyDown(reader, { key: 'r' })
    fireEvent.keyDown(reader, { key: 'r' })
    expect(viewer.pagesRotation).toBe(270)

    fireEvent.keyDown(reader, { key: 'R', shiftKey: true })
    expect(viewer.pagesRotation).toBe(270)
    expect(viewer.rotationWrites).toEqual([90, 180, 270])
    expect(saveDocument).not.toHaveBeenCalled()
    expect(onPdfMutation).not.toHaveBeenCalled()
    expect(onSaveTab).not.toHaveBeenCalled()
  })

  it('leaves rotation shortcuts to editable PDF reader controls', async () => {
    render(<PdfViewerTab tab={tab('rotation-shortcut-guards.pdf')} isActive />)
    const reader = await screen.findByLabelText('PDF reader for rotation-shortcut-guards.pdf')
    const viewer = viewerInstances.at(-1)!
    const annotationEditor = document.createElement('div')
    annotationEditor.className = 'annotationEditor'
    annotationEditor.contentEditable = 'true'
    reader.append(annotationEditor)

    const pageInput = screen.getByLabelText('PDF page')
    fireEvent.keyDown(pageInput, { key: 'r' })
    fireEvent.keyDown(annotationEditor, { key: 'r' })

    expect(viewer.rotationWrites).toEqual([])
  })

  it('keeps rotation transient when a PDF viewer is replaced', async () => {
    const { rerender } = render(<PdfViewerTab tab={tab('rotation-original.pdf')} isActive />)
    await screen.findByLabelText('PDF reader for rotation-original.pdf')
    const originalViewer = viewerInstances.at(-1)!
    await userEvent.setup().click(screen.getByRole('button', { name: 'Rotate clockwise' }))
    expect(originalViewer.pagesRotation).toBe(90)

    rerender(<PdfViewerTab tab={tab('rotation-reopened.pdf')} isActive />)
    await screen.findByLabelText('PDF reader for rotation-reopened.pdf')
    expect(viewerInstances.at(-1)?.pagesRotation).toBe(0)
  })

  it('delegates the initial page-width fit to PDFViewer', async () => {
    render(<PdfViewerTab tab={tab('initial-fit.pdf')} isActive />)
    const reader = screen.getByLabelText('PDF reader for initial-fit.pdf')
    Object.defineProperty(reader, 'clientWidth', { configurable: true, value: 800 })

    await waitFor(() => expect(viewerInstances.at(-1)?.scaleValueWrites).toEqual(['page-width']))

    const viewer = viewerInstances.at(-1)!
    expect(viewer.currentScaleValue).toBe('page-width')
    expect(viewer.update).not.toHaveBeenCalled()
    expect(getPage).not.toHaveBeenCalled()
  })

  it('does not refresh or refit PDF.js when an ancestor rerenders after a panel layout change', async () => {
    const user = userEvent.setup()
    const pdfTab = tab('resize-fit.pdf')
    let readerWidth = 800
    const { rerender } = render(<PdfViewerTab tab={pdfTab} isActive isReadOnly={false} />)
    const reader = screen.getByLabelText('PDF reader for resize-fit.pdf')
    Object.defineProperty(reader, 'clientWidth', { configurable: true, get: () => readerWidth })
    await waitFor(() => expect(viewerInstances.at(-1)?.scaleValueWrites).toEqual(['page-width']))

    const viewer = viewerInstances.at(-1)!
    viewer.scaleValueWrites.length = 0
    viewer.update.mockClear()
    readerWidth = 1000
    rerender(<PdfViewerTab tab={pdfTab} isActive isReadOnly={false} />)
    fireEvent(window, new Event('resize'))
    await act(async () => {})
    expect(viewer.scaleValueWrites).toHaveLength(0)
    expect(viewer.update).not.toHaveBeenCalled()
    expect(getDocument).toHaveBeenCalledOnce()

    await user.click(screen.getByRole('button', { name: 'Zoom in' }))
    viewer.scaleValueWrites.length = 0
    viewer.update.mockClear()
    readerWidth = 600
    rerender(<PdfViewerTab tab={pdfTab} isActive isReadOnly={false} />)
    await act(async () => {})

    expect(viewer.scaleValueWrites).toHaveLength(0)
    expect(viewer.update).not.toHaveBeenCalled()
    expect(viewer.currentScale).toBeCloseTo(1.1)
    expect(getDocument).toHaveBeenCalledOnce()
  })

  it('does not refit or reload when an ancestor rerenders during PDF initialization', async () => {
    let resolvePermissions: ((permissions: null) => void) | undefined
    getPermissions.mockImplementationOnce(() => new Promise((resolve) => {
      resolvePermissions = resolve
    }))
    const pdfTab = tab('loading-panel-resize.pdf')
    let readerWidth = 800
    const { rerender } = render(<PdfViewerTab tab={pdfTab} isActive isReadOnly={false} />)
    const reader = screen.getByLabelText('PDF reader for loading-panel-resize.pdf')
    Object.defineProperty(reader, 'clientWidth', { configurable: true, get: () => readerWidth })
    await waitFor(() => expect(viewerInstances.at(-1)?.scaleValueWrites).toEqual(['page-width']))

    readerWidth = 0
    rerender(<PdfViewerTab tab={pdfTab} isActive isReadOnly={false} />)
    readerWidth = 1000
    rerender(<PdfViewerTab tab={pdfTab} isActive isReadOnly={false} />)
    await act(async () => {})

    const viewer = viewerInstances.at(-1)!
    expect(viewer.scaleValueWrites).toEqual(['page-width'])
    expect(getDocument).toHaveBeenCalledOnce()

    await act(async () => resolvePermissions?.(null))
    await waitFor(() => expect(screen.queryByText('Loading PDF…')).not.toBeInTheDocument())
    expect(viewer.scaleValueWrites).toEqual(['page-width'])
    expect(viewer.update).not.toHaveBeenCalled()
    expect(getDocument).toHaveBeenCalledOnce()
  })

  it('aborts the PDFViewer lifecycle when the document source is replaced', async () => {
    const { rerender } = render(<PdfViewerTab tab={tab('abort-original.pdf')} isActive />)
    await waitFor(() => expect(viewerInstances).toHaveLength(1))
    const originalSignal = viewerInstances[0].abortSignal
    expect(originalSignal?.aborted).toBe(false)

    rerender(<PdfViewerTab tab={tab('abort-replacement.pdf')} isActive />)

    await waitFor(() => expect(viewerInstances).toHaveLength(2))
    expect(originalSignal?.aborted).toBe(true)
    expect(viewerInstances[1].abortSignal?.aborted).toBe(false)
  })

  it('delegates Ctrl+wheel bursts to PDF.js pointer-anchored updateScale without a CSS preview', async () => {
    render(<PdfViewerTab tab={tab('pinch.pdf')} isActive />)
    const reader = screen.getByLabelText('PDF reader for pinch.pdf')
    Object.defineProperty(reader, 'clientWidth', { configurable: true, value: 800 })
    await waitFor(() => expect(viewerInstances).toHaveLength(1))

    const viewer = viewerInstances.at(-1)!
    viewer.scaleWrites.length = 0
    fireEvent.wheel(reader, { ctrlKey: true, deltaY: -100, clientX: 210, clientY: 320 })
    fireEvent.wheel(reader, { ctrlKey: true, deltaY: -100, clientX: 210, clientY: 320, deltaMode: WheelEvent.DOM_DELTA_PIXEL })

    expect(viewer.scaleUpdates).toEqual([
      { drawingDelay: 150, scaleFactor: Math.exp(0.25), origin: [210, 320] },
      { drawingDelay: 150, scaleFactor: Math.exp(0.25), origin: [210, 320] },
    ])
    expect(viewer.currentScale).toBeCloseTo(Math.exp(0.5))
    expect(reader.querySelector('.pdfViewer')).not.toHaveClass('is-pinch-zoom-preview')
  })

  it('does not expose a stale text selection until PDF.js has rendered the scaled surface', async () => {
    render(<PdfViewerTab tab={tab('selection-after-zoom.pdf')} isActive />)
    const reader = await screen.findByLabelText('PDF reader for selection-after-zoom.pdf')
    const text = appendSelectionTarget()
    fireEvent.mouseUp(text)
    expect(await screen.findByRole('button', { name: 'Highlight' })).toBeInTheDocument()

    fireEvent.wheel(reader, { ctrlKey: true, deltaY: -100, clientX: 210, clientY: 320 })
    expect(screen.queryByRole('toolbar', { name: 'PDF selection menu' })).not.toBeInTheDocument()

    fireEvent.mouseUp(text)
    expect(screen.queryByRole('toolbar', { name: 'PDF selection menu' })).not.toBeInTheDocument()

    viewerInstances.at(-1)?.eventBus.dispatch('pagerendered', { pageNumber: 1 })
    fireEvent.mouseUp(text)
    expect(screen.getByRole('button', { name: 'Highlight' })).toBeInTheDocument()
  })

  it('keeps PDF.js text-layer spacing independent from reader spacing', async () => {
    render(<PdfViewerTab tab={tab('text-spacing.pdf')} isActive />)
    const reader = await screen.findByLabelText('PDF reader for text-spacing.pdf')
    const viewer = reader.querySelector<HTMLElement>('.pdfViewer')!
    reader.style.letterSpacing = '0.25em'
    reader.style.wordSpacing = '0.5em'
    const text = appendSelectionTarget()
    const textLayer = text.parentElement!

    expect(getComputedStyle(textLayer).letterSpacing).toBe('normal')
    expect(getComputedStyle(textLayer).wordSpacing).toBe('normal')
    expect(viewer.style.getPropertyValue('--scale-factor')).toBe('')
    expect(viewer.style.getPropertyValue('--user-unit')).toBe('')
  })

  it('leaves ordinary wheel scrolling alone', async () => {
    render(<PdfViewerTab tab={tab('ordinary-scroll.pdf')} isActive />)
    const reader = screen.getByLabelText('PDF reader for ordinary-scroll.pdf')
    Object.defineProperty(reader, 'clientWidth', { configurable: true, value: 800 })
    await waitFor(() => expect(viewerInstances).toHaveLength(1))
    const viewer = viewerInstances.at(-1)!
    viewer.scaleWrites.length = 0
    const wheel = new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: -100 })

    reader.dispatchEvent(wheel)

    expect(wheel.defaultPrevented).toBe(false)
    expect(viewer.scaleWrites).toHaveLength(0)
    expect(reader.querySelector('.pdfViewer')).not.toHaveClass('is-pinch-zoom-preview')
  })

  it('commits active PDF.js editing before saving and blocks duplicate saves in progress', async () => {
    const onSaveTab = vi.fn()
    const user = userEvent.setup()
    const { rerender } = render(<PdfViewerTab tab={tab('manual-save.pdf')} isActive onSaveTab={onSaveTab} />)

    const saveButton = await screen.findByRole('button', { name: 'Save PDF' })
    expect(saveButton).toBeDisabled()
    rerender(<PdfViewerTab tab={tab('manual-save.pdf', true)} isActive onSaveTab={onSaveTab} />)
    await user.click(screen.getByRole('button', { name: 'Save PDF' }))
    expect(endCurrentEditing).toHaveBeenCalledOnce()
    expect(onSaveTab).toHaveBeenCalledWith('manual-save.pdf')
    expect(endCurrentEditing.mock.invocationCallOrder[0]).toBeLessThan(onSaveTab.mock.invocationCallOrder[0])

    rerender(<PdfViewerTab tab={tab('manual-save.pdf', true)} isActive onSaveTab={onSaveTab} isSaving />)
    expect(screen.getByRole('button', { name: 'Save PDF' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Save PDF' }))
    expect(onSaveTab).toHaveBeenCalledOnce()
  })

  it('toggles a tab-local reading guide without modifying or saving the PDF', async () => {
    const onPdfMutation = vi.fn()
    const onSaveTab = vi.fn()
    const pdfTab = tab('reading-guide.pdf')
    const user = userEvent.setup()
    const { rerender, container } = render(<PdfViewerTab tab={pdfTab} isActive onPdfMutation={onPdfMutation} onSaveTab={onSaveTab} />)
    const toggle = await screen.findByRole('button', { name: 'Reading Guide' })

    expect(toggle).toHaveAttribute('aria-pressed', 'false')
    expect(toggle).toHaveAttribute('data-tooltip', 'Reading Guide')
    expect(container.querySelector('.pdf-reading-guide')).not.toBeInTheDocument()

    await user.click(toggle)
    expect(toggle).toHaveAttribute('aria-pressed', 'true')
    expect(toggle).toHaveClass('is-active')
    expect(container.querySelector('.pdf-viewer-pages-shell > .pdf-reading-guide')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save PDF' })).toBeDisabled()
    expect(onPdfMutation).not.toHaveBeenCalled()
    expect(onSaveTab).not.toHaveBeenCalled()

    rerender(<PdfViewerTab tab={pdfTab} isActive={false} onPdfMutation={onPdfMutation} onSaveTab={onSaveTab} />)
    rerender(<PdfViewerTab tab={pdfTab} isActive onPdfMutation={onPdfMutation} onSaveTab={onSaveTab} />)
    expect(toggle).toHaveAttribute('aria-pressed', 'true')

    await user.click(toggle)
    expect(toggle).toHaveAttribute('aria-pressed', 'false')
    expect(container.querySelector('.pdf-reading-guide')).not.toBeInTheDocument()
  })

  it('offers configured Chat actions for a PDF text selection without changing the PDF', async () => {
    const onAddAction = vi.fn()
    const user = userEvent.setup()
    const onSendBubbleActionToChat = vi.fn()
    const action = { id: 'custom:12345678-1234-4234-8234-123456789abc', label: 'Discuss', prompt: 'Discuss this.', mode: 'send-to-chat' as const, contextScope: 'active-document' as const }
    render(<PdfViewerTab tab={tab('selection.pdf')} isActive isAiFeaturesEnabled
      chatBubbleActions={[action]} onSendBubbleActionToChat={onSendBubbleActionToChat} onAddSelectionToChat={vi.fn()} onAddAction={onAddAction} />)
    await screen.findByLabelText('PDF reader for selection.pdf')
    const text = 'Exact PDF passage.'
    fireEvent.mouseUp(appendSelectionTarget(text))
    const menu = await screen.findByRole('toolbar', { name: 'PDF selection menu' })
    expect(within(menu).getByRole('button', { name: 'Discuss' })).toBeVisible()
    const chat = within(menu).getByRole('button', { name: 'Add to chat' })
    const addAction = within(menu).getByRole('button', { name: 'Add action' })
    expect(chat.nextElementSibling).toBe(addAction)
    expect(menu.lastElementChild).toBe(addAction)
    expect(chat).toHaveAttribute('data-tooltip', 'Add to chat')
    await user.click(addAction)
    expect(onAddAction).toHaveBeenCalledOnce()
    fireEvent.mouseUp(appendSelectionTarget(text))
    const reopened = await screen.findByRole('toolbar', { name: 'PDF selection menu' })
    await user.click(within(reopened).getByRole('button', { name: 'Discuss' }))
    expect(onSendBubbleActionToChat).toHaveBeenCalledWith(action.id, {
      documentId: 'selection.pdf', documentName: 'selection.pdf', text,
    })
    expect(saveDocument).not.toHaveBeenCalled()
  })

  it('routes the Text tool through native FreeText editing and the existing save lifecycle', async () => {
    const onPdfMutation = vi.fn()
    const onSaveTab = vi.fn(async () => onPdfMutation.mock.calls[0][0]())
    const user = userEvent.setup()
    const pdfTab = tab('native-text.pdf')
    const { container, rerender } = render(<PdfViewerTab tab={pdfTab} isActive onPdfMutation={onPdfMutation} onSaveTab={onSaveTab} />)
    await screen.findByLabelText('PDF reader for native-text.pdf')

    const text = await screen.findByRole('button', { name: 'Text' })
    await waitFor(() => expect(text).toBeEnabled())
    await user.click(text)
    expect(viewerInstances.at(-1)?.annotationModes).toEqual([3])
    expect(text).toHaveAttribute('aria-pressed', 'true')
    expect(saveDocument).not.toHaveBeenCalled()

    mockUiManager.addCommands({})
    expect(onPdfMutation).toHaveBeenCalledOnce()
    expect(saveDocument).not.toHaveBeenCalled()
    rerender(<PdfViewerTab tab={{ ...pdfTab, isDirty: true }} isActive onPdfMutation={onPdfMutation} onSaveTab={onSaveTab} />)
    await user.click(screen.getByRole('button', { name: 'Save PDF' }))
    expect(onSaveTab).toHaveBeenCalledWith(pdfTab.id)
    expect(saveDocument).toHaveBeenCalledOnce()

    await user.click(screen.getByRole('button', { name: 'Reading Guide' }))
    const guideText = within(container.querySelector<HTMLElement>('.pdf-reading-guide-tools')!).getByRole('button', { name: 'Text' })
    expect(guideText).toHaveAttribute('aria-pressed', 'true')
    await user.click(guideText)
    expect(viewerInstances.at(-1)?.annotationModes).toEqual([3, 0])

    const reader = screen.getByLabelText('PDF reader for native-text.pdf')
    reader.focus()
    fireEvent.keyDown(reader, { key: 'T', altKey: true, shiftKey: true })
    expect(viewerInstances.at(-1)?.annotationModes).toEqual([3, 0, 3])
    fireEvent.keyDown(reader, { key: 'Escape' })
    expect(viewerInstances.at(-1)?.annotationModes).toEqual([3, 0, 3, 0])

    await user.click(screen.getAllByRole('button', { name: 'Highlight' })[0])
    await user.click(text)
    expect(viewerInstances.at(-1)?.annotationModes).toEqual([3, 0, 3, 0, 9, 3])
    viewerInstances.at(-1)!.currentScale = 1.2
    expect(text).toHaveAttribute('aria-pressed', 'true')

    rerender(<PdfViewerTab tab={pdfTab} isActive isReadOnly onPdfMutation={onPdfMutation} onSaveTab={onSaveTab} />)
    expect(text).toBeDisabled()
    expect(guideText).toBeDisabled()
  })

  it('uses the toolbar annotation modes from the side of the visible reading guide', async () => {
    const onPdfMutation = vi.fn()
    const user = userEvent.setup()
    const pdfTab = tab('guide-annotation-tools.pdf')
    const { container, rerender } = render(<PdfViewerTab tab={pdfTab} isActive onPdfMutation={onPdfMutation} />)
    const reader = await screen.findByLabelText('PDF reader for guide-annotation-tools.pdf')
    Object.defineProperty(reader, 'getBoundingClientRect', { configurable: true, value: () => ({ left: 100, width: 800 }) })
    expect(container.querySelector('.pdf-reading-guide-tools')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Reading Guide' }))
    const tools = container.querySelector<HTMLElement>('.pdf-reading-guide-tools')!
    const highlight = within(tools).getByRole('button', { name: 'Highlight' })
    const draw = within(tools).getByRole('button', { name: 'Draw' })
    const text = within(tools).getByRole('button', { name: 'Text' })
    expect(tools.parentElement).toHaveClass('pdf-viewer-pages-shell')
    expect(tools).toHaveClass('is-left')
    expect(tools.querySelectorAll('button')).toHaveLength(3)
    expect(highlight).toHaveAttribute('data-tooltip', 'Highlight (Alt+Shift+H)')
    expect(draw).toHaveAttribute('data-tooltip', 'Draw (Alt+Shift+D)')
    expect(text).toHaveAttribute('data-tooltip', 'Text (Alt+Shift+T)')
    expect(highlight.querySelector('svg')?.outerHTML).toBe(screen.getAllByRole('button', { name: 'Highlight' })[0].querySelector('svg')?.outerHTML)
    expect(draw.querySelector('svg')?.outerHTML).toBe(screen.getAllByRole('button', { name: 'Draw' })[0].querySelector('svg')?.outerHTML)
    expect(text.querySelector('svg')?.outerHTML).toBe(screen.getAllByRole('button', { name: 'Text' })[0].querySelector('svg')?.outerHTML)
    await waitFor(() => expect(highlight).toBeEnabled())

    fireEvent.pointerMove(reader, { clientX: 650 })
    expect(tools).toHaveClass('is-right')
    fireEvent.pointerMove(reader, { clientX: 250 })
    expect(tools).toHaveClass('is-left')
    fireEvent.pointerMove(reader, { clientX: 650 })
    await user.click(highlight)
    expect(viewerInstances.at(-1)?.annotationModes).toEqual([9])
    expect(highlight).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getAllByRole('button', { name: 'Highlight' })[0]).toHaveAttribute('aria-pressed', 'true')

    await user.click(draw)
    expect(viewerInstances.at(-1)?.annotationModes).toEqual([9, 15])
    expect(draw).toHaveAttribute('aria-pressed', 'true')
    expect(highlight).toHaveAttribute('aria-pressed', 'false')
    await user.click(screen.getAllByRole('button', { name: 'Draw' })[0])
    expect(viewerInstances.at(-1)?.annotationModes).toEqual([9, 15, 0])
    expect(draw).toHaveAttribute('aria-pressed', 'false')
    expect(onPdfMutation).not.toHaveBeenCalled()

    rerender(<PdfViewerTab tab={pdfTab} isActive isReadOnly onPdfMutation={onPdfMutation} />)
    expect(highlight).toBeDisabled()
    expect(draw).toBeDisabled()
    expect(text).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Reading Guide' }))
    expect(container.querySelector('.pdf-reading-guide-tools')).not.toBeInTheDocument()
  })

  it('keeps the reader surface available for password failures', async () => {
    vi.mocked(loadPdfJs).mockResolvedValueOnce({
      getDocument: () => ({ promise: Promise.reject(Object.assign(new Error('Password required'), { name: 'PasswordException' })), destroy: vi.fn() }),
      AnnotationType: { HIGHLIGHT: 9 },
      AnnotationEditorType: { NONE: 0, HIGHLIGHT: 9 },
      AnnotationEditorParamsType: { HIGHLIGHT_COLOR: 31 },
      PermissionFlag: { MODIFY_CONTENTS: 8, PRINT: 4, PRINT_HIGH_QUALITY: 2048, COPY: 16 },
    } as never)
    render(<PdfViewerTab tab={tab('locked.pdf')} isActive />)

    expect(await screen.findByRole('alert')).toHaveTextContent('password-protected PDF is unsupported')
    expect(screen.getByLabelText('PDF reader for locked.pdf')).toBeInTheDocument()
  })

  it('keeps worker failures distinct from rendering failures', async () => {
    vi.mocked(loadPdfJs).mockResolvedValueOnce({
      getDocument: () => ({ promise: Promise.reject(new Error('Could not initialize PDF worker')), destroy: vi.fn() }),
      AnnotationType: { HIGHLIGHT: 9 },
      AnnotationEditorType: { NONE: 0, HIGHLIGHT: 9 },
      AnnotationEditorParamsType: { HIGHLIGHT_COLOR: 31 },
      PermissionFlag: { MODIFY_CONTENTS: 8, PRINT: 4, PRINT_HIGH_QUALITY: 2048, COPY: 16 },
    } as never)
    render(<PdfViewerTab tab={tab('worker-failure.pdf')} isActive />)

    expect(await screen.findByRole('alert')).toHaveTextContent('worker stage')
    expect(screen.getByLabelText('PDF reader for worker-failure.pdf')).toBeInTheDocument()
  })

  it('reports parsing failures without removing the reader tab', async () => {
    vi.mocked(loadPdfJs).mockResolvedValueOnce({
      getDocument: () => ({ promise: Promise.reject(new Error('Malformed PDF')), destroy: vi.fn() }),
      AnnotationType: { HIGHLIGHT: 9 },
      AnnotationEditorType: { NONE: 0, HIGHLIGHT: 9 },
      AnnotationEditorParamsType: { HIGHLIGHT_COLOR: 31 },
      PermissionFlag: { MODIFY_CONTENTS: 8, PRINT: 4, PRINT_HIGH_QUALITY: 2048, COPY: 16 },
    } as never)
    render(<PdfViewerTab tab={tab('broken.pdf')} isActive />)

    expect(await screen.findByRole('alert')).toHaveTextContent('loading or parsing stage')
    expect(screen.getByLabelText('PDF reader for broken.pdf')).toBeInTheDocument()
  })

  it('reports an asynchronous PDFViewer page-render failure after the document is available', async () => {
    render(<PdfViewerTab tab={tab('render-failure.pdf')} isActive />)

    expect(await screen.findByLabelText('PDF reader for render-failure.pdf')).toBeInTheDocument()
    viewerInstances.at(-1)?.eventBus.dispatch('pagerendered', {
      pageNumber: 1,
      error: new Error('The page canvas could not render'),
    })

    expect(await screen.findByRole('alert')).toHaveTextContent('rendering stage')
    expect(screen.getByLabelText('PDF reader for render-failure.pdf')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Zoom in' })).toBeEnabled()
  })

  it('ignores expected PDF.js render cancellation and removes stale feedback when the tab is replaced', async () => {
    const { rerender } = render(<PdfViewerTab tab={tab('cancelled.pdf')} isActive />)
    await screen.findByLabelText('PDF reader for cancelled.pdf')
    const cancelledViewer = viewerInstances.at(-1)!

    cancelledViewer.eventBus.dispatch('pagerendered', {
      pageNumber: 1,
      error: { name: 'RenderingCancelledException' },
    })
    await act(async () => {})
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()

    cancelledViewer.eventBus.dispatch('pagerendered', {
      pageNumber: 1,
      error: new Error('A previous page failed'),
    })
    expect(await screen.findByRole('alert')).toHaveTextContent('rendering stage')

    rerender(<PdfViewerTab tab={tab('replacement.pdf')} isActive />)
    await screen.findByLabelText('PDF reader for replacement.pdf')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()

    cancelledViewer.eventBus.dispatch('pagerendered', {
      pageNumber: 1,
      error: new Error('A disposed page failed'),
    })
    await act(async () => {})
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
