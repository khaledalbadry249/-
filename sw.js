// Only this test folder's app shell is managed here. Fonts, recitation audio,
// and API requests continue through the app's existing network/storage paths.
const scope=new URL(self.registration.scope);
const prefix=`mushaf-test-shell:${scope.pathname}:`;
const cacheName=prefix+'4b51d51e52aeb182';
const core=["index.html", "manifest.webmanifest", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "apple-touch-icon.png"].map(name=>new URL(name,scope).href);
const shell=core[0];
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(cacheName);
    await cache.addAll(core.map(url=>new Request(url,{cache:'reload'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const key of await caches.keys()){
      if(key.startsWith(prefix)&&key!==cacheName)await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||request.headers.has('range'))return;
  const url=new URL(request.url);
  if(url.origin!==scope.origin)return;
  const clean=url.origin+url.pathname;
  const appNavigation=request.mode==='navigate'&&(clean===scope.href||clean===shell);
  if(!appNavigation&&!core.includes(clean))return;
  const key=appNavigation?shell:clean;
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName);
    try{
      const response=await fetch(request);
      if(response.ok&&!response.redirected){
        try{await cache.put(key,response.clone())}catch{}
      }
      return response;
    }catch(error){
      const hit=await cache.match(key);
      if(hit)return hit;
      throw error;
    }
  })());
});
