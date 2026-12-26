// Only this test folder's app shell is managed here. Fonts, recitation audio,
// and API requests continue through the app's existing network/storage paths.
const scope=new URL(self.registration.scope);
const prefix=`mushaf-test-shell:${scope.pathname}:`;
const cacheName=prefix+'mushaf-pages-4a5e78dca29e';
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
  if(appNavigation){
    const cached=caches.open(cacheName).then(async cache=>({cache,hit:await cache.match(shell)})).catch(()=>({}));
    const network=cached.then(async ({cache})=>{
      const response=await fetch(request,{cache:'no-cache',signal:AbortSignal.timeout(10000)});
      if(cache&&response.ok&&!response.redirected&&(response.headers.get('content-type')||'').includes('text/html')){
        // Store the complete response before it can replace the working shell.
        return {response,stored:cache.put(shell,response.clone()).catch(()=>{})};
      }
      return {response};
    });
    event.waitUntil(network.then(({stored})=>stored).catch(()=>{}));
    // Installed launches should never wait on a stalled connection if the shell is cached.
    event.respondWith(cached.then(async ({hit})=>hit||(await network).response));
    return;
  }
  const key=clean;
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
