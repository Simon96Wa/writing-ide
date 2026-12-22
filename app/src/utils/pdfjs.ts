import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.mjs?url'

/**
 * Loads PDF.js with the worker emitted by Vite. Keeping this in one place
 * prevents reader and text-extraction paths from accidentally using different
 * PDF.js/worker versions (or falling back to a network worker).
 */
export const loadPdfJs = async () => {
  const pdfjs = await import('pdfjs-dist')
  pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl
  return pdfjs
}

/**
 * Loads PDF.js' supported viewer components from the same package version as
 * the rendering API. This keeps annotation/editor lifecycle handling inside
 * the upstream PDFViewer rather than recreating its internal layers locally.
 */
export const loadPdfViewer = async () => {
  // The core bundle initializes `globalThis.pdfjsLib`, which the components
  // bundle reads during its module evaluation. This must remain sequential.
  await loadPdfJs()
  return import('pdfjs-dist/web/pdf_viewer.mjs')
}

export { pdfWorkerUrl }
