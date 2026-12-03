// V1 projedeki 14 senaryo + V2 gereksinimleri; artık SERVİS katmanı üzerinden (SDK'nın gerçek mesaj yolu)
import { describe, it, expect } from 'vitest';
import { makeWorld, specBrowse, A, B, C, MIN } from './helpers.js';

describe('Senaryolar (entegrasyon: servis + havuz + karar + kurallar)', () => {
  it('spec örneği: A en yüksek eğilim skorlu ürün, havuz sıralı', async () => {
    const w = await makeWorld().setup();
    await specBrowse(w);
    const d = await w.debug();
    expect(d.topProductId).toBe(A);
    expect(d.pool.candidates.map((c) => c.productId)).toEqual([A, C, B]);
    const a = d.ranking[0];
    expect([a.visits, a.returns, Math.round(a.activeMs / 1000)]).toEqual([3, 2, 85]);
  });

  it('1) tek ürün uzun inceleme: ziyaret tavanı uygulanır, teklif çıkar', async () => {
    const w = await makeWorld().setup();
    await w.visit(A);
    await w.view(A, 10 * MIN);
    const d = await w.debug();
    expect(d.ranking[0].activeMs).toBe(90000);
    expect(d.ranking[0].score).toBeLessThan(80);
    const r = await w.exit();
    expect(r.result).toBe('OFFER_SHOWN');
    expect(r.offer.productId).toBe(A);
  });

  it('2) çoklu ürün: A seçilir, %15 → 1.275 TL, gerekçe kodu var', async () => {
    const w = await makeWorld().setup();
    await specBrowse(w);
    const r = await w.exit();
    expect(r.offer.productId).toBe(A);
    expect([r.offer.originalPrice, r.offer.discountPct, r.offer.discountedPrice]).toEqual([1500, 15, 1275]);
    const d = await w.debug();
    expect(d.lastDecision.decisionOutput).toEqual({ decision: 'SHOW_OFFER', selectedProductId: A, reasonCode: 'REPEATED_RETURN' });
    expect(d.lastDecision.meta.engine).toBe('local');
  });

  it('3) aynı ürüne dönüş sayılır; yenileme sayılmaz', async () => {
    const w = await makeWorld().setup();
    await w.visit(A); w.advance(5000); await w.visit(A);
    expect((await w.debug()).ranking[0].visits).toBe(1);
    w.advance(MIN); await w.visit(B); w.advance(MIN); await w.visit(A);
    const a = (await w.debug()).ranking.find((r) => r.productId === A);
    expect([a.visits, a.returns]).toEqual([2, 1]);
  });

  it('4) yetersiz ilgi: teklif yok', async () => {
    const w = await makeWorld().setup();
    await w.visit(A); await w.view(A, 5000); w.advance(20000);
    const r = await w.exit();
    expect(r.offer).toBeNull();
    expect(r.result).toBe('BLOCKED');
    const d = await w.debug();
    expect(d.lastDecision.guard.checks.find((c) => c.code === 'min_engagement').ok).toBe(false);
  });

  it('5) en çok ilgilenilen ürün sayfasında çıkış sinyali', async () => {
    const w = await makeWorld().setup();
    await specBrowse(w);
    const r = await w.exit(w.exitSignal({ pageType: 'product' }));
    expect(r.offer.productId).toBe(A);
    expect((await w.debug()).session.offersShown).toBe(1);
  });

  it('6) başka sayfadayken çıkış: yine A', async () => {
    const w = await makeWorld().setup();
    await specBrowse(w);
    expect((await w.exit(w.exitSignal({ pageType: 'other' }))).offer.productId).toBe(A);
  });

  it('6b) yavaş/genç sayfa çıkışı yanlış alarm sayılır', async () => {
    const w = await makeWorld().setup();
    await specBrowse(w);
    const r = await w.exit(w.exitSignal({ upwardSpeed: 0.05, pageAgeMs: 1000 }));
    expect(r.offer).toBeNull();
    expect((await w.debug()).exitIntent.status).toBe('not_detected');
  });

  it('7) reddet: declined, tekrar çıkmaz', async () => {
    const w = await makeWorld().setup();
    await specBrowse(w);
    const r = await w.exit();
    expect((await w.d({ type: 'OFFER_ACTION', offerId: r.offer.id, action: 'decline' })).ok).toBe(true);
    const d = await w.debug();
    expect(d.activeOffer).toBeNull();
    expect(d.offerHistory[0].status).toBe('declined');
    w.advance(10000);
    expect((await w.exit()).offer).toBeNull();
  });

  it('8) kabul: ürün URL\'si ve kupon döner', async () => {
    const w = await makeWorld().setup();
    await specBrowse(w);
    const r = await w.exit();
    w.advance(30000);
    const c = await w.d({ type: 'OFFER_ACTION', offerId: r.offer.id, action: 'accept' });
    expect(c.ok).toBe(true);
    expect(c.redirectUrl).toBe(w.url(A));
    expect(c.coupon).toMatchObject({ productId: A, discountPct: 15, singleUse: true });
    expect((await w.debug()).offerHistory[0].status).toBe('accepted');
  });

  it('9) süre dolunca kabul edilemez, expired kaydı', async () => {
    const w = await makeWorld().setup();
    await specBrowse(w);
    const r = await w.exit();
    w.advance(5 * MIN + 1);
    const c = await w.d({ type: 'OFFER_ACTION', offerId: r.offer.id, action: 'accept' });
    expect(c.ok).toBe(false);
    const d = await w.debug();
    expect(d.offerHistory[0].status).toBe('expired');
    expect(d.activeOffer).toBeNull();
  });

  it('10) yenilemede süre korunur (depolama gidiş-dönüşü dahil)', async () => {
    const w = await makeWorld().setup();
    await specBrowse(w);
    const r = await w.exit();
    w.advance(2 * MIN);
    const ctx = await w.ctx();
    expect(ctx.offer.remainingMs).toBe(3 * MIN);
    expect(ctx.offer.expiresAt).toBe(r.offer.expiresAt);
    w.advance(3 * MIN);
    expect((await w.ctx()).offer).toBeNull();
  });

  it('11) tekrar teklif yok: oturum limiti + bekleme; 31 dk sonra yeniden uygun', async () => {
    const w = await makeWorld().setup();
    await specBrowse(w);
    const r1 = await w.exit();
    await w.d({ type: 'OFFER_ACTION', offerId: r1.offer.id, action: 'close' });
    w.advance(10 * MIN);
    await w.visit(A); await w.view(A, 30000);
    const r2 = await w.exit();
    expect(r2.offer).toBeNull();
    const failed = (await w.debug()).lastDecision.guard.checks.filter((c) => !c.ok).map((c) => c.code);
    expect(failed).toEqual(expect.arrayContaining(['session_limit', 'cooldown']));
    w.advance(31 * MIN);
    await w.visit(A); await w.view(A, 30000); w.advance(20000);
    expect((await w.exit()).result).toBe('OFFER_SHOWN');
  });

  it('12) izin yok / kapatıldı: hiçbir veri kaydedilmez', async () => {
    const w = await makeWorld({ consent: false }).setup();
    await w.visit(A); await w.view(A, 60000);
    expect((await w.debug()).ranking).toEqual([]);
    expect((await w.exit()).result).toBe('DISABLED');
    // izin verilip sonra geri alınınca teklif de iptal olur
    const w2 = await makeWorld().setup();
    await specBrowse(w2);
    await w2.exit();
    await w2.d({ type: 'SET_CONSENT', consent: false });
    expect((await w2.ctx()).offer).toBeNull();
  });

  it('13) bozuk ürün verisi güvenle ele alınır', async () => {
    const w = await makeWorld().setup();
    await w.visit('P999', { price: null, name: 'Fiyatsız' });
    await w.view('P999', 60000);
    await w.visit('bad id!');                                  // geçersiz kimlik
    await w.visit('P888', { url: 'https://evil.example.com/x' }); // izinsiz alan adı
    await w.d({ type: 'EVENT', evt: { type: 'ACTIVE_TIME', productId: 'yok', from: 1, to: 2 } });
    await w.d({ type: 'EVENT', evt: { type: 'GARIP' } });
    await w.d({ type: 'EVENT', evt: null });
    const d = await w.debug();
    expect(d.diag.droppedEvents).toBeGreaterThanOrEqual(3);
    expect(d.ranking.map((r) => r.productId)).toEqual(['P999']);
    expect(d.pool.candidates).toEqual([]);
    expect(d.pool.excluded[0].reason).toMatch(/INVALID_DATA/);
    w.advance(20000);
    const r = await w.exit();
    expect(r.offer).toBeNull();
  });

  it('14) çok sekme: çakışan aktif süre ve ikinci sekme açılışı çift sayılmaz', async () => {
    const w = await makeWorld().setup();
    await w.visit(A);
    const from = w.t; w.advance(10000);
    const ev = { type: 'ACTIVE_TIME', productId: A, from, to: w.t };
    await w.d({ type: 'EVENT', evt: ev }); await w.d({ type: 'EVENT', evt: ev });
    expect((await w.debug()).ranking[0].activeMs).toBe(10000);
    w.advance(5000);
    await w.d({ type: 'EVENT', evt: { type: 'ACTIVE_TIME', productId: A, from: w.t - 8000, to: w.t } });
    expect((await w.debug()).ranking[0].activeMs).toBe(15000);
    await w.visit(A);
    expect((await w.debug()).ranking[0].visits).toBe(1);
  });

  it('eşzamanlı olaylar sıraya alınır (veri kaybı yok)', async () => {
    const w = await makeWorld().setup();
    await w.visit(A);
    await Promise.all(['image', 'reviews', 'favorite', 'cart', 'compare', 'image', 'cart', 'favorite'].map((k) => w.interact(A, k)));
    const inter = (await w.debug()).ranking[0].interactions;
    expect(Object.values(inter).reduce((a, b) => a + b, 0)).toBe(8);
  });
});

