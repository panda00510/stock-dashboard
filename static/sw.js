// Panda 看盘 Service Worker：只管外壳，/api/* 一律不经过这里（数据缓存由页面里的 IndexedDB SWR 负责）。
// 策略：
//  · 页面 '/'：网络优先，3 秒内没回来（Render 冷启动）就用缓存的壳子 —— 有网时永远拿到最新版 index.html，不会卡在旧代码；
//  · /app.js?v=… /lwc.js?v=…：地址带版本号，缓存优先（内容永不变）；新版本地址不同，自然取新的，并清掉旧版本；
//  · /sectors.json：先给缓存，后台更新。
// 改了本文件的策略把 V 加 1；激活时清掉旧缓存并立刻接管所有页面（skipWaiting + clients.claim）。
const V = 'panda-shell-v2';
const isAsset = u => /^\/(app|lwc)\.js$/.test(u.pathname);

self.addEventListener('install', e => { self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== V) await caches.delete(k);
  await self.clients.claim();
})()));

const timeout = (p, ms) => new Promise((ok, no) => { const t = setTimeout(() => no(new Error('timeout')), ms); p.then(v => { clearTimeout(t); ok(v); }, e => { clearTimeout(t); no(e); }); });

self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  if (r.mode === 'navigate' || u.pathname === '/' || u.pathname === '/index.html') {
    e.respondWith((async () => {
      const c = await caches.open(V);
      const net = fetch(r).then(async res => { if (res.ok) await c.put('/', res.clone()); return res; });
      try { return await timeout(net, 3000); }
      catch { const old = await c.match('/'); if (old) { e.waitUntil(net.catch(() => {})); return old; } return net; }
    })());
  } else if (isAsset(u)) {
    e.respondWith((async () => {
      const c = await caches.open(V);
      const hit = await c.match(r); if (hit) return hit;
      const res = await fetch(r);
      if (res.ok) { for (const k of await c.keys()) if (new URL(k.url).pathname === u.pathname) await c.delete(k); await c.put(r, res.clone()); }
      return res;
    })());
  } else if (u.pathname === '/sectors.json') {
    e.respondWith((async () => {
      const c = await caches.open(V), old = await c.match(r);
      const net = fetch(r).then(async res => { if (res.ok) await c.put(r, res.clone()); return res; });
      if (!old) return net;
      e.waitUntil(net.catch(() => {}));
      return old;
    })());
  }
});
