/**
 * Analytics – hafif, YEREL demo analitiği. Hiçbir veri dışarı gönderilmez.
 * Olaylar V1 (Esnaf Modu kapalı / kontrol) ve V2 (açık) olarak etiketlenir. Test modu olayları sayılmaz.
 * Bu sayılar gerçek ticari sonuç DEĞİLDİR; gerçek etki yalnızca kontrollü A/B testiyle ölçülebilir.
 */
export const EVENT_TYPES = [
  'session_start', 'product_view', 'exit_intent', 'decision_made', 'no_offer', 'offer_shown',
  'offer_accepted', 'offer_declined', 'offer_closed', 'offer_expired', 'fast_dismiss', 'coupon_applied', 'demo_purchase'
];

export const variantOf = (state) => (state.settings.enabled ? 'v2' : 'v1');

/** state'i yerinde günceller (çağıran zaten klon üzerinde çalışır). */
export function recordEvent(state, type, data, now, cfg) {
  if (state.settings.testMode || (data && data.isTest)) return;
  const v = variantOf(state);
  const a = state.analytics;
  a.counters[v][type] = (a.counters[v][type] || 0) + 1;
  a.log.unshift(Object.assign({ t: now, type, variant: v }, data && data.log ? data.log : {}));
  if (a.log.length > cfg.analytics.logMax) a.log.length = cfg.analytics.logMax;
  if (data && typeof data.latencyMs === 'number') {
    a.latencies.push(data.latencyMs);
    if (a.latencies.length > 200) a.latencies.shift();
  }
}

const ratio = (n, d) => (d > 0 ? Math.round((n / d) * 1000) / 1000 : null);

export function computeMetrics(state) {
  const out = {};
  ['v1', 'v2'].forEach((v) => {
    const c = state.analytics.counters[v] || {};
    const shown = c.offer_shown || 0;
    const decisions = (c.decision_made || 0);
    out[v] = {
      sessions: c.session_start || 0,
      productsViewed: c.product_view || 0,
      exitIntents: c.exit_intent || 0,
      decisions,
      offersShown: shown,
      acceptanceRate: ratio(c.offer_accepted || 0, shown),
      rejectionRate: ratio((c.offer_declined || 0) + (c.offer_closed || 0), shown),
      expiredRate: ratio(c.offer_expired || 0, shown),
      couponUseRate: ratio(c.coupon_applied || 0, shown),
      demoPurchases: c.demo_purchase || 0,
      demoPurchaseRate: ratio(c.demo_purchase || 0, c.session_start || 0),
      noOfferRate: ratio(c.no_offer || 0, decisions),
      falseTriggerProxyRate: ratio(c.fast_dismiss || 0, shown)
    };
  });
  const L = state.analytics.latencies.slice().sort((a, b) => a - b);
  out.decisionLatency = {
    samples: L.length,
    avgMs: L.length ? Math.round((L.reduce((a, b) => a + b, 0) / L.length) * 100) / 100 : null,
    p95Ms: L.length ? L[Math.min(L.length - 1, Math.ceil(L.length * 0.95) - 1)] : null
  };
  return out;
}
