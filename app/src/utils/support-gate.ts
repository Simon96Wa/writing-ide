export type AppBrowser = 'chrome' | 'edge' | 'firefox' | 'safari' | 'other'
export type SupportBlockReason = 'browser' | null

export type AppSupportState = {
  browser: AppBrowser
  isSupported: boolean
  reason: SupportBlockReason
}

const CHROME_PATTERN = /\b(?:Chrome|CriOS)\//
const EDGE_PATTERN = /\b(?:Edg|EdgiOS|EdgA)\//
const FIREFOX_PATTERN = /\b(?:Firefox|FxiOS)\//
const SAFARI_PATTERN = /\bSafari\//

export const detectAppBrowser = (userAgent: string): AppBrowser => {
  if (EDGE_PATTERN.test(userAgent)) {
    return 'edge'
  }

  if (FIREFOX_PATTERN.test(userAgent)) {
    return 'firefox'
  }

  if (CHROME_PATTERN.test(userAgent)) {
    return 'chrome'
  }

  if (
    SAFARI_PATTERN.test(userAgent)
    && !CHROME_PATTERN.test(userAgent)
    && !EDGE_PATTERN.test(userAgent)
  ) {
    return 'safari'
  }

  return 'other'
}

export const getAppSupportState = ({
  userAgent,
}: {
  userAgent?: string
} = {}): AppSupportState => {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      browser: 'other',
      isSupported: true,
      reason: null,
    }
  }

  const resolvedUserAgent = userAgent ?? navigator.userAgent
  const browser = detectAppBrowser(resolvedUserAgent)
  const isSupportedBrowser = browser === 'chrome' || browser === 'edge'

  if (!isSupportedBrowser) {
    return {
      browser,
      isSupported: false,
      reason: 'browser',
    }
  }

  return {
    browser,
    isSupported: true,
    reason: null,
  }
}
