/**
 * Uçtan uca (e2e) test: gerçek Chrome (sistem Chrome) + derlenmiş demo mağaza + SDK tek satır gömme.
 * Çalıştırma: npm run build && npm run test:e2e
 * Not: Tarayıcının dışına çıkan fare yeni sekme/adres çubuğuna gidemediği için "çıkış niyeti"
 * üst kenarda fare yukarı hareketi + belge düzeyinde mouseout olayıyla (relatedTarget=null) simüle edilir.
 */
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 4179;
const B = `http://localhost:${PORT}/`;
const CHROME = process.env.CHROME_PATH || ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(existsSync);
if (!CHROME) { console.error('Chrome bulunamadı. CHROME_PATH ayarlayın.'); process.exit(2); }

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: resolve(root, 'apps/trendyol-demo'), shell: process.platform === 'win32', stdio: 'ignore' });
const results = [];
const check = (name, ok, extra) => { results.push({ name, ok }); console.log((ok ? 'GEÇTİ  ' : 'KALDI  ') + name + (extra ? ' — ' + extra : '')); };

async function waitServer() {
  for (let i = 0; i < 40; i++) { try { if ((await fetch(B)).ok) return; } catch (e) { /* bekle */ } await new Promise((r) => setTimeout(r, 250)); }
  throw new Error('önizleme sunucusu açılmadı');
}

