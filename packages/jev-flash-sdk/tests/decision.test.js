import { describe, it, expect } from 'vitest';
import { validateDecision, REASON_CODES } from '../src/decision-contract.js';
import { localDecide } from '../src/local-engine.js';
import { runDecision } from '../src/decision-engine.js';
import { createEngineRegistry } from '../src/jev-adapter.js';
import { buildCandidatePool, toDecisionInput } from '../src/candidate-pool.js';
import { computeInterest, rank } from '../src/interest.js';
import { computeDiscountedPrice, campaignValid, issueCoupon, createOffer } from '../src/offer-engine.js';
import { resolve, fromOptions } from '../src/config.js';
import { parsePrice, sanitizeProduct, formatCountdown, formatTL } from '../src/utils.js';
import { buildSampleProducts, builtinSampleProducts } from '../src/sample-behavior.js';

const cfg = resolve();
const now = 1_700_000_000_000;
const prod = (id, o = {}) => Object.assign({
  id, name: 'Ürün ' + id, price: 1000, url: 'https://shop.test/p/' + id, campaignEligible: true,
  visits: 1, returns: 0, activeMs: 0, interactions: {}, firstSeenAt: now, lastVisitAt: now, lastActiveAt: now, currentVisitActiveMs: 0
}, o);
const poolOf = (list) => buildCandidatePool(Object.fromEntries(list.map((p) => [p.id, p])), now, cfg);
const SPEC = () => [
  prod('P001', { visits: 4, activeMs: 95000, returns: 2, interactions: { favorite: 1 }, price: 1500 }),
  prod('P002', { visits: 2, activeMs: 35000, price: 1200 }),
  prod('P003', { visits: 1, activeMs: 12000, price: 1800 })
];

describe('karar sözleşmesi ve doğrulayıcı', () => {
  const ids = ['P001', 'P002'];
  it('geçerli çıktıları kabul eder', () => {
    expect(validateDecision({ decision: 'SHOW_OFFER', selectedProductId: 'P001', reasonCode: 'HIGH_PURCHASE_INTENT' }, ids).ok).toBe(true);
    expect(validateDecision({ decision: 'NO_OFFER', selectedProductId: null, reasonCode: 'INSUFFICIENT_INTEREST' }, ids).ok).toBe(true);
  });
  it('havuz dışı ürün, serbest metin, fazladan alan, tutarsız kombinasyonları reddeder', () => {
    const bad = [
      { decision: 'SHOW_OFFER', selectedProductId: 'P777', reasonCode: 'HIGH_PURCHASE_INTENT' },
      { decision: 'SHOW_OFFER', selectedProductId: 'P001', reasonCode: 'HIGH_PURCHASE_INTENT', message: 'Sana %50 indirim!' },
      { decision: 'SHOW_OFFER', selectedProductId: 'P001', reasonCode: 'Çünkü bu ürünü çok seviyorsun' },
      { decision: 'BELKI', selectedProductId: null, reasonCode: 'NO_CLEAR_LEADER' },
      { decision: 'NO_OFFER', selectedProductId: 'P001', reasonCode: 'NO_CLEAR_LEADER' },
      { decision: 'SHOW_OFFER', selectedProductId: null, reasonCode: 'HIGH_PURCHASE_INTENT' },
      { decision: 'SHOW_OFFER', selectedProductId: 'P001' },
      'metin', null, [], 42
    ];
    bad.forEach((b) => expect(validateDecision(b, ids).ok, JSON.stringify(b)).toBe(false));
  });
});

