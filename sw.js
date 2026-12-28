const VERSION="meu-full-body-v6";
const CORE=["./","./index.html","./style.css?v=6","./catalog.js?v=6","./app.js?v=6","./manifest.webmanifest","./favicon.png","./apple-touch-icon.png","./icon-192.png","./icon-512.png"];
self.addEventListener("install",event=>event.waitUntil(caches.open(VERSION).then(cache=>cache.addAll(CORE.map(path=>new Request(path,{cache:"reload"})))).then(()=>self.skipWaiting())));
self.addEventListener("activate",event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("meu-full-body-")&&k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",event=>{
 const url=new URL(event.request.url);if(event.request.method!=="GET"||!url.href.startsWith(self.registration.scope))return;
 event.respondWith(caches.open(VERSION).then(async cache=>{
  if(event.request.mode==="navigate"){try{const res=await fetch(event.request);if(res.ok)cache.put("./",res.clone());return res;}catch{return await cache.match("./")||await cache.match("./index.html")||Response.error();}}
  return await cache.match(event.request)||fetch(event.request);
 }));
});
