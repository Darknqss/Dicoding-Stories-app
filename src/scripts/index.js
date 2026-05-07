import '../styles/styles.css';
import { router, initShell } from './app.js';

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(()=>{});
  });
}


document.addEventListener('DOMContentLoaded', async ()=> {
  initShell();
  await router();
  window.addEventListener('hashchange', router);
});
