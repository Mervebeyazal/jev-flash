/**
 * JEV Flash SDK – çalışma zamanı girişi.
 *   import { init } from 'jev-flash';  init({ discountPercent: 15, offerDurationSeconds: 300, trigger: 'exit_intent' });
 * Framework'e bağımlı değildir (vanilla JS). Tarayıcı bundle'ı auto-init.js ile tek satırla çalışır.
 */
import { resolve, fromOptions } from './config.js';
import { hostAllowed } from './utils.js';
import { createService } from './service.js';
import { localStorageStorage } from './storage.js';
import { createLocalTransport, createRemoteTransport } from './transports.js';
import { createProductAdapter } from './product-adapter.js';
import { createBehaviorTracker } from './behavior-tracker.js';
import { createExitDetector } from './exit-intent.js';
import { createOfferUI } from './offer-ui.js';
import { createDebugPanel } from './debug-view.js';
import { trendyolPreset, TRENDYOL_ALLOWED_HOSTS } from './presets/trendyol.js';
import { VERSION } from './version.js';

export { VERSION, createService, createRemoteTransport, createLocalTransport, trendyolPreset, TRENDYOL_ALLOWED_HOSTS };
export { resolve as resolveConfig, fromOptions } from './config.js';
export { validateDecision, REASON_CODES, DECISIONS, DECISION_JSON_SCHEMA } from './decision-contract.js';
export { buildCandidatePool } from './candidate-pool.js';
export { runDecision } from './decision-engine.js';
export { localDecide } from './local-engine.js';
export { createEngineRegistry } from './jev-adapter.js';
export { computeInterest, rank } from './interest.js';
export { createDebugView } from './debug-view.js';
export { memoryStorage, localStorageStorage, chromeStorage } from './storage.js';

function readCatalog(doc) {
  try {
    const n = doc.querySelector('script[type="application/json"][data-jev-sample-products]');
    const arr = n ? JSON.parse(n.textContent) : null;
    return Array.isArray(arr) ? arr.filter((p) => p && p.id && p.name && p.price && p.url) : null;
  } catch (e) {
    return null;
  }
}

