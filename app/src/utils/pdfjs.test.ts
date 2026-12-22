import { describe, expect, it, vi } from 'vitest'
import { GlobalWorkerOptions } from 'pdfjs-dist'
import { loadPdfJs, pdfWorkerUrl } from './pdfjs'

vi.mock('pdfjs-dist', () => ({
  GlobalWorkerOptions: { workerSrc: '' },
}))

describe('loadPdfJs', () => {
  it('configures PDF.js with the Vite-emitted local worker URL', async () => {
    await loadPdfJs()
    expect(pdfWorkerUrl).toContain('pdf.worker')
    expect(GlobalWorkerOptions.workerSrc).toBe(pdfWorkerUrl)
  })
})
