type ServiceWorkerTemplateOptions = {
  appShellUrls: string[]
  cacheName: string
}

export const createServiceWorker = ({
  appShellUrls,
  cacheName,
}: ServiceWorkerTemplateOptions) => `const APP_SHELL_CACHE = '${cacheName}';
const APP_SHELL_URLS = ${JSON.stringify(appShellUrls)};
const isStaticAssetPath = (pathname) => /\\/[^/]+\\.[^/]+$/.test(pathname);

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(APP_SHELL_CACHE).then((cache) => cache.addAll(APP_SHELL_URLS)),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => Promise.all(
      cacheNames
        .filter((cacheName) => (
          cacheName.startsWith('writingi-app-shell-') && cacheName !== APP_SHELL_CACHE
        ))
        .map((cacheName) => caches.delete(cacheName)),
    )).then(() => undefined),
  );
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const requestUrl = new URL(request.url);
  if (requestUrl.origin !== self.location.origin || requestUrl.pathname.startsWith('/api/')) return;

  if (request.mode === 'navigate' && !isStaticAssetPath(requestUrl.pathname)) {
    event.respondWith(
      caches.open(APP_SHELL_CACHE).then(async (cache) => (
        (await cache.match('/')) || fetch(request)
      )),
    );
    return;
  }

  if (!APP_SHELL_URLS.includes(requestUrl.pathname)) return;

  event.respondWith(
    caches.open(APP_SHELL_CACHE).then(async (cache) => (
      (await cache.match(requestUrl.pathname)) || fetch(request)
    )),
  );
});
`
