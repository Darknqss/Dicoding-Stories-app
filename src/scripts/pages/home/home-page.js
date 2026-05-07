// src/scripts/pages/home/home-page.js
import HomePresenter from './home-presenter.js';
import { timeAgo, el, qs, qsa } from '../../utils/index.js';
import { subscribePush, unsubscribePush, getPushStatus } from '../../utils/notification.js';
import { auth } from '../../utils/auth.js';
import { favAdd, favRemove, favGet, favAll } from '../../utils/idb.js';

let presenter, map, markersLayer;
let markerById = new Map(); // id -> Leaflet marker
let alertTimer; // legacy (unused for toast, but keep if needed elsewhere)

export default function HomePage(){
  return `
  <section class="list-vertical">
    <!-- MAP -->
    <section class="card">
      <div id="map" class="map" role="application" aria-label="Peta cerita"></div>
    </section>

    <!-- LIST -->
    <section class="card" aria-labelledby="list-title">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
        <h1 id="list-title" style="margin:0">Story Terbaru</h1>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button id="reload" class="btn ghost" type="button">Muat Ulang</button>
          <button id="push" class="btn secondary" type="button">Aktifkan Notifikasi</button>
        </div>
      </div>

      <div class="form-group" style="margin-top:12px">
        <label for="filter">Cari</label>
        <input id="filter" placeholder="Ketik nama atau deskripsi" />
      </div>
      <div class="form-group form-inline">
        <label for="loc-only">Tampilkan hanya story yang punya lokasi</label>
        <input id="loc-only" type="checkbox" checked />
      </div>

      <div id="list" class="list" aria-live="polite"></div>
      <!-- catatan: #alert tidak dipakai lagi karena toast global -->
    </section>

    <!-- FAVORITES -->
    <section class="card" aria-labelledby="fav-title">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
        <h2 id="fav-title" style="margin:0">Favorit Saya</h2>
        <div class="form-inline">
          <label for="fav-search">Cari</label>
          <input id="fav-search" placeholder="Ketik untuk mencari favorit" />
          <label for="fav-sort">Urut</label>
          <select id="fav-sort">
            <option value="new">Terbaru</option>
            <option value="name">Nama</option>
          </select>
        </div>
      </div>
      <div id="fav-list" class="list" aria-live="polite" style="margin-top:12px"></div>
    </section>
  </section>`;
}

export async function mountHomePage(){
  if (!auth.isLoggedIn()){
    window.location.hash = '#/login';
    return;
  }

  presenter = new HomePresenter({ renderList, renderMap, setLoading, showError });

  const getState = () => ({ withLocation: qs('#loc-only').checked, filterText: qs('#filter').value });

  // Reload & filter
  qs('#reload')?.addEventListener('click', ()=> presenter.load(getState()));
  qs('#filter')?.addEventListener('input', ()=> presenter.load(getState()));
  qs('#loc-only')?.addEventListener('change', ()=> presenter.load(getState()));

  // PUSH toggle
  const pushBtn = qs('#push');
  if (await getPushStatus()) {
    pushBtn.dataset.subscribed = '1';
    pushBtn.textContent = 'Matikan Notifikasi';
  }
  pushBtn?.addEventListener('click', async ()=>{
    try{
      if(pushBtn.dataset.subscribed === '1'){
        await unsubscribePush();
        pushBtn.dataset.subscribed='0';
        pushBtn.textContent='Aktifkan Notifikasi';
        showToast('Notifikasi dimatikan.');
        return;
      }
      await subscribePush();
      pushBtn.dataset.subscribed='1';
      pushBtn.textContent='Matikan Notifikasi';
      showToast('Notifikasi aktif.');
    }catch(err){
      showToast(err.message || 'Gagal mengubah status notifikasi.', 'error', 4000);
    }
  });

  // FAVORITES: search & sort
  qs('#fav-search')?.addEventListener('input', loadFav);
  qs('#fav-sort')?.addEventListener('change', loadFav);

  // EVENT DELEGATION — LIST
  qs('#list')?.addEventListener('click', async (e)=>{
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;
    const id = btn.dataset.id;
    if (!id) return;

    if (action === 'map') {
      openOnMap(id);
    } else if (action === 'fav-toggle') {
      const existed = await favGet(id);
      if (existed) {
        await favRemove(id);
        showToast('Dihapus dari favorit');
      } else {
        const card = btn.closest('.story-item');
        const data = {
          id,
          name: card?.querySelector('strong')?.textContent || 'Anonim',
          description: card?.querySelector('.story-desc')?.textContent || '',
          photoUrl: card?.querySelector('img')?.getAttribute('src') || '',
          createdAt: card?.querySelector('small')?.dataset?.iso || new Date().toISOString()
        };
        await favAdd(data);
        showToast('Ditambahkan ke favorit');
      }
      await loadFav();
    }
  });

  // EVENT DELEGATION — FAVORITES list
  qs('#fav-list')?.addEventListener('click', async (e)=>{
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;
    const id = btn.dataset.id;
    if (!id) return;

    if (action === 'fav-remove') {
      await favRemove(id);
      await loadFav();
      showToast('Favorit dihapus');
    } else if (action === 'map') {
      openOnMap(id);
    }
  });

  // initial load
  presenter.load({ withLocation: true });
  await loadFav();
}

export function unmountHomePage(){
  if(map){ map.remove(); map=null; }
  markerById.clear();
}

