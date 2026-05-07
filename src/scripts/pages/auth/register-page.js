import { api } from '../../data/api.js';
import { withViewTransition } from '../../utils/index.js';

export default function RegisterPage(){
  return `
  <section class="card" aria-labelledby="reg-title">
    <h1 id="reg-title">Daftar</h1>
    <form id="reg-form" novalidate>
      <div class="form-group">
        <label for="name">Nama</label>
        <input id="name" name="name" required />
      </div>
      <div class="form-group">
        <label for="email">Email</label>
        <input id="email" name="email" type="email" required />
      </div>
      <div class="form-group">
        <label for="password">Kata Sandi (≥ 8)</label>
        <input id="password" name="password" type="password" minlength="8" required />
      </div>
      <div class="form-group">
        <button class="btn" type="submit">Daftar</button>
        <a class="btn ghost" href="#/login">Sudah punya akun</a>
      </div>
      <div id="alert" role="status" aria-live="polite"></div>
    </form>
  </section>`;
}

export function mountRegisterPage(){
  const form = document.getElementById('reg-form');
  const alert = document.getElementById('alert');

  form.addEventListener('submit', async (e)=>{
    e.preventDefault();
    alert.textContent = '';

    const name = (form.name.value || '').trim();
    const email = (form.email.value || '').trim();
    const password = (form.password.value || '').trim();

    if (!name || !email || password.length < 8) {
      alert.innerHTML = '<div class="form-error">Nama & email wajib, sandi minimal 8.</div>';
      return;
    }
    try{
      const res = await api.register({ name, email, password });
      alert.innerHTML = `<div class="form-success">${res.message || 'Akun dibuat. Silakan masuk.'}</div>`;
      await withViewTransition(()=>{ window.location.hash = '#/login'; });
    }catch(err){
      alert.innerHTML = `<div class="form-error">${err.data?.message || err.message || 'Gagal daftar.'}</div>`;
    }
  });
}
