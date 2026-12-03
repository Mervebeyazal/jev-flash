/**
 * Offer Engine – sert kurallar (guardrail), kampanya uygunluğu, indirim, süre ve demo kuponu.
 * "Teklif gösterilebilir mi?" sorusunu deterministik kurallarla yanıtlar; model bunları aşamaz.
 */
import { round2 } from './utils.js';
import { trackingActive } from './session-manager.js';

export function computeDiscountedPrice(price, pct) {
  return round2((price * (100 - pct)) / 100);
}

export function validateProduct(p) {
  const errors = [];
  if (!p) return { ok: false, errors: ['ürün yok'] };
  if (!p.name) errors.push('ad yok');
  if (!(typeof p.price === 'number' && isFinite(p.price) && p.price > 0)) errors.push('fiyat yok/geçersiz');
  if (!p.url) errors.push('url yok');
  return { ok: errors.length === 0, errors };
}

export function campaignValid(p, now, cfg) {
  const c = cfg.campaign;
  if (!c.enabled) return { ok: false, detail: 'kampanya kapalı' };
  if (p.campaignEligible === false) return { ok: false, detail: 'ürün kampanyaya uygun değil' };
  if (c.startsAt && now < c.startsAt) return { ok: false, detail: 'kampanya henüz başlamadı' };
  if (c.endsAt && now > c.endsAt) return { ok: false, detail: 'kampanya sona erdi' };
  if (c.allowedProductIds && c.allowedProductIds.indexOf(p.id) === -1) return { ok: false, detail: 'ürün kampanya kapsamında değil' };
  if (typeof p.price === 'number') {
    if (c.minPrice != null && p.price < c.minPrice) return { ok: false, detail: 'fiyat alt sınırın altında' };
    if (c.maxPrice != null && p.price > c.maxPrice) return { ok: false, detail: 'fiyat üst sınırın üstünde' };
  }
  return { ok: true, detail: 'kampanya geçerli' };
}

/**
 * Tüm kontroller kısa devre yapmadan değerlendirilir (debug paneli hepsini gösterir).
 * a: { state, top (ranking[0]|null), exit, signal, now, cfg }
 */
/**
 * Oturumda izin verilen teklif sayısı. Uyarlanabilir modda kullanıcının gösterdiği ilgiye göre artar:
 *   izin = maxPerSession + floor(oturum aktif süresi / activeMsPerExtra) + floor(bu oturumda bakılan ürün sayısı / productsPerExtra)
 * en fazla adaptive.max. Kapalıysa sabit maxPerSession.
 */
export function allowedOffers(state, o) {
  const ad = o.adaptive;
  if (!ad || !ad.enabled) return o.maxPerSession;
  const sess = state.session || {};
  const since = sess.startedAt || 0;
  const viewed = Object.keys(state.products || {}).filter((id) => {
    const p = state.products[id];
    return Math.max(p.lastVisitAt || 0, p.lastActiveAt || 0, p.firstSeenAt || 0) >= since;
  }).length;
  const extra = Math.floor((sess.activeMs || 0) / ad.activeMsPerExtra) + Math.floor(viewed / ad.productsPerExtra);
  return Math.max(o.maxPerSession, Math.min(ad.max, o.maxPerSession + extra));
}

