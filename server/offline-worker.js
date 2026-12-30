/* global build */
// The build script supplies a list of the site's versioned public files.
// Don't intercept API, OBS, OCR, sign-in or third-party requests.
const allowed = new Set(build.paths)
const prefix = 'cronline-public-'

// Keep one file-backed Blob per artwork bundle. Reading the
// index once lets subsequent requests slice out the original WebP, PNG or
// SVG without holding thousands of decoded images in memory.
const images = {}
async function openImages(folder){
  const entry=await caches.match(build[folder],{cacheName:build.name})
  if(!entry) return
  const blob=await entry.blob()
  const start=4+new DataView(await blob.slice(0,4).arrayBuffer()).getUint32(0,true)
  const index=JSON.parse(await blob.slice(4,start).text())
  return {index,body:blob.slice(start)}
}
async function packedImage(path,request){
  const folder = path.startsWith('/tracker/') ? 'tracker' : 'gear'
  let pack
  try{
    pack=await (images[folder] ??= openImages(folder))
  }catch{
    delete images[folder]
  }
  const range=pack?.index[path]
  if(!range)return fetch(request)
  const type=path.endsWith('.webp')?'image/webp':path.endsWith('.png')?'image/png':path.endsWith('.svg')?'image/svg+xml':'image/jpeg'
  return new Response(pack.body.slice(range[0],range[1],type),{
    headers:{'Content-Type':type,'X-Content-Type-Options':'nosniff'},
  })
}

async function save() {
  const cache = await caches.open(build.name)
  try {
    for (let i = 0; i < build.paths.length; i += 16) {
      await cache.addAll(
        build.paths
          .slice(i, i + 16)
          .map((path) => new Request(path, { credentials: 'omit', cache: 'reload', redirect: 'error' })),
      )
    }
  } catch (error) {
    await caches.delete(build.name)
    throw error
  }
}
self.addEventListener('install', (event) => event.waitUntil(save()))
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      const names = await caches.keys()
      await Promise.all(
        names.filter((name) => name.startsWith(prefix) && name !== build.name).map((name) => caches.delete(name)),
      )
      await self.clients.claim()
    })(),
  ),
)
self.addEventListener('message', (event) => {
  if (event.data === 'cronline-status')
    event.ports[0]?.postMessage({ name: build.name, bytes: build.bytes, files: build.paths.length })
})
self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET' || request.headers.has('range')) return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin || /^\/(?:api|overlay|ocr|auth)(?:\/|$)/i.test(url.pathname)) return
  if (request.mode === 'navigate') {
    // An account or deep-link URL never becomes a cache key. When offline,
    // let the router render that URL using the anonymous static document.
    if (/\.[a-z0-9]{1,10}$/i.test(url.pathname) && url.pathname !== '/index.html') return
    event.respondWith(
      fetch(request).catch(async () => {
        const html = await caches.match('/index.html', { cacheName: build.name })
        return html ?? Response.error()
      }),
    )
  } else if(request.destination==='image'&&!url.search&&/^\/(?:gear|tracker)\//.test(url.pathname)){
    event.respondWith(packedImage(url.pathname,request))
  } else if (!url.search && allowed.has(url.pathname) && url.pathname !== '/index.html') {
    event.respondWith(caches.match(url.pathname, { cacheName: build.name }).then((entry) => entry ?? fetch(request)))
  }
})