describe('aday havuzu', () => {
  it('geçersiz ürünler ve kampanya dışı ürünler elenir, sınır uygulanır', () => {
    const list = [prod('A1'), prod('A2', { price: null }), prod('A3', { name: null }), prod('A4', { campaignEligible: false })];
    for (let i = 0; i < 8; i++) list.push(prod('B' + i, { activeMs: 1000 * i }));
    const pool = poolOf(list);
    expect(pool.candidates.length).toBe(cfg.pool.maxCandidates);
    const reasons = Object.fromEntries(pool.excluded.map((e) => [e.productId, e.reason]));
    expect(reasons.A2).toMatch(/INVALID_DATA/);
    expect(reasons.A3).toMatch(/INVALID_DATA/);
    expect(reasons.A4).toMatch(/CAMPAIGN/);
    expect(Object.values(reasons).filter((r) => r === 'POOL_FULL').length).toBeGreaterThan(0);
  });
  it('karar girdisi ürün adı/PII içermez; seçenekler havuz + NO_OFFER', () => {
    const pool = poolOf(SPEC());
    const input = toDecisionInput(pool, { probability: 0.9 }, { startedAt: now - 60000, activeMs: 60000, offersShown: 0 }, now, cfg);
    expect(input.options).toEqual(['P001', 'P002', 'P003', 'NO_OFFER']);
    expect(JSON.stringify(input)).not.toMatch(/Ürün|name/);
  });
});

describe('yerel karar motoru', () => {
  it('spec örneği: P001 seçilir (REPEATED_RETURN)', () => {
    const d = localDecide(poolOf(SPEC()), {}, cfg);
    expect(d).toEqual({ decision: 'SHOW_OFFER', selectedProductId: 'P001', reasonCode: 'REPEATED_RETURN' });
  });
  it('yetersiz ilgi / aday yok / net lider yok => NO_OFFER', () => {
    expect(localDecide(poolOf([prod('X', { visits: 1, activeMs: 0, lastVisitAt: now - 3 * 3600000, lastActiveAt: now - 3 * 3600000 })]), {}, cfg).reasonCode).toBe('INSUFFICIENT_INTEREST');
    expect(localDecide(poolOf([]), {}, cfg)).toEqual({ decision: 'NO_OFFER', selectedProductId: null, reasonCode: 'NO_ELIGIBLE_CANDIDATES' });
    const tie = [prod('A', { visits: 2, returns: 1, activeMs: 30000 }), prod('B', { visits: 2, returns: 1, activeMs: 30000 })];
    expect(localDecide(poolOf(tie), {}, cfg).reasonCode).toBe('NO_CLEAR_LEADER');
  });
  it('eşit skorda seçim KARARLI: giriş sırası ne olursa olsun aynı sonuç', () => {
    const base = [prod('A', { activeMs: 20000, price: 100 }), prod('B', { activeMs: 20000, price: 100 }), prod('C', { activeMs: 20000, price: 100 })];
    const perms = [[0, 1, 2], [2, 1, 0], [1, 2, 0], [2, 0, 1]];
    const winners = perms.map((p) => poolOf(p.map((i) => base[i])).candidates.map((c) => c.productId).join(','));
    expect(new Set(winners).size).toBe(1);
    expect(winners[0]).toBe('A,B,C'); // son kural: ürün kimliği artan
  });
  it('1000 çalıştırmada aynı girdi → aynı çıktı (determinizm oranı %100)', () => {
    const pool = poolOf(SPEC());
    const first = JSON.stringify(localDecide(pool, {}, cfg));
    let diff = 0;
    for (let i = 0; i < 1000; i++) if (JSON.stringify(localDecide(poolOf(SPEC()), {}, cfg)) !== first) diff++;
    expect(diff).toBe(0);
  });
  it('uzun bakış tek başına yüksek niyet değildir (sönümleme)', () => {
    const dwell = prod('D', { visits: 1, activeMs: 90000 });
    const returner = prod('R', { visits: 3, returns: 2, activeMs: 40000, interactions: { favorite: 1 } });
    const r = rank({ D: dwell, R: returner }, now, cfg);
    expect(r[0].productId).toBe('R');
    expect(r.find((x) => x.productId === 'D').dampened).toBe(true);
    const off = resolve({ overrides: { scoring: { dwellDampening: { enabled: false } } } });
    expect(computeInterest(dwell, now, off).score).toBeGreaterThan(computeInterest(dwell, now, cfg).score);
  });
});

