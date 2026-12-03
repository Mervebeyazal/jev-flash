import { createService } from '../src/service.js';
import { memoryStorage } from '../src/storage.js';

export const T0 = 1700000000000;
export const MIN = 60 * 1000;
export const ORIGIN = 'https://shop.test';

export function makeWorld(opts = {}) {
  let t = T0;
  const storage = opts.storage || memoryStorage();
  const svc = createService({
    storage,
    now: () => t,
    perf: () => t,
    registry: opts.registry,
    fetchImpl: opts.fetchImpl,
    overrides: Object.assign({ security: { origin: ORIGIN, allowedHosts: [] } }, opts.overrides || {})
  });
  const d = (m) => svc.dispatch(m);
  const w = {
    svc, storage, d,
    get t() { return t; },
    advance(ms) { t += ms; },
    url: (id) => `${ORIGIN}/#/product/${id}`,
    visit(id, o = {}) {
      return d({ type: 'EVENT', evt: { type: 'VISIT', product: {
        id, name: 'name' in o ? o.name : 'Ürün ' + id, price: 'price' in o ? o.price : 1500,
        image: null, url: 'url' in o ? o.url : w.url(id), campaignEligible: o.campaignEligible
      } } });
    },
    async view(id, ms) {
      let left = ms;
      while (left > 0) {
        const chunk = Math.min(5000, left);
        const from = t;
        t += chunk;
        await d({ type: 'EVENT', evt: { type: 'ACTIVE_TIME', productId: id, from, to: t } });
        left -= chunk;
      }
    },
    interact: (id, kind) => d({ type: 'EVENT', evt: { type: 'INTERACTION', productId: id, kind } }),
    exitSignal: (o = {}) => Object.assign({ type: 'mouse-top', clientY: 0, upwardSpeed: 1.2, pageAgeMs: 60000, pageType: 'product' }, o),
    exit: (sig) => d({ type: 'EXIT_SIGNAL', signal: sig || w.exitSignal() }),
    debug: () => d({ type: 'GET_DEBUG' }),
    ctx: () => d({ type: 'GET_CONTEXT' }),
    async setup() {
      if (opts.testMode) await d({ type: 'SET_TEST_MODE', enabled: true });
      if (opts.enabled === false) await d({ type: 'SET_ENABLED', enabled: false });
      if (opts.consent !== false) await d({ type: 'SET_CONSENT', consent: true });
      return w;
    }
  };
  return w;
}

export const A = 'P001';
export const B = 'P002';
export const C = 'P003';

/** Spec örneği: A 3 ziyaret / 85 sn / 2 dönüş, B 1 / 15 sn, C 2 / 25 sn */
export async function specBrowse(w) {
  await w.visit(A, { price: 1500, name: 'Beyaz Sneaker' });
  await w.view(A, 30000);
  w.advance(2000);
  await w.visit(B, { price: 1200, name: 'Siyah Çanta' });
  await w.view(B, 15000);
  w.advance(2000);
  await w.visit(A, { price: 1500, name: 'Beyaz Sneaker' });
  await w.view(A, 25000);
  w.advance(2000);
  await w.visit(C, { price: 1800, name: 'Kot Pantolon' });
  await w.view(C, 25000);
  w.advance(2000);
  await w.visit(A, { price: 1500, name: 'Beyaz Sneaker' });
  await w.view(A, 30000);
  w.advance(2000);
}
