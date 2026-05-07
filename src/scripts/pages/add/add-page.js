import { api } from '../../data/api.js';
import { auth } from '../../utils/auth.js';
import { withViewTransition, qs } from '../../utils/index.js';
import { outboxAdd } from '../../utils/idb.js';

let map, clickMarker, mediaStream;

export default function AddPage(){
  return `
  <section class="card" aria-labelledby="add-title">
    <h1 id="add-title">Tambah Story</h1>
    <div class="grid grid-2">
      <form id="add-form" novalidate class="card">
        <div class="form-group">
          <label for="description">Deskripsi</label>
          <textarea id="description" name="description" required rows="3" placeholder="Ceritakan sesuatu..."></textarea>
        </div>
        <div class="form-group">
          <label for="photo">Foto (≤ 1MB)</label>
          <input id="photo" name="photo" type="file" accept="image/*" required />
          <div class="form-help">Atau gunakan kamera langsung.</div>
          <div class="form-group">
            <button id="camera-btn" type="button" class="btn secondary">Gunakan Kamera</button>
            <video id="camera" playsinline muted class="card" style="display:none;max-width:100%;border-radius:12px"></video>
            <canvas id="snapshot" style="display:none"></canvas>
          </div>
        </div>
        <div class="form-group">
          <label for="lat">Latitude</label>
          <input id="lat" name="lat" type="number" step="any" readonly />
        </div>
        <div class="form-group">
          <label for="lon">Longitude</label>
          <input id="lon" name="lon" type="number" step="any" readonly />
          <div class="form-help">Klik pada peta untuk memilih koordinat.</div>
        </div>
        <div class="form-group">
          <button class="btn" type="submit">Kirim</button>
          <button id="stop-camera" class="btn ghost" type="button">Matikan Kamera</button>
        </div>
        <div id="alert" role="status" aria-live="polite"></div>
      </form>
      <div><div id="map" class="map" role="application" aria-label="Peta untuk memilih lokasi"></div></div>
    </div>
  </section>`;
}

export function mountAddPage(){
  map = L.map('map').setView([-6.2, 106.8], 11);
  const base1 = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{ attribution:'&copy; OpenStreetMap' }).addTo(map);
  const base2 = L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',{ attribution:'&copy; CARTO' });
  const base3 = L.tileLayer('https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png',{ attribution:'&copy; OSM HOT' });
  L.control.layers({ OSM:base1, 'Carto Dark':base2, 'OSM HOT':base3 }).addTo(map);

  map.on('click', (e)=>{
    const { lat, lng } = e.latlng;
    qs('#lat').value = lat.toFixed(6);
    qs('#lon').value = lng.toFixed(6);
    if (clickMarker) clickMarker.setLatLng(e.latlng);
    else clickMarker = L.marker(e.latlng).addTo(map).bindPopup('Lokasi dipilih').openPopup();
  });

  const form = document.getElementById('add-form');
  const alert = document.getElementById('alert');

  form.addEventListener('submit', async (e)=>{
    e.preventDefault();
    alert.textContent = '';

    // ambil file (atau snapshot)
    let file = form.photo.files[0];
    const canvas = document.getElementById('snapshot');
    if (canvas.style.display !== 'none'){
      const blob = await new Promise(res=> canvas.toBlob(res,'image/jpeg',0.9));
      file = new File([blob], 'camera.jpg', { type:'image/jpeg' });
    }

    // validasi
    const desc = form.description.value.trim();
    if(!desc){ alert.innerHTML = `<div class="form-error">Deskripsi wajib diisi.</div>`; return; }
    if(!file){ alert.innerHTML = `<div class="form-error">Pilih foto atau gunakan kamera.</div>`; return; }
    if(file.size>1024*1024){ alert.innerHTML = `<div class="form-error">Ukuran foto > 1MB.</div>`; return; }

    const lat = parseFloat(form.lat.value||''); 
    const lon = parseFloat(form.lon.value||'');

    // payload untuk API & outbox
    const payload = {
      description: desc,
      file,                       // <- simpan File/Blob agar SW bisa POST FormData
      lat: isNaN(lat)?undefined:lat,
      lon: isNaN(lon)?undefined:lon,
      asGuest: !auth.isLoggedIn(),
      token: auth.token || null,
      fileName: file.name
    };

    try{
      // normal online submit
      const res = await api.addStory(payload);
      alert.innerHTML = `<div class="form-success">${res.message||'Berhasil menambah story.'}</div>`;
      stopCamera(); 
      await withViewTransition(()=>{ window.location.hash = '#/'; });
    }catch(err){
      // === OFFLINE / FETCH ERROR FALLBACK ===
      // Jangan hanya cek navigator.onLine. Anggap offline juga kalau:
      // - status === 0 (TypeError / CORS fail)
      // - status >= 500 (server down)
      // - pesan berisi 'Failed to fetch'
      const consideredOffline =
        !navigator.onLine ||
        err.status === 0 ||
        (err.status >= 500) ||
        /Failed to fetch/i.test(err.message || '');

      if (consideredOffline) {
        try{
          await outboxAdd(payload);
          const reg = await navigator.serviceWorker.ready;
          try { await reg.sync.register('sync-outbox'); } catch {}
          alert.innerHTML = `<div class="form-success">Tidak ada koneksi. Story disimpan offline & akan diunggah otomatis saat online.</div>`;
          stopCamera(); 
          setTimeout(()=>{ window.location.hash = '#/'; }, 900);
          return;
        }catch(e2){
          // jatuhkan ke error umum di bawah
        }
      }
      alert.innerHTML = `<div class="form-error">${err.data?.message || err.message || 'Gagal menambah story.'}</div>`;
    }
  });

  const cameraBtn = document.getElementById('camera-btn');
  const stopBtn = document.getElementById('stop-camera');
  const video = document.getElementById('camera');
  const canvas = document.getElementById('snapshot');

  cameraBtn.addEventListener('click', async ()=>{
    if(mediaStream){
      canvas.width = video.videoWidth; canvas.height = video.videoHeight;
      canvas.getContext('2d').drawImage(video,0,0); canvas.style.display='block';
      alert('Gambar diambil dari kamera.'); return;
    }
    if(!navigator.mediaDevices?.getUserMedia){ alert('Kamera tidak didukung.'); return; }
    mediaStream = await navigator.mediaDevices.getUserMedia({ video:true, audio:false });
    video.srcObject = mediaStream; video.style.display='block'; await video.play();
  });
  stopBtn.addEventListener('click', ()=> stopCamera());
}

export function unmountAddPage(){ stopCamera(); if(map){ map.remove(); map=null; } }

function stopCamera(){
  const video = document.getElementById('camera'); const canvas = document.getElementById('snapshot');
  canvas.style.display='none';
  if(mediaStream){ mediaStream.getTracks().forEach(t=>t.stop()); mediaStream=null; }
  if(video){ video.pause(); video.srcObject=null; video.style.display='none'; }
}