describe('orkestratör: doğrulama + timeout + fallback', () => {
  const pool = poolOf(SPEC());
  const input = toDecisionInput(pool, { probability: 1 }, null, now, cfg);
  const remoteCfg = (o = {}) => resolve({ overrides: { decision: Object.assign({ engine: 'remote', endpoint: 'https://x.test/api/decide', timeoutMs: 80 }, o) } });
  const regWith = (fn) => createEngineRegistry({ fetchImpl: fn });
  const ok = (json) => async () => ({ ok: true, status: 200, json: async () => json });

  it('geçerli harici karar kabul edilir, motor etiketi remote-inference', async () => {
    const r = await runDecision({ pool, input, context: {}, cfg: remoteCfg(), registry: regWith(ok({ decision: 'SHOW_OFFER', selectedProductId: 'P002', reasonCode: 'HIGH_PURCHASE_INTENT' })) });
    expect(r.output.selectedProductId).toBe('P002');
    expect(r.meta).toMatchObject({ engine: 'remote-inference', fellBack: false });
  });
  it('havuzda olmayan ürün → fallback yerel motor', async () => {
    const r = await runDecision({ pool, input, context: {}, cfg: remoteCfg(), registry: regWith(ok({ decision: 'SHOW_OFFER', selectedProductId: 'P999', reasonCode: 'HIGH_PURCHASE_INTENT' })) });
    expect(r.meta.fellBack).toBe(true);
    expect(r.meta.fallbackReason).toMatch(/havuzda yok/);
    expect(r.output.selectedProductId).toBe('P001');
    expect(r.meta.engine).toBe('local');
  });
  it('serbest metin / ek alan → fallback', async () => {
    const r = await runDecision({ pool, input, context: {}, cfg: remoteCfg(), registry: regWith(ok({ decision: 'SHOW_OFFER', selectedProductId: 'P001', reasonCode: 'HIGH_PURCHASE_INTENT', text: 'Sana özel %90!' })) });
    expect(r.meta.fellBack).toBe(true);
    expect(r.output).toEqual({ decision: 'SHOW_OFFER', selectedProductId: 'P001', reasonCode: 'REPEATED_RETURN' });
  });
  it('timeout → fallback (TIMEOUT), toplam süre sınırlı', async () => {
    const never = () => new Promise(() => {});
    const t0 = Date.now();
    const r = await runDecision({ pool, input, context: {}, cfg: remoteCfg({ timeoutMs: 60 }), registry: regWith(never), perf: () => Date.now() });
    expect(r.meta).toMatchObject({ fellBack: true, fallbackReason: 'TIMEOUT', engine: 'local' });
    expect(Date.now() - t0).toBeLessThan(400);
  });
  it('HTTP 500 / ağ hatası / endpoint yok → fallback', async () => {
    const bad = async () => ({ ok: false, status: 500, json: async () => ({}) });
    expect((await runDecision({ pool, input, context: {}, cfg: remoteCfg(), registry: regWith(bad) })).meta.fellBack).toBe(true);
    const boom = async () => { throw new Error('ağ yok'); };
    expect((await runDecision({ pool, input, context: {}, cfg: remoteCfg(), registry: regWith(boom) })).meta.fallbackReason).toMatch(/ağ yok/);
    expect((await runDecision({ pool, input, context: {}, cfg: remoteCfg({ endpoint: null }), registry: regWith(ok({})) })).meta.fellBack).toBe(true);
  });
  it('JEV motoru: uç nokta yoksa yerel motora düşer; varsa sunucu uç noktasına gider', async () => {
    let r = await runDecision({ pool, input, context: {}, cfg: resolve({ overrides: { decision: { engine: 'jev' } } }) });
    expect(r.meta).toMatchObject({ requestedEngine: 'jev', fellBack: true, engine: 'local' });
    expect(r.meta.fallbackReason).toMatch(/endpoint/);
    let sent;
    const reg = createEngineRegistry({ fetchImpl: async (u, o) => { sent = JSON.parse(o.body); return { ok: true, json: async () => ({ decision: 'NO_OFFER', selectedProductId: null, reasonCode: 'NO_CLEAR_LEADER' }) }; } });
    r = await runDecision({ pool, input, context: {}, cfg: resolve({ overrides: { decision: { engine: 'jev', endpoint: '/api/decide' } } }), registry: reg });
    expect(sent.schema).toBe('jev-flash.decision-input/v2');
    expect(r.meta).toMatchObject({ engine: 'jev-system-one', fellBack: false });
  });
  it('doğrulanmış bir JEV motoru kaydedilirse kullanılır', async () => {
    const reg = createEngineRegistry();
    reg.register('jev', { label: 'jev-system-one', run: async () => ({ decision: 'NO_OFFER', selectedProductId: null, reasonCode: 'NO_CLEAR_LEADER' }) });
    const r = await runDecision({ pool, input, context: {}, cfg: resolve({ overrides: { decision: { engine: 'jev' } } }), registry: reg });
    expect(r.meta).toMatchObject({ engine: 'jev-system-one', fellBack: false });
    expect(r.output.decision).toBe('NO_OFFER');
  });
  it('NO_OFFER çıktısı desteklenir', async () => {
    const r = await runDecision({ pool, input, context: {}, cfg: remoteCfg(), registry: regWith(ok({ decision: 'NO_OFFER', selectedProductId: null, reasonCode: 'INSUFFICIENT_INTEREST' })) });
    expect(r.output.decision).toBe('NO_OFFER');
    expect(REASON_CODES).toContain(r.output.reasonCode);
  });
});

