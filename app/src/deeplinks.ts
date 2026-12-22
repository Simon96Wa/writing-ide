export type AppDeeplinkIntent =
  | 'open-settings'
  | 'open-feedback'
  | 'open-help'

const APP_DEEPLINKS: Record<string, AppDeeplinkIntent> = {
  '/open/settings': 'open-settings',
  '/open/feedback': 'open-feedback',
  '/open/help': 'open-help',
}

const normalizeHashPath = (hash: string): string | null => {
  const trimmedHash = hash.trim()

  if (!trimmedHash.startsWith('#')) {
    return null
  }

  const rawPath = trimmedHash.slice(1)

  if (!rawPath) {
    return null
  }

  const normalizedPath = rawPath.startsWith('/') ? rawPath : `/${rawPath}`

  if (normalizedPath.length > 1 && normalizedPath.endsWith('/')) {
    return normalizedPath.slice(0, -1)
  }

  return normalizedPath
}

export const parseAppDeeplink = (hash: string): AppDeeplinkIntent | null => {
  const normalizedPath = normalizeHashPath(hash)

  if (!normalizedPath) {
    return null
  }

  return APP_DEEPLINKS[normalizedPath] ?? null
}

export const getAppDeeplinkHash = (
  href: string,
  currentLocation: Pick<Location, 'href' | 'origin' | 'pathname' | 'search'> = window.location,
): string | null => {
  const trimmedHref = href.trim()

  if (!trimmedHref) {
    return null
  }

  if (parseAppDeeplink(trimmedHref)) {
    return trimmedHref
  }

  let parsedUrl: URL
  try {
    parsedUrl = new URL(trimmedHref, currentLocation.href)
  } catch {
    return null
  }

  if (
    parsedUrl.origin !== currentLocation.origin
    || parsedUrl.pathname !== currentLocation.pathname
    || parsedUrl.search !== currentLocation.search
  ) {
    return null
  }

  return parseAppDeeplink(parsedUrl.hash) ? parsedUrl.hash : null
}
