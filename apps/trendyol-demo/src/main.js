import './styles.css';
import * as store from './store.js';
import { header, footer } from './components.js';
import * as pages from './pages.js';

const app = document.getElementById('app');
let size = null;

function route() {
  const hash = location.hash.replace(/^#/, '') || '/';
  if (hash === 'reviews') return; // sayfa içi bağlantı
  const [path, qs] = hash.split('?');
  const params = new URLSearchParams(qs || '');
  const seg = path.split('/').filter(Boolean);
  let html;
  if (!seg.length) html = pages.home();
  else if (seg[0] === 'liste') html = pages.list(params);
  else if (seg[0] === 'urun') html = pages.product(seg[1]);
  else if (seg[0] === 'favoriler') html = pages.favorites();
  else if (seg[0] === 'sepet') html = pages.cart();
  else if (seg[0] === 'odeme') html = pages.checkout();
  else if (seg[0] === 'siparis') html = pages.order(seg[1]);
  else if (seg[0] === 'giris') html = pages.login();
  else html = pages.home();
  size = null;
  app.innerHTML = header() + html + footer();
  mountDock();
  window.scrollTo(0, 0);
  document.title = 'TrendDemo · Eğitim amaçlı demo mağaza';
}

// Yalnızca üst bilgi/rozetleri tazele (sayfa kaydırmadan)
function rerender() {
  const y = window.scrollY;
  route();
  window.scrollTo(0, y);
}

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;
  const id = el.dataset.id;
  if (act === 'fav') {
    e.preventDefault();
    store.toggleFavorite(id);
    rerender();
  } else if (act === 'add') {
    store.addToCart(id, size || (document.querySelector('.size.on') || {}).dataset?.size, el.dataset.coupon === '1');
    location.hash = '#/sepet';
  } else if (act === 'size') {
    document.querySelectorAll('.size').forEach((b) => b.classList.remove('on'));
    el.classList.add('on');
    size = el.dataset.size;
  } else if (act === 'thumb') {
    document.querySelectorAll('.thumb').forEach((b) => b.classList.remove('on'));
    el.classList.add('on');
    document.getElementById('stage').src = el.querySelector('img').src;
  } else if (act === 'compare') {
    store.toggleCompare(id);
    el.textContent = store.get().compare.includes(id) ? '✓ Karşılaştırmaya eklendi' : '+ Karşılaştırmaya ekle';
  } else if (act === 'qty') {
    store.setQty(Number(el.dataset.i), store.get().cart[Number(el.dataset.i)].qty + Number(el.dataset.d));
    rerender();
  } else if (act === 'rm') {
    store.removeLine(Number(el.dataset.i));
    rerender();
  } else if (act === 'usecoupon') {
    const r = store.applyCoupon(el.dataset.code);
    if (!r.ok) alert(r.reason);
    rerender();
  } else if (act === 'rmcoupon') {
    store.removeCoupon();
    rerender();
  } else if (act === 'goto-reviews') {
    e.preventDefault();
    const r = document.getElementById('reviews');
    if (r) r.scrollIntoView({ behavior: 'smooth' });
  }
});

document.addEventListener('submit', (e) => {
  const f = e.target.closest('form[data-act]');
  if (!f) return;
  e.preventDefault();
  const act = f.dataset.act;
  const fd = new FormData(f);
  if (act === 'search') {
    location.hash = '#/liste?q=' + encodeURIComponent(fd.get('q') || '');
  } else if (act === 'filter') {
    const p = new URLSearchParams();
    ['q', 'sale', 'min', 'max'].forEach((k) => fd.get(k) && p.set(k, fd.get(k)));
    ['cat', 'brand'].forEach((k) => fd.getAll(k).forEach((v) => p.append(k, v)));
    const sort = new URLSearchParams(location.hash.split('?')[1] || '').get('sort');
    if (sort) p.set('sort', sort);
    location.hash = '#/liste?' + p.toString();
  } else if (act === 'coupon') {
    const r = store.applyCoupon(fd.get('code'));
    if (!r.ok) {
      const m = document.getElementById('cpn-msg');
      if (m) m.textContent = r.reason;
    } else rerender();
  } else if (act === 'order') {
    const o = store.placeOrder();
    if (o) location.hash = '#/siparis/' + o.id;
  }
});

document.addEventListener('change', (e) => {
  if (e.target.matches('[data-act="sort"]')) {
    const p = new URLSearchParams(location.hash.split('?')[1] || '');
    p.set('sort', e.target.value);
    location.hash = '#/liste?' + p.toString();
  }
});

// SDK'dan gelen genel kupon olayı (SDK yoksa hiç tetiklenmez; mağaza yine çalışır)
window.addEventListener('jev-flash:coupon-accepted', (e) => {
  if (!e.detail) return;
  store.addCoupon(e.detail.coupon);
  rerender(); // kupon bandı ürün sayfasında hemen görünsün
});

// ---- Demo kontrolleri: V1/V2 geçişi ve karar paneli. SDK yoksa yalnızca bilgi gösterir. ----
function mountDock() {
  let dock = document.getElementById('demo-dock');
  if (!dock) {
    dock = document.createElement('div');
    dock.id = 'demo-dock';
    document.body.appendChild(dock);
  }
  const sdk = window.JEVFlash && window.JEVFlash.setEnabled ? window.JEVFlash : null;
  const ctx = sdk && sdk.getContext ? sdk.getContext() : null;
  dock.innerHTML = sdk
    ? `<details ${dock.dataset.open === '1' ? 'open' : ''}><summary>Demo kontrolleri</summary>
        <label class="sw"><input type="checkbox" id="dock-esnaf" ${ctx && ctx.enabled ? 'checked' : ''}> <span><b>Esnaf Modu</b> <em>${ctx && ctx.enabled ? 'V2 · açık' : 'V1 · kapalı'}</em></span></label>
        <button id="dock-debug">Karar panelini aç</button><small>Kısayol: Alt+Shift+J</small></details>`
    : `<details><summary>Demo kontrolleri</summary><small>JEV Flash SDK yüklü değil → V1 (normal mağaza). Sayfaya <code>&lt;script src="/sdk/jev-flash.min.js" defer&gt;</code> ekleyince Esnaf Modu açılır.</small></details>`;
  const d = dock.querySelector('details');
  if (d) d.addEventListener('toggle', () => (dock.dataset.open = d.open ? '1' : '0'));
  const sw = dock.querySelector('#dock-esnaf');
  if (sw) sw.addEventListener('change', async () => { await sdk.setEnabled(sw.checked); mountDock(); });
  const dbg = dock.querySelector('#dock-debug');
  if (dbg) dbg.addEventListener('click', () => sdk.openDebug());
}

window.addEventListener('jev-flash:ready', mountDock);
window.addEventListener('hashchange', route);
route();
