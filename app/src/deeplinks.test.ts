import { describe, expect, it } from 'vitest'

import { getAppDeeplinkHash, parseAppDeeplink } from './deeplinks'

describe('parseAppDeeplink', () => {
  it('parses the supported app deeplinks into intents', () => {
    expect(parseAppDeeplink('#/open/settings')).toBe('open-settings')
    expect(parseAppDeeplink('#/open/feedback')).toBe('open-feedback')
    expect(parseAppDeeplink('#/open/help')).toBe('open-help')
  })

  it('ignores unsupported or malformed hashes safely', () => {
    expect(parseAppDeeplink('')).toBeNull()
    expect(parseAppDeeplink('#')).toBeNull()
    expect(parseAppDeeplink('#/open/unknown')).toBeNull()
    expect(parseAppDeeplink('#/documents/readme')).toBeNull()
    expect(parseAppDeeplink('open/settings')).toBeNull()
  })

  it('normalizes optional leading and trailing slashes', () => {
    expect(parseAppDeeplink('#open/settings')).toBe('open-settings')
    expect(parseAppDeeplink('#/open/help/')).toBe('open-help')
  })
})

describe('getAppDeeplinkHash', () => {
  const currentLocation = {
    href: 'https://example.com/workspace?mode=editor',
    origin: 'https://example.com',
    pathname: '/workspace',
    search: '?mode=editor',
  }

  it('returns supported in-app deeplink hashes from direct hash hrefs', () => {
    expect(getAppDeeplinkHash('#/open/settings', currentLocation)).toBe('#/open/settings')
    expect(getAppDeeplinkHash('#open/help', currentLocation)).toBe('#open/help')
  })

  it('accepts same-document absolute urls that point at supported deeplinks', () => {
    expect(
      getAppDeeplinkHash(
        'https://example.com/workspace?mode=editor#/open/feedback',
        currentLocation,
      ),
    ).toBe('#/open/feedback')
  })

  it('ignores external or unsupported urls', () => {
    expect(getAppDeeplinkHash('https://example.com/workspace#/open/settings', currentLocation)).toBeNull()
    expect(getAppDeeplinkHash('https://other.example/workspace?mode=editor#/open/settings', currentLocation)).toBeNull()
    expect(getAppDeeplinkHash('#/open/unknown', currentLocation)).toBeNull()
    expect(getAppDeeplinkHash('https://example.com/workspace?mode=editor#notes', currentLocation)).toBeNull()
  })
})
