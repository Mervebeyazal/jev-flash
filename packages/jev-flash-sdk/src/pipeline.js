/**
 * Karar hattı: çıkış sinyali -> aday havuzu -> sert kurallar -> karar motoru -> teklif.
 * Saf durum-giriş / durum-çıkış fonksiyonları. chrome.* veya DOM'a dokunmaz.
 */
import { clone } from './utils.js';
import { trackingActive, touchSession, ensureSession } from './session-manager.js';
import { rank } from './interest.js';
import { evaluate } from './exit-intent.js';
import { buildCandidatePool, toDecisionInput } from './candidate-pool.js';
import { checkEligibility, createOffer, validateProduct, campaignValid } from './offer-engine.js';
import { runDecision } from './decision-engine.js';
import { recordEvent } from './analytics.js';

function pushHistory(s, offer, cfg) {
  s.offerHistory.unshift(offer);
  if (s.offerHistory.length > cfg.offer.historyMax) s.offerHistory.length = cfg.offer.historyMax;
}

/** Süresi dolan açık teklifi geçmişe 'expired' olarak taşır. */
export function expireActive(state, now, cfg) {
  const o = state.activeOffer;
  if (!o || now < o.expiresAt) return state;
  const s = clone(state);
  s.activeOffer.status = 'expired';
  s.activeOffer.closedAt = now;
  recordEvent(s, 'offer_expired', { isTest: o.isTest, log: { productId: o.productId } }, now, cfg);
  pushHistory(s, s.activeOffer, cfg);
  s.activeOffer = null;
  return s;
}

/** Sayfa yenilemesinde gösterilecek teklif (kalan süre mutlak bitişten hesaplanır). */
export function getVisibleOffer(state, now) {
  const o = state.activeOffer;
  if (!trackingActive(state) || !o || o.status !== 'shown' || now >= o.expiresAt) return null;
  return Object.assign({}, o, { remainingMs: o.expiresAt - now });
}

export async function handleExit(state0, signal, now, cfg, deps = {}) {
  let state = expireActive(state0, now, cfg);
  if (!trackingActive(state)) {
    return { state, offer: null, decision: { result: 'DISABLED', rationale: ['Takip devre dışı (onay yok veya Esnaf Modu kapalı): değerlendirme yapılmadı.'] } };
  }
  state = touchSession(state, now, cfg);
  const exit = evaluate(signal, { lastSignalAt: state.exitIntent.lastSignalAt, now }, cfg);
  state.exitIntent = {
    lastSignalAt: exit.debounced ? state.exitIntent.lastSignalAt : now,
    status: exit.detected ? 'detected' : exit.debounced ? 'debounced' : 'not_detected',
    probability: exit.probability,
    reasons: exit.reasons,
    at: now
  };
  if (exit.detected) recordEvent(state, 'exit_intent', { log: { probability: exit.probability } }, now, cfg);

  const ranking = rank(state.products, now, cfg);
  const cache = state.poolCache;
  const pool = cache && now - cache.at <= cfg.pool.freshMs ? cache.pool : buildCandidatePool(state.products, now, cfg);
  const guard = checkEligibility({ state, top: ranking[0] || null, exit, signal, now, cfg });
  const decision = {
    at: now, exit, ranking: ranking.slice(0, 5).map((r) => ({ productId: r.productId, score: r.score, visits: r.visits, returns: r.returns, activeMs: r.activeMs })),
    pool, guard, decisionInput: null, decisionOutput: null, meta: null, result: 'BLOCKED', rationale: []
  };
  let offer = null;

  if (!guard.eligible) {
    decision.rationale = guard.checks.filter((c) => !c.ok).map((c) => 'Koşul sağlanmadı: ' + c.label + (c.detail ? ' (' + c.detail + ')' : ''));
  } else {
    const input = toDecisionInput(pool, exit, state.session, now, cfg);
    const { output, meta } = await runDecision({ pool, input, context: { exit }, cfg, registry: deps.registry, perf: deps.perf });
    decision.decisionInput = input;
    decision.decisionOutput = output;
    decision.meta = meta;
    recordEvent(state, 'decision_made', { latencyMs: meta.latencyMs, log: { engine: meta.engine, reasonCode: output.reasonCode, latencyMs: meta.latencyMs } }, now, cfg);
    const engineNote = meta.fellBack ? ' [fallback → yerel motor: ' + meta.fallbackReason + ']' : '';
    if (output.decision === 'NO_OFFER') {
      decision.result = 'NO_OFFER';
      decision.rationale = ['Karar: NO_OFFER (' + output.reasonCode + ') — motor: ' + meta.engine + engineNote];
      recordEvent(state, 'no_offer', { log: { reasonCode: output.reasonCode } }, now, cfg);
    } else {
      const target = state.products[output.selectedProductId];
      if (!target || !validateProduct(target).ok || !campaignValid(target, now, cfg).ok) {
        decision.result = 'INVALID_TARGET';
        decision.rationale = ['Seçilen ürün geçersiz veya kampanya dışı; teklif gösterilmedi.'];
      } else {
        offer = createOffer(target, now, cfg, { engine: meta.engine, reasonCode: output.reasonCode, latencyMs: meta.latencyMs, fellBack: meta.fellBack }, false);
        state.activeOffer = offer;
        state.session.offersShown = (state.session.offersShown || 0) + 1;
        state.lastOfferAt = now;
        decision.result = 'OFFER_SHOWN';
        decision.rationale = ['Teklif: ürün ' + target.id + ', %' + offer.discountPct + ' (' + output.reasonCode + ') — motor: ' + meta.engine + engineNote];
        recordEvent(state, 'offer_shown', { log: { productId: target.id, reasonCode: output.reasonCode } }, now, cfg);
      }
    }
  }
  state.lastDecision = decision;
  return { state, offer, decision };
}

