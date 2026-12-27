import { loadPdfJs } from './pdfjs'

export type ExtractPdfTextResult = {
  text: string
  pages: { pageNumber: number, start: number, end: number }[]
}

const normalizePageText = (segments: string[]): string =>
  segments
    .map((segment) => segment.trim())
    .filter(Boolean)
    .join('\n')

export const extractPdfText = async (
  file: File,
): Promise<ExtractPdfTextResult> => {
  const pdfjs = await loadPdfJs()

  const buffer = await file.arrayBuffer()
  const loadingTask = pdfjs.getDocument({ data: buffer })
  const pdf = await loadingTask.promise

  let text = ''
  const pages: ExtractPdfTextResult['pages'] = []

  try {
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber)
      const content = await page.getTextContent()
      const segments: string[] = []
      for (const item of content.items) {
        if (
          typeof item === 'object' &&
          item !== null &&
          'str' in item &&
          typeof item.str === 'string'
        ) {
          segments.push(item.str)
        }
      }
      const pageText = normalizePageText(segments)

      if (!pageText) {
        continue
      }

      const separator = text ? '\n\n' : ''
      const start = text.length + separator.length
      text = `${text}${separator}${pageText}`
      pages.push({ pageNumber, start, end: text.length })
    }
  } finally {
    await loadingTask.destroy()
  }

  return {
    text,
    pages,
  }
}
