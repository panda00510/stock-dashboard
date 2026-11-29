// Panda 看盘 Service Worker：只管外壳，/api/* 一律不经过这里（数据缓存由页面里的 IndexedDB SWR 负责）。
// 策略：
//  · 页面 '/'：有缓存就立刻用缓存（秒开），后台取新的，版本号变了通知页面提示刷新；没缓存才走网络；
//  · /app.js?v=… /lwc.js?v=…：地址带版本号，缓存优先（内容永不变）；新版本地址不同，自然取新的，并清掉旧版本；
//  · /sectors.json：先给缓存，后台更新。
// 改了本文件的策略把 V 加 1；激活时清掉旧缓存并立刻接管所有页面（skipWaiting + clients.claim）。
const V = 'panda-shell-v10';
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
    // 页面壳子：有缓存就立刻用缓存（秒开，不等 Render 的 0.3~3 秒），后台取新的；发现版本号变了通知页面提示刷新
    const build = t => (t.match(/name="build" content="([^"]+)"/) || [])[1];
    e.respondWith((async () => {
      const c = await caches.open(V), old = await c.match('/');
      const net = fetch(r).then(async res => {
        if (res.ok) {
          const t = await res.clone().text(); await c.put('/', res.clone());
          if (old && build(t) && build(await old.clone().text()) !== build(t)) for (const w of await self.clients.matchAll({ type: 'window' })) w.postMessage({ type: 'shell-updated' });
        }
        return res;
      });
      if (old) { e.waitUntil(net.catch(() => {})); return old; }
      return net;
    })());
  } else if (isAsset(u)) {
    e.respondWith((async () => {
      const c = await caches.open(V);
      const hit = await c.match(r); if (hit) return hit;
      const res = await fetch(r);
      if (res.ok) { for (const k of await c.keys()) if (new URL(k.url).pathname === u.pathname) await c.delete(k); await c.put(r, res.clone()); }
      return res;
    })());
  } else if (u.pathname === '/sectors.json' || u.pathname === '/about.json') {
    e.respondWith((async () => {
      const c = await caches.open(V), old = await c.match(r);
      const net = fetch(r).then(async res => { if (res.ok) await c.put(r, res.clone()); return res; });
      if (!old) return net;
      e.waitUntil(net.catch(() => {}));
      return old;
    })());
  }
});
