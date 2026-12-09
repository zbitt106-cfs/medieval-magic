// Medieval Magic service worker. BUILD is stamped after each production build
// with a hash of index.html, so every deploy gets a new cache name and a
// byte-changed worker. Phones drop the old cache and pick up the new build.
// The page is network-first. The cache is only used offline or if the network hangs.
const BUILD='dea69fb2aaae';
const CACHE='mm-'+BUILD;
const CORE=['./','index.html','manifest.json','icons/favicon-32.png','icons/icon-192.png','icons/icon-512.png','icons/icon-maskable-512.png','icons/apple-touch-icon.png',
  'icons/splash-1320x2868.png','icons/splash-2868x1320.png',
  'screens/title.webp','screens/creation.webp','screens/map.webp',
  'screens/splash-tall.webp','screens/splash-wide.webp',
  // Castle-gate save menu. Cover-fit, cropped toward the bottom-right gate.
  // tall 1290x2796, wide 2560x1440.
  'screens/save-tall.webp','screens/save-wide.webp',
  'screens/tile-snow.webp','screens/tile-glacier.webp','screens/tile-frostrock.webp','screens/tile-mud.webp',
  'screens/tile-swamp.webp','screens/tile-bog.webp','screens/tile-ash.webp','screens/tile-lava.webp'];
// music/*.m4a is not precached (the tracks are several megabytes). The fetch
// handler below stores each file in this cache the first time it is played.
const BASE=new URL('./',self.location).href;
const abs=p=>new URL(p,BASE).href;
const PAGES=new Set([abs('./'),abs('index.html')]);
const ASSETS=new Set(CORE.filter(p=>p!=='./'&&p!=='index.html').map(abs));
async function precache(c){
  const files=CORE.slice();
  const man=await fetch(new Request(abs('art/manifest.json'),{cache:'reload'}));
  if(!man.ok)throw new Error('precache art/manifest.json '+man.status);
  await c.put(abs('art/manifest.json'),man.clone());
  const list=await man.json();
  for(const p of list)files.push(p);
  await Promise.all(files.map(p=>
    fetch(new Request(abs(p),{cache:'reload'})).then(r=>{if(r.ok)return c.put(abs(p==='./'?'index.html':p),r);if(p==='./'||p==='index.html'||String(p).startsWith('art/'))throw new Error('precache '+p+' '+r.status);})
  ));
}
self.addEventListener('install',e=>{
  e.waitUntil(caches.open(CACHE).then(precache).then(()=>self.skipWaiting()));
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
  if(h.includes('/music/')&&h.endsWith('.m4a')){e.respondWith(caches.open(CACHE).then(c=>c.match(h).then(m=>m||fetch(r).then(res=>{if(res&&res.ok)c.put(h,res.clone());return res;}))));return;}
  if(ASSETS.has(h)||h.includes('/art/'))e.respondWith(caches.match(h).then(m=>m||fetch(r)));
});
self.addEventListener('message',e=>{if(e.data==='build'&&e.source)e.source.postMessage({build:BUILD});});
