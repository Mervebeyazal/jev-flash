/**
 * Session Manager – SAF durum indirgeyici (DOM/Chrome'a dokunmaz).
 * Oturum, ürün ziyaretleri, aktif süre, geri dönüş, etkileşimler, teklif geçmişi.
 * Takip kapalıyken (onay yok / mod kapalı) durum AYNEN döner: hiçbir şey kaydedilmez.
 */
import { clone, sanitizeProduct } from './utils.js';

export const STATE_VERSION = 2;
export const INTERACTION_KINDS = ['image', 'reviews', 'favorite', 'cart', 'compare'];

export function createInitialState() {
  return {
    version: STATE_VERSION,
    settings: { consent: null, enabled: true, testMode: false, variant: null },
    session: null,
    products: {},
    visitLog: [],
    activeUntil: 0,
    poolCache: null,
    activeOffer: null,
    offerHistory: [],
    lastOfferAt: 0,
    purchasedOrders: [],
    exitIntent: { lastSignalAt: 0, status: 'idle', probability: 0, reasons: [], at: 0 },
    lastDecision: null,
    diag: { extractFailures: 0, droppedEvents: 0 },
    analytics: { counters: { v1: {}, v2: {} }, log: [], latencies: [] }
  };
}

/** Davranış takibi yalnızca: mod açık VE kullanıcı onayı verilmişse. */
export function trackingActive(state) {
  return !!(state.settings.enabled && state.settings.consent === true);
}

export function ensureSession(s, now, cfg) {
  if (!s.session || now - s.session.lastActivityAt > cfg.offer.sessionTimeoutMs) {
    s.session = { id: 's' + now, startedAt: now, lastActivityAt: now, offersShown: 0, activeMs: 0, purchased: false };
  } else {
    s.session.lastActivityAt = now;
  }
}

function prune(s, now, cfg) {
  const ttl = cfg.tracking.productTtlMs;
  Object.keys(s.products).forEach((id) => {
    const p = s.products[id];
    if (p.sample) return;
    if (now - Math.max(p.lastVisitAt || 0, p.lastActiveAt || 0, p.firstSeenAt || 0) > ttl) delete s.products[id];
  });
  const ids = Object.keys(s.products);
  if (ids.length > cfg.tracking.maxProducts) {
    ids
      .sort((a, b) => (s.products[a].lastVisitAt || 0) - (s.products[b].lastVisitAt || 0))
      .slice(0, ids.length - cfg.tracking.maxProducts)
      .forEach((id) => delete s.products[id]);
  }
}

function newProduct(id, now) {
  return {
    id, name: null, price: null, image: null, url: null, category: null, campaignEligible: true,
    visits: 0, returns: 0, activeMs: 0, currentVisitActiveMs: 0, interactions: {},
    firstSeenAt: now, lastVisitAt: 0, lastActiveAt: 0
  };
}

function onVisit(s, raw, now, cfg) {
  const clean = sanitizeProduct(raw, cfg.security);
  if (!clean) {
    s.diag.droppedEvents++;
    return;
  }
  let p = s.products[clean.id];
  if (!p) p = s.products[clean.id] = newProduct(clean.id, now);
  ['name', 'price', 'image', 'url', 'category'].forEach((k) => {
    if (clean[k] != null) p[k] = clean[k];
  });
  p.campaignEligible = clean.campaignEligible;

  const last = s.visitLog[s.visitLog.length - 1];
  const isReload = last && last.productId === clean.id && now - last.at < cfg.tracking.reloadDedupeMs;
  if (isReload) {
    last.at = now;
    p.lastVisitAt = now;
    return false;
  }
  const isReturn = p.visits > 0 && !!last && last.productId !== clean.id;
  p.visits++;
  if (isReturn) p.returns++;
  p.lastVisitAt = now;
  p.currentVisitActiveMs = 0;
  s.visitLog.push({ productId: clean.id, at: now });
  if (s.visitLog.length > cfg.tracking.visitLogMax) s.visitLog.shift();
  return true; // yeni ziyaret
}

function onActiveTime(s, evt, now, cfg) {
  const p = evt && s.products[String(evt.productId)];
  if (!p || typeof evt.from !== 'number' || typeof evt.to !== 'number') {
    s.diag.droppedEvents++;
    return;
  }
  const to = Math.min(evt.to, now + 2000);
  let from = Math.max(evt.from, s.activeUntil || 0); // çok sekmede çift sayımı önler
  from = Math.max(from, to - cfg.tracking.maxIntervalMs);
  if (to <= from) return;
  const room = cfg.scoring.caps.maxActiveMsPerVisit - (p.currentVisitActiveMs || 0);
  s.activeUntil = to;
  if (room <= 0) return;
  const ms = Math.min(to - from, room);
  p.activeMs += ms;
  p.currentVisitActiveMs = (p.currentVisitActiveMs || 0) + ms;
  p.lastActiveAt = to;
  s.session.activeMs = (s.session.activeMs || 0) + ms;
}

function onInteraction(s, evt, now) {
  const p = evt && s.products[String(evt.productId)];
  if (!p || INTERACTION_KINDS.indexOf(evt.kind) === -1) {
    s.diag.droppedEvents++;
    return;
  }
  p.interactions[evt.kind] = Math.min(99, (p.interactions[evt.kind] || 0) + 1);
  p.lastActiveAt = Math.max(p.lastActiveAt || 0, now);
}

/**
 * @returns {{state, newVisit:boolean}}  Girdi durum değişmez.
 */
export function applyEventDetailed(state, evt, now, cfg) {
  if (!trackingActive(state) || !evt || typeof evt.type !== 'string') return { state, newVisit: false };
  const s = clone(state);
  ensureSession(s, now, cfg);
  let newVisit = false;
  switch (evt.type) {
    case 'PAGE_ACTIVITY':
      break;
    case 'VISIT':
      newVisit = onVisit(s, evt.product, now, cfg) === true;
      break;
    case 'ACTIVE_TIME':
      onActiveTime(s, evt, now, cfg);
      break;
    case 'INTERACTION':
      onInteraction(s, evt, now);
      break;
    case 'EXTRACT_FAIL':
      s.diag.extractFailures++;
      break;
    default:
      s.diag.droppedEvents++;
  }
  prune(s, now, cfg);
  return { state: s, newVisit };
}

export function applyEvent(state, evt, now, cfg) {
  return applyEventDetailed(state, evt, now, cfg).state;
}

export function touchSession(state, now, cfg) {
  const s = clone(state);
  ensureSession(s, now, cfg);
  return s;
}
