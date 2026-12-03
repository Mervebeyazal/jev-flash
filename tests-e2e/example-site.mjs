// Örnek site e2e (çok sayfalı). Kendi sunucusunu açar: python3 -m http.server (examples/minimal-site).
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 4195, B = `http://localhost:${PORT}/`;
const CHROME = process.env.CHROME_PATH || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(existsSync);
const server = spawn(process.platform === 'win32' ? 'python' : 'python3', ['-m', 'http.server', String(PORT)], { cwd: resolve(root, 'examples/minimal-site'), stdio: 'ignore' });
const res = [];
const ok = (n, v, x) => { res.push(!!v); console.log((v ? 'GEÇTİ  ' : 'KALDI  ') + n + (x ? ' — ' + x : '')); };
for (let i = 0; i < 40; i++) { try { if ((await fetch(B)).ok) break; } catch (e) { /* bekle */ } await new Promise((r) => setTimeout(r, 250)); }
let b;
try {
  b = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  const dwell = async (ms) => { const t = Date.now(); while (Date.now() - t < ms) { await p.mouse.move(400 + Math.random() * 300, 300 + Math.random() * 300); await p.mouse.wheel(0, 30); await p.waitForTimeout(600); } };
  const dbg = () => p.evaluate(() => window.JEVFlash.getDebugView());
  await p.goto(B); await p.waitForSelector('.card');
  ok('Ana sayfa: ürün kartları', (await p.locator('.card').count()) >= 8);
  await p.goto(B + 'liste.html'); await p.waitForSelector('.card');
  ok('Listeleme: 36 ürün', (await p.locator('.card').count()) === 36);
  await p.goto(B); await p.getByText('İzin ver').click();
  await p.waitForFunction(() => window.JEVFlash.getContext().consent === true);
  await p.goto(B + 'urun.html?id=P001'); await dwell(7000);
  await p.locator('[data-act="thumb"]').nth(1).click(); await p.locator('.buy [data-act="fav"]').click(); await p.waitForTimeout(1500);
  await p.goto(B + 'urun.html?id=P002'); await dwell(3000);
  await p.goto(B + 'urun.html?id=P001'); await dwell(7000);
  let d = await dbg();
  ok('En yüksek ilgi P001', d.topProductId === 'P001', d.ranking.map((r) => r.productId + '=' + r.score).join(', '));
  await p.mouse.move(640, 300); await p.mouse.move(640, 150, { steps: 3 }); await p.mouse.move(640, 3, { steps: 4 });
  await p.evaluate(() => document.dispatchEvent(new MouseEvent('mouseout', { clientX: 640, clientY: 2, relatedTarget: null, bubbles: true })));
  await p.waitForTimeout(900); d = await dbg();
  ok('Çıkışta teklif', d.lastDecision && d.lastDecision.result === 'OFFER_SHOWN', d.lastDecision && d.lastDecision.meta && d.lastDecision.meta.engine);
  await p.getByText('Fırsatı değerlendir').click(); await p.waitForTimeout(600);
  ok('Kupon bandı görünür', await p.locator('.coupon-banner').isVisible());
  await p.getByText('Kuponla sepete ekle').click(); await p.waitForSelector('[data-testid="total"]');
  const t = await p.locator('[data-testid="total"]').innerText();
  ok('Sepet 1.275 TL', /1\.275/.test(t), t);
  await p.getByText('Alışverişi Tamamla').click(); await p.waitForSelector('[data-testid="place-order"]');
  await p.click('[data-testid="place-order"]'); await p.waitForSelector('[data-jev-page="order-complete"]');
  ok('Sipariş tamam, 1.275 TL', /1\.275/.test(await p.locator('[data-testid="order-total"]').innerText()));
  ok('Sayfa hatası yok', errs.length === 0, errs.join('|'));
} catch (e) { console.error('hata:', e.message); res.push(false); }
finally { if (b) await b.close(); server.kill(); const bad = res.filter((x) => !x).length; console.log(`\n${res.length - bad}/${res.length} geçti`); process.exit(bad ? 1 : 0); }
