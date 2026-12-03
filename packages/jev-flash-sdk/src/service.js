/**
 * Servis – durumun TEK YAZICISI. Aynı mesaj sözleşmesi hem sayfa içinde (demo/npm) hem de
 * Chrome Extension background'unda çalışır: iş mantığı tek merkezden yönetilir.
 * storage: { get():Promise<state|null>, set(state):Promise }
 */
import { resolve, deepMerge } from './config.js';
import { clone } from './utils.js';
import { createInitialState, STATE_VERSION, applyEventDetailed, trackingActive, touchSession } from './session-manager.js';
import { rank } from './interest.js';
import { buildCandidatePool } from './candidate-pool.js';
import { expireActive, getVisibleOffer, handleExit, createTestOffer, closeOffer, recordPurchase } from './pipeline.js';
import { recordEvent, computeMetrics, variantOf } from './analytics.js';
import { createEngineRegistry } from './jev-adapter.js';
import { allowedOffers } from './offer-engine.js';
import { buildSampleProducts, builtinSampleProducts, SAMPLE_SCENARIOS } from './sample-behavior.js';

export function createService({ storage, now = () => Date.now(), perf, registry, fetchImpl, overrides = {}, catalog = null, deliverOffer = null, lockName = 'jev-flash-state' } = {}) {
  const reg = registry || createEngineRegistry({ fetchImpl });
  const cfgFor = (state) => resolve({ testMode: state.settings.testMode, overrides });
  let chain = Promise.resolve();

  async function load() {
    const st = await storage.get();
    if (!st || st.version !== STATE_VERSION) return createInitialState();
    return st;
  }
  const lock = (fn) =>
    typeof navigator !== 'undefined' && navigator.locks && navigator.locks.request ? navigator.locks.request(lockName, fn) : fn();

  function mutate(fn) {
    const run = chain.then(() =>
      lock(async () => {
        const t = now();
        const loaded = await load();
        const state = expireActive(loaded, t, cfgFor(loaded));
        const res = await fn(state, t);
        if (res.state) await storage.set(res.state);
        return res.result;
      })
    );
    chain = run.catch(() => {});
    return run;
  }

  async function read() {
    const t = now();
    const st = await load();
    return { state: expireActive(st, t, cfgFor(st)), t };
  }

  function refreshPool(s, t, cfg) {
    s.poolCache = { at: t, pool: buildCandidatePool(s.products, t, cfg) };
  }

  function debugView(state, t) {
    const cfg = cfgFor(state);
    const ranking = rank(state.products, t, cfg).map((r) => ({
      productId: r.productId, name: r.product.name, price: r.product.price, visits: r.visits, returns: r.returns,
      activeMs: r.activeMs, interactions: r.product.interactions, score: r.score, components: r.components,
      dampened: r.dampened, sample: !!r.product.sample
    }));
    const ld = state.lastDecision;
    return {
      now: t, settings: state.settings, variant: variantOf(state), session: state.session, ranking,
      topProductId: ranking[0] ? ranking[0].productId : null,
      pool: ld && ld.pool ? ld.pool : buildCandidatePool(state.products, t, cfg),
      exitIntent: state.exitIntent, lastDecision: ld, activeOffer: state.activeOffer, offerHistory: state.offerHistory,
      allowedOffers: allowedOffers(state, cfg.offer),
      lastOfferAt: state.lastOfferAt, diag: state.diag, metrics: computeMetrics(state), log: state.analytics.log.slice(0, 40),
      config: { offer: cfg.offer, exitIntent: cfg.exitIntent, decision: cfg.decision, weights: cfg.scoring.weights },
      engines: reg.names(), samples: SAMPLE_SCENARIOS
    };
  }

  async function deliver(offer) {
    if (!deliverOffer || !offer) return { delivered: false, reason: 'teslim kanalı yok' };
    return deliverOffer(offer);
  }

  const H = {
    async GET_CONTEXT() {
      const { state, t } = await read();
      const cfg = cfgFor(state);
      return {
        consent: state.settings.consent, enabled: state.settings.enabled, testMode: state.settings.testMode,
        trackingActive: trackingActive(state), variant: variantOf(state),
        offer: getVisibleOffer(state, t), config: { tracking: cfg.tracking, exitIntent: cfg.exitIntent, ui: cfg.ui }
      };
    },

    async EVENT(msg) {
      return mutate(async (state, t) => {
        const cfg = cfgFor(state);
        const before = state.session && state.session.id;
        const r = applyEventDetailed(state, msg.evt, t, cfg);
        const s = r.state;
        if (s !== state) {
          if (s.session && s.session.id !== before) recordEvent(s, 'session_start', {}, t, cfg);
          if (r.newVisit && msg.evt.product) recordEvent(s, 'product_view', { log: { productId: String(msg.evt.product.id) } }, t, cfg);
          refreshPool(s, t, cfg);
        }
        return { state: s === state ? null : s, result: { ok: true, trackingActive: trackingActive(s) } };
      });
    },

    /** Pasif ping: Esnaf Modu kapalı (V1) iken yalnızca oturum sayacı (davranış verisi YOK). */
    async PASSIVE_PING() {
      return mutate(async (state, t) => {
        if (trackingActive(state)) return { state: null, result: { ok: true } };
        const cfg = cfgFor(state);
        const before = state.session && state.session.id;
        const s = touchSession(state, t, cfg);
        if (s.session.id !== before) recordEvent(s, 'session_start', {}, t, cfg);
        return { state: s, result: { ok: true } };
      });
    },

    async EXIT_SIGNAL(msg) {
      return mutate(async (state, t) => {
        const r = await handleExit(state, msg.signal, t, cfgFor(state), { registry: reg, perf });
        return { state: r.state, result: { offer: r.offer, result: r.decision.result, rationale: r.decision.rationale } };
      });
    },

    async OFFER_ACTION(msg) {
      return mutate(async (state, t) => {
        const r = closeOffer(state, msg.offerId, msg.action, t, cfgFor(state));
        return { state: r.state, result: { ok: r.ok, redirectUrl: r.redirectUrl || null, coupon: r.coupon || null, status: r.status || null, reason: r.reason || null } };
      });
    },

    async PURCHASE(msg) {
      return mutate(async (state, t) => ({ state: recordPurchase(state, msg.info, t, cfgFor(state)), result: { ok: true } }));
    },

    async GET_DEBUG() {
      const { state, t } = await read();
      return debugView(state, t);
    },

    async SET_CONSENT(msg) {
      return mutate(async (state, t) => {
        const s = clone(state);
        s.settings.consent = msg.consent === null ? null : !!msg.consent;
        if (s.settings.consent !== true && s.activeOffer) {
          s.activeOffer.status = 'cancelled';
          s.activeOffer.closedAt = t;
          s.offerHistory.unshift(s.activeOffer);
          s.activeOffer = null;
        }
        return { state: s, result: { ok: true } };
      });
    },

    async SET_ENABLED(msg) {
      return mutate(async (state, t) => {
        const s = clone(state);
        s.settings.enabled = !!msg.enabled;
        if (!s.settings.enabled && s.activeOffer) {
          s.activeOffer.status = 'cancelled';
          s.activeOffer.closedAt = t;
          s.offerHistory.unshift(s.activeOffer);
          s.activeOffer = null;
        }
        return { state: s, result: { ok: true, variant: variantOf(s) } };
      });
    },

    async SET_TEST_MODE(msg) {
      return mutate(async (state, t) => {
        const s = clone(state);
        const on = !!msg.enabled;
        if (s.settings.testMode && !on) {
          // Test modundan çıkış: örnek ürünler ve test teklifleri silinir -> normal mod verisi karışmaz
          Object.keys(s.products).forEach((id) => s.products[id].sample && delete s.products[id]);
          if (s.activeOffer && s.activeOffer.isTest) s.activeOffer = null;
          s.offerHistory = s.offerHistory.filter((o) => !o.isTest);
          s.poolCache = null;
          s.lastDecision = null;
        }
        s.settings.testMode = on;
        return { state: s, result: { ok: true } };
      });
    },

    async RESET() {
      return mutate(async (state) => {
        const fresh = createInitialState();
        fresh.settings = Object.assign({}, state.settings, { testMode: state.settings.testMode });
        fresh.analytics = state.analytics; // analitik ayrı sıfırlanır (RESET_ANALYTICS)
        return { state: fresh, result: { ok: true } };
      });
    },

    async RESET_ANALYTICS() {
      return mutate(async (state) => {
        const s = clone(state);
        s.analytics = createInitialState().analytics;
        return { state: s, result: { ok: true } };
      });
    },

    async LOAD_SAMPLE(msg) {
      return mutate(async (state, t) => {
        if (!state.settings.testMode) return { state: null, result: { ok: false, reason: 'test_mode_required' } };
        const cfg = cfgFor(state);
        const s = clone(state);
        const list = (msg.catalog && msg.catalog.length ? msg.catalog : catalog && catalog.length ? catalog : builtinSampleProducts(cfg.security.origin));
        s.products = buildSampleProducts(msg.scenario || 'spec', t, list);
        s.visitLog = [];
        s.session = { id: 's' + t, startedAt: t - 120000, lastActivityAt: t, offersShown: 0, activeMs: 120000, purchased: false };
        refreshPool(s, t, cfg);
        s.lastDecision = null;
        return { state: s, result: { ok: true, count: Object.keys(s.products).length } };
      });
    },

    async TEST_OFFER() {
      let offer = null;
      const res = await mutate(async (state, t) => {
        if (!state.settings.testMode) return { state: null, result: { ok: false, reason: 'test_mode_required' } };
        const r = createTestOffer(state, t, cfgFor(state));
        offer = r.offer;
        return { state: r.state, result: { ok: true, offer: r.offer } };
      });
      if (res.ok && offer) Object.assign(res, await deliver(offer));
      return res;
    },

    async SIMULATE_EXIT(msg) {
      const res = await mutate(async (state, t) => {
        const r = await handleExit(state, { type: 'simulated', pageType: (msg && msg.pageType) || 'product' }, t, cfgFor(state), { registry: reg, perf });
        return { state: r.state, result: { ok: true, offer: r.offer, result: r.decision.result, rationale: r.decision.rationale } };
      });
      if (res.offer) Object.assign(res, await deliver(res.offer));
      return res;
    }
  };

  async function dispatch(msg) {
    const fn = msg && H[msg.type];
    if (!fn) return { ok: false, error: 'bilinmeyen mesaj: ' + (msg && msg.type) };
    try {
      return await fn(msg);
    } catch (e) {
      return { ok: false, error: String((e && e.message) || e) };
    }
  }

  return { dispatch, registry: reg, cfgFor, _load: load };
}

export const _deepMerge = deepMerge;
