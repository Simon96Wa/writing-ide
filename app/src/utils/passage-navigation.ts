import type { Passage } from './chat-attachments'
export type { ChatPassage, PdfPassage } from './chat-attachments'

export function fingerprint(text: string) {
  let hash = 2166136261
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619)
  return hash
}

export function capturePassage(root: Element, range: Range): Passage {
  const contents = document.createRange()
  contents.selectNodeContents(root)
  const length = contents.toString().length
  const offset = (node: Node, position: number, fallback: number) => {
    if (!root.contains(node)) return fallback
    contents.setEnd(node, position)
    return contents.toString().length
  }
  return {
    start: offset(range.startContainer, range.startOffset, 0),
    end: offset(range.endContainer, range.endOffset, length),
    fingerprint: fingerprint(root.textContent ?? ''),
  }
}

export function resolvePassage(root: Element, passage: Passage) {
  if (fingerprint(root.textContent ?? '') !== passage.fingerprint) return null
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  let offset = 0
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const next = offset + (node.textContent?.length ?? 0)
    if (passage.start >= offset && passage.start < next) range.setStart(node, passage.start - offset)
    if (passage.end > offset && passage.end <= next) {
      range.setEnd(node, passage.end - offset)
      return range.collapsed ? null : range
    }
    offset = next
  }
  return null
}

export function placePassage(view: HTMLElement, top: number) {
  view.scrollTop += top - view.getBoundingClientRect().top - view.clientHeight / 3
}

let timeout: number | undefined
export function flashPassage(view: HTMLElement, ranges: Range[]) {
  const first = ranges[0]?.getClientRects?.()[0]
  if (first) placePassage(view, first.top)
  if (!globalThis.CSS?.highlights) return
  window.clearTimeout(timeout)
  CSS.highlights.set('source-passage', new Highlight(...ranges))
  timeout = window.setTimeout(() => CSS.highlights.delete('source-passage'), 1800)
}
