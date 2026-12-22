type OfflineAppUpdateBannerProps = {
  isActivating: boolean
  onUpdate: () => void
}

export function OfflineAppUpdateBanner({
  isActivating,
  onUpdate,
}: OfflineAppUpdateBannerProps) {
  return (
    <section
      className="offline-app-update-banner"
      role="region"
      aria-label="Application update"
    >
      <div>
        <strong>An update is ready</strong>
        <span> Install it when you are ready to reload Writingi.</span>
      </div>
      <button type="button" disabled={isActivating} onClick={onUpdate}>
        {isActivating ? 'Updating...' : 'Aktualisieren'}
      </button>
    </section>
  )
}
