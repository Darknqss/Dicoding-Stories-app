export function qs(sel, el=document){ return el.querySelector(sel); }
export function qsa(sel, el=document){ return [...el.querySelectorAll(sel)]; }
export function el(tag, attrs={}, children=[]){
  const n = document.createElement(tag);
  Object.entries(attrs).forEach(([k,v])=>{
    if(k==='class') n.className=v;
    else if(k.startsWith('on') && typeof v==='function') n.addEventListener(k.slice(2), v);
    else if(v!==undefined && v!==null) n.setAttribute(k,v);
  });
  (Array.isArray(children)?children:[children]).filter(Boolean).forEach(c=>{
    if(typeof c==='string') n.appendChild(document.createTextNode(c));
    else n.appendChild(c);
  });
  return n;
}
export async function withViewTransition(render){
  if (typeof document.startViewTransition==='function'){
    try{ await document.startViewTransition(render).finished; }catch{}
    return;
  }
  await render();
  const main = document.getElementById('main');
  if(main){ main.classList.add('view-enter'); setTimeout(()=>main.classList.remove('view-enter'),300); }
}
export function timeAgo(iso){
  const d = new Date(iso);
  const diff = (Date.now()-d.getTime())/1000;
  if (diff<60) return 'baru saja';
  if (diff<3600) return `${Math.floor(diff/60)}m lalu`;
  if (diff<86400) return `${Math.floor(diff/3600)}j lalu`;
  return d.toLocaleDateString('id-ID');
}
