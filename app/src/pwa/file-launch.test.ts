import { describe, expect, it, vi } from 'vitest'
import { createPwaFileLaunchQueue } from './file-launch'

describe('PWA file launch queue', () => {
  it('delivers each operating-system file launch to the app', () => {
    const setConsumer = vi.fn()
    const firstFile = { name: 'first.md', kind: 'file' } as FileSystemFileHandle
    const secondFile = { name: 'second.md', kind: 'file' } as FileSystemFileHandle
    const onFile = vi.fn()
    const queue = createPwaFileLaunchQueue({
      launchQueue: { setConsumer },
    })

    queue.subscribe(onFile)
    const consumer = setConsumer.mock.calls[0][0]
    consumer({ files: [firstFile, secondFile] })

    expect(onFile).toHaveBeenCalledWith(firstFile)
    expect(onFile).toHaveBeenCalledWith(secondFile)
  })

  it('uses the launch queue exposed on the window', () => {
    const originalDescriptor = Object.getOwnPropertyDescriptor(window, 'launchQueue')
    const setConsumer = vi.fn()
    const onFile = vi.fn()
    Object.defineProperty(window, 'launchQueue', {
      configurable: true,
      value: { setConsumer },
    })

    try {
      createPwaFileLaunchQueue().subscribe(onFile)

      expect(setConsumer).toHaveBeenCalledTimes(1)
    } finally {
      if (originalDescriptor) {
        Object.defineProperty(window, 'launchQueue', originalDescriptor)
      } else {
        delete (window as Window & { launchQueue?: unknown }).launchQueue
      }
    }
  })

  it('remains a no-op when the browser does not expose a launch queue', () => {
    const onFile = vi.fn()
    const queue = createPwaFileLaunchQueue({})

    expect(queue.subscribe(onFile)).toBeUndefined()
    expect(onFile).not.toHaveBeenCalled()
  })
})
