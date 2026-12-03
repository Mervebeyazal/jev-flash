/**
 * Behavior Tracker (DOM tarafı) – yalnızca GÖZLEM. Karar vermez.
 *  - sayfa/URL değişimini yoklar (SPA geçişleri dahil)
 *  - ürün bilgisini adapter ile okur
 *  - aktif inceleme süresini yalnızca sekme görünür + odakta + son 20 sn'de etkileşim varsa ölçer
 *  - etkileşimleri (favori, sepet, görsel, yorum, karşılaştırma) toplar
 * Kişisel bilgi, şifre, ödeme veya mesaj içeriği ASLA okunmaz.
 */
import { INTERACTION_KINDS } from './session-manager.js';
import { readOrderInfo } from './product-adapter.js';

export function createBehaviorTracker({ win, doc, cfg, adapter, send, getFlags, onPurchase, now = () => Date.now() }) {
  const t = cfg.tracking;
  let current = null; // { id }
  let watchedSig = null;
  let pageType = 'other';
  let lastInteractionAt = now();
  let segStart = null;
  let segEnd = null;
  let lastTickAt = now();
  let reviewsObserver = null;
  const timers = [];
  const cleanups = [];

  const flags = () => getFlags(); // { trackingActive, enabled, consent }

  function isActive(n) {
    return flags().trackingActive && current && doc.visibilityState === 'visible' && doc.hasFocus() && n - lastInteractionAt < t.idleTimeoutMs;
  }
  function flush() {
    if (segStart != null && segEnd != null && segEnd > segStart && current) {
      send({ type: 'ACTIVE_TIME', productId: current.id, from: segStart, to: segEnd });
    }
    segStart = null;
    segEnd = null;
  }
  function tick() {
    const n = now();
    if (n - lastTickAt > t.tickMs * 5) flush(); // uyku/duraklatma sıçraması aktif süre sayılmaz
    lastTickAt = n;
    if (isActive(n)) {
      if (segStart == null) segStart = n;
      segEnd = n;
      if (segEnd - segStart >= t.flushIntervalMs) {
        const keep = segEnd;
        flush();
        segStart = keep;
        segEnd = keep;
      }
    } else flush();
  }

  function observeReviews() {
    if (reviewsObserver) reviewsObserver.disconnect();
    reviewsObserver = null;
    const el = doc.querySelector('[data-jev-section="reviews"]');
    if (!el || typeof win.IntersectionObserver !== 'function' || !current) return;
    const pid = current.id;
    let timer = null;
    reviewsObserver = new win.IntersectionObserver((entries) => {
      const vis = entries.some((e) => e.isIntersecting && e.intersectionRatio >= 0.5);
      if (vis && !timer) {
        timer = setTimeout(() => {
          if (current && current.id === pid && flags().trackingActive) send({ type: 'INTERACTION', productId: pid, kind: 'reviews' });
          if (reviewsObserver) reviewsObserver.disconnect();
        }, 2500); // yorumlar ≥2.5 sn görünür kaldıysa "okundu" say
      } else if (!vis && timer) {
        clearTimeout(timer);
        timer = null;
      }
    }, { threshold: [0.5] });
    reviewsObserver.observe(el);
  }

  function onPageChange() {
    flush();
    current = null;
    const url = win.location.href;
    watchedSig = adapter.signature(doc, url);
    pageType = adapter.pageType(doc, url);
    const f = flags();

    if (pageType === 'order-complete') {
      const info = readOrderInfo(doc);
      if (info && f.consent !== false) onPurchase(info);
    }
    if (!f.trackingActive) return;
    if (pageType !== 'product') {
      send({ type: 'PAGE_ACTIVITY' });
      return;
    }
    let tries = 0;
    (function attempt() {
      if (win.location.href !== url) return; // kullanıcı ayrıldı
      const info = adapter.read(doc, url);
      const complete = !!(info && info.id && info.name && info.price);
      if (!complete && tries < t.extractRetries) {
        tries++;
        return void setTimeout(attempt, t.extractRetryMs);
      }
      if (!info || !info.id) {
        send({ type: 'EXTRACT_FAIL' });
        return;
      }
      if (!complete) send({ type: 'EXTRACT_FAIL' });
      if (!flags().trackingActive) return;
      send({ type: 'VISIT', product: { id: info.id, name: info.name, price: info.price, image: info.image, url: info.url || url, campaignEligible: info.campaignEligible, category: info.category } });
      current = { id: info.id };
      lastInteractionAt = now();
      observeReviews();
    })();
  }

  function classify(target) {
    if (!current || !target || !target.closest) return;
    const tagged = target.closest('[data-jev-action]');
    let kind = tagged ? tagged.getAttribute('data-jev-action') : null;
    if (!kind && adapter.classifyClick) {
      const el = target.closest('button, a, [role="button"], img, li, div, span') || target;
      kind = adapter.classifyClick(el);
    }
    if (kind && INTERACTION_KINDS.indexOf(kind) !== -1) send({ type: 'INTERACTION', productId: current.id, kind });
  }

  const mark = () => {
    lastInteractionAt = now();
  };
  ['mousemove', 'scroll', 'keydown', 'click', 'touchstart', 'wheel'].forEach((ev) => {
    win.addEventListener(ev, mark, { passive: true, capture: true });
    cleanups.push(() => win.removeEventListener(ev, mark, true));
  });
  const onClick = (e) => classify(e.target);
  doc.addEventListener('click', onClick, true);
  cleanups.push(() => doc.removeEventListener('click', onClick, true));
  const onHide = () => {
    if (doc.visibilityState !== 'visible') flush();
  };
  doc.addEventListener('visibilitychange', onHide);
  win.addEventListener('pagehide', flush);
  win.addEventListener('blur', flush);
  cleanups.push(() => {
    doc.removeEventListener('visibilitychange', onHide);
    win.removeEventListener('pagehide', flush);
    win.removeEventListener('blur', flush);
  });

  timers.push(setInterval(tick, t.tickMs));
  timers.push(
    setInterval(() => {
      let sig;
      try {
        sig = adapter.signature(doc, win.location.href);
      } catch (e) {
        return;
      }
      if (sig !== watchedSig) onPageChange();
    }, t.pagePollMs)
  );

  return {
    start: onPageChange,
    restart: onPageChange,
    stop() {
      flush();
      current = null;
    },
    getPageType: () => pageType,
    getCurrent: () => current,
    destroy() {
      flush();
      timers.forEach(clearInterval);
      cleanups.forEach((fn) => fn());
      if (reviewsObserver) reviewsObserver.disconnect();
    }
  };
}
