import { expect, it, vi } from 'vitest'
import { extractPdfText } from './pdf-text'

const { getDocument, destroy } = vi.hoisted(() => ({
  getDocument: vi.fn(),
  destroy: vi.fn(),
}))

vi.mock('./pdfjs', () => ({ loadPdfJs: async () => ({ getDocument }) }))

it('returns complete extractable PDF text beyond the former document cap', async () => {
  const firstPage = 'A'.repeat(150001)
  getDocument.mockReturnValue({
    promise: Promise.resolve({
      numPages: 2,
      getPage: vi.fn(async (page: number) => ({
        getTextContent: async () => ({ items: [{ str: page === 1 ? firstPage : 'Last page' }] }),
      })),
    }),
    destroy,
  })

  const result = await extractPdfText(new File(['pdf'], 'long.pdf', { type: 'application/pdf' }))
  expect(result.text).toHaveLength(firstPage.length + '\n\nLast page'.length)
  expect(result.text.startsWith(firstPage)).toBe(true)
  expect(result.text.endsWith('\n\nLast page')).toBe(true)
  expect(destroy).toHaveBeenCalledOnce()
})

it('retains physical page ranges in the exact extracted snapshot, including empty pages', async () => {
  getDocument.mockReturnValue({
    promise: Promise.resolve({
      numPages: 3,
      getPage: vi.fn(async (page: number) => ({
        getTextContent: async () => ({ items: [{ str: [' First ', ' ', 'Second'][page - 1] }] }),
      })),
    }),
    destroy,
  })

  const result = await extractPdfText(new File(['pdf'], 'pages.pdf', { type: 'application/pdf' }))
  expect(result.text).toBe('First\n\nSecond')
  expect(result.pages).toEqual([
    { pageNumber: 1, start: 0, end: 5 },
    { pageNumber: 3, start: 7, end: 13 },
  ])
})
