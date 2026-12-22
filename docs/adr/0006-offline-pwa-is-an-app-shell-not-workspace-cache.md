# Offline support caches only the versioned application shell

Writingi registers a service worker that precaches versioned build assets and navigation fallback only. API traffic is excluded from the cache, and workspace files remain accessible solely through the browser file-system access boundary. Connectivity capabilities combine browser online state with `/health` reachability to gate chat, rewrite suggestions, and project feedback.

This permits installed offline use for local writing without creating cached copies of user files or pretending server-backed features are available. The trade-off is that AI and feedback stay unavailable offline and service-worker updates require an explicit user activation before reload.
