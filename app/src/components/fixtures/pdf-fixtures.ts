const encoder = new TextEncoder()

const escapePdfString = (value: string) => value.replace(/[\\()]/g, '\\$&').replace(/[\r\n]+/g, ' ')

/**
 * A small, self-contained PDF fixture. It deliberately uses only standard PDF
 * objects so browser tests can exercise local bytes without a server fixture.
 */
export function createLocalMultiPagePdfFixture(splitFirstPage = false) {
  const pages = [
    'First local PDF fixture page.',
    'Second local PDF fixture page.',
    'Third local PDF fixture page.',
  ]
  const fontObjectNumber = 3 + pages.length * 2
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Kids [${pages.map((_, index) => `${3 + index * 2} 0 R`).join(' ')}] /Count ${pages.length} >>`,
    ...pages.flatMap((page, index) => {
      const pageObjectNumber = 3 + index * 2
      const contentObjectNumber = pageObjectNumber + 1
      const stream = splitFirstPage && index === 0
        ? 'BT /F1 18 Tf 72 720 Td (First local) Tj 0 -24 Td (PDF fixture page.) Tj ET'
        : `BT /F1 18 Tf 72 720 Td (${escapePdfString(page)}) Tj ET`
      return [
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${fontObjectNumber} 0 R >> >> /Contents ${contentObjectNumber} 0 R >>`,
        `<< /Length ${encoder.encode(stream).length} >>\nstream\n${stream}\nendstream`,
      ]
    }),
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ]

  let document = '%PDF-1.4\n'
  const offsets = [0]
  for (const [index, object] of objects.entries()) {
    offsets.push(encoder.encode(document).length)
    document += `${index + 1} 0 obj\n${object}\nendobj\n`
  }
  const xrefOffset = encoder.encode(document).length
  document += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  document += offsets.slice(1).map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')
  document += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`
  return encoder.encode(document)
}

export function createLocalMultiPagePdfFile(name = 'local-multi-page.pdf') {
  return new File([createLocalMultiPagePdfFixture()], name, { type: 'application/pdf' })
}

/** A text-backed PDF with one native Highlight annotation over its first line. */
export function createLocalHighlightedPdfFixture() {
  const stream = 'BT /F1 18 Tf 72 720 Td (First highlighted PDF fixture page.) Tj ET'
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R /Annots [6 0 R] >>',
    `<< /Length ${encoder.encode(stream).length} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Type /Annot /Subtype /Highlight /Rect [70 716 350 740] /QuadPoints [70 740 350 740 70 716 350 716] /C [1 1 0] /F 4 >>',
  ]

  let document = '%PDF-1.4\n'
  const offsets = [0]
  for (const [index, object] of objects.entries()) {
    offsets.push(encoder.encode(document).length)
    document += `${index + 1} 0 obj\n${object}\nendobj\n`
  }
  const xrefOffset = encoder.encode(document).length
  document += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  document += offsets.slice(1).map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')
  document += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`
  return encoder.encode(document)
}

/** A native Highlight over text painted through two nested PDF Form XObjects. */
export function createLocalFormXObjectHighlightedPdfFixture() {
  const pageStream = 'q /Fm1 Do Q'
  const outerFormStream = 'q /Fm2 Do Q'
  const innerFormStream = 'BT /F1 18 Tf 72 720 Td (BeforeExactAfter) Tj ET'
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /XObject << /Fm1 5 0 R >> >> /Contents 4 0 R /Annots [7 0 R] >>',
    `<< /Length ${encoder.encode(pageStream).length} >>\nstream\n${pageStream}\nendstream`,
    `<< /Type /XObject /Subtype /Form /FormType 1 /BBox [0 0 612 792] /Resources << /XObject << /Fm2 6 0 R >> >> /Length ${encoder.encode(outerFormStream).length} >>\nstream\n${outerFormStream}\nendstream`,
    `<< /Type /XObject /Subtype /Form /FormType 1 /BBox [0 0 612 792] /Resources << /Font << /F1 8 0 R >> >> /Length ${encoder.encode(innerFormStream).length} >>\nstream\n${innerFormStream}\nendstream`,
    '<< /Type /Annot /Subtype /Highlight /Rect [136.7 716 190.9 740] /QuadPoints [136.7 740 190.9 740 136.7 716 190.9 716] /C [1 1 0] /F 4 >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>',
  ]

  let document = '%PDF-1.4\n'
  const offsets = [0]
  for (const [index, object] of objects.entries()) {
    offsets.push(encoder.encode(document).length)
    document += `${index + 1} 0 obj\n${object}\nendobj\n`
  }
  const xrefOffset = encoder.encode(document).length
  document += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  document += offsets.slice(1).map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')
  document += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`
  return encoder.encode(document)
}

/** A locally generated image-only stand-in: it has page graphics but no text objects. */
export function createLocalImageOnlyPdfFixture() {
  const stream = '0.2 g 72 72 468 648 re f'
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R >>',
    `<< /Length ${encoder.encode(stream).length} >>\nstream\n${stream}\nendstream`,
  ]
  let document = '%PDF-1.4\n'
  const offsets = [0]
  for (const [index, object] of objects.entries()) {
    offsets.push(encoder.encode(document).length)
    document += `${index + 1} 0 obj\n${object}\nendobj\n`
  }
  const xrefOffset = encoder.encode(document).length
  document += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  document += offsets.slice(1).map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')
  document += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`
  return encoder.encode(document)
}
