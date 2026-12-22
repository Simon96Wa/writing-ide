export type DocumentDepartureRequest<Context> = {
  affectedTabIds: readonly string[]
  context: Context
  onContinue: () => void | Promise<void>
}

export type PendingDocumentDeparture<Context> = {
  dirtyTabIds: string[]
  context: Context
}

type PendingRequest<Context> = PendingDocumentDeparture<Context> & {
  onContinue: () => void | Promise<void>
}

type DocumentDepartureDependencies<Context> = {
  getDirtyTabIds: (affectedTabIds: readonly string[]) => string[]
  saveTabs: (tabIds: readonly string[]) => Promise<boolean>
  onPendingChange: (pending: PendingDocumentDeparture<Context> | null) => void
}

export type DocumentDepartureController<Context> = {
  readonly pending: PendingDocumentDeparture<Context> | null
  request: (request: DocumentDepartureRequest<Context>) => Promise<void>
  save: () => Promise<void>
  discard: () => Promise<void>
  cancel: () => void
}

export const createDocumentDepartureController = <Context>(
  dependencies: DocumentDepartureDependencies<Context>,
): DocumentDepartureController<Context> => {
  let pendingRequest: PendingRequest<Context> | null = null

  const publishPending = () => {
    dependencies.onPendingChange(
      pendingRequest && {
        dirtyTabIds: pendingRequest.dirtyTabIds,
        context: pendingRequest.context,
      },
    )
  }

  const continuePendingDeparture = async (request: PendingRequest<Context>) => {
    if (pendingRequest !== request) {
      return
    }

    pendingRequest = null
    publishPending()
    await request.onContinue()
  }

  return {
    get pending() {
      if (!pendingRequest) {
        return null
      }

      return {
        dirtyTabIds: pendingRequest.dirtyTabIds,
        context: pendingRequest.context,
      }
    },
    async request(request) {
      const dirtyTabIds = Array.from(new Set(dependencies.getDirtyTabIds(request.affectedTabIds)))
      if (!dirtyTabIds.length) {
        await request.onContinue()
        return
      }

      pendingRequest = {
        dirtyTabIds,
        context: request.context,
        onContinue: request.onContinue,
      }
      publishPending()
    },
    async save() {
      const request = pendingRequest
      if (!request) {
        return
      }

      const didSave = await dependencies.saveTabs(request.dirtyTabIds)
      if (didSave) {
        await continuePendingDeparture(request)
      }
    },
    async discard() {
      const request = pendingRequest
      if (request) {
        await continuePendingDeparture(request)
      }
    },
    cancel() {
      if (!pendingRequest) {
        return
      }

      pendingRequest = null
      publishPending()
    },
  }
}
