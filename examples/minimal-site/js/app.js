/**
 * Örnek mağaza sayfa başlatıcısı (çok sayfalı site). JEV Flash'ı BİLMEZ:
 * tek bağlantı noktası "jev-flash:coupon-accepted" olayını dinleyip kuponu kendi cüzdanına koymaktır.
 */
import * as store from './store.js';
import { header, footer } from './components.js';
import * as pages from './pages.js';

const app = document.getElementById('app');
const page = document.body.dataset.page;
const q = new URLSearchParams(location.search);
let size = null;

function render() {
  let html;
  if (page === 'home') html = pages.home();
  else if (page === 'list') html = pages.list(q);
  else if (page === 'product') html = pages.product(q.get('id'));
  else if (page === 'favorites') html = pages.favorites();
  else if (page === 'cart') html = pages.cart();
  else if (page === 'checkout') html = pages.checkout();
  else if (page === 'done') html = pages.order(q.get('id'));
  else html = pages.login();
  app.innerHTML = header() + html + footer();
  mountDock();
}
function rerender() {
  const y = window.scrollY;
  render();
  window.scrollTo(0, y);
}

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;
  const id = el.dataset.id;
  if (act === 'fav') { e.preventDefault(); store.toggleFavorite(id); rerender(); }
  else if (act === 'add') {
    store.addToCart(id, size || (document.querySelector('.size.on') || {}).dataset?.size, el.dataset.coupon === '1');
    location.href = 'sepet.html';
  } else if (act === 'size') {
    document.querySelectorAll('.size').forEach((b) => b.classList.remove('on'));
    el.classList.add('on'); size = el.dataset.size;
  } else if (act === 'thumb') {
    document.querySelectorAll('.thumb').forEach((b) => b.classList.remove('on'));
    el.classList.add('on'); document.getElementById('stage').src = el.querySelector('img').src;
  } else if (act === 'compare') {
    store.toggleCompare(id);
    el.textContent = store.get().compare.includes(id) ? '✓ Karşılaştırmaya eklendi' : '+ Karşılaştırmaya ekle';
  } else if (act === 'qty') { store.setQty(Number(el.dataset.i), store.get().cart[Number(el.dataset.i)].qty + Number(el.dataset.d)); rerender(); }
  else if (act === 'rm') { store.removeLine(Number(el.dataset.i)); rerender(); }
  else if (act === 'usecoupon') { const r = store.applyCoupon(el.dataset.code); if (!r.ok) alert(r.reason); rerender(); }
  else if (act === 'rmcoupon') { store.removeCoupon(); rerender(); }
  else if (act === 'goto-reviews') { e.preventDefault(); const r = document.getElementById('reviews'); if (r) r.scrollIntoView({ behavior: 'smooth' }); }
});

document.addEventListener('submit', (e) => {
  const f = e.target.closest('form[data-act]');
  if (!f) return;
  e.preventDefault();
  const act = f.dataset.act;
  const fd = new FormData(f);
  if (act === 'search') location.href = 'liste.html?q=' + encodeURIComponent(fd.get('q') || '');
  else if (act === 'filter') {
    const p = new URLSearchParams();
    ['q', 'sale', 'min', 'max'].forEach((k) => fd.get(k) && p.set(k, fd.get(k)));
    ['cat', 'brand'].forEach((k) => fd.getAll(k).forEach((v) => p.append(k, v)));
    if (q.get('sort')) p.set('sort', q.get('sort'));
    location.href = 'liste.html?' + p.toString();
  } else if (act === 'coupon') {
    const r = store.applyCoupon(fd.get('code'));
    if (!r.ok) { const m = document.getElementById('cpn-msg'); if (m) m.textContent = r.reason; } else rerender();
  } else if (act === 'order') {
    const o = store.placeOrder();
    if (o) location.href = 'tamam.html?id=' + o.id;
  }
});

document.addEventListener('change', (e) => {
  if (e.target.matches('[data-act="sort"]')) { const p = new URLSearchParams(location.search); p.set('sort', e.target.value); location.href = 'liste.html?' + p.toString(); }
});

// JEV Flash'tan gelen kupon (SDK yoksa hiç tetiklenmez; site yine çalışır)
window.addEventListener('jev-flash:coupon-accepted', (e) => {
  if (!e.detail) return;
  store.addCoupon(e.detail.coupon);
  rerender();
});

function mountDock() {
  let dock = document.getElementById('demo-dock');
  if (!dock) { dock = document.createElement('div'); dock.id = 'demo-dock'; document.body.appendChild(dock); }
  const sdk = window.JEVFlash && window.JEVFlash.setEnabled ? window.JEVFlash : null;
  const ctx = sdk && sdk.getContext ? sdk.getContext() : null;
  dock.innerHTML = sdk
    ? `<details ${dock.dataset.open === '1' ? 'open' : ''}><summary>JEV Flash kontrolleri</summary>
        <label class="sw"><input type="checkbox" id="dock-esnaf" ${ctx && ctx.enabled ? 'checked' : ''}> <span><b>Esnaf Modu</b> <em>${ctx && ctx.enabled ? 'açık' : 'kapalı'}</em></span></label>
        <button id="dock-debug">Karar panelini aç</button><small>Kısayol: Alt+Shift+J</small></details>`
    : `<details><summary>JEV Flash</summary><small>SDK yüklü değil → site normal çalışır. Sayfaya <code>&lt;script src="sdk/jev-flash.min.js" defer&gt;</code> ekleyin.</small></details>`;
  const d = dock.querySelector('details');
  if (d) d.addEventListener('toggle', () => (dock.dataset.open = d.open ? '1' : '0'));
  const sw = dock.querySelector('#dock-esnaf');
  if (sw) sw.addEventListener('change', async () => { await sdk.setEnabled(sw.checked); mountDock(); });
  const dbg = dock.querySelector('#dock-debug');
  if (dbg) dbg.addEventListener('click', () => sdk.openDebug());
}
window.addEventListener('jev-flash:ready', mountDock);
render();