describe('V2 kuralları', () => {
  it('ödeme sayfasında teklif gösterilmez', async () => {
    const w = await makeWorld().setup();
    await specBrowse(w);
    const r = await w.exit(w.exitSignal({ pageType: 'checkout' }));
    expect(r.offer).toBeNull();
    expect((await w.debug()).lastDecision.guard.checks.find((c) => c.code === 'not_checkout').ok).toBe(false);
  });

  it('satın alma tamamlandıysa teklif gösterilmez; aynı sipariş iki kez sayılmaz', async () => {
    const w = await makeWorld().setup();
    await specBrowse(w);
    await w.d({ type: 'PURCHASE', info: { orderId: 'ORD1', total: 1275, couponCode: 'JEV-P001-ABC' } });
    await w.d({ type: 'PURCHASE', info: { orderId: 'ORD1', total: 1275 } });
    expect((await w.exit()).offer).toBeNull();
    const m = (await w.debug()).metrics.v2;
    expect(m.demoPurchases).toBe(1);
    expect(m.couponUseRate).toBeNull(); // henüz teklif gösterilmedi: payda 0
  });

  it('test modu: örnek davranış yalnızca test modunda; analitiğe yazmaz; çıkınca temizlenir', async () => {
    const w = await makeWorld().setup();
    expect((await w.d({ type: 'LOAD_SAMPLE', scenario: 'spec' })).reason).toBe('test_mode_required');
    expect((await w.d({ type: 'TEST_OFFER' })).reason).toBe('test_mode_required');
    await w.d({ type: 'SET_TEST_MODE', enabled: true });
    expect((await w.d({ type: 'LOAD_SAMPLE', scenario: 'spec' })).count).toBe(3);
    const r = await w.d({ type: 'SIMULATE_EXIT' });
    expect(r.offer.productId).toBe('P001');
    const t = await w.d({ type: 'TEST_OFFER' });
    expect(t.offer.isTest).toBe(true);
    expect((await w.debug()).metrics.v2.offersShown).toBe(0);
    await w.d({ type: 'SET_TEST_MODE', enabled: false });
    const d = await w.debug();
    expect(d.ranking).toEqual([]);
    expect(d.offerHistory.filter((o) => o.isTest)).toEqual([]);
  });

  it('örnek senaryolar: spec → P001, yetersiz → NO_OFFER, dağınık → NO_OFFER, uzun bakış < geri dönüş', async () => {
    // Her senaryo temiz dünyada çalışır (önceki teklif bekleme süresi/oturum sınırı sonucu etkilemesin).
    const run = async (s) => {
      const w = await makeWorld({ testMode: true }).setup();
      expect((await w.d({ type: 'LOAD_SAMPLE', scenario: s })).ok).toBe(true);
      const r = await w.d({ type: 'SIMULATE_EXIT' });
      return { w, r, ld: (await w.debug()).lastDecision };
    };
    let x = await run('spec');
    expect(x.r.offer.productId).toBe('P001');
    expect(x.ld.decisionOutput.selectedProductId).toBe('P001');
    x = await run('insufficient');
    expect(x.r.offer).toBeNull();
    expect(x.ld.result).toBe('NO_OFFER');
    expect(x.ld.decisionOutput).toEqual({ decision: 'NO_OFFER', selectedProductId: null, reasonCode: 'INSUFFICIENT_INTEREST' });
    x = await run('dispersed');
    expect(x.r.offer).toBeNull();
    expect(x.ld.result).toBe('NO_OFFER');
    expect(x.ld.decisionOutput.reasonCode).toBe('NO_CLEAR_LEADER');
    x = await run('longdwell');
    const dd = await x.w.debug();
    expect(dd.topProductId).toBe('P002');
    expect(dd.ranking.find((r) => r.productId === 'P001').dampened).toBe(true);
  });

  it('V1 (Esnaf Modu kapalı): davranış toplanmaz, karar çalışmaz; yalnızca oturum ve satın alma sayılır', async () => {
    const w = await makeWorld({ enabled: false }).setup();
    await w.visit(A); await w.view(A, 60000);
    expect((await w.debug()).ranking).toEqual([]);
    expect((await w.exit()).result).toBe('DISABLED');
    await w.d({ type: 'PASSIVE_PING' });
    await w.d({ type: 'PURCHASE', info: { orderId: 'O9', total: 1500 } });
    const m = (await w.debug()).metrics;
    expect(m.v1.sessions).toBe(1);
    expect(m.v1.demoPurchases).toBe(1);
    expect(m.v1.productsViewed).toBe(0);
    expect(m.v2.offersShown).toBe(0);
  });

  it('analitik: V2 akışında metrikler doğru hesaplanır', async () => {
    const w = await makeWorld().setup();
    await specBrowse(w);
    const r = await w.exit();
    await w.d({ type: 'OFFER_ACTION', offerId: r.offer.id, action: 'accept' });
    await w.d({ type: 'PURCHASE', info: { orderId: 'O1', total: 1275, couponCode: r.offer.coupon.code } });
    const m = (await w.debug()).metrics;
    expect(m.v2.productsViewed).toBe(5);
    expect(m.v2.exitIntents).toBe(1);
    expect(m.v2.offersShown).toBe(1);
    expect(m.v2.acceptanceRate).toBe(1);
    expect(m.v2.couponUseRate).toBe(1);
    expect(m.v2.demoPurchases).toBe(1);
    expect(m.decisionLatency.samples).toBe(1);
  });

  it('hatalı tetiklenme vekili: teklif 3 sn içinde kapatılırsa sayılır', async () => {
    const w = await makeWorld().setup();
    await specBrowse(w);
    const r = await w.exit();
    w.advance(1000);
    await w.d({ type: 'OFFER_ACTION', offerId: r.offer.id, action: 'close' });
    expect((await w.debug()).metrics.v2.falseTriggerProxyRate).toBe(1);
  });

  it('kampanya: uygun olmayan ürün havuza girmez ve seçilemez', async () => {
    const w = await makeWorld().setup();
    await w.visit(A, { campaignEligible: false });
    await w.view(A, 60000);
    await w.visit(B); await w.view(B, 25000);
    const d = await w.debug();
    expect(d.pool.candidates.map((c) => c.productId)).toEqual([B]);
    expect(d.pool.excluded[0].productId).toBe(A);
    w.advance(20000);
    const r = await w.exit();
    // top ürün (A) kampanya dışı => sert kural engeller (güvenli taraf)
    expect(r.offer).toBeNull();
  });
});