describe('teklif kuralları, kupon, yardımcılar', () => {
  it('indirim hesabı: 1500 TL, %15 → 1275 TL', () => {
    expect(computeDiscountedPrice(1500, 15)).toBe(1275);
    expect(computeDiscountedPrice(1199.99, 15)).toBe(1019.99);
  });
  it('kampanya penceresi / kapsam / kapalı', () => {
    const p = { id: 'P1', price: 100 };
    const mk = (c) => resolve({ overrides: { campaign: c } });
    expect(campaignValid(p, 10, mk({ endsAt: 5 })).ok).toBe(false);
    expect(campaignValid(p, 10, mk({ startsAt: 50 })).ok).toBe(false);
    expect(campaignValid(p, 10, mk({ allowedProductIds: ['P2'] })).ok).toBe(false);
    expect(campaignValid(p, 10, mk({ enabled: false })).ok).toBe(false);
    expect(campaignValid(p, 10, cfg).ok).toBe(true);
  });
  it('kupon: ürüne bağlı, süreli, tek kullanımlık; teklifle aynı bitiş', () => {
    const c = issueCoupon({ id: 'P001' }, 15, now, 300000);
    expect(c).toMatchObject({ productId: 'P001', discountPct: 15, singleUse: true, expiresAt: now + 300000 });
    expect(c.code).toMatch(/^JEV-P001-[0-9A-Z]{3}$/);
    const o = createOffer(prod('P001', { price: 1500 }), now, cfg, null, false);
    expect(o.coupon.expiresAt).toBe(o.expiresAt);
    expect(o.discountedPrice).toBe(1275);
  });
  it('init seçenekleri: doğrulama ve eşleme', () => {
    expect(fromOptions({ discountPercent: 20, offerDurationSeconds: 120, trigger: 'exit_intent' })).toEqual({ offer: { discountPct: 20, durationMs: 120000 } });
    expect(() => fromOptions({ discountPercent: 150 })).toThrow();
    expect(() => fromOptions({ offerDurationSeconds: 0 })).toThrow();
    expect(() => fromOptions({ trigger: 'scroll' })).toThrow();
  });
  it('fiyat ayrıştırma ve ürün temizleme', () => {
    expect(parsePrice('1.275,50 TL')).toBe(1275.5);
    expect(parsePrice('1500')).toBe(1500);
    expect(parsePrice('abc')).toBeNull();
    const sec = { origin: 'https://shop.test', allowedHosts: [] };
    expect(sanitizeProduct({ id: 'P1', url: 'https://shop.test/x', name: 'a', price: 5 }, sec)).toBeTruthy();
    expect(sanitizeProduct({ id: 'P1', url: 'https://evil.test/x' }, sec)).toBeNull();
    expect(sanitizeProduct({ id: '<script>', url: 'https://shop.test/x' }, sec)).toBeNull();
    expect(sanitizeProduct({ id: 'P1', url: 'https://shop.test/x', image: 'javascript:alert(1)' }, sec).image).toBeNull();
  });
  it('biçimleyiciler', () => {
    expect(formatCountdown(299000)).toBe('04:59');
    expect(formatCountdown(-5)).toBe('00:00');
    expect(formatTL(1275)).toBe('1.275 TL');
  });
  it('örnek davranış senaryoları ürünlere doğru eşlenir', () => {
    const cat = builtinSampleProducts('https://shop.test');
    const p = buildSampleProducts('spec', now, cat);
    expect(p.P001).toMatchObject({ visits: 4, returns: 2, activeMs: 95000, sample: true });
    expect(p.P001.interactions.favorite).toBe(1);
    expect(Object.keys(buildSampleProducts('insufficient', now, cat))).toEqual(['P001']);
  });
});

