import { api } from '../../data/api.js';
import { auth } from '../../utils/auth.js';
import { withViewTransition } from '../../utils/index.js';

export default function LoginPage(){
  return `
  <section class="card" aria-labelledby="login-title">
    <h1 id="login-title">Masuk</h1>
    <form id="login-form" novalidate>
      <div class="form-group">
        <label for="email">Email</label>
        <input id="email" name="email" type="email" required autocomplete="username" />
      </div>
      <div class="form-group">
        <label for="password">Kata Sandi</label>
        <input id="password" name="password" type="password" minlength="8" required autocomplete="current-password" />
      </div>
      <div class="form-group">
        <button class="btn" type="submit">Masuk</button>
        <a class="btn ghost" href="#/register">Buat Akun</a>
      </div>
      <div id="alert" role="status" aria-live="polite"></div>
    </form>
  </section>`;
}

export function mountLoginPage(){
  const form = document.getElementById('login-form');
  const alert = document.getElementById('alert');

  form.addEventListener('submit', async (e)=>{
    e.preventDefault();
    alert.textContent='';

    const email = (form.email.value || '').trim();
    const password = (form.password.value || '').trim();

    if (!email || password.length < 8) {
      alert.innerHTML = '<div class="form-error">Isi email & sandi (≥ 8 karakter).</div>';
      return;
    }
    try{
      const res = await api.login({ email, password });
      auth.token = res.loginResult?.token;
      alert.innerHTML = '<div class="form-success">Berhasil masuk.</div>';
      await withViewTransition(()=>{ window.location.hash = '#/'; });
    }catch(err){
      alert.innerHTML = `<div class="form-error">${err.data?.message || err.message || 'Gagal masuk.'}</div>`;
    }
  });
}
