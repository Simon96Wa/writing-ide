export const SUPPORTED_FILE_EXTENSIONS = new Set(['.md', '.txt', '.pdf'])
export const EDITABLE_FILE_EXTENSIONS = new Set(['.md', '.txt'])
export const MAX_TABS = 10

export const getExtension = (name: string) => {
  const dotIndex = name.lastIndexOf('.')
  if (dotIndex === -1) {
    return ''
  }

  return name.slice(dotIndex).toLowerCase()
}

export const isSupportedFile = (name: string) =>
  SUPPORTED_FILE_EXTENSIONS.has(getExtension(name))

export const isEditableFile = (name: string) =>
  EDITABLE_FILE_EXTENSIONS.has(getExtension(name))
