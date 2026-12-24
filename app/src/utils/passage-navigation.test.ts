// @vitest-environment jsdom
import { expect, it } from 'vitest'
import { capturePassage, placePassage, resolvePassage } from './passage-navigation'

it('restores the second occurrence across formatting and rejects changed text', () => {
  const root = document.createElement('div')
  root.innerHTML = 'a phrase and <b>a</b> phrase'
  const range = document.createRange()
  range.setStart(root.querySelector('b')!.firstChild!, 0)
  range.setEnd(root.lastChild!, 7)
  const anchor = JSON.parse(JSON.stringify(capturePassage(root, range)))
  root.textContent = 'a phrase and a phrase'
  const restored = resolvePassage(root, anchor)
  expect(restored?.startOffset).toBe(13)
  expect(restored?.toString()).toBe('a phrase')
  root.prepend('Changed ')
  expect(resolvePassage(root, anchor)).toBeNull()
})

it('places the first line one third below the reading area header', () => {
  const view = document.createElement('div')
  view.getBoundingClientRect = () => new DOMRect(0, 60, 400, 600)
  Object.defineProperty(view, 'clientHeight', { value: 600 })
  view.scrollTop = 500
  placePassage(view, 100)
  expect(view.scrollTop).toBe(340)
})
