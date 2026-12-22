import { describe, expect, it, vi } from 'vitest'
import { createDocumentDepartureController } from './document-departure'

describe('Document departure controller', () => {
  it('continues a clean departure without opening a confirmation', async () => {
    const onPendingChange = vi.fn()
    const continueDeparture = vi.fn()
    const controller = createDocumentDepartureController({
      getDirtyTabIds: () => [],
      saveTabs: vi.fn(),
      onPendingChange,
    })

    await controller.request({
      affectedTabIds: ['draft.md'],
      context: { kind: 'close-tab' },
      onContinue: continueDeparture,
    })

    expect(continueDeparture).toHaveBeenCalledOnce()
    expect(onPendingChange).not.toHaveBeenCalled()
    expect(controller.pending).toBeNull()
  })

  it('saves dirty Documents before continuing the departure', async () => {
    const onPendingChange = vi.fn()
    const saveTabs = vi.fn().mockResolvedValue(true)
    const continueDeparture = vi.fn()
    const controller = createDocumentDepartureController({
      getDirtyTabIds: (tabIds) => tabIds.filter((tabId) => tabId === 'draft.md'),
      saveTabs,
      onPendingChange,
    })

    await controller.request({
      affectedTabIds: ['draft.md', 'notes.md'],
      context: { kind: 'close-tab' },
      onContinue: continueDeparture,
    })
    await controller.save()

    expect(saveTabs).toHaveBeenCalledWith(['draft.md'])
    expect(continueDeparture).toHaveBeenCalledOnce()
    expect(onPendingChange).toHaveBeenNthCalledWith(1, {
      dirtyTabIds: ['draft.md'],
      context: { kind: 'close-tab' },
    })
    expect(onPendingChange).toHaveBeenLastCalledWith(null)
  })

  it('keeps the departure pending when saving a dirty Document fails', async () => {
    const onPendingChange = vi.fn()
    const continueDeparture = vi.fn()
    const controller = createDocumentDepartureController({
      getDirtyTabIds: () => ['draft.md'],
      saveTabs: vi.fn().mockResolvedValue(false),
      onPendingChange,
    })

    await controller.request({
      affectedTabIds: ['draft.md'],
      context: { kind: 'workspace-switch' },
      onContinue: continueDeparture,
    })
    await controller.save()

    expect(continueDeparture).not.toHaveBeenCalled()
    expect(controller.pending).toEqual({
      dirtyTabIds: ['draft.md'],
      context: { kind: 'workspace-switch' },
    })
    expect(onPendingChange).toHaveBeenCalledOnce()
  })

  it('continues a dirty departure when the writer discards changes', async () => {
    const continueDeparture = vi.fn()
    const controller = createDocumentDepartureController({
      getDirtyTabIds: () => ['draft.md'],
      saveTabs: vi.fn(),
      onPendingChange: vi.fn(),
    })

    await controller.request({
      affectedTabIds: ['draft.md'],
      context: { kind: 'close-explorer-entry' },
      onContinue: continueDeparture,
    })
    await controller.discard()

    expect(continueDeparture).toHaveBeenCalledOnce()
    expect(controller.pending).toBeNull()
  })

  it('cancels a dirty departure without saving or continuing it', async () => {
    const saveTabs = vi.fn()
    const continueDeparture = vi.fn()
    const controller = createDocumentDepartureController({
      getDirtyTabIds: () => ['draft.md'],
      saveTabs,
      onPendingChange: vi.fn(),
    })

    await controller.request({
      affectedTabIds: ['draft.md'],
      context: { kind: 'pwa-update' },
      onContinue: continueDeparture,
    })
    controller.cancel()

    expect(saveTabs).not.toHaveBeenCalled()
    expect(continueDeparture).not.toHaveBeenCalled()
    expect(controller.pending).toBeNull()
  })
})
