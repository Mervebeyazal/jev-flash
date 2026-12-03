/**
 * Merkezi yapılandırma. Tüm eşik ve ağırlıklar burada; kod içinde sihirli sayı yok.
 * Kullanıcıya açık `init()` seçenekleri `fromOptions` ile bu şemaya eşlenir.
 */
const MIN = 60 * 1000;

export const DEFAULTS = {
  version: 2,

  // ---- Satın alma EĞİLİMİ skoru (0-100). Doğrulanmış satın alma olasılığı DEĞİLDİR. ----
  scoring: {
    weights: { visit: 15, active: 35, return: 20, interaction: 15, recency: 15 },
    caps: { visits: 4, returns: 3, activeMs: 120 * 1000, maxActiveMsPerVisit: 90 * 1000 },
    recencyHalfLifeMs: 10 * MIN,
    dedupeReturnFromVisits: true,
    // "En uzun bakılan ürün en olası satın alınan ürün değildir" (ör. yorumlarda sorun arama):
    // yalnızca uzun bakış var, geri dönüş/etkileşim yoksa aktif süre bileşeni sönümlenir.
    dwellDampening: { enabled: true, activeAbove: 0.6, factor: 0.7 },
    interactionWeights: { image: 0.15, reviews: 0.25, favorite: 0.3, cart: 0.5, compare: 0.2 }
  },

  tracking: {
    idleTimeoutMs: 20 * 1000,
    tickMs: 1000,
    flushIntervalMs: 5 * 1000,
    maxIntervalMs: 15 * 1000,
    reloadDedupeMs: 30 * 1000,
    visitLogMax: 50,
    productTtlMs: 24 * 60 * MIN,
    maxProducts: 100,
    pagePollMs: 500,
    extractRetries: 12,
    extractRetryMs: 500
  },

  exitIntent: {
    edgePx: 10,
    baseProbability: 0.45,
    fastUpwardBonus: 0.25,
    mediumUpwardBonus: 0.1,
    youngPagePenalty: 0.3,
    minPageAgeMs: 5 * 1000,
    fastUpwardSpeed: 0.8,
    probabilityThreshold: 0.6,
    debounceMs: 3 * 1000,
    suppressPageTypes: ['checkout', 'order-complete']
  },

  offer: {
    discountPct: 15,
    durationMs: 5 * MIN,
    minActiveMs: 20 * 1000,
    minVisits: 2,
    minSessionDurationMs: 15 * 1000,
    minSessionActiveMs: 10 * 1000,
    maxPerSession: 1,
    cooldownMs: 30 * MIN,
    sessionTimeoutMs: 30 * MIN,
    historyMax: 50,
    // Uyarlanabilir teklif sayısı (varsayılan KAPALI): ilgi arttıkça oturum başına daha fazla teklif hakkı.
    adaptive: { enabled: false, activeMsPerExtra: 20 * 1000, productsPerExtra: 2, max: 5 },
    fastDismissMs: 3 * 1000 // teklif bu sürede kapatılırsa "hatalı tetiklenme vekil sinyali"
  },

  campaign: {
    enabled: true,
    demo: true,
    allowedProductIds: null,
    minPrice: 1,
    maxPrice: null,
    startsAt: null,
    endsAt: null
  },

  pool: { maxCandidates: 5, freshMs: 15 * 1000 },

  decision: {
    engine: 'local', // 'local' | 'remote' | 'jev'
    endpoint: null,
    timeoutMs: 1200,
    minScore: 20,
    minConfidence: 0.35,
    scoreForFullConfidence: 60
  },

  security: { origin: '', allowedHosts: [] },

  ui: {
    disclosure:
      'DEMO kampanya: Bu indirim temsilidir. Esnaf Modu, siteye eklenen bağımsız bir prototip bileşenidir.',
    ribbon: 'DEMO',
    accent: '#f27a1a',
    fontFamily: 'inherit'
  },

  analytics: { logMax: 300 },

  // Test modu: gerçek eşikleri beklemeden akışı denemek için.
  testOverrides: {
    offer: { minActiveMs: 0, minVisits: 1, minSessionDurationMs: 0, minSessionActiveMs: 0, maxPerSession: 999, cooldownMs: 0 },
    exitIntent: { minPageAgeMs: 0, probabilityThreshold: 0, debounceMs: 0 }
    // NOT: karar eşikleri (minScore/minConfidence) test modunda GEVŞETİLMEZ; böylece NO_OFFER senaryoları da gösterilebilir.
  }
};

