/**
 * Offer UI – Shadow DOM teklif modalı + onay (consent) bandı.
 * Güvenlik: tüm metin textContent ile yazılır (innerHTML yok). Görsel yalnızca https/data:image/göreli.
 * Şeffaflık: "DEMO" şeridi ve açıklama metni her zaman görünür (cfg.ui.disclosure).
 */
import { OFFER_CSS } from './styles.js';
import { formatCountdown, formatTL } from './utils.js';

const h = (doc, tag, cls, text) => {
  const el = doc.createElement(tag);
  if (cls) el.className = cls;
  if (text != null) el.textContent = text;
  return el;
};

export function createOfferUI({ win, doc, cfg }) {
  let current = null;
  let consentHost = null;

  function mountHost(id) {
    const host = doc.createElement('div');
    host.id = id;
    const shadow = host.attachShadow({ mode: 'open' });
    const style = doc.createElement('style');
    style.textContent = OFFER_CSS;
    shadow.appendChild(style);
    const root = h(doc, 'div', 'root');
    root.style.setProperty('--jev-accent', cfg.ui.accent);
    root.style.setProperty('--jev-font', cfg.ui.fontFamily);
    shadow.appendChild(root);
    doc.documentElement.appendChild(host);
    return { host, shadow, root };
  }

  function hide() {
    if (!current) return;
    clearInterval(current.timer);
    clearTimeout(current.closeTimer);
    doc.removeEventListener('keydown', current.onKey, true);
    current.host.remove();
    current = null;
  }

  function show(offer, handlers) {
    if (current && current.offer.id === offer.id) return;
    hide();
    const { host, shadow, root } = mountHost('jev-flash-offer');
    const backdrop = h(doc, 'div', 'backdrop');
    const card = h(doc, 'div', 'card');
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    card.setAttribute('aria-labelledby', 'jev-title');

    const closeBtn = h(doc, 'button', 'close', '×');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', 'Kapat');

    const head = h(doc, 'div', 'head');
    const eyebrow = h(doc, 'p', 'eyebrow');
    eyebrow.appendChild(h(doc, 'span', 'dot'));
    eyebrow.appendChild(doc.createTextNode('Esnaf Modu'));
    const title = h(doc, 'h2', 'title', 'Gitmeden önce sana özel bir fırsat!');
    title.id = 'jev-title';
    const sub = h(doc, 'p', 'sub', 'İncelediğin ürüne özel %' + offer.discountPct + ' indirim · ' + Math.round(offer.durationMs / 60000) + ' dakika geçerli.');
    head.append(eyebrow, title, sub);

    const body = h(doc, 'div', 'body');
    const imgWrap = h(doc, 'div', 'img');
    if (offer.product.image && /^(https:\/\/|data:image\/|\/)/i.test(offer.product.image)) {
      const img = doc.createElement('img');
      img.alt = '';
      img.referrerPolicy = 'no-referrer';
      img.src = offer.product.image;
      img.addEventListener('error', () => {
        img.remove();
        imgWrap.classList.add('noimg');
      });
      imgWrap.appendChild(img);
    } else imgWrap.classList.add('noimg');
    const info = h(doc, 'div', 'info');
    info.appendChild(h(doc, 'div', 'name', offer.product.name || 'Ürün'));
    const prices = h(doc, 'div', 'prices');
    const old = h(doc, 'div', 'old');
    old.append(h(doc, 'span', 'lbl', 'Normal fiyat'), h(doc, 'span', 'val', formatTL(offer.originalPrice)));
    const nw = h(doc, 'div', 'new');
    nw.appendChild(h(doc, 'span', 'lbl', 'Sana özel fiyat'));
    const nv = h(doc, 'span', 'val');
    nv.append(doc.createTextNode(formatTL(offer.discountedPrice) + ' '), h(doc, 'span', 'badge', '%' + offer.discountPct));
    nw.appendChild(nv);
    prices.append(old, nw);
    info.appendChild(prices);
    body.append(imgWrap, info);

    const timer = h(doc, 'div', 'timer');
    timer.setAttribute('role', 'timer');
    timer.appendChild(h(doc, 'span', 'lbl', 'Kalan süre'));
    const clock = h(doc, 'span', 'clock', formatCountdown(offer.expiresAt - Date.now()));
    timer.appendChild(clock);

    const coupon = h(doc, 'p', 'coupon');
    coupon.append(doc.createTextNode('Kupon kodu: '), h(doc, 'b', null, offer.coupon ? offer.coupon.code : '—'), doc.createTextNode(' · tek kullanımlık'));

    const actions = h(doc, 'div', 'actions');
    const accept = h(doc, 'button', 'btn primary', 'Fırsatı değerlendir');
    accept.type = 'button';
    const decline = h(doc, 'button', 'btn ghost', 'Hayır, teşekkürler');
    decline.type = 'button';
    actions.append(accept, decline);

    const expired = h(doc, 'div', 'expired', 'Bu teklifin süresi doldu.');
    expired.hidden = true;
    const note = h(doc, 'p', 'note', cfg.ui.disclosure);

    const ribbon = h(doc, 'div', 'ribbon', cfg.ui.ribbon || 'DEMO');
    card.append(ribbon, closeBtn, head, body, timer, coupon, actions, expired, note);
    backdrop.appendChild(card);
    root.appendChild(backdrop);

    const state = { offer, host, timer: null, closeTimer: null, onKey: null };
    current = state;
    const finish = (kind) => {
      const o = state.offer;
      hide();
      const fn = { accept: 'onAccept', decline: 'onDecline', close: 'onClose', expire: 'onExpire' }[kind];
      if (handlers && handlers[fn]) handlers[fn](o);
    };
    accept.addEventListener('click', () => finish('accept'));
    decline.addEventListener('click', () => finish('decline'));
    closeBtn.addEventListener('click', () => finish('close'));
    backdrop.addEventListener('click', (e) => e.target === backdrop && finish('close'));
    state.onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        finish('close');
      } else if (e.key === 'Tab') {
        const f = [closeBtn, accept, decline];
        const idx = f.indexOf(shadow.activeElement);
        const next = e.shiftKey ? (idx <= 0 ? f.length - 1 : idx - 1) : (idx + 1) % f.length;
        e.preventDefault();
        f[next].focus();
      }
    };
    doc.addEventListener('keydown', state.onKey, true);

    // Geri sayım MUTLAK bitiş zamanından hesaplanır: yenilemede sıfırlanmaz, sahte aciliyet yok.
    const tick = () => {
      const left = offer.expiresAt - Date.now();
      clock.textContent = formatCountdown(left);
      timer.classList.toggle('urgent', left <= 60000);
      if (left <= 0) {
        clearInterval(state.timer);
        actions.hidden = true;
        timer.hidden = true;
        coupon.hidden = true;
        expired.hidden = false;
        if (handlers && handlers.onExpire) handlers.onExpire(offer);
        state.closeTimer = setTimeout(hide, 2500);
      }
    };
    state.timer = setInterval(tick, 250);
    tick();
    if (current === state) accept.focus();
  }

  function showConsent(handlers) {
    if (consentHost) return;
    const { host, root } = mountHost('jev-flash-consent');
    consentHost = host;
    const box = h(doc, 'div', 'consent');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', 'Esnaf Modu izni');
    box.append(
      h(doc, 'h3', null, 'Esnaf Modu: gezinme izni'),
      h(doc, 'p', null, 'Sana özel fırsat sunabilmek için bu sitedeki ürün gezinme davranışın (hangi ürüne ne kadar baktığın) YALNIZCA bu tarayıcıda yerel olarak değerlendirilir. Kişisel bilgi, ödeme veya mesaj toplanmaz; hiçbir sunucuya gönderilmez. İstediğin zaman kapatabilirsin.')
    );
    const row = h(doc, 'div', 'row');
    const yes = h(doc, 'button', 'btn primary', 'İzin ver');
    const no = h(doc, 'button', 'btn ghost', 'Hayır, teşekkürler');
    yes.type = no.type = 'button';
    row.append(yes, no);
    box.append(row, h(doc, 'span', 'more', cfg.ui.disclosure));
    root.appendChild(box);
    yes.addEventListener('click', () => {
      hideConsent();
      handlers.onGrant();
    });
    no.addEventListener('click', () => {
      hideConsent();
      handlers.onDeny();
    });
  }
  function hideConsent() {
    if (consentHost) consentHost.remove();
    consentHost = null;
  }

  return { show, hide, currentOfferId: () => (current ? current.offer.id : null), showConsent, hideConsent, destroy: () => { hide(); hideConsent(); } };
}
