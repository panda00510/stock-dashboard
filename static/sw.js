// Panda 看盘 Service Worker：只管外壳，stale-while-revalidate（Render 冷启动时壳子也能瞬间出来）。
// /api/* 一律不经过这里（数据缓存由页面里的 IndexedDB SWR 负责，避免两层缓存打架）。
// 升级：外壳文件改了不用动这里（后台重新验证 + 页面提示“有新版本”）；改了本文件的缓存策略再把 V 加 1，激活时清掉旧缓存。
const V = 'panda-shell-v1';
const SHELL = ['/', '/app.js', '/lwc.js', '/sectors.json'];
const NOTIFY = new Set(['/', '/app.js', '/lwc.js']); // sectors.json 是数据，变了不打扰用户

// skipWaiting 是安全的：页面的 JS 启动时已全部加载，没有按需加载的分块，不会出现新旧脚本混用
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).catch(() => {})); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k))))));

self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  const key = u.pathname === '/index.html' ? '/' : u.pathname;
  if (!SHELL.includes(key)) return; // 包括 /api/*：直接走网络
  e.respondWith(caches.open(V).then(async c => {
    const old = await c.match(key);
    const net = fetch(r).then(async res => {
      if (res.ok) {
        await c.put(key, res.clone());
        if (old && NOTIFY.has(key) && old.headers.get('ETag') !== res.headers.get('ETag')) {
          for (const w of await self.clients.matchAll({ type: 'window' })) w.postMessage({ type: 'shell-updated' });
        }
      }
      return res;
    });
    if (!old) return net;
    e.waitUntil(net.catch(() => {}));
    return old;
  }));
});
