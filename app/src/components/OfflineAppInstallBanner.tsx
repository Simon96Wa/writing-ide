type OfflineAppInstallBannerProps = {
  onInstall: () => void
  onDismiss: () => void
}

export function OfflineAppInstallBanner({
  onInstall,
  onDismiss,
}: OfflineAppInstallBannerProps) {
  return (
    <section
      className="offline-app-install-banner"
      role="region"
      aria-label="Offline use"
    >
      <div>
        <strong>Work Offline with Writing IDE</strong>
        <span> Install the app to keep your writing workspace available without a connection.</span>
      </div>
      <div className="offline-app-install-banner__actions">
        <button type="button" onClick={onInstall}>
          Install for offline use
        </button>
        <button
          type="button"
          className="offline-app-install-banner__dismiss"
          aria-label="Dismiss offline installation banner"
          onClick={onDismiss}
        >
          Not now
        </button>
      </div>
    </section>
  )
}
