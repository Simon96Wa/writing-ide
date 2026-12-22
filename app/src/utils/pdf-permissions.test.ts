import { describe, expect, it } from 'vitest'
import { evaluatePdfPermissions } from './pdf-permissions'

const permissionFlags = {
  MODIFY_CONTENTS: 8,
  PRINT: 4,
  PRINT_HIGH_QUALITY: 2048,
  COPY: 16,
}

describe('evaluatePdfPermissions', () => {
  it('keeps every reader action available for an unrestricted PDF', () => {
    expect(evaluatePdfPermissions(null, permissionFlags)).toEqual({
      canAnnotate: true,
      canCopy: true,
      canPrint: true,
      canSave: true,
      annotationRestriction: null,
      printRestriction: null,
    })
  })

  it('keeps copy independent from modification permission', () => {
    expect(evaluatePdfPermissions([permissionFlags.COPY], permissionFlags)).toMatchObject({
      canAnnotate: false,
      canCopy: true,
    })
    expect(evaluatePdfPermissions([permissionFlags.MODIFY_CONTENTS], permissionFlags)).toMatchObject({
      canAnnotate: true,
      canCopy: false,
    })
  })

  it('keeps annotation and saving available when a protected PDF grants content modification', () => {
    expect(evaluatePdfPermissions([permissionFlags.MODIFY_CONTENTS], permissionFlags)).toMatchObject({
      canAnnotate: true,
      canSave: true,
      annotationRestriction: null,
    })
  })

  it('disables annotation and saving with an explanation when content modification is forbidden', () => {
    expect(evaluatePdfPermissions([permissionFlags.PRINT], permissionFlags)).toMatchObject({
      canAnnotate: false,
      canSave: false,
      annotationRestriction: expect.stringContaining('does not permit content modifications'),
    })
  })

  it('allows normal and high-quality PDF.js print permissions', () => {
    expect(evaluatePdfPermissions([permissionFlags.PRINT], permissionFlags).canPrint).toBe(true)
    expect(evaluatePdfPermissions([permissionFlags.PRINT_HIGH_QUALITY], permissionFlags).canPrint).toBe(true)
  })

  it('disables printing with an explanation when neither print permission is granted', () => {
    expect(evaluatePdfPermissions([permissionFlags.MODIFY_CONTENTS], permissionFlags)).toMatchObject({
      canPrint: false,
      printRestriction: 'This PDF does not permit printing.',
    })
  })
})