/** Geliştirici/test: eşikleri atlar, oturum sayaçlarına ve analitiğe YAZMAZ. */
export function createTestOffer(state0, now, cfg, sampleProduct) {
  const state = expireActive(state0, now, cfg);
  const s = clone(state);
  if (s.activeOffer) {
    s.activeOffer.status = 'replaced';
    s.activeOffer.closedAt = now;
    pushHistory(s, s.activeOffer, cfg);
    s.activeOffer = null;
  }
  const ranking = rank(s.products, now, cfg);
  let product = ranking[0] ? ranking[0].product : null;
  let sample = false;
  if (!product || !validateProduct(product).ok) {
    sample = true;
    product = sampleProduct || { id: 'P001', name: 'Örnek Ürün (DEMO)', price: 1500, image: null, url: (cfg.security.origin || 'https://example.com') + '/' };
  }
  const offer = createOffer(product, now, cfg, { engine: 'manual-test', reasonCode: 'HIGH_PURCHASE_INTENT', latencyMs: 0, fellBack: false }, true);
  s.activeOffer = offer;
  s.lastDecision = {
    at: now, result: 'TEST_OFFER', exit: null, ranking: [], pool: null, guard: null, decisionInput: null, decisionOutput: null, meta: null,
    rationale: ['Test teklifi: eşikler atlandı' + (sample ? ' (takip edilen ürün yok, örnek ürün)' : '') + '. Analitik ve oturum sayaçlarına yazılmadı.']
  };
  return { state: s, offer };
}

/** action: accept | decline | close | expire */
export function closeOffer(state0, offerId, action, now, cfg) {
  const map = { accept: 'accepted', decline: 'declined', close: 'closed', expire: 'expired' };
  const status = map[action];
  const o = state0.activeOffer;
  if (!status) return { state: state0, ok: false, reason: 'bilinmeyen eylem' };
  if (!o || o.id !== offerId) return { state: state0, ok: false, reason: 'açık teklif yok' };
  const expired = now >= o.expiresAt;
  const finalStatus = expired ? 'expired' : status;
  const s = clone(state0);
  s.activeOffer.status = finalStatus;
  s.activeOffer.closedAt = now;
  const closed = s.activeOffer;
  const evt = { accepted: 'offer_accepted', declined: 'offer_declined', closed: 'offer_closed', expired: 'offer_expired' }[finalStatus];
  recordEvent(s, evt, { isTest: closed.isTest, log: { productId: closed.productId } }, now, cfg);
  if ((finalStatus === 'declined' || finalStatus === 'closed') && now - closed.createdAt < cfg.offer.fastDismissMs) {
    recordEvent(s, 'fast_dismiss', { isTest: closed.isTest, log: { productId: closed.productId } }, now, cfg);
  }
  pushHistory(s, closed, cfg);
  s.activeOffer = null;
  if (expired && action === 'accept') return { state: s, ok: false, reason: 'teklif süresi dolmuş' };
  return { state: s, ok: true, status: finalStatus, redirectUrl: finalStatus === 'accepted' ? closed.product.url : null, coupon: finalStatus === 'accepted' ? closed.coupon : null, offer: closed };
}

/** Demo satın alma bildirimi (order-complete sayfasından). Aynı siparişi iki kez saymaz. */
export function recordPurchase(state0, info, now, cfg) {
  if (!info || !info.orderId) return state0;
  if ((state0.purchasedOrders || []).indexOf(String(info.orderId)) !== -1) return state0;
  const s = clone(state0);
  ensureSession(s, now, cfg);
  s.purchasedOrders = (s.purchasedOrders || []).concat(String(info.orderId)).slice(-50);
  s.session.purchased = true;
  recordEvent(s, 'demo_purchase', { log: { orderId: String(info.orderId), total: Number(info.total) || null } }, now, cfg);
  if (info.couponCode) recordEvent(s, 'coupon_applied', { log: { code: String(info.couponCode) } }, now, cfg);
  return s;
}
