import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createLocalFormXObjectHighlightedPdfFixture,
  createLocalHighlightedPdfFixture,
  createLocalImageOnlyPdfFixture,
  createLocalMultiPagePdfFixture,
} from './pdf-fixtures'

describe('local multi-page PDF fixture', () => {
  let destroyDocument: (() => Promise<void>) | undefined
  let addedToHex = false
  let addedMapGetOrInsertComputed = false
  let addedMathSumPrecise = false

  afterEach(async () => {
    await destroyDocument?.()
    destroyDocument = undefined
    if (addedToHex) delete (Uint8Array.prototype as Uint8Array & { toHex?: unknown }).toHex
    addedToHex = false
    if (addedMapGetOrInsertComputed) delete (Map.prototype as Map<unknown, unknown> & { getOrInsertComputed?: unknown }).getOrInsertComputed
    addedMapGetOrInsertComputed = false
    if (addedMathSumPrecise) delete (Math as Math & { sumPrecise?: unknown }).sumPrecise
    addedMathSumPrecise = false
    vi.unstubAllGlobals()
  })

  it('parses locally with the installed PDF.js 6.3.289 document API', async () => {
    // jsdom does not provide DOMMatrix. PDF.js needs it while loading its
    // browser bundle, although parsing this text-only fixture does not use it.
    vi.stubGlobal('DOMMatrix', class DOMMatrix {})
    // PDF.js uses the modern browser Uint8Array#toHex API for
    // fingerprints. Node's jsdom runtime has not enabled it yet.
    if (!('toHex' in Uint8Array.prototype)) {
      addedToHex = true
      Object.defineProperty(Uint8Array.prototype, 'toHex', {
        configurable: true,
        value() {
          return Array.from(this as Uint8Array, (byte) => byte.toString(16).padStart(2, '0')).join('')
        },
      })
    }
    const { getDocument } = await import('pdfjs-dist')
    const loadingTask = getDocument({ data: createLocalMultiPagePdfFixture() })
    const documentProxy = await loadingTask.promise
    destroyDocument = () => loadingTask.destroy()

    expect(documentProxy.numPages).toBe(3)
    const firstPage = await documentProxy.getPage(1)
    const text = await firstPage.getTextContent()
    expect(text.items.some((item) => 'str' in item && item.str === 'First local PDF fixture page.')).toBe(true)
  })

  it('round-trips consecutive native Ink and FreeText saves without replacing the live document', async () => {
    vi.stubGlobal('DOMMatrix', class DOMMatrix {})
    if (!('toHex' in Uint8Array.prototype)) {
      addedToHex = true
      Object.defineProperty(Uint8Array.prototype, 'toHex', {
        configurable: true,
        value() {
          return Array.from(this as Uint8Array, (byte) => byte.toString(16).padStart(2, '0')).join('')
        },
      })
    }
    if (!('getOrInsertComputed' in Map.prototype)) {
      addedMapGetOrInsertComputed = true
      Object.defineProperty(Map.prototype, 'getOrInsertComputed', {
        configurable: true,
        value(key: unknown, compute: (key: unknown) => unknown) {
          if (this.has(key)) return this.get(key)
          const value = compute(key)
          this.set(key, value)
          return value
        },
      })
    }
    if (!('sumPrecise' in Math)) {
      addedMathSumPrecise = true
      Object.defineProperty(Math, 'sumPrecise', {
        configurable: true,
        value(values: Iterable<number>) {
          return Array.from(values).reduce((sum, value) => sum + value, 0)
        },
      })
    }
    const { AnnotationEditorType, getDocument } = await import('pdfjs-dist')
    const loadingTask = getDocument({ data: createLocalMultiPagePdfFixture() })
    const documentProxy = await loadingTask.promise

    documentProxy.annotationStorage.setValue('pdfjs_internal_editor_native-ink-fixture', {
      annotationType: AnnotationEditorType.INK,
      color: [128, 235, 255],
      opacity: 0.6,
      thickness: 4,
      paths: { lines: [], points: [[72, 720, 120, 700]] },
      rect: [68, 696, 124, 724],
      rotation: 0,
      pageIndex: 0,
    })
    const firstSerializedBytes = await documentProxy.saveDocument()
    documentProxy.annotationStorage.setValue('pdfjs_internal_editor_second-native-ink-fixture', {
      annotationType: AnnotationEditorType.INK,
      color: [255, 152, 152],
      opacity: 0.8,
      thickness: 3,
      paths: { lines: [], points: [[144, 640, 196, 620]] },
      rect: [140, 616, 200, 644],
      rotation: 0,
      pageIndex: 0,
    })
    documentProxy.annotationStorage.setValue('pdfjs_internal_editor_native-text-fixture', {
      annotationType: AnnotationEditorType.FREETEXT,
      color: [0, 0, 0],
      fontSize: 16,
      value: 'Native page text',
      rect: [72, 650, 240, 680],
      rotation: 0,
      pageIndex: 0,
    })
    const serializedBytes = await documentProxy.saveDocument()
    await loadingTask.destroy()

    expect(firstSerializedBytes.byteLength).toBeGreaterThan(0)

    const reopenedTask = getDocument({ data: serializedBytes })
    const reopenedDocument = await reopenedTask.promise
    destroyDocument = () => reopenedTask.destroy()
    const annotations = await (await reopenedDocument.getPage(1)).getAnnotations()
    const inks = annotations.filter((annotation) => annotation.subtype === 'Ink')
    const freeText = annotations.find((annotation) => annotation.subtype === 'FreeText')
    const ink = inks[0]

    expect(inks).toHaveLength(2)
    expect(ink).toEqual(expect.objectContaining({ subtype: 'Ink', opacity: 0.6 }))
    expect(Array.from(ink?.color ?? [])).toEqual([128, 235, 255])
    expect(freeText).toEqual(expect.objectContaining({ subtype: 'FreeText', textContent: ['Native page text'] }))
  })

  it('exposes native Highlight source text through PDF.js overlaidText', async () => {
    vi.stubGlobal('DOMMatrix', class DOMMatrix {})
    if (!('toHex' in Uint8Array.prototype)) {
      addedToHex = true
      Object.defineProperty(Uint8Array.prototype, 'toHex', {
        configurable: true,
        value() {
          return Array.from(this as Uint8Array, (byte) => byte.toString(16).padStart(2, '0')).join('')
        },
      })
    }
    const { AnnotationType, getDocument } = await import('pdfjs-dist')
    const loadingTask = getDocument({ data: createLocalHighlightedPdfFixture() })
    const documentProxy = await loadingTask.promise
    destroyDocument = () => loadingTask.destroy()

    const discovered = await documentProxy.getAnnotationsByType(
      new Set([AnnotationType.HIGHLIGHT]),
      new Set(),
    )
    const annotations = await (await documentProxy.getPage(1)).getAnnotations()
    const highlight = annotations.find((annotation) => annotation.subtype === 'Highlight')

    expect(discovered).toEqual([
      expect.objectContaining({ annotationType: AnnotationType.HIGHLIGHT, pageIndex: 0 }),
    ])
    expect(highlight).toEqual(expect.objectContaining({
      annotationType: AnnotationType.HIGHLIGHT,
      overlaidText: 'First highlighted PDF fixture page.',
    }))
    expect(highlight).not.toHaveProperty('textContent')
  })

  it('extracts exact native Highlight text through nested Form XObjects', async () => {
    vi.stubGlobal('DOMMatrix', class DOMMatrix {})
    if (!('toHex' in Uint8Array.prototype)) {
      addedToHex = true
      Object.defineProperty(Uint8Array.prototype, 'toHex', {
        configurable: true,
        value() {
          return Array.from(this as Uint8Array, (byte) => byte.toString(16).padStart(2, '0')).join('')
        },
      })
    }
    const { getDocument } = await import('pdfjs-dist')
    const loadingTask = getDocument({ data: createLocalFormXObjectHighlightedPdfFixture() })
    const documentProxy = await loadingTask.promise
    destroyDocument = () => loadingTask.destroy()
    const firstPage = await documentProxy.getPage(1)

    const annotations = await firstPage.getAnnotations()
    const text = await firstPage.getTextContent()
    const highlight = annotations.find((annotation) => annotation.subtype === 'Highlight')

    expect(highlight).toEqual(expect.objectContaining({
      annotationType: 9,
      overlaidText: 'Exact',
    }))
    expect(text.items).toEqual([
      expect.objectContaining({ str: 'BeforeExactAfter' }),
    ])
  })

  it('has no extractable text for an image-only PDF without contacting a service', async () => {
    vi.stubGlobal('DOMMatrix', class DOMMatrix {})
    if (!('toHex' in Uint8Array.prototype)) {
      addedToHex = true
      Object.defineProperty(Uint8Array.prototype, 'toHex', {
        configurable: true,
        value() { return Array.from(this as Uint8Array, (byte) => byte.toString(16).padStart(2, '0')).join('') },
      })
    }
    const { getDocument } = await import('pdfjs-dist')
    const loadingTask = getDocument({ data: createLocalImageOnlyPdfFixture() })
    const documentProxy = await loadingTask.promise
    destroyDocument = () => loadingTask.destroy()

    const text = await (await documentProxy.getPage(1)).getTextContent()
    expect(text.items).toEqual([])
  })
})
