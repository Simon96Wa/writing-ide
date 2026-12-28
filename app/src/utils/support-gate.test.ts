import { describe, expect, it } from 'vitest'
import {
  detectAppBrowser,
  getAppSupportState,
} from './support-gate'

describe('support gate', () => {
  it('detects Chrome and Edge user agents as supported desktop browsers', () => {
    expect(
      detectAppBrowser(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36',
      ),
    ).toBe('chrome')
    expect(
      detectAppBrowser(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36 Edg/136.0.0.0',
      ),
    ).toBe('edge')
  })

  it('detects Firefox and Safari as unsupported browsers', () => {
    expect(
      detectAppBrowser(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:138.0) Gecko/20100101 Firefox/138.0',
      ),
    ).toBe('firefox')
    expect(
      detectAppBrowser(
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 15_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15',
      ),
    ).toBe('safari')
  })

  it('identifies browsers without supported file access', () => {
    expect(
      getAppSupportState({
        userAgent:
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:138.0) Gecko/20100101 Firefox/138.0',
      }),
    ).toMatchObject({
      browser: 'firefox',
      isSupported: false,
      reason: 'browser',
    })

    expect(
      getAppSupportState({
        userAgent:
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 15_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15',
      }),
    ).toMatchObject({
      browser: 'safari',
      isSupported: false,
      reason: 'browser',
    })
  })

  it('identifies Chrome and Edge as supporting file access', () => {
    expect(
      getAppSupportState({
        userAgent:
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36',
      }),
    ).toMatchObject({
      browser: 'chrome',
      isSupported: true,
      reason: null,
    })
    expect(
      getAppSupportState({
        userAgent:
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36 Edg/136.0.0.0',
      }),
    ).toMatchObject({
      browser: 'edge',
      isSupported: true,
      reason: null,
    })
  })
})
