import { loadPdfJs } from './pdfjs'

export type ExtractPdfTextResult = {
  text: string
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
      text = `${text}${separator}${pageText}`
    }
  } finally {
    await loadingTask.destroy()
  }

  return {
    text,
  }
}
