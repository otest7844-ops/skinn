const CACHE_NAME = 'chicago-static-v10'
const MAX_CACHE_ENTRIES = 160
const MAX_CACHEABLE_BYTES = 15 * 1024 * 1024

function isDevelopmentServer() {
  const port = Number(self.location.port)
  return port >= 5173 && port <= 5199
}

function isCacheable(request) {
  if (request.method !== 'GET' || request.mode === 'navigate' && request.headers.has('authorization')) return false
  const url = new URL(request.url)
  if (url.origin !== self.location.origin
    || url.pathname.startsWith('/api/')
    || url.pathname.startsWith('/socket.io/')
    || url.pathname.startsWith('/@vite/')
    || url.pathname.startsWith('/src/')) return false

  return ['document', 'script', 'style', 'image', 'font', 'worker'].includes(request.destination)
    || /\.(?:html|webmanifest|svg|png|jpe?g|webp|gif|ico|css|js|woff2?)$/i.test(url.pathname)
}

async function storeResponse(request, response) {
  if (!response.ok || response.type !== 'basic'
    || response.headers.get('Cache-Control')?.toLowerCase().includes('no-store')) return
  const contentLength = Number(response.headers.get('Content-Length'))
  if (Number.isFinite(contentLength) && contentLength > MAX_CACHEABLE_BYTES) return

  const cache = await caches.open(CACHE_NAME)
  await cache.put(request, response.clone())
  const keys = await cache.keys()
  const excess = keys.length - MAX_CACHE_ENTRIES
  if (excess > 0) {
    const removable = keys.filter((key) => new URL(key.url).pathname !== '/')
    await Promise.all(removable.slice(0, excess).map((key) => cache.delete(key)))
  }
}

async function precacheAppShell() {
  const shellUrl = new URL('/', self.location.origin)
  const response = await fetch(shellUrl)
  if (!response.ok || response.type !== 'basic') {
    throw new Error(`App shell request failed (${response.status}).`)
  }

  const cache = await caches.open(CACHE_NAME)
  await cache.put(shellUrl, response.clone())
  const html = await response.text()
  const assetUrls = [...new Set(
    [...html.matchAll(/\b(?:src|href)\s*=\s*["']([^"']+)["']/gi)]
      .map((match) => new URL(match[1], shellUrl))
      .filter((url) => url.origin === self.location.origin && isCacheable(new Request(url)))
      .map((url) => url.href),
  )]

  await Promise.all(assetUrls.map(async (url) => {
    try {
      const request = new Request(url)
      const assetResponse = await fetch(request)
      if (!assetResponse.ok) throw new Error(`Static resource request failed (${assetResponse.status}).`)
      await storeResponse(request, assetResponse)
    } catch (error) {
      console.warn('Unable to precache a Chicago app-shell resource:', url, error)
    }
  }))
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    await self.skipWaiting()
    if (isDevelopmentServer()) return

    try {
      await precacheAppShell()
    } catch (error) {
      console.warn('Unable to precache the Chicago app shell.', error)
    }
  })())
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const cacheNames = await caches.keys()
    await Promise.all(cacheNames
      .filter((name) => name.startsWith('chicago-static-') && name !== CACHE_NAME)
      .map((name) => caches.delete(name)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', (event) => {
  if (isDevelopmentServer() || !isCacheable(event.request)) return

  event.respondWith((async () => {
    try {
      const response = await fetch(event.request)
      try {
        await storeResponse(event.request, response)
      } catch (error) {
        console.warn('Unable to cache a Chicago static resource.', error)
      }
      return response
    } catch {
      const cachedResponse = await caches.match(event.request)
      if (cachedResponse) return cachedResponse
      if (event.request.mode === 'navigate') {
        const cachedShell = await caches.match(new URL('/', self.location.origin).href)
        if (cachedShell) return cachedShell
      }
      return Response.error()
    }
  })())
})
