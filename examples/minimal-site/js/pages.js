import { PRODUCTS, CATEGORIES, BRANDS, byId } from './data/products.js';
import * as store from './store.js';
import { card, esc, tl, stars } from './components.js';


// ---------------- Ana sayfa ----------------
export function home() {
  const s = store.get();
  const pop = PRODUCTS.slice().sort((a, b) => b.reviewCount - a.reviewCount).slice(0, 8);
  const best = PRODUCTS.filter((p) => p.bestseller).slice(0, 8);
  const sale = PRODUCTS.filter((p) => p.oldPrice).sort((a, b) => b.oldPrice / b.price - a.oldPrice / a.price).slice(0, 8);
  const recent = s.recent.map(byId).filter(Boolean);
  const forYou = (recent.length ? PRODUCTS.filter((p) => recent.some((r) => r.category === p.category) && !s.recent.includes(p.id)) : PRODUCTS.slice(8, 16)).slice(0, 8);
  return `<main class="home">
    <section class="hero">
      <a class="banner b1" href="liste.html?sale=1"><small>Efsane Fırsatlar</small><b>Sezon Sonu İndirimi</b><span>Seçili ürünlerde %30'a varan fırsatlar</span><i>Keşfet →</i></a>
      <a class="banner b2" href="liste.html?cat=Elektronik"><small>Teknoloji</small><b>Akıllı Telefon & Kulaklık</b><span>Yeni sezon cihazlar</span><i>İncele →</i></a>
      <a class="banner b3" href="liste.html?cat=Ayakkabı"><small>Yeni Sezon</small><b>Sneaker Koleksiyonu</b><span>Her güne uygun modeller</span><i>Alışverişe Başla →</i></a>
    </section>
    <section class="catchips">${CATEGORIES.map((c) => `<a href="liste.html?cat=${encodeURIComponent(c)}"><span class="ico">${c[0]}</span>${esc(c)}</a>`).join('')}</section>
    <section><h2>Popüler Ürünler</h2><div class="grid">${pop.map(card).join('')}</div></section>
    <section><h2>Çok Satanlar</h2><div class="grid">${best.map(card).join('')}</div></section>
    <section class="promo"><div><b>Kampanyalı Ürünler</b><span>Üzeri çizili fiyatlarla bugüne özel indirimler</span></div><a href="liste.html?sale=1">Tümünü Gör</a></section>
    <section><div class="grid">${sale.map(card).join('')}</div></section>
    <section><h2>Sana Özel Öneriler</h2><p class="muted">${recent.length ? 'Son baktığın ürünlere göre' : 'Popüler seçimlerimiz'}</p><div class="grid">${forYou.map(card).join('')}</div></section>
  </main>`;
}