/* ====== FAVORITES RENDER ====== */
async function loadFav(){
  const search = qs('#fav-search')?.value || '';
  const sort = qs('#fav-sort')?.value || 'new';
  const items = await favAll({ search, sort });
  const wrap = qs('#fav-list');
  wrap.innerHTML = '';
  if(!items.length){ wrap.innerHTML = '<p>Belum ada favorit.</p>'; return; }
  items.forEach((s)=>{
    const it = el('article', { class:'story-item' }, [
      el('img', { src:s.photoUrl, alt:`Foto story favorit oleh ${s.name||'Anonim'}` }),
      el('div',{},[
        el('strong',{}, s.name || 'Anonim'),
        el('div', { class:'story-desc' }, s.description || '-'),
        el('small', { 'data-iso': s.createdAt }, timeAgo(s.createdAt)),
        el('div', { style:'margin-top:6px;display:flex;gap:8px;flex-wrap:wrap' }, [
          el('button', { class:'btn small ghost', 'data-action':'map', 'data-id': s.id }, 'Lihat di Peta'),
          el('button', { class:'btn small', 'data-action':'fav-remove', 'data-id': s.id }, 'Hapus Favorit')
        ])
      ])
    ]);
    wrap.appendChild(it);
  });
}

/* ====== LIST BERANDA RENDER ====== */
function setLoading(flag){
  const list=qs('#list');
  list.innerHTML = flag ? '<p>Memuat…</p>' : list.innerHTML;
}
function showError(msg){
  showToast(msg, 'error', 4000);
}
function renderList(items){
  const list = qs('#list');
  list.innerHTML='';
  if(!items.length){
    list.innerHTML='<p>Tidak ada data.</p>';
    return;
  }
  items.forEach((s)=>{
    const it = el('article', {
      class:'story-item',
      tabindex:'0',
      'data-id': s.id,
      'aria-label':`Story oleh ${s.name||'Anonim'}`
    }, [
      el('img', { src:s.photoUrl, alt:`Foto story oleh ${s.name||'Anonim'}` }),
      el('div',{},[
        el('strong',{}, s.name || 'Anonim'),
        el('div', { class:'story-desc' }, s.description || '-'),
        el('small', { 'data-iso': s.createdAt }, timeAgo(s.createdAt)),
        el('div', { style:'margin-top:6px;display:flex;gap:8px;flex-wrap:wrap' }, [
          el('button', { class:'btn small ghost', 'data-action':'map', 'data-id': s.id }, 'Lihat di Peta'),
          el('button', { class:'btn small', 'data-action':'fav-toggle', 'data-id': s.id }, '★ Favorit')
        ])
      ])
    ]);
    it.addEventListener('keydown', (e)=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); openOnMap(s.id); } });
    list.appendChild(it);
  });
}

/* ====== MAP ====== */
function renderMap(items){
  if(!map){
    map = L.map('map').setView([-2,118], 4);
    const base1 = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{ attribution:'&copy; OpenStreetMap' }).addTo(map);
    const base2 = L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',{ attribution:'&copy; CARTO' });
    const base3 = L.tileLayer('https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png',{ attribution:'&copy; OSM HOT' });
    L.control.layers({ OSM:base1, 'Carto Dark':base2, 'OSM HOT':base3 }).addTo(map);
  }
  if(!markersLayer){ markersLayer = L.layerGroup().addTo(map); }
  markersLayer.clearLayers();
  markerById.clear();

  const bounds = [];
  items.forEach((s)=>{
    if(typeof s.lat==='number' && typeof s.lon==='number'){
      const m = L.marker([s.lat, s.lon], { title: s.name || 'Story' })
        .bindPopup(`<strong>${s.name||'Anonim'}</strong><br/>${s.description||'-'}`);
      m.on('click', ()=> openOnMap(s.id, true));
      m.addTo(markersLayer);
      markerById.set(s.id, m);
      bounds.push([s.lat, s.lon]);
    }
  });
  if(bounds.length) map.fitBounds(bounds, { padding:[20,20] });
  else map.setView([-2,118], 4);
}

function openOnMap(id, fromMarker=false){
  // highlight card
  const node = qsa('.story-item').find(n => n.dataset.id === id);
  qsa('.story-item').forEach(n=> n.classList.remove('active'));
  node?.classList.add('active');
  node?.scrollIntoView({ behavior:'smooth', block:'center' });

  // open marker popup
  const m = markerById.get(id);
  if (m) {
    m.openPopup();
    try { map.flyTo(m.getLatLng(), Math.max(map.getZoom(), 8), { duration: 0.4 }); } catch {}
  } else if (!fromMarker) {
    showToast('Story ini tidak memiliki lokasi.', 'error', 2500);
  }
}

/* ====== Toast fixed top-center ====== */
function ensureToastWrap(){
  let n = document.getElementById('toast-wrap');
  if (!n) {
    n = document.createElement('div');
    n.id = 'toast-wrap';
    document.body.appendChild(n);
  }
  return n;
}
function showToast(message, type='success', duration=2200){
  const wrap = ensureToastWrap();
  const node = document.createElement('div');
  node.className = `${type === 'error' ? 'form-error' : 'form-success'} toast auto-hide`;
  node.setAttribute('role', 'status');
  node.setAttribute('aria-live', 'polite');
  node.textContent = message;
  wrap.appendChild(node);

  setTimeout(()=> {
    node.classList.add('fade-out');
    setTimeout(()=> { node.remove(); }, 400);
  }, duration);
}
