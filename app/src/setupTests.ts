import './test/setup-dom'
import 'fake-indexeddb/auto'
import { vi } from 'vitest'

// Mock react-complex-tree lib styles
vi.mock('react-complex-tree/lib/style.css', () => ({}))

class ResizeObserverMock {
observe() { return }
unobserve() { return }
disconnect() { return }
}

Object.defineProperty(window, 'ResizeObserver', { writable: true, value: ResizeObserverMock })
Object.defineProperty(globalThis, 'ResizeObserver', { writable: true, value: ResizeObserverMock })
Object.defineProperty(window.HTMLElement.prototype, 'scrollIntoView', { writable: true, value: vi.fn() })
Object.defineProperty(document, 'elementFromPoint', {
  writable: true,
  value: vi.fn(() => document.body),
})
Object.defineProperty(window.HTMLElement.prototype, 'getClientRects', {
  writable: true,
  value: function getClientRects() {
    return {
      length: 1,
      item: () => this.getBoundingClientRect(),
      0: this.getBoundingClientRect(),
      [Symbol.iterator]: function* iterator() {
        yield this[0]
      },
    }
  },
})
Object.defineProperty(window.Text.prototype, 'getClientRects', {
  writable: true,
  value: function getClientRects() {
    const rect =
      this.parentElement?.getBoundingClientRect() ??
      new DOMRect(0, 0, 0, 0)

    return {
      length: 1,
      item: () => rect,
      0: rect,
      [Symbol.iterator]: function* iterator() {
        yield this[0]
      },
    }
  },
})