// ---------------- Listeleme ----------------
export function list(params) {
  const q = (params.get('q') || '').toLowerCase().trim();
  const cats = params.getAll('cat');
  const brands = params.getAll('brand');
  const min = Number(params.get('min')) || 0;
  const max = Number(params.get('max')) || Infinity;
  const sort = params.get('sort') || 'oneri';
  const sale = params.get('sale') === '1';
  let items = PRODUCTS.filter((p) =>
    (!q || (p.name + ' ' + p.brand + ' ' + p.category).toLowerCase().includes(q)) &&
    (!cats.length || cats.includes(p.category)) && (!brands.length || brands.includes(p.brand)) &&
    p.price >= min && p.price <= max && (!sale || p.oldPrice));
  const sorters = { artan: (a, b) => a.price - b.price, azalan: (a, b) => b.price - a.price, puan: (a, b) => b.rating - a.rating, yorum: (a, b) => b.reviewCount - a.reviewCount, oneri: () => 0 };
  items = items.slice().sort(sorters[sort] || sorters.oneri);
  const title = q ? `“${esc(params.get('q'))}” için arama sonuçları` : cats.length === 1 ? esc(cats[0]) : sale ? 'Kampanyalı Ürünler' : 'Tüm Ürünler';
  return `<main class="list"><aside class="filters" aria-label="Filtreler"><form data-act="filter">
      <input type="hidden" name="q" value="${esc(params.get('q') || '')}"><input type="hidden" name="sale" value="${sale ? 1 : ''}">
      <h3>Kategori</h3>${CATEGORIES.map((c) => `<label><input type="checkbox" name="cat" value="${esc(c)}" ${cats.includes(c) ? 'checked' : ''}> ${esc(c)}</label>`).join('')}
      <h3>Marka</h3><div class="scroll">${BRANDS.map((b) => `<label><input type="checkbox" name="brand" value="${esc(b)}" ${brands.includes(b) ? 'checked' : ''}> ${esc(b)}</label>`).join('')}</div>
      <h3>Fiyat (TL)</h3><div class="price-in"><input name="min" type="number" min="0" placeholder="En az" value="${min || ''}"><input name="max" type="number" min="0" placeholder="En çok" value="${max === Infinity ? '' : max}"></div>
      <button class="btn">Filtrele</button> <a class="clear" href="liste.html">Temizle</a></form></aside>
    <section class="results"><div class="bar"><h1>${title} <small>${items.length} ürün</small></h1>
      <label>Sırala <select data-act="sort">${[['oneri', 'Önerilen'], ['artan', 'Fiyat: Artan'], ['azalan', 'Fiyat: Azalan'], ['puan', 'En Yüksek Puan'], ['yorum', 'En Çok Değerlendirilen']].map(([v, l]) => `<option value="${v}" ${sort === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
      ${items.length ? `<div class="grid g4">${items.map(card).join('')}</div>` : '<div class="empty">Aramanla eşleşen ürün bulunamadı. Filtreleri temizleyip tekrar dene.</div>'}</section></main>`;
}

// ---------------- Ürün detay ----------------
export function product(id) {
  const p = byId(id);
  if (!p) return `<main class="empty"><h1>Ürün bulunamadı</h1><a class="btn" href="liste.html">Ürünlere dön</a></main>`;
  store.pushRecent(id);
  const s = store.get();
  const fav = s.favorites.includes(id);
  const cmp = s.compare.includes(id);
  const coupon = store.couponFor(id);
  const similar = PRODUCTS.filter((x) => x.category === p.category && x.id !== id).slice(0, 4);
  const disc = p.oldPrice ? Math.round((1 - p.price / p.oldPrice) * 100) : 0;
  const couponPrice = coupon ? Math.round(p.price * (100 - coupon.discountPct)) / 100 : null;
  return `<main class="pdp" data-jev-page="product" data-jev-product-id="${p.id}" data-jev-product-name="${esc(p.name)}" data-jev-product-price="${p.price}"
      data-jev-product-image="${p.images[0]}" data-jev-product-url="${esc(location.href)}" data-jev-product-category="${esc(p.category)}" data-jev-campaign-eligible="${p.campaignEligible}">
    <nav class="crumbs"><a href="index.html">Ana Sayfa</a> › <a href="liste.html?cat=${encodeURIComponent(p.category)}">${esc(p.category)}</a> › <span>${esc(p.name)}</span></nav>
    <div class="pdp-grid">
      <section class="gallery"><div class="thumbs">${p.images.map((im, i) => `<button class="thumb ${i ? '' : 'on'}" data-act="thumb" data-i="${i}" data-jev-action="image" aria-label="Görsel ${i + 1}"><img alt="" src="${im}"></button>`).join('')}</div>
        <div class="stage"><img id="stage" alt="${esc(p.name)}" src="${p.images[0]}">${disc ? `<span class="chip disc">%${disc}</span>` : ''}</div></section>
      <section class="buy">
        <h1><a href="liste.html?brand=${encodeURIComponent(p.brand)}">${esc(p.brand)}</a> ${esc(p.name)}</h1>
        <div class="rate">${stars(p.rating)} <b>${p.rating}</b> <a href="#reviews" data-act="goto-reviews">${p.reviewCount.toLocaleString('tr-TR')} değerlendirme</a></div>
        <div class="price">${p.oldPrice ? `<s>${tl(p.oldPrice)}</s>` : ''}<b>${tl(p.price)}</b></div>
        ${coupon ? `<div class="coupon-banner" role="status"><b>Esnaf Modu kuponun hazır</b><span>${esc(coupon.code)} · bu ürün için <b>${tl(couponPrice)}</b></span><button class="btn small" data-act="add" data-id="${p.id}" data-coupon="1" data-jev-action="cart">Kuponla sepete ekle</button></div>` : ''}
        <div class="opt"><span>Renk:</span> <b>${esc(p.colorName)}</b></div>
        ${p.sizes ? `<div class="opt"><span>Beden:</span><div class="sizes">${p.sizes.map((z, i) => `<button class="size ${i === 1 ? 'on' : ''}" data-act="size" data-size="${z}">${z}</button>`).join('')}</div></div>` : ''}
        <div class="cta"><button class="btn big" data-act="add" data-id="${p.id}" data-jev-action="cart">Sepete Ekle</button>
          <button class="btn ghost ${fav ? 'on' : ''}" data-act="fav" data-id="${p.id}" data-jev-action="favorite" aria-label="Favorilere ekle">${fav ? '♥ Favorilerde' : '♡ Favorilere Ekle'}</button></div>
        <button class="linkbtn" data-act="compare" data-id="${p.id}" data-jev-action="compare">${cmp ? '✓ Karşılaştırmaya eklendi' : '+ Karşılaştırmaya ekle'}</button>
        <ul class="perks"><li>Hızlı teslimat (demo)</li><li>14 gün iade (demo)</li><li>Güvenli alışveriş (demo)</li></ul>
      </section></div>
    <section class="tabs"><div><h2>Ürün Açıklaması</h2><p>${esc(p.description)}</p></div>
      <div><h2>Ürün Özellikleri</h2><table class="specs">${p.specs.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</table></div></section>
    <section id="reviews" class="reviews" data-jev-section="reviews"><h2>Değerlendirmeler <small>${p.rating} · ${p.reviewCount.toLocaleString('tr-TR')} yorum</small></h2>
      ${p.reviews.map((r) => `<article class="rev"><div>${stars(r.rating)} <b>${esc(r.name)}</b> <small>${esc(r.date)}</small></div><p>${esc(r.text)}</p></article>`).join('')}</section>
    <section><h2>Benzer Ürünler</h2><div class="grid">${similar.map(card).join('')}</div></section>
  </main>`;
}

// ---------------- Favoriler ----------------
export function favorites() {
  const items = store.get().favorites.map(byId).filter(Boolean);
  return `<main class="list one"><h1>Favorilerim <small>${items.length} ürün</small></h1>${items.length ? `<div class="grid g4">${items.map(card).join('')}</div>` : '<div class="empty">Henüz favori ürünün yok.</div>'}</main>`;
}

// ---------------- Sepet ----------------
export function cart() {
  const t = store.totals();
  const s = store.get();
  const offers = s.wallet.filter((c) => store.validateCoupon(c, s.cart).ok && s.appliedCoupon !== c.code);
  if (!t.lines.length) return `<main class="empty"><h1>Sepetin boş</h1><p>Beğendiğin ürünleri sepete ekleyerek başlayabilirsin.</p><a class="btn" href="liste.html">Alışverişe Başla</a></main>`;
  return `<main class="cart"><h1>Sepetim <small>${store.cartCount()} ürün</small></h1><div class="cart-grid">
    <section class="lines">${t.lines.map((l, i) => {
      const cp = t.applied && t.applied.productId === l.id;
      const unit = cp ? Math.round(l.product.price * (100 - t.applied.discountPct)) / 100 : l.product.price;
      return `<article class="line"><a href="urun.html?id=${l.id}"><img alt="" src="${l.product.images[0]}"></a>
        <div class="li"><a href="urun.html?id=${l.id}"><b>${esc(l.product.brand)}</b> ${esc(l.product.name)}</a><small>${l.size ? 'Beden: ' + esc(l.size) : ''}</small>
          ${cp ? `<span class="tagc">Esnaf Modu kuponu: ${esc(t.applied.code)} (1 adet)</span>` : ''}</div>
        <div class="qty"><button data-act="qty" data-i="${i}" data-d="-1" aria-label="Azalt">−</button><span>${l.qty}</span><button data-act="qty" data-i="${i}" data-d="1" aria-label="Arttır">+</button></div>
        <div class="lp">${cp ? `<s>${tl(l.product.price)}</s><b data-testid="unit-price">${tl(unit)}</b>` : `<b data-testid="unit-price">${tl(l.product.price)}</b>`}</div>
        <button class="rm" data-act="rm" data-i="${i}" aria-label="Kaldır">✕</button></article>`;
    }).join('')}</section>
    <aside class="summary"><h3>Sipariş Özeti</h3>
      <div class="row"><span>Ürünler</span><b>${tl(t.subtotal)}</b></div>
      ${t.discount ? `<div class="row disc"><span>Kupon indirimi</span><b data-testid="discount">−${tl(t.discount)}</b></div>` : ''}
      <div class="row"><span>Kargo</span><b>${t.shipping ? tl(t.shipping) : 'Ücretsiz'}</b></div>
      <div class="row total"><span>Toplam</span><b data-testid="total">${tl(t.total)}</b></div>
      <form class="cpn" data-act="coupon"><input name="code" placeholder="Kupon kodu" aria-label="Kupon kodu" value="${t.applied ? esc(t.applied.code) : ''}"><button class="btn small">${t.applied ? 'Güncelle' : 'Uygula'}</button></form>
      ${t.applied ? '<button class="linkbtn" data-act="rmcoupon">Kuponu kaldır</button>' : ''}
      ${t.couponNote ? `<p class="err">${esc(t.couponNote)}</p>` : ''}
      <p id="cpn-msg" class="err" role="alert"></p>
      ${offers.map((c) => `<div class="wallet"><span>Kuponun var: <b>${esc(c.code)}</b> (%${c.discountPct})</span><button class="btn small" data-act="usecoupon" data-code="${esc(c.code)}">Uygula</button></div>`).join('')}
      <a class="btn big" href="odeme.html">Alışverişi Tamamla</a></aside></div></main>`;
}

// ---------------- Ödeme (DEMO) ----------------
export function checkout() {
  const t = store.totals();
  if (!t.lines.length) return `<main class="empty"><h1>Sepetin boş</h1><a class="btn" href="liste.html">Alışverişe Başla</a></main>`;
  return `<main class="checkout" data-jev-page="checkout"><h1>Teslimat ve Ödeme <small>DEMO</small></h1><div class="cart-grid">
    <form class="form" data-act="order"><div class="demo-note">Bu bir demo sitedir. Gerçek ödeme veya kart bilgisi ALINMAZ; sipariş yalnızca temsilidir.</div>
      <h3>Teslimat (temsili)</h3><label>Ad Soyad <input name="name" placeholder="Demo Kullanıcı" autocomplete="off"></label>
      <label>Şehir <input name="city" placeholder="İstanbul" autocomplete="off"></label><label>Adres <textarea name="addr" rows="2" placeholder="Demo adres" autocomplete="off"></textarea></label>
      <h3>Ödeme</h3><p class="muted">Ödeme adımı demo olarak atlanır. “Siparişi Tamamla” yalnızca temsili bir sipariş oluşturur.</p>
      <button class="btn big" data-testid="place-order">Siparişi Tamamla (DEMO)</button></form>
    <aside class="summary"><h3>Sipariş Özeti</h3>${t.lines.map((l) => `<div class="row"><span>${esc(l.product.name)} × ${l.qty}</span><b>${tl(l.product.price * l.qty)}</b></div>`).join('')}
      ${t.discount ? `<div class="row disc"><span>Kupon (${esc(t.applied.code)})</span><b>−${tl(t.discount)}</b></div>` : ''}
      <div class="row"><span>Kargo</span><b>${t.shipping ? tl(t.shipping) : 'Ücretsiz'}</b></div><div class="row total"><span>Toplam</span><b>${tl(t.total)}</b></div></aside></div></main>`;
}

// ---------------- Sipariş tamamlandı ----------------
export function order(id) {
  const o = store.get().orders.find((x) => x.id === id);
  if (!o) return `<main class="empty"><h1>Sipariş bulunamadı</h1><a class="btn" href="index.html">Ana sayfa</a></main>`;
  return `<main class="done" data-jev-page="order-complete" data-jev-order-id="${esc(o.id)}" data-jev-order-total="${o.total}" ${o.couponCode ? `data-jev-coupon-code="${esc(o.couponCode)}"` : ''}>
    <div class="tick">✓</div><h1>Siparişin alındı (DEMO)</h1><p>Sipariş no: <b data-testid="order-id">${esc(o.id)}</b></p>
    <p>Ödenen tutar: <b data-testid="order-total">${tl(o.total)}</b>${o.couponCode ? ` · kupon: <b>${esc(o.couponCode)}</b>` : ''}</p>
    <p class="muted">Bu temsili bir siparişdir; gerçek ödeme alınmadı ve ürün gönderilmeyecek.</p><a class="btn" href="index.html">Alışverişe devam et</a></main>`;
}

export function login() {
  return `<main class="empty"><h1>Hesabım</h1><p>Bu demo sitede üyelik/giriş yoktur ve kişisel veri toplanmaz.</p><a class="btn" href="index.html">Ana sayfa</a></main>`;
}
