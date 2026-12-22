type PdfPermissionFlags = {
  MODIFY_CONTENTS: number
  PRINT: number
  PRINT_HIGH_QUALITY: number
  COPY: number
}

export type PdfReaderPermissions = {
  canAnnotate: boolean
  canCopy: boolean
  canPrint: boolean
  canSave: boolean
  annotationRestriction: string | null
  printRestriction: string | null
}

const ANNOTATION_RESTRICTION = 'This PDF does not permit content modifications, so annotation actions and saving are unavailable.'
const PRINT_RESTRICTION = 'This PDF does not permit printing.'
const isPermissionList = (permissions: ReadonlySet<number> | readonly number[]): permissions is readonly number[] => Array.isArray(permissions)

/**
 * Translates the PDF.js permission flags into the reader controls. PDF.js
 * remains responsible for enforcing those permissions in the viewer itself.
 */
export function evaluatePdfPermissions(permissions: ReadonlySet<number> | readonly number[] | null, flags: PdfPermissionFlags): PdfReaderPermissions {
  if (permissions === null) {
    return {
      canAnnotate: true,
      canCopy: true,
      canPrint: true,
      canSave: true,
      annotationRestriction: null,
      printRestriction: null,
    }
  }

  const hasPermission = (permission: number) => isPermissionList(permissions)
    ? permissions.includes(permission)
    : permissions.has(permission)
  const canAnnotate = hasPermission(flags.MODIFY_CONTENTS)
  const canCopy = hasPermission(flags.COPY)
  const canPrint = hasPermission(flags.PRINT) || hasPermission(flags.PRINT_HIGH_QUALITY)
  return {
    canAnnotate,
    canCopy,
    canPrint,
    canSave: canAnnotate,
    annotationRestriction: canAnnotate ? null : ANNOTATION_RESTRICTION,
    printRestriction: canPrint ? null : PRINT_RESTRICTION,
  }
}
