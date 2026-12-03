import { CATEGORIES } from './data/products.js';
import * as store from './store.js';

export const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const tl = (n) => n.toLocaleString('tr-TR', { minimumFractionDigits: Math.round(n * 100) % 100 ? 2 : 0, maximumFractionDigits: 2 }) + ' TL';
export const stars = (r) => {
  const full = Math.round(r);
  return `<span class="stars" aria-label="${r} / 5">${'★'.repeat(full)}<i>${'★'.repeat(5 - full)}</i></span>`;
};

export function card(p) {
  const fav = store.get().favorites.includes(p.id);
  const disc = p.oldPrice ? Math.round((1 - p.price / p.oldPrice) * 100) : 0;
  return `<article class="card" data-card="${p.id}">
    <a class="card-img" href="urun.html?id=${p.id}" aria-label="${esc(p.name)}"><img loading="lazy" alt="${esc(p.name)}" src="${p.images[0]}">
      ${p.bestseller ? '<span class="chip best">Çok Satan</span>' : ''}${disc ? `<span class="chip disc">%${disc}</span>` : ''}</a>
    <button class="heart ${fav ? 'on' : ''}" data-act="fav" data-id="${p.id}" aria-label="Favorilere ekle" title="Favorilere ekle">${fav ? '♥' : '♡'}</button>
    <a class="card-body" href="urun.html?id=${p.id}">
      <div class="card-title"><b>${esc(p.brand)}</b> ${esc(p.name)}</div>
      <div class="card-rate">${stars(p.rating)} <small>(${p.reviewCount.toLocaleString('tr-TR')})</small></div>
      <div class="card-price">${p.oldPrice ? `<s>${tl(p.oldPrice)}</s>` : ''}<b>${tl(p.price)}</b></div>
    </a>
  </article>`;
}

export function header() {
  const s = store.get();
  const cats = CATEGORIES.map((c) => `<a href="liste.html?cat=${encodeURIComponent(c)}">${esc(c)}</a>`).join('');
  return `<div class="strip">Bu, eğitim amaçlı bağımsız bir demo sitedir. Trendyol ile bağlantısı yoktur; ürünler, markalar ve fiyatlar kurgusaldır.</div>
  <header class="hdr"><div class="hdr-in">
    <a class="logo" href="index.html" aria-label="TrendDemo ana sayfa"><span>trend</span>demo</a>
    <form class="search" data-act="search" role="search"><input name="q" type="search" placeholder="Ürün, kategori veya marka ara" aria-label="Ara"><button aria-label="Ara">Ara</button></form>
    <nav class="acts">
      <a href="giris.html" class="act" data-act="login"><span>👤</span>Hesabım</a>
      <a href="favoriler.html" class="act"><span>♡</span>Favorilerim <em>${s.favorites.length || ''}</em></a>
      <a href="sepet.html" class="act cart"><span>🛒</span>Sepetim <em>${store.cartCount() || ''}</em></a>
    </nav></div>
    <nav class="cats"><a href="liste.html">Tüm Ürünler</a>${cats}<a class="hot" href="liste.html?sale=1">Kampanyalı Ürünler</a></nav>
  </header>`;
}

export function footer() {
  return `<footer class="ftr"><div class="ftr-in">
    <div><h4>TrendDemo</h4><p>Eğitim amaçlı Trendyol benzeri demo mağaza. Gerçek bir alışveriş sitesi değildir; ödeme alınmaz.</p></div>
    <div><h4>Kategoriler</h4>${CATEGORIES.map((c) => `<a href="liste.html?cat=${encodeURIComponent(c)}">${esc(c)}</a>`).join('')}</div>
    <div><h4>Demo hakkında</h4><a href="index.html">Esnaf Modu nedir?</a><span>Çıkış anında, incelediğin ürünlerden birine anlık kupon.</span></div>
  </div><div class="ftr-bot">© 2026 TrendDemo · Yalnızca eğitim amaçlıdır · Markalar kurgusaldır</div></footer>`;
}
