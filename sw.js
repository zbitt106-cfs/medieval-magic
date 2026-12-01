// Medieval Magic service worker. BUILD is stamped after each production build
// with a hash of index.html, so every deploy gets a new cache name and a
// byte-changed worker. Phones drop the old cache and pick up the new build.
// The page is network-first. The cache is only used offline or if the network hangs.
const BUILD='57a60d2f9d47';
const CACHE='mm-'+BUILD;
const CORE=['./','index.html','manifest.json','icons/icon-192.png','icons/icon-512.png','icons/icon-maskable-512.png','icons/apple-touch-icon.png',
  'icons/splash-1320x2868.png','icons/splash-2868x1320.png'];
const BASE=new URL('./',self.location).href;
const abs=p=>new URL(p,BASE).href;
const PAGES=new Set([abs('./'),abs('index.html')]);
const ASSETS=new Set(CORE.filter(p=>p!=='./'&&p!=='index.html').map(abs));
self.addEventListener('install',e=>{
  e.waitUntil(caches.open(CACHE).then(c=>Promise.all(CORE.map(p=>
    fetch(new Request(abs(p),{cache:'reload'})).then(r=>{if(r.ok)return c.put(abs(p==='./'?'index.html':p),r);if(p==='./'||p==='index.html')throw new Error('precache '+p+' '+r.status);})
  ))).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('mm-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
function netFirst(){
  const key=abs('index.html');
  const net=fetch(new Request(key,{cache:'no-cache',credentials:'same-origin'})).then(r=>{
    if(r&&r.ok){const cp=r.clone();caches.has(CACHE).then(h=>h&&caches.open(CACHE).then(c=>c.put(key,cp))).catch(()=>{});}return r;});
  const slow=new Promise(res=>setTimeout(res,6000)).then(()=>caches.match(key)).then(m=>m||net);
  return Promise.race([net.catch(()=>caches.match(key).then(m=>m||Promise.reject(new Error('offline')))),slow]);
}
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;
  const u=new URL(r.url);u.search='';u.hash='';const h=u.href;
  if(PAGES.has(h)){e.respondWith(netFirst());return;}
  if(ASSETS.has(h))e.respondWith(caches.match(h,{cacheName:CACHE}).then(m=>m||fetch(r)));
});
self.addEventListener('message',e=>{if(e.data==='build'&&e.source)e.source.postMessage({build:BUILD});});