import { dataAttributeAdapter } from '../src/product-adapter.js';
import { JSDOM } from 'jsdom';
describe('data-attribute adaptörü: kolay entegrasyon', () => {
  const doc = (html) => new JSDOM(html).window.document;
  const one = '<div data-jev-product-id="P1" data-jev-product-name="A" data-jev-product-price="100"></div>';
  it('data-jev-page olmadan tek ürün öğesi detay sayfası sayılır', () => {
    expect(dataAttributeAdapter(doc(one), 'https://x.test/p').id).toBe('P1');
  });
  it('birden çok ürün öğesi (liste sayfası) detay sayılmaz', () => {
    expect(dataAttributeAdapter(doc(one + one.replace('P1', 'P2')), 'https://x.test/l')).toBeNull();
  });
});


import { fromOptions as _fromOptions, resolve as _resolve } from '../src/config.js';
describe('demo profili', () => {
  it('eşikleri kısaltır, karar eşiklerine dokunmaz; ayrı seçenekler profili ezer', () => {
    const cfg = _resolve({ overrides: _fromOptions({ profile: 'demo', offerDurationSeconds: 120 }) });
    expect(cfg.offer.minActiveMs).toBe(3000);
    expect(cfg.offer.minVisits).toBe(1);
    expect(cfg.offer.adaptive.enabled).toBe(true);
    expect(cfg.offer.cooldownMs).toBe(10000);
    expect(cfg.offer.durationMs).toBe(120000);
    expect(cfg.exitIntent.probabilityThreshold).toBe(0.5);
    expect(cfg.decision.minScore).toBe(20);
    expect(_resolve().offer.minActiveMs).toBe(20000); // varsayılan değişmedi
  });
  it('bilinmeyen profil hata verir', () => {
    expect(() => _fromOptions({ profile: 'x' })).toThrow();
  });
});


import { allowedOffers } from '../src/offer-engine.js';
describe('uyarlanabilir teklif sayısı', () => {
  const o = _resolve({ overrides: _fromOptions({ profile: 'demo' }) }).offer;
  const st = (activeMs, n) => ({ session: { startedAt: 1000, activeMs }, products: Object.fromEntries(Array.from({ length: n }, (_, i) => ['P' + i, { firstSeenAt: 2000 }])) });
  it('ilgi arttıkça hak artar (aktif süre + bakılan ürün sayısı)', () => {
    expect(allowedOffers(st(0, 1), o)).toBe(1);
    expect(allowedOffers(st(10000, 1), o)).toBe(2);
    expect(allowedOffers(st(10000, 2), o)).toBe(3);
    expect(allowedOffers(st(30000, 4), o)).toBe(6);
  });
  it('üst sınırı aşmaz; önceki oturumun ürünleri sayılmaz', () => {
    expect(allowedOffers(st(600000, 30), o)).toBe(6);
    expect(allowedOffers({ session: { startedAt: 5000, activeMs: 0 }, products: { A: { firstSeenAt: 1 } } }, o)).toBe(1);
  });
  it('varsayılan (kapalı) sabit limit', () => {
    expect(allowedOffers(st(600000, 30), _resolve().offer)).toBe(1);
  });
});
