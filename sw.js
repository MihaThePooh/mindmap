// Only this app's namespace is owned here; the hub has its own cache and worker.
const CACHE='mindmap-v34';
const ROOT=new URL('./',self.location.href);
const SHELL=['./','style.css?v=34','attachments.js?v=34','app.js?v=34','cloud.js?v=34','export.js?v=34','model.js?v=34','scene.js?v=34','notebook-editor.js?v=34','tree-layout.js?v=34','migration.js?v=34','swipe-sheet.js?v=34','install.js?v=34','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/splash-any-1536-v16.png','icons/icon.svg','icons/icon-any-1024-v14.png','icons/icon-maskable-1024-v14.png'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL.map(p=>new URL(p,ROOT).href))).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('mindmap-v')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);if(url.pathname.startsWith(new URL('api/',ROOT).pathname))return;if(event.request.method!=='GET'||url.origin!==ROOT.origin||!url.pathname.startsWith(ROOT.pathname))return;
 event.respondWith((async()=>{const cache=await caches.open(CACHE);
  try{const response=await fetch(event.request);if(response.ok)await cache.put(event.request.mode==='navigate'?ROOT.href:event.request,response.clone());return response}
  catch(error){const hit=await cache.match(event.request.mode==='navigate'?ROOT.href:event.request);if(hit)return hit;throw error}
 })());
});
