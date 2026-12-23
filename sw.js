'use strict'
const base = self.registration.scope
const prefix = 'lamb-meadow:' + base + ':'
const version = prefix + 'v2'
const page = new URL('index.html',base).href
const files = ['index.html','manifest.webmanifest','icon-192.png','icon-512.png','apple-touch-icon.png','cover.jpg']
const urls = files.map(path=>new URL(path,base).href)
self.addEventListener('install', e => e.waitUntil((async()=>{
  const cache=await caches.open(version)
  await cache.addAll(urls.map(url=>new Request(url,{cache:'reload'})))
  await self.skipWaiting()
})()))
self.addEventListener('activate', e=>e.waitUntil((async()=>{
  for (const name of await caches.keys()) {
    if(name.startsWith(prefix) && name!==version) await caches.delete(name)
  }
  await self.clients.claim()
})()))
self.addEventListener('fetch', e=>{
  if(e.request.method!=='GET')return
  const u=new URL(e.request.url)
  u.search='';u.hash=''
  const key=u.href===base?page:u.href
  if(!urls.includes(key))return
  const cache=caches.open(version)
  const cached=cache.then(c=>c.match(key))
  // Keep the latest usable copy. No navigation beyond the game is intercepted.
  const fresh=fetch(key,{cache:'no-cache'}).then(async res=>{
    if(!res.ok || res.redirected || (key===page && !res.headers.get('content-type')?.includes('text/html')))return
    try{await (await cache).put(key,res.clone())}catch{}
    return res
  }).catch(()=>undefined)
  e.waitUntil(fresh)
  e.respondWith((async()=>{
    const old=await cached
    const reply=old ? await Promise.race([fresh,new Promise(resolve=>setTimeout(resolve,1400))]) : await fresh
    return reply || old || Response.error()
  })())
})
