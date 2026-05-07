import { API_BASE } from '../utils/config.js';
import { auth } from '../utils/auth.js';

async function http(path, { method='GET', headers={}, body, isForm=false } = {}) {
  const h = new Headers(headers);
  if (!isForm) h.set('Content-Type', 'application/json');
  if (auth.isLoggedIn()) h.set('Authorization', `Bearer ${auth.token}`);

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: h,
    body: isForm ? body : (body ? JSON.stringify(body) : undefined),
  });

  const text = await res.text().catch(()=> '');
  let data = {};
  try { data = text ? JSON.parse(text) : {}; } catch { data = { message: text }; }

  if (res.status === 401) {
    auth.logout();
    if (location.hash !== '#/login') location.hash = '#/login';
  }
  if (!res.ok || data.error) {
    const err = new Error(data.message || `HTTP ${res.status}`);
    err.data = data; err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  register({ name, email, password }) {
    return http('/register', {
      method: 'POST',
      body: {
        name: String(name||'').trim(),
        email: String(email||'').trim(),
        password: String(password||'').trim()
      }
    });
  },
  login({ email, password }) {
    return http('/login', {
      method: 'POST',
      body: {
        email: String(email||'').trim(),
        password: String(password||'').trim()
      }
    });
  },
  stories({ page=1, size=30, location=0 } = {}) {
    return http(`/stories?page=${page}&size=${size}&location=${location}`, { method:'GET' });
  },
  story(id){ return http(`/stories/${id}`, { method:'GET' }); },
  addStory({ description, file, lat, lon, asGuest=false }){
    const form = new FormData();
    form.append('description', description);
    form.append('photo', file);
    if (lat!=null) form.append('lat', lat);
    if (lon!=null) form.append('lon', lon);
    const path = asGuest ? '/stories/guest' : '/stories';
    return http(path, { method:'POST', isForm:true, body: form });
  }
};
