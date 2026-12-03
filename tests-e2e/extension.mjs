/**
 * Eklenti e2e: gerçek Chrome + paketlenmemiş eklenti (apps/chrome-extension/dist).
 * https://www.trendyol.com/* istekleri YEREL demo mağazaya yönlendirilir (canlı Trendyol'a bağlanılmaz);
 * demo sayfasındaki SDK <script> satırı kaldırılır, böylece yalnızca EKLENTİ içindeki SDK çalışır.
 * Bu, canlı Trendyol seçicilerini DOĞRULAMAZ; yalnızca eklentinin SDK ile bağlantısını (mesajlaşma, karar, teslim) doğrular.
 */
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const EXT = resolve(root, 'apps/chrome-extension/dist');
const PORT = 4180, LOCAL = `http://localhost:${PORT}`;
const CHROME = process.env.CHROME_PATH || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(existsSync);
const results = [];
const check = (n, ok, x) => { results.push(ok); console.log((ok ? 'GEÇTİ  ' : 'KALDI  ') + n + (x ? ' — ' + x : '')); };
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: resolve(root, 'apps/trendyol-demo'), shell: process.platform === 'win32', stdio: 'ignore' });
for (let i = 0; i < 40; i++) { try { if ((await fetch(LOCAL)).ok) break; } catch (e) { /* bekle */ } await new Promise((r) => setTimeout(r, 250)); }

let ctx;
try {
  ctx = await chromium.launchPersistentContext(mkdtempSync(resolve(tmpdir(), 'jev-ext-')), {
    executablePath: CHROME, headless: false, viewport: { width: 1280, height: 900 },
    args: ['--no-sandbox', '--headless=new', `--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`]
  });
  let sw = ctx.serviceWorkers()[0] || (await ctx.waitForEvent('serviceworker', { timeout: 15000 }));
  const extId = sw.url().split('/')[2];
  check('Eklenti yüklendi, service worker çalışıyor', !!extId, extId);

  await ctx.route('https://www.trendyol.com/**', async (route) => {
    const u = new URL(route.request().url());
    const r = await fetch(LOCAL + u.pathname + u.search);
    let body = Buffer.from(await r.arrayBuffer());
    const type = r.headers.get('content-type') || '';
    if (type.includes('text/html')) body = Buffer.from(body.toString('utf8').replace(/<script src="\/sdk\/[^>]*><\/script>/, ''));
    await route.fulfill({ status: r.status, contentType: type, body });
  });

  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  const popup = await ctx.newPage();
  await popup.goto(`chrome-extension://${extId}/popup/popup.html`);
  const send = (msg) => popup.evaluate((m) => new Promise((res) => chrome.runtime.sendMessage(m, res)), msg);

  await send({ type: 'SET_CONSENT', consent: true });
  const dv0 = await send({ type: 'GET_DEBUG' });
  check('Popup↔background mesajlaşması çalışıyor; izin verildi', dv0 && dv0.settings.consent === true);

  await p.bringToFront();
  await p.goto('https://www.trendyol.com/');
  await p.waitForSelector('.card');
  const dwell = async (ms) => { const t = Date.now(); while (Date.now() - t < ms) { await p.mouse.move(400 + Math.random() * 300, 300 + Math.random() * 300); await p.mouse.wheel(0, 40); await p.waitForTimeout(600); } };
  const go = async (id) => { await p.goto(`https://www.trendyol.com/#/urun/${id}`); await p.waitForTimeout(400); };
  await go('P001'); await dwell(7000);
  await go('P002'); await dwell(3000);
  await go('P001'); await dwell(7000);
  await p.locator('.buy [data-act="fav"]').click();
  const dv1 = await send({ type: 'GET_DEBUG' });
  check('İçerik betiği davranışı background servisine iletti', dv1.ranking.length >= 2, dv1.ranking.map((r) => r.productId + '=' + r.score).join(', '));

  await p.bringToFront();
  await p.mouse.move(640, 300); await p.mouse.move(640, 3, { steps: 4 });
  await p.evaluate(() => document.dispatchEvent(new MouseEvent('mouseout', { clientX: 640, clientY: 2, relatedTarget: null, bubbles: true })));
  await p.waitForTimeout(1200);
  const dv2 = await send({ type: 'GET_DEBUG' });
  check('Çıkışta aynı karar motoru teklif üretti', dv2.lastDecision && dv2.lastDecision.result === 'OFFER_SHOWN' && dv2.activeOffer.productId === 'P001', dv2.lastDecision && dv2.lastDecision.meta && 'motor: ' + dv2.lastDecision.meta.engine);
  const shown = await p.evaluate(() => [...document.querySelectorAll('*')].some((e) => e.shadowRoot && e.shadowRoot.textContent.includes('1.275')));
  check('Teklif sayfada (Shadow DOM) 1.275 TL ile gösterildi', shown);
  check('Sayfa hatası yok', errs.length === 0, errs.join('|'));
} catch (e) {
  console.error('hata:', e.message); results.push(false);
} finally {
  if (ctx) await ctx.close();
  server.kill();
  const bad = results.filter((x) => !x).length;
  console.log(`\n${results.length - bad}/${results.length} geçti`);
  process.exit(bad ? 1 : 0);
}