export function init(options = {}) {
  const win = options.window || (typeof window !== 'undefined' ? window : null);
  if (!win) throw new Error('JEV Flash tarayıcı ortamı gerektirir');
  const doc = win.document;
  if (win.__jevFlashInstance) {
    if (win.console) win.console.warn('[JEV Flash] zaten başlatıldı; mevcut örnek döndürülüyor');
    return win.__jevFlashInstance;
  }

  const preset = options.preset === 'trendyol' ? trendyolPreset : options.preset && typeof options.preset === 'object' ? options.preset : null;
  const allowedHosts = (options.allowedHosts || []).concat(preset && preset.name === 'trendyol' ? TRENDYOL_ALLOWED_HOSTS : []);
  const overrides = fromOptions(Object.assign({}, options, { allowedHosts }));
  overrides.security = { origin: options.origin || win.location.origin, allowedHosts };
  const cfg = resolve({ overrides });
  const consentMode = options.consent || 'banner'; // 'banner' | 'granted' | 'manual'

  let transport = options.transport || null;
  let service = null;
  if (!transport) {
    const storage = options.storage || localStorageStorage(options.storageKey || 'jev-flash:state', win);
    service = createService({
      storage, overrides, catalog: readCatalog(doc),
      fetchImpl: options.fetch || (typeof win.fetch === 'function' ? win.fetch.bind(win) : null),
      perf: () => (win.performance && win.performance.now ? win.performance.now() : Date.now())
    });
    transport = createLocalTransport(service, storage.key || 'jev-flash:state', win);
  }
  const dispatch = (m) => Promise.resolve(transport.dispatch(m));

  const adapter = createProductAdapter({ productAdapter: options.productAdapter, preset });
  const ui = createOfferUI({ win, doc, cfg });
  const listeners = {};
  let ctx = { consent: null, enabled: true, trackingActive: false, testMode: false, offer: null };
  let destroyed = false;
  let tracker = null;
  let exitDetector = null;
  let unsubscribe = null;

  function emit(name, detail) {
    try {
      win.dispatchEvent(new win.CustomEvent('jev-flash:' + name, { detail }));
      if (typeof options.onEvent === 'function') options.onEvent(name, detail);
      (listeners[name] || []).forEach((fn) => fn(detail));
    } catch (e) {
      /* dinleyici hatası SDK'yı durdurmasın */
    }
  }

  async function refreshCtx() {
    const c = await dispatch({ type: 'GET_CONTEXT' });
    if (!c || destroyed) return ctx;
    const was = ctx.trackingActive;
    ctx = c;
    if (!ctx.trackingActive) {
      ui.hide();
      if (tracker) tracker.stop();
    } else if (!was && tracker) tracker.restart();
    if (ctx.offer && ctx.trackingActive && ui.currentOfferId() !== ctx.offer.id) present(ctx.offer);
    if (!ctx.offer && ui.currentOfferId() && !(ctx.trackingActive)) ui.hide();
    return ctx;
  }

  function present(offer) {
    if (destroyed || !offer) return;
    ui.show(offer, {
      onAccept: async (o) => {
        const res = await dispatch({ type: 'OFFER_ACTION', offerId: o.id, action: 'accept' });
        if (res && res.ok) {
          emit('offer-accepted', { productId: o.productId, coupon: res.coupon, originalPrice: o.originalPrice, discountedPrice: o.discountedPrice, discountPct: o.discountPct, expiresAt: o.expiresAt, url: res.redirectUrl });
          emit('coupon-accepted', { coupon: res.coupon, productId: o.productId, originalPrice: o.originalPrice, discountedPrice: o.discountedPrice });
          if (res.redirectUrl && hostAllowed(res.redirectUrl, cfg.security)) {
            (options.navigate || ((u) => win.location.assign(u)))(res.redirectUrl);
          }
        }
      },
      onDecline: (o) => dispatch({ type: 'OFFER_ACTION', offerId: o.id, action: 'decline' }).then(() => emit('offer-declined', { productId: o.productId })),
      onClose: (o) => dispatch({ type: 'OFFER_ACTION', offerId: o.id, action: 'close' }).then(() => emit('offer-closed', { productId: o.productId })),
      onExpire: (o) => dispatch({ type: 'OFFER_ACTION', offerId: o.id, action: 'expire' }).then(() => emit('offer-expired', { productId: o.productId }))
    });
    emit('offer-shown', { productId: offer.productId, offerId: offer.id, expiresAt: offer.expiresAt });
  }

  async function act(msg) {
    const r = await dispatch(msg);
    await refreshCtx();
    if (r && r.offer && msg.type !== 'EXIT_SIGNAL') present(r.offer); // SIMULATE_EXIT / TEST_OFFER sayfa içi teslimat
    return r;
  }

  const api = {
    version: VERSION,
    getContext: () => ctx,
    getDebugView: () => dispatch({ type: 'GET_DEBUG' }),
    grantConsent: () => act({ type: 'SET_CONSENT', consent: true }),
    revokeConsent: () => act({ type: 'SET_CONSENT', consent: false }),
    setEnabled: (v) => act({ type: 'SET_ENABLED', enabled: !!v }).then((r) => { if (!v) service && ui.hideConsent(); else if (v && ctx.consent === null && consentMode === 'banner') showConsentBanner(); return r; }),
    setTestMode: (v) => act({ type: 'SET_TEST_MODE', enabled: !!v }),
    loadSample: (scenario) => act({ type: 'LOAD_SAMPLE', scenario }),
    simulateExit: () => act({ type: 'SIMULATE_EXIT', pageType: tracker ? tracker.getPageType() : 'product' }),
    showTestOffer: () => act({ type: 'TEST_OFFER' }),
    resetData: () => act({ type: 'RESET' }),
    resetAnalytics: () => act({ type: 'RESET_ANALYTICS' }),
    presentOffer: present,
    openDebug: () => panel.open(),
    closeDebug: () => panel.close(),
    on(name, fn) {
      (listeners[name] = listeners[name] || []).push(fn);
      return () => (listeners[name] = listeners[name].filter((f) => f !== fn));
    },
    destroy() {
      destroyed = true;
      if (tracker) tracker.destroy();
      if (exitDetector) exitDetector.destroy();
      if (unsubscribe) unsubscribe();
      panel.destroy();
      ui.destroy();
      win.__jevFlashInstance = null;
    }
  };

  const panel = createDebugPanel({
    win, doc, hotkey: options.debugHotkey !== false,
    getView: api.getDebugView,
    actions: {
      setConsent: (v) => (v ? api.grantConsent() : api.revokeConsent()),
      setEnabled: api.setEnabled, setTestMode: api.setTestMode, loadSample: api.loadSample,
      simulateExit: api.simulateExit, testOffer: api.showTestOffer, reset: api.resetData, resetAnalytics: api.resetAnalytics
    }
  });

  function showConsentBanner() {
    ui.showConsent({ onGrant: () => api.grantConsent(), onDeny: () => api.revokeConsent() });
  }

  win.__jevFlashInstance = api;

  (async () => {
    await refreshCtx();
    if (destroyed) return;
    if (ctx.enabled && ctx.consent === null) {
      if (consentMode === 'granted') await api.grantConsent();
      else if (consentMode === 'banner') showConsentBanner();
    }
    if (!ctx.enabled) dispatch({ type: 'PASSIVE_PING' });

    tracker = createBehaviorTracker({
      win, doc, cfg, adapter,
      getFlags: () => ctx,
      send: (evt) => void dispatch({ type: 'EVENT', evt }).catch(() => {}),
      onPurchase: (info) => dispatch({ type: 'PURCHASE', info }).then(refreshCtx)
    });
    exitDetector = createExitDetector({
      win, doc, cfg,
      getPageType: () => (tracker ? tracker.getPageType() : 'other'),
      isBlocked: () => !!ui.currentOfferId() || !ctx.trackingActive,
      onSignal: async (signal) => {
        const res = await dispatch({ type: 'EXIT_SIGNAL', signal });
        if (res && res.offer) present(res.offer);
      }
    });
    tracker.start();
    unsubscribe = transport.subscribe(() => {
      refreshCtx().then(() => {
        if (ctx.consent === true || ctx.consent === false) ui.hideConsent();
        if (ctx.offer == null && ui.currentOfferId()) ui.hide();
      });
    });
    let wantDebug = options.debug === true;
    try {
      wantDebug = wantDebug || new URLSearchParams(win.location.search).get('jev-debug') === '1';
    } catch (e) {
      /* yoksay */
    }
    if (wantDebug) panel.open();
    emit('ready', { version: VERSION, enabled: ctx.enabled, consent: ctx.consent });
  })();

  return api;
}
