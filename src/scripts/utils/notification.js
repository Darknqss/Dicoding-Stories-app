// src/scripts/utils/notification.js
import { API_BASE, VAPID_PUBLIC_KEY } from './config.js';
import { auth } from './auth.js';

/** Util kecil */
const toB64 = (buf) => btoa(String.fromCharCode.apply(null, new Uint8Array(buf)));
const b64UrlToUint8 = (base64String) => {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
};

const SUB_KEY = 'ds_push_subscribed'; // untuk persist status tombol

export function isPushSupported() {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

async function ensureSW() {
  if (!isPushSupported()) throw new Error('Browser tidak mendukung Push API / Service Worker.');
  // sw.js harus berada di /public/sw.js → di-serve sebagai /sw.js
  await navigator.serviceWorker.register('/sw.js');
  return navigator.serviceWorker.ready;
}

export async function getPushStatus() {
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    return !!sub || localStorage.getItem(SUB_KEY) === '1';
  } catch {
    return false;
  }
}

/** Mendaftarkan push subscription (guest tetap boleh; server subscribe hanya saat login) */
export async function subscribePush() {
  const ready = await ensureSW();

  // Minta izin notifikasi (jika belum)
  if (Notification.permission === 'default') {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') {
      throw new Error('Izin notifikasi ditolak.');
    }
  } else if (Notification.permission !== 'granted') {
    throw new Error('Izin notifikasi ditolak.');
  }

  // Cek sudah subscribe?
  let sub = await ready.pushManager.getSubscription();
  if (!sub) {
    sub = await ready.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: b64UrlToUint8(VAPID_PUBLIC_KEY),
    });
  }

  // Jika login → kirim ke server
  if (auth.isLoggedIn()) {
    await fetch(`${API_BASE}/notifications/subscribe`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${auth.token}`,
      },
      body: JSON.stringify({
        endpoint: sub.endpoint,
        keys: {
          p256dh: toB64(sub.getKey('p256dh')),
          auth: toB64(sub.getKey('auth')),
        },
      }),
    }).then(async (r) => {
      const j = await r.json().catch(() => ({}));
      if (!r.ok || j.error) throw new Error(j.message || 'Gagal mendaftarkan notifikasi ke server.');
    });
  }

  localStorage.setItem(SUB_KEY, '1');
  return true;
}

/** Membatalkan subscription (dan laporkan ke server jika login) */
export async function unsubscribePush() {
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) {
    localStorage.removeItem(SUB_KEY);
    return true;
  }

  // Jika login → beri tahu server
  if (auth.isLoggedIn()) {
    try {
      await fetch(`${API_BASE}/notifications/subscribe`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${auth.token}`,
        },
        body: JSON.stringify({ endpoint: sub.endpoint }),
      });
    } catch {
      /* abaikan error server-side saat unsub */
    }
  }

  await sub.unsubscribe();
  localStorage.removeItem(SUB_KEY);
  return true;
}
