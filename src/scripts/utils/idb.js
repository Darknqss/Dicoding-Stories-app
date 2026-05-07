// src/scripts/utils/idb.js
const DB_NAME = 'ds_idb';
const DB_VER  = 2;

function openDB() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, DB_VER);
    r.onupgradeneeded = () => {
      const db = r.result;
      if (!db.objectStoreNames.contains('favorites'))
        db.createObjectStore('favorites', { keyPath: 'id' }); // id story
      if (!db.objectStoreNames.contains('outbox'))
        db.createObjectStore('outbox', { keyPath: 'id', autoIncrement: true });
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

/* ---------- FAVORITES (tetap) ---------- */
export async function favAdd(item){
  const data = {
    id: item.id,
    name: item.name || 'Anonim',
    description: item.description || '',
    photoUrl: item.photoUrl || '',
    createdAt: item.createdAt || new Date().toISOString(),
    lat: typeof item.lat === 'number' ? item.lat : undefined,
    lon: typeof item.lon === 'number' ? item.lon : undefined
  };
  const db = await openDB();
  return new Promise((res, rej)=>{
    const tx = db.transaction('favorites','readwrite');
    tx.objectStore('favorites').put(data);
    tx.oncomplete = ()=> res(true);
    tx.onerror = ()=> rej(tx.error);
  });
}
export async function favRemove(id){
  const db = await openDB();
  return new Promise((res, rej)=>{
    const tx = db.transaction('favorites','readwrite');
    tx.objectStore('favorites').delete(id);
    tx.oncomplete = ()=> res(true);
    tx.onerror = ()=> rej(tx.error);
  });
}
export async function favGet(id){
  const db = await openDB();
  return new Promise((res, rej)=>{
    const tx = db.transaction('favorites','readonly');
    const rq = tx.objectStore('favorites').get(id);
    rq.onsuccess = ()=> res(rq.result || null);
    rq.onerror = ()=> rej(rq.error);
  });
}
export async function favAll({ search='', sort='new' }={}){
  const db = await openDB();
  return new Promise((res, rej)=>{
    const tx = db.transaction('favorites','readonly');
    const rq = tx.objectStore('favorites').getAll();
    rq.onsuccess = ()=>{
      let arr = rq.result || [];
      const s = (search||'').trim().toLowerCase();
      if (s) {
        arr = arr.filter(it =>
          (it.name||'').toLowerCase().includes(s) ||
          (it.description||'').toLowerCase().includes(s)
        );
      }
      if (sort === 'name') {
        arr.sort((a,b)=> (a.name||'').localeCompare(b.name||''));
      } else {
        arr.sort((a,b)=> new Date(b.createdAt) - new Date(a.createdAt)); // newest first
      }
      res(arr);
    };
    rq.onerror = ()=> rej(rq.error);
  });
}

/* ---------- OUTBOX (untuk add story offline) ---------- */
export async function outboxAdd(payload){
  const db = await openDB();
  return new Promise((res, rej)=>{
    const tx = db.transaction('outbox','readwrite');
    tx.objectStore('outbox').add(payload);
    tx.oncomplete = ()=> res(true);
    tx.onerror = ()=> rej(tx.error);
  });
}
export async function outboxAll(){
  const db = await openDB();
  return new Promise((res, rej)=>{
    const tx = db.transaction('outbox','readonly');
    const rq = tx.objectStore('outbox').getAll();
    rq.onsuccess = ()=> res(rq.result || []);
    rq.onerror = ()=> rej(rq.error);
  });
}
export async function outboxDelete(id){
  const db = await openDB();
  return new Promise((res, rej)=>{
    const tx = db.transaction('outbox','readwrite');
    tx.objectStore('outbox').delete(id);
    tx.oncomplete = ()=> res(true);
    tx.onerror = ()=> rej(tx.error);
  });
}
