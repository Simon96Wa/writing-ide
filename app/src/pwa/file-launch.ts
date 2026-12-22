export type PwaFileLaunchQueue = {
  subscribe: (onFile: (file: FileSystemFileHandle) => void) => void
}

type LaunchParams = {
  files: FileSystemFileHandle[]
}

type LaunchQueueBrowser = {
  launchQueue?: {
    setConsumer: (consumer: (params: LaunchParams) => void) => void
  }
}

const getDefaultBrowser = (): LaunchQueueBrowser | undefined => (
  typeof window === 'undefined' ? undefined : window as unknown as LaunchQueueBrowser
)

/** Connects Chromium's installed-PWA launch queue to the local-file boundary. */
export const createPwaFileLaunchQueue = (
  browser: LaunchQueueBrowser | undefined = getDefaultBrowser(),
): PwaFileLaunchQueue => ({
  subscribe: (onFile) => {
    browser?.launchQueue?.setConsumer(({ files }) => {
      files.forEach((file) => onFile(file))
    })
  },
})