let browser;
try {
  await waitServer();
  browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  const dwell = async (ms) => { const t = Date.now(); while (Date.now() - t < ms) { await p.mouse.move(400 + Math.random() * 300, 300 + Math.random() * 300); await p.mouse.wheel(0, 40); await p.waitForTimeout(600); } };
  const go = async (h) => { await p.goto(B + h); await p.waitForTimeout(300); };
  const debug = () => p.evaluate(() => window.JEVFlash.getDebugView());

  // 1) Mağaza açılır, ürünler görünür
  await p.goto(B); await p.waitForSelector('.card');
  check('1. Ana sayfa açılır, ürün kartları görünür', (await p.locator('.card').count()) >= 8);
  check('   SDK tek satırla yüklendi (window.JEVFlash)', await p.evaluate(() => typeof window.JEVFlash === 'object'));

  // 2) İzin
  await p.getByText('İzin ver').click();
  await p.waitForFunction(() => window.JEVFlash.getContext().consent === true, null, { timeout: 5000 }).catch(() => {});
  check('2. Takip izni verildi', (await debug()).settings.consent === true);

  // 3) Davranış: P001 (2 ziyaret + görsel + favori), P002 (1 ziyaret)
  await go('#/urun/P001'); await dwell(7000);
  await p.locator('[data-act="thumb"]').nth(1).click();
  await go('#/urun/P002'); await dwell(3000);
  await go('#/urun/P001'); await dwell(7000);
  await p.locator('.buy [data-act="fav"]').click();
  const d1 = await debug();
  check('3. Davranış toplandı, en yüksek ilgi P001', d1.topProductId === 'P001', d1.ranking.map((r) => r.productId + '=' + r.score).join(', '));

  // 4) Çıkış niyeti -> teklif
  await p.mouse.move(640, 300); await p.mouse.move(640, 150, { steps: 3 }); await p.mouse.move(640, 3, { steps: 4 });
  await p.evaluate(() => document.dispatchEvent(new MouseEvent('mouseout', { clientX: 640, clientY: 2, relatedTarget: null, bubbles: true })));
  await p.waitForTimeout(900);
  const d2 = await debug();
  check('4. Çıkış niyetinde teklif gösterildi (P001)', d2.lastDecision && d2.lastDecision.result === 'OFFER_SHOWN' && d2.activeOffer.productId === 'P001');
  check('   Karar yapılandırılmış ve geçerli', d2.lastDecision.decisionOutput.decision === 'SHOW_OFFER' && d2.lastDecision.decisionOutput.selectedProductId === 'P001', 'motor: ' + d2.lastDecision.meta.engine + ', gecikme: ' + d2.lastDecision.meta.latencyMs + ' ms');

  // 5) Fiyat ve sayaç
  const modalText = await p.evaluate(() => { const h = [...document.querySelectorAll('*')].find((e) => e.shadowRoot && e.shadowRoot.textContent.includes('Kalan') ); return h ? h.shadowRoot.textContent : ''; });
  check('5. Teklifte 1.275 TL ve 02:00 sayaç görünür', /1\.275/.test(modalText) && /0[12]:\d\d/.test(modalText));

  // 6) Kabul -> kupon cüzdana
  await p.getByText('Fırsatı değerlendir').click();
  await p.waitForTimeout(500);
  const wallet = await p.evaluate(() => JSON.parse(localStorage.getItem('trenddemo:v1')).wallet);
  check('6. Teklif kabul edildi, kupon mağaza cüzdanına düştü', wallet.length === 1 && wallet[0].productId === 'P001' && wallet[0].discountPct === 15);

  // 7) Ürün sayfasında kuponla sepete ekle
  await go('#/urun/P001');
  check('7. Ürün sayfasında kupon bandı görünür', await p.locator('.coupon-banner').isVisible());
  await p.getByText('Kuponla sepete ekle').click();
  await p.waitForSelector('[data-testid="unit-price"]');
  check('8. Sepette 1.275 TL uygulandı', /1\.275/.test(await p.locator('[data-testid="unit-price"]').innerText()), await p.locator('[data-testid="total"]').innerText());

  // 9) Miktar artır: kupon yalnızca 1 adet
  await p.locator('[data-act="qty"][data-d="1"]').click();
  const disc = await p.locator('[data-testid="discount"]').innerText();
  check('9. Miktar 2: indirim yalnızca 1 adede (225 TL)', /225/.test(disc), disc);
  await p.locator('[data-act="qty"][data-d="-1"]').click();

  // 10) Ödeme: teklif gösterilmez
  await p.getByText('Alışverişi Tamamla').click();
  await p.waitForSelector('[data-testid="place-order"]');
  const before = (await debug()).session.offersShown;
  await p.mouse.move(640, 300); await p.mouse.move(640, 3, { steps: 4 });
  await p.evaluate(() => document.dispatchEvent(new MouseEvent('mouseout', { clientX: 640, clientY: 2, relatedTarget: null, bubbles: true })));
  await p.waitForTimeout(600);
  check('10. Ödeme sayfasında çıkış niyeti teklif üretmez', (await debug()).session.offersShown === before && !(await debug()).activeOffer);

  // 11) Sipariş
  await p.locator('[data-testid="place-order"]').click();
  await p.waitForSelector('[data-jev-page="order-complete"]');
  check('11. Sipariş tamamlandı (DEMO), tutar 1.275 TL', /1\.275/.test(await p.locator('[data-testid="order-total"]').innerText()));

  // 12) Satın alma sonrası teklif yok + kupon tek kullanımlık
  await p.waitForTimeout(500);
  await p.mouse.move(640, 300); await p.mouse.move(640, 3, { steps: 4 });
  await p.evaluate(() => document.dispatchEvent(new MouseEvent('mouseout', { clientX: 640, clientY: 2, relatedTarget: null, bubbles: true })));
  await p.waitForTimeout(600);
  const d3 = await debug();
  const used = await p.evaluate(() => JSON.parse(localStorage.getItem('trenddemo:v1')).usedCoupons);
  check('12. Satın alma sonrası teklif yok; kupon kullanıldı olarak işaretli', !d3.activeOffer && used.length === 1 && d3.session.purchased !== false);

  // Ek: SDK satırı yokken mağaza çalışır (V1)
  const p2 = await ctx.newPage();
  await p2.route('**/sdk/jev-flash.min.js', (r) => r.abort());
  await p2.goto(B); await p2.waitForSelector('.card');
  await p2.goto(B + '#/urun/P001'); await p2.waitForSelector('[data-act="add"]');
  await p2.locator('[data-act="add"]').first().click();
  await p2.waitForSelector('[data-testid="total"]');
  check('Ek: SDK olmadan mağaza ve sepet çalışır', (await p2.evaluate(() => typeof window.JEVFlash)) === 'undefined');

  check('Ek: sayfa hatası yok', errs.length === 0, errs.join(' | '));
} catch (e) {
  console.error('e2e hata:', e.message);
  results.push({ name: 'çalışma', ok: false });
} finally {
  if (browser) await browser.close();
  server.kill();
  const bad = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - bad}/${results.length} adım geçti`);
  process.exit(bad ? 1 : 0);
}
