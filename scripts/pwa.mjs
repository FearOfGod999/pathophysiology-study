import { createHash } from 'node:crypto'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join, relative as relativePath } from 'node:path'
import { fileURLToPath } from 'node:url'

const dist = new URL('../dist/', import.meta.url)
const root = fileURLToPath(dist)
const relative = (await readdir(dist, { recursive: true, withFileTypes: true }))
  .filter(entry => entry.isFile() && entry.name !== 'sw.js')
  .map(entry => relativePath(root, join(entry.parentPath, entry.name)).replaceAll('\\', '/')).sort()
const digest = createHash('sha256')
for (const file of relative) digest.update(await readFile(new URL(file, dist)))
const version = digest.digest('hex').slice(0, 12)

await writeFile(new URL('sw.js', dist), `
const version = ${JSON.stringify(version)}
const prefix = 'pathophysiology:' + self.registration.scope + ':'
const name = prefix + version
const scope = new URL(self.registration.scope)
const paths = ${JSON.stringify(relative)}
const assets = new Set(paths.map(path => new URL(path, scope).href))
const index = new URL('index.html', scope).href
self.addEventListener('install', event => {
  event.waitUntil(caches.open(name).then(cache => cache.addAll([...assets])))
})
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith(prefix) && key !== name).map(key => caches.delete(key)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || !event.request.url.startsWith(scope.href)) return
  const url = new URL(event.request.url)
  url.search = ''
  url.hash = ''
  if (event.request.mode === 'navigate') {
    if ([scope.href, index].includes(url.href)) {
      event.respondWith(caches.open(name).then(cache => cache.match(index)).then(hit => hit || fetch(event.request)))
    }
    return
  }
  if (assets.has(url.href)) {
    event.respondWith(caches.open(name).then(cache => cache.match(url.href)).then(hit => hit || fetch(event.request)))
  }
})
`)
console.log(`Offline bundle ${version}: ${relative.length} files`)
