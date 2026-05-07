import routes from './routes/routes.js';
import UrlParser from './routes/url-parser.js';
import { withViewTransition } from './utils/index.js';
import { mountHomePage, unmountHomePage } from './pages/home/home-page.js';
import { mountAddPage, unmountAddPage } from './pages/add/add-page.js';
import { mountLoginPage } from './pages/auth/login-page.js';
import { mountRegisterPage } from './pages/auth/register-page.js';
import { auth } from './utils/auth.js';

const lifecycle = {
  '/':       { mount: mountHomePage,   unmount: unmountHomePage },
  '/add':    { mount: mountAddPage,    unmount: unmountAddPage },
  '/login':  { mount: mountLoginPage },
  '/register': { mount: mountRegisterPage }
};

let currentPath = '';

function updateNav(){
  const authLink = document.querySelector('.auth-nav a');
  const regItem  = document.querySelector('.register-nav');
  const outItem  = document.querySelector('.logout-nav');
  if(!authLink) return;

  if(auth.isLoggedIn()){
    authLink.textContent = 'Tambah Story';
    authLink.setAttribute('href', '#/add');
    authLink.removeAttribute('data-auth');
    if (regItem) regItem.style.display = 'none';
    if (outItem) outItem.style.display = 'list-item';
  } else {
    authLink.textContent = 'Masuk';
    authLink.setAttribute('href', '#/login');
    authLink.setAttribute('data-auth','guest');
    if (regItem) regItem.style.display = 'list-item';
    if (outItem) outItem.style.display = 'none';
  }
}

export async function router(){
  const { path, query } = UrlParser.parseActiveUrl();
  const main = document.getElementById('main');

  if (currentPath && lifecycle[currentPath]?.unmount) {
    lifecycle[currentPath].unmount();
  }

  const page = routes[path] || routes['/'];
  const html = page();
  await withViewTransition(()=> { main.innerHTML = html; });
  main.focus();

  lifecycle[path]?.mount?.(query);
  currentPath = path;
  updateNav();
}

export function initShell(){
  document.getElementById('year').textContent = new Date().getFullYear();

  // menu mobile
  const btn = document.querySelector('.menu-btn');
  const menu = document.getElementById('menu-list');
  btn?.addEventListener('click', ()=>{
    const open = menu.style.display === 'flex';
    menu.style.display = open ? 'none' : 'flex';
    btn.setAttribute('aria-expanded', String(!open));
  });

  // hide header saat scroll turun
  let lastScrollY = 0;
  const header = document.querySelector('.app-header');
  window.addEventListener('scroll', ()=>{
    const current = window.scrollY;
    if (current > lastScrollY && current > 60) {
      header.classList.add('hide-header');
    } else {
      header.classList.remove('hide-header');
    }
    lastScrollY = current;
  }, { passive: true });

  // logout
  const logoutBtn = document.getElementById('logout-btn');
  logoutBtn?.addEventListener('click', ()=>{
    localStorage.removeItem('ds_token');
    location.hash = '#/login';
    updateNav();
  });

  updateNav();
}
