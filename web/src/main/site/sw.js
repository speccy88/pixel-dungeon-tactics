// Install to a new cache, keep it waiting while an older build is in use.
// A partial GitHub Pages rollout or truncated response must not evict a playable game.
const scope = self.registration.scope
const prefix = 'io.github.speccy88.tactics:' + new URL(scope).pathname + ':'
const current = prefix + '__CACHE_ID__'
const files = '__FILES__'
const urls = new Map(Object.keys(files).map(file=>[new URL(file,scope).href,file]))

self.addEventListener('install', event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(current)
    const queue=[...urls]
    async function load(){
      while(queue.length){
        const [url,file]=queue.pop()
        const res=await fetch(url,{cache:'reload',credentials:'same-origin'})
        if (!res.ok || res.redirected) throw Error('Asset unavailable '+file)
        const bytes=await res.clone().arrayBuffer()
        const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
        const hex=Array.from(digest,b=>b.toString(16).padStart(2,'0')).join('')
        if (files[file]!==hex) throw Error('Version mismatch '+file)
        await cache.put(url,res)
      }
    }
    const results=await Promise.allSettled(Array.from({length:4},load))
    if (results.some(r=>r.status==='rejected')) {
      await caches.delete(current)
      throw Error('Incomplete offline game')
    }
  })())
})
self.addEventListener('activate', event=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys()
    await Promise.all(keys.filter(k=>k.startsWith(prefix) && k!==current).map(k=>caches.delete(k)))
    await self.clients.claim()
  })())
})
self.addEventListener('fetch', event=>{
  const req=event.request
  if (req.method!=='GET') return
  const u=new URL(req.url)
  u.search=''; u.hash=''
  const key=u.href===scope ? new URL('index.html',scope).href : u.href
  if (!urls.has(key)) return
  event.respondWith(caches.open(current).then(cache=>cache.match(key)).then(r=>r || fetch(req)))
})
