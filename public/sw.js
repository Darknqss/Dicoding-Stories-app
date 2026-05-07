const SW_VERSION   = 'v15';
const CACHE_STATIC = `static-${SW_VERSION}`;
const CACHE_RUNTIME= `runtime-${SW_VERSION}`;
const CACHE_API    = `api-${SW_VERSION}`;
const API_BASE     = 'https://story-api.dicoding.dev';


const APP_SHELL = [
  '/', '/index.html',
  '/src/styles/styles.css',
  '/src/scripts/index.js',
  '/src/scripts/app.js',
  '/src/scripts/routes/routes.js',
  '/src/scripts/routes/url-parser.js',
  '/src/scripts/pages/home/home-page.js',
  '/src/scripts/pages/home/home-presenter.js',
  '/src/scripts/pages/add/add-page.js',
  '/src/scripts/pages/auth/login-page.js',
  '/src/scripts/pages/auth/register-page.js',
  '/src/scripts/pages/about/about-page.js',
  '/src/scripts/utils/index.js',
  '/src/scripts/utils/auth.js',
  '/src/scripts/utils/config.js',
  '/src/scripts/utils/notification.js',
  '/src/scripts/utils/idb.js',
  '/src/public/images/icon-192.png',
  '/src/public/images/icon-512.png',
  '/src/public/images/logo.png',
  '/src/public/images/favicon.png'
];


self.addEventListener('install', (evt) => {
  evt.waitUntil((async () => {
    const c = await caches.open(CACHE_STATIC);
    try { await c.addAll(APP_SHELL); } catch (e) { /* abaikan miss saat dev */ }
    self.skipWaiting();
  })());
});


self.addEventListener('activate', (evt) => {
  evt.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.map(k => {
      const keep = [CACHE_STATIC, CACHE_RUNTIME, CACHE_API];
      if (!keep.includes(k)) return caches.delete(k);
    }));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (evt) => {
  const req = evt.request;
  const url = new URL(req.url);


  if (req.mode === 'navigate') {
    evt.respondWith((async () => {
      try {
        const net = await fetch(req);
        const cache = await caches.open(CACHE_STATIC);
        cache.put('/', net.clone());
        cache.put('/index.html', net.clone());
        return net;
      } catch {
        return (await caches.match('/index.html')) ||
               (await caches.match('/')) ||
               new Response('<h1>Offline</h1>', { headers:{'Content-Type':'text/html'} });
      }
    })());
    return;
  }

  if (url.origin === location.origin) {
    evt.respondWith((async () => {
      const hit = await caches.match(req);
      if (hit) return hit;
      try {
        const net = await fetch(req);
        const cache = await caches.open(CACHE_RUNTIME);
        cache.put(req, net.clone());
        return net;
      } catch {
        return hit || new Response('', { status: 504 });
      }
    })());
    return;
  }

 
  if (url.hostname === 'story-api.dicoding.dev') {
    evt.respondWith((async () => {
      try {
        const net = await fetch(req);
        const cache = await caches.open(CACHE_API);
        cache.put(req, net.clone());
        return net;
      } catch {
        const hit = await caches.match(req);
        if (hit) return hit;
        if (req.method === 'GET' && url.pathname.startsWith('/v1/stories')) {
          // graceful fallback list kosong
          return new Response(JSON.stringify({ error:false, listStory:[] }), {
            headers:{'Content-Type':'application/json'}
          });
        }
        return new Response('', { status: 504 });
      }
    })());
    return;
  }
});


const DB_NAME = 'ds_idb';
const DB_VER  = 2;

function idbOpen(){
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, DB_VER);
    r.onupgradeneeded = () => {
      const db = r.result;
      if (!db.objectStoreNames.contains('outbox'))
        db.createObjectStore('outbox', { keyPath:'id', autoIncrement:true });
      if (!db.objectStoreNames.contains('favorites'))
        db.createObjectStore('favorites', { keyPath:'id' });
    };
    r.onsuccess = () => res(r.result);
    r.onerror   = () => rej(r.error);
  });
}

async function outboxGetAll(){
  const db = await idbOpen();
  return new Promise((res, rej) => {
    const tx = db.transaction('outbox','readonly');
    const rq = tx.objectStore('outbox').getAll();
    rq.onsuccess = () => res(rq.result || []);
    rq.onerror   = () => rej(rq.error);
  });
}
async function outboxDelete(id){
  const db = await idbOpen();
  return new Promise((res, rej) => {
    const tx = db.transaction('outbox','readwrite');
    tx.objectStore('outbox').delete(id);
    tx.oncomplete = () => res(true);
    tx.onerror    = () => rej(tx.error);
  });
}


self.addEventListener('sync', (evt) => {
  if (evt.tag === 'sync-outbox') {
    evt.waitUntil(syncOutbox());
  }
});

async function syncOutbox(){
  const items = await outboxGetAll();
  for (const it of items) {
    try {
      const form = new FormData();
      form.append('description', it.description || '');
      if (it.file) form.append('photo', it.file, it.fileName || 'offline.jpg');
      if (typeof it.lat === 'number') form.append('lat', it.lat);
      if (typeof it.lon === 'number') form.append('lon', it.lon);

      const url = `${API_BASE}/v1${it.asGuest ? '/stories/guest' : '/stories'}`;
      const headers = it.token ? { Authorization: `Bearer ${it.token}` } : undefined;

      const res = await fetch(url, { method:'POST', headers, body: form });
      if (!res.ok) throw new Error(`Upload gagal: ${res.status}`);

      await outboxDelete(it.id);
      try {
        await self.registration.showNotification('Story terkirim', {
          body: (it.description || '').slice(0, 80) || 'Berhasil sinkron.',
          icon: '/src/public/images/icon-192.png',
          badge: '/src/public/images/icon-192.png',
          data: { url: '/#/' }
        });
      } catch {}
    } catch (err) {

      console.warn('[SW] Gagal sync 1 item → retry nanti:', err && err.message ? err.message : err);
    }
  }
}


self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data?.json() || {}; }
  catch { data = { title: event.data?.text() || 'Dicoding Stories', options: {} }; }

  const title = data.title || 'Dicoding Stories';
  const options = Object.assign({
    body: 'Story baru berhasil dibuat.',
    icon: '/src/public/images/icon-192.png',
    badge: '/src/public/images/icon-192.png',
    data: { url: '/#/' }
  }, data.options || {});

  event.waitUntil(self.registration.showNotification(title, options));
});


self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const target = (e.notification.data && e.notification.data.url) ? e.notification.data.url : '/#/';
  const absolute = new URL(target, self.registration.scope).href;

  e.waitUntil((async () => {
    const wins = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    const existing = wins.find(w => w.url.startsWith(self.registration.scope));
    if (existing) {
      try { await existing.navigate(absolute); } catch {}
      return existing.focus();
    }
    return clients.openWindow(absolute);
  })());
});
