// Internet dulu (biar selalu versi terbaru), cache dipakai kalau offline. API Supabase tidak disentuh.
const C='hl-11',LIB='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js';
const AWAL=['./','cloud.js?v=19','style.css?v=1','manifest.json?v=3','icon-192.png?v=2','icon-512.png?v=2','privacy.html',LIB];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>Promise.all(AWAL.map(u=>c.add(u).catch(()=>{})))))});
// alamat github.io dipakai bersama app lain: hapus hanya cache berawalan hl-
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('hl-')&&k!==C).map(k=>caches.delete(k)))).then(()=>clients.claim())));
self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url),sendiri=u.origin===location.origin;
  if(r.method!=='GET'||!(sendiri||/^(cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com)$/.test(u.hostname)))return;
  e.respondWith(fetch(r,sendiri?{cache:'no-cache'}:undefined).then(res=>{if(res.ok||res.type==='opaque'){const s=res.clone();caches.open(C).then(c=>c.put(r,s))}return res})
    .catch(async()=>await caches.match(r)||(r.mode==='navigate'&&await caches.match('./'))||Response.error()));
});