export function checkEligibility(a) {
  const { state, exit, signal, now, cfg } = a;
  const o = cfg.offer;
  const top = a.top || null;
  const p = top ? top.product : null;
  const checks = [];
  const add = (code, label, ok, detail = '') => checks.push({ code, label, ok: !!ok, detail });

  add('tracking_active', 'Takip etkin (onay + mod açık)', trackingActive(state));
  add('exit_signal', 'Çıkış sinyali oluştu', exit && exit.detected, exit ? 'olasılık ' + exit.probability : '');
  add('no_active_offer', 'Açık teklif yok', !state.activeOffer);
  const pt = signal && signal.pageType;
  add('not_checkout', 'Ödeme adımında değil', cfg.exitIntent.suppressPageTypes.indexOf(pt) === -1, 'sayfa: ' + (pt || 'bilinmiyor'));
  add('not_purchased', 'Oturumda satın alma tamamlanmadı', !(state.session && state.session.purchased));

  const shown = (state.session && state.session.offersShown) || 0;
  const allowed = allowedOffers(state, o);
  add('session_limit', 'Oturum teklif limiti', shown < allowed, shown + '/' + allowed + (o.adaptive && o.adaptive.enabled ? ' (ilgiye göre artar)' : ''));
  const since = state.lastOfferAt ? now - state.lastOfferAt : Infinity;
  add('cooldown', 'Bekleme süresi doldu', !state.lastOfferAt || since >= o.cooldownMs,
    state.lastOfferAt ? 'son tekliften ' + Math.round(since / 1000) + 'sn' : 'önceki teklif yok');
  const sessAge = state.session ? now - state.session.startedAt : 0;
  add('session_duration', 'Yeterli gezinme süresi', o.minSessionDurationMs === 0 || (state.session && sessAge >= o.minSessionDurationMs),
    Math.round(sessAge / 1000) + 'sn / ' + Math.round(o.minSessionDurationMs / 1000) + 'sn');
  const sAct = (state.session && state.session.activeMs) || 0;
  add('session_active', 'Kullanıcı gerçekten aktifti', o.minSessionActiveMs === 0 || sAct >= o.minSessionActiveMs,
    Math.round(sAct / 1000) + 'sn / ' + Math.round(o.minSessionActiveMs / 1000) + 'sn');
  add('top_product', 'İlgilenilen ürün belirlenebildi', !!top, top ? 'ürün ' + top.productId + ' skor ' + top.score : 'ürün yok');
  add('min_engagement', 'Yeterli ürün etkileşimi', !!top && (top.activeMs >= o.minActiveMs || top.visits >= o.minVisits),
    top ? Math.round(top.activeMs / 1000) + 'sn aktif, ' + top.visits + ' ziyaret (eşik: ' + Math.round(o.minActiveMs / 1000) + 'sn veya ' + o.minVisits + ' ziyaret)' : '');
  const v = validateProduct(p);
  add('product_data_valid', 'Ürün verisi geçerli', v.ok, v.ok ? '' : v.errors.join(', '));
  const c = p ? campaignValid(p, now, cfg) : { ok: false, detail: 'ürün yok' };
  add('campaign_valid', 'Geçerli kampanya var', c.ok, c.detail);
  return { eligible: checks.every((x) => x.ok), checks };
}

/** Demo kuponu: ürün kimliğine bağlı, süreli, tek kullanımlık. (İstemci tarafı demo; gerçek güvenlik DEĞİL.) */
export function issueCoupon(product, pct, now, durationMs) {
  const tag = ((now >>> 0) % 46656).toString(36).toUpperCase().padStart(3, '0');
  return { code: 'JEV-' + String(product.id).toUpperCase() + '-' + tag, productId: product.id, discountPct: pct, issuedAt: now, expiresAt: now + durationMs, singleUse: true };
}

export function createOffer(product, now, cfg, decisionMeta, isTest) {
  const pct = cfg.offer.discountPct;
  const coupon = issueCoupon(product, pct, now, cfg.offer.durationMs);
  return {
    id: 'o' + now + '-' + product.id,
    productId: product.id,
    product: { id: product.id, name: product.name, image: product.image, url: product.url },
    originalPrice: product.price,
    discountPct: pct,
    discountedPrice: computeDiscountedPrice(product.price, pct),
    coupon,
    createdAt: now,
    expiresAt: now + cfg.offer.durationMs, // MUTLAK bitiş: yenilemede sıfırlanmaz
    durationMs: cfg.offer.durationMs,
    status: 'shown',
    isTest: !!isTest,
    demo: cfg.campaign.demo !== false,
    decision: decisionMeta || null
  };
}