// "demo" profili: sınıf/sunum gösterimi için KISA eşikler (gerçek kullanımda varsayılanlar önerilir).
// Karar eşikleri (minScore/minConfidence) gevşetilmez: ilgi yetersiz/dağınıksa yine NO_OFFER döner.
export const PROFILES = {
  demo: {
    offer: {
      minActiveMs: 3000, minVisits: 1, minSessionDurationMs: 3000, minSessionActiveMs: 2000, maxPerSession: 1, cooldownMs: 10000,
      // Her 10 sn aktif gezinme ve her 2 farklı ürün için +1 teklif hakkı, en fazla 6
      adaptive: { enabled: true, activeMsPerExtra: 10000, productsPerExtra: 2, max: 6 }
    },
    exitIntent: { minPageAgeMs: 3000, probabilityThreshold: 0.5 },
    tracking: { flushIntervalMs: 1000 } // kısa gezinmelerde süre hemen servise yansısın
  }
};

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const clone = (o) => JSON.parse(JSON.stringify(o));

export function deepMerge(base, over) {
  const out = clone(base);
  (function merge(t, s) {
    Object.keys(s || {}).forEach((k) => {
      if (isObj(s[k]) && isObj(t[k])) merge(t[k], s[k]);
      else if (s[k] !== undefined) t[k] = clone({ v: s[k] }).v;
    });
  })(out, over);
  return out;
}

/** opts: { testMode?, overrides? } */
export function resolve(opts = {}) {
  let cfg = clone(DEFAULTS);
  if (opts.overrides) cfg = deepMerge(cfg, opts.overrides);
  if (opts.testMode) cfg = deepMerge(cfg, DEFAULTS.testOverrides);
  return cfg;
}

/** Herkese açık init() seçeneklerini iç yapılandırma geçersiz kılmalarına çevirir. */
export function fromOptions(o = {}) {
  let ov = {};
  if (o.profile) {
    if (!PROFILES[o.profile]) throw new Error('Bilinmeyen profil: ' + o.profile);
    ov = clone(PROFILES[o.profile]);
  }
  const set = (path, v) => {
    if (v === undefined || v === null) return;
    let t = ov;
    for (let i = 0; i < path.length - 1; i++) t = t[path[i]] = t[path[i]] || {};
    t[path[path.length - 1]] = v;
  };
  if (o.discountPercent != null) {
    const d = Number(o.discountPercent);
    if (!(d > 0 && d < 100)) throw new Error('discountPercent 0 ile 100 arasında olmalı');
    set(['offer', 'discountPct'], d);
  }
  if (o.offerDurationSeconds != null) {
    const s = Number(o.offerDurationSeconds);
    if (!(s > 0)) throw new Error('offerDurationSeconds pozitif olmalı');
    set(['offer', 'durationMs'], s * 1000);
  }
  if (o.trigger != null && o.trigger !== 'exit_intent') {
    throw new Error('Desteklenen tetikleyici yalnızca "exit_intent"');
  }
  if (o.engine) set(['decision', 'engine'], o.engine);
  if (o.endpoint) set(['decision', 'endpoint'], o.endpoint);
  if (o.inferenceTimeoutMs) set(['decision', 'timeoutMs'], Number(o.inferenceTimeoutMs));
  if (o.disclosure) set(['ui', 'disclosure'], String(o.disclosure));
  if (o.theme && o.theme.accent) set(['ui', 'accent'], String(o.theme.accent));
  if (o.theme && o.theme.fontFamily) set(['ui', 'fontFamily'], String(o.theme.fontFamily));
  if (o.campaign && isObj(o.campaign)) ov.campaign = Object.assign({}, ov.campaign, o.campaign);
  if (o.allowedHosts) set(['security', 'allowedHosts'], o.allowedHosts);
  if (o.overrides) return deepMerge(ov, o.overrides);
  return ov;
}
