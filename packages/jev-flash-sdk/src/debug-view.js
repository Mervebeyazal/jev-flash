/**
 * Debug görünümü – hem sayfa içi panel (Shadow DOM) hem Chrome Extension popup'ı aynı kodu kullanır.
 * Tüm metin textContent ile yazılır. Panel kullanıcıya varsayılan olarak AÇIK DEĞİLDİR.
 *
 * actions: { setConsent(bool), setEnabled(bool), setTestMode(bool), loadSample(name), simulateExit(),
 *            testOffer(), reset(), resetAnalytics(), close?() }
 */
import { DEBUG_CSS } from './styles.js';

const fmtTime = (ts) => (ts ? new Date(ts).toLocaleTimeString('tr-TR') : '—');
const fmtTL = (n) => (typeof n === 'number' ? n.toLocaleString('tr-TR') + ' TL' : '—');
const fmtPct = (x) => (x == null ? '—' : '%' + (x * 100).toFixed(1));

export function createDebugView(doc, container, actions, opts = {}) {
  const el = (tag, text, cls) => {
    const e = doc.createElement(tag);
    if (text != null) e.textContent = text;
    if (cls) e.className = cls;
    return e;
  };
  const fill = (ul, items, classFn) => {
    ul.replaceChildren();
    (items.length ? items : ['—']).forEach((t) => ul.appendChild(el('li', typeof t === 'string' ? t : t.text, classFn ? classFn(t) : null)));
  };

  container.replaceChildren();
  const style = el('style', DEBUG_CSS);
  const panel = el('div', null, 'panel' + (opts.inline ? ' inline' : ''));
  container.append(style, panel);

  const header = el('div');
  const h1 = el('h1', 'JEV Flash · Esnaf Modu ');
  h1.appendChild(el('span', 'DEBUG', 'tag'));
  header.appendChild(h1);
  header.appendChild(el('p', 'Karar mekanizması paneli · varsayılan olarak gizli', 'muted small'));
  if (actions.close) {
    const x = el('button', 'Kapat', 'ghost');
    x.style.marginTop = '6px';
    x.addEventListener('click', actions.close);
    header.appendChild(x);
  }
  panel.appendChild(header);

  // ---- Kontroller (bir kez kurulur) ----
  const ctrl = el('div', null, 'box');
  const mkSwitch = (label, onChange) => {
    const l = el('label', null, 'switch');
    const i = doc.createElement('input');
    i.type = 'checkbox';
    i.addEventListener('change', () => onChange(i.checked));
    l.append(i, el('span', label));
    ctrl.appendChild(l);
    return i;
  };
  const swEnabled = mkSwitch('Esnaf Modu açık (V2) / kapalı (V1)', (v) => actions.setEnabled(v));
  const swConsent = mkSwitch('Takip izni (yerel, bu tarayıcı)', (v) => actions.setConsent(v));
  const swTest = mkSwitch('Test modu (eşikleri atla, örnek davranış)', (v) => actions.setTestMode(v));
  panel.appendChild(ctrl);

  const buttons = el('div', null, 'buttons');
  const sel = doc.createElement('select');
  const loadBtn = el('button', 'Örnek davranış yükle', 'ghost');
  const simBtn = el('button', 'Çıkışı simüle et');
  const offerBtn = el('button', 'Test teklifi');
  const resetBtn = el('button', 'Verileri sıfırla', 'danger');
  const toast = el('div', null, 'toast');
  toast.hidden = true;
  const say = (m) => {
    toast.textContent = m;
    toast.hidden = false;
    clearTimeout(say.h);
    say.h = setTimeout(() => (toast.hidden = true), 7000);
  };
  loadBtn.addEventListener('click', async () => {
    const r = await actions.loadSample(sel.value);
    say(r && r.ok ? 'Örnek davranış yüklendi (' + r.count + ' ürün).' : 'Yüklenemedi: ' + ((r && r.reason) === 'test_mode_required' ? 'önce Test modunu aç' : (r && (r.reason || r.error)) || '?'));
  });
  simBtn.addEventListener('click', async () => {
    const r = await actions.simulateExit();
    say(r ? (r.offer ? 'Teklif oluşturuldu.' : 'Teklif yok: ' + (r.rationale || []).join(' | ')) : 'Yanıt yok');
  });
  offerBtn.addEventListener('click', async () => {
    const r = await actions.testOffer();
    say(r && r.ok ? 'Test teklifi gösterildi.' : 'Gösterilemedi: ' + ((r && r.reason) === 'test_mode_required' ? 'önce Test modunu aç' : (r && (r.reason || r.error)) || '?'));
  });
  resetBtn.addEventListener('click', async () => {
    if (!(opts.confirm || ((m) => true))('Takip verisi ve teklif geçmişi silinsin mi?')) return;
    await actions.reset();
    say('Veriler sıfırlandı.');
  });
  buttons.append(sel, loadBtn, simBtn, offerBtn, resetBtn);
  panel.append(buttons, toast);

  // ---- Veri bölümleri ----
  const sec = (title) => {
    panel.appendChild(el('h2', title));
  };
  sec('Oturum ve durum');
  const status = doc.createElement('dl');
  panel.appendChild(status);

  sec('İncelenen ürünler (satın alma eğilimi skoru)');
  const prodTbl = doc.createElement('table');
  const prodHead = doc.createElement('thead');
  const hr = doc.createElement('tr');
  ['Ürün', 'Zyr', 'Dön.', 'Aktif', 'Etk.', 'Skor'].forEach((t) => hr.appendChild(el('th', t)));
  prodHead.appendChild(hr);
  const prodBody = doc.createElement('tbody');
  prodTbl.append(prodHead, prodBody);
  const prodEmpty = el('p', 'Henüz ürün yok.', 'muted');
  panel.append(prodTbl, prodEmpty);

  sec('Sınırlı aday havuzu');
  const poolList = el('ul', null, 'plain');
  const excl = el('ul', null, 'plain');
  panel.append(poolList, el('p', 'Havuz dışı bırakılanlar:', 'muted small'), excl);

  sec('Son karar');
  const rationale = el('ul', null, 'plain');
  panel.appendChild(rationale);
  const dChecks = doc.createElement('details');
  dChecks.appendChild(el('summary', 'Kural kontrolleri'));
  const checks = el('ul', null, 'plain');
  dChecks.appendChild(checks);
  const dExit = doc.createElement('details');
  dExit.appendChild(el('summary', 'Çıkış sinyali gerekçesi'));
  const exitReasons = el('ul', null, 'plain');
  dExit.appendChild(exitReasons);
  const dIn = doc.createElement('details');
  dIn.open = true;
  dIn.appendChild(el('summary', 'Karar motoru girdisi'));
  const preIn = el('pre', '—');
  dIn.appendChild(preIn);
  const dOut = doc.createElement('details');
  dOut.open = true;
  dOut.appendChild(el('summary', 'Karar motoru çıktısı (yapılandırılmış)'));
  const preOut = el('pre', '—');
  dOut.appendChild(preOut);
  panel.append(dChecks, dExit, dIn, dOut);

  sec('Teklif geçmişi');
  const histTbl = doc.createElement('table');
  const hh = doc.createElement('tr');
  ['Zaman', 'Ürün', 'Fiyat', 'Sonuç'].forEach((t) => hh.appendChild(el('th', t)));
  const histHead = doc.createElement('thead');
  histHead.appendChild(hh);
  const histBody = doc.createElement('tbody');
  histTbl.append(histHead, histBody);
  panel.appendChild(histTbl);

  sec('V1 / V2 karşılaştırma (demo verisi, gerçek ticari sonuç DEĞİL)');
  const cmp = el('div', null, 'cmp');
  panel.appendChild(cmp);
  const cmpNote = el('p', 'Gerçek satış etkisi yalnızca kontrollü A/B testiyle doğrulanabilir.', 'muted small');
  const resetAn = el('button', 'Analitiği sıfırla', 'ghost');
  resetAn.addEventListener('click', async () => {
    await actions.resetAnalytics();
    say('Analitik sıfırlandı.');
  });
  panel.append(cmpNote, resetAn);

  let samplesFilled = false;

  function update(d) {
    if (!d) return;
    swEnabled.checked = !!d.settings.enabled;
    swConsent.checked = d.settings.consent === true;
    swTest.checked = !!d.settings.testMode;
    if (!samplesFilled && d.samples) {
      d.samples.forEach((s) => {
        const o = doc.createElement('option');
        o.value = s;
        o.textContent = 'Senaryo: ' + s;
        sel.appendChild(o);
      });
      samplesFilled = true;
    }
    const ld = d.lastDecision;
    status.replaceChildren();
    const meta = ld && ld.meta;
    [
      ['Varyant', d.variant === 'v2' ? 'V2 · Esnaf Modu AÇIK' : 'V1 · Esnaf Modu KAPALI'],
      ['Mod', d.settings.testMode ? 'TEST (örnek davranış, analitik dışı)' : 'normal (gerçek davranış)'],
      ['Takip', d.settings.enabled && d.settings.consent === true ? 'ETKİN' : d.settings.consent === null ? 'izin bekleniyor' : 'devre dışı'],
      ['Oturum', d.session ? fmtTime(d.session.startedAt) + ' · teklif ' + d.session.offersShown + '/' + (d.allowedOffers != null ? d.allowedOffers : d.config.offer.maxPerSession) + ' · aktif ' + Math.round((d.session.activeMs || 0) / 1000) + ' sn' + (d.session.purchased ? ' · SATIN ALINDI' : '') : 'yok'],
      ['Seçilen ürün', ld && ld.decisionOutput && ld.decisionOutput.selectedProductId ? ld.decisionOutput.selectedProductId : '—'],
      ['Gerekçe kodu', ld && ld.decisionOutput ? ld.decisionOutput.reasonCode : '—'],
      ['Kullanılan motor', meta ? meta.engine + (meta.fellBack ? ' (FALLBACK: ' + meta.fallbackReason + ')' : '') + ' · istenen: ' + meta.requestedEngine : '—'],
      ['Karar gecikmesi', meta ? meta.latencyMs + ' ms' : '—'],
      ['Exit intent', d.exitIntent.status + (d.exitIntent.at ? ' · olasılık ' + d.exitIntent.probability + ' · ' + fmtTime(d.exitIntent.at) : '')],
      ['Açık teklif', d.activeOffer ? d.activeOffer.product.name + ' · kalan ' + Math.max(0, Math.round((d.activeOffer.expiresAt - d.now) / 1000)) + ' sn' : 'yok'],
      ['Çıkarma hataları', String(d.diag.extractFailures)]
    ].forEach(([k, v]) => {
      status.appendChild(el('dt', k));
      status.appendChild(el('dd', v));
    });

    const selected = ld && ld.decisionOutput ? ld.decisionOutput.selectedProductId : null;
    prodBody.replaceChildren();
    d.ranking.forEach((r, i) => {
      const tr = doc.createElement('tr');
      tr.className = (i === 0 ? 'top ' : '') + (r.productId === selected ? 'sel' : '');
      const inter = Object.keys(r.interactions || {}).filter((k) => r.interactions[k] > 0).join(',') || '—';
      const c0 = el('td', ((r.name || 'ad yok') + (r.sample ? ' [örnek]' : '')).slice(0, 34) + '\n' + r.productId + ' · ' + fmtTL(r.price));
      c0.style.whiteSpace = 'pre-line';
      const sc = el('td', r.score.toFixed(1) + (r.dampened ? ' ↓' : ''));
      sc.title = 'ziyaret ' + r.components.visit.toFixed(2) + ' · aktif ' + r.components.active.toFixed(2) + ' · dönüş ' + r.components.return.toFixed(2) + ' · etkileşim ' + r.components.interaction.toFixed(2) + ' · yenilik ' + r.components.recency.toFixed(2) + (r.dampened ? ' · sönümlendi' : '');
      tr.append(c0, el('td', String(r.visits)), el('td', String(r.returns)), el('td', Math.round(r.activeMs / 1000) + 'sn'), el('td', inter), sc);
      prodBody.appendChild(tr);
    });
    prodEmpty.hidden = d.ranking.length > 0;
    prodTbl.hidden = d.ranking.length === 0;

    fill(poolList, d.pool.candidates.map((c) => c.productId + ' — skor ' + c.intentScore + ' · ' + c.visitCount + ' ziy. · ' + c.activeViewingSeconds + 'sn · dönüş ' + c.returnCount + (c.favorite ? ' · favori' : '')).concat(['NO_OFFER (her zaman geçerli seçenek)']));
    fill(excl, d.pool.excluded.map((e) => e.productId + ' → ' + e.reason));

    fill(rationale, ld ? [ld.result + (ld.at ? ' · ' + fmtTime(ld.at) : '')].concat(ld.rationale || []) : ['Henüz karar yok.']);
    fill(checks, ld && ld.guard ? ld.guard.checks.map((c) => ({ text: (c.ok ? '✔ ' : '✘ ') + c.label + (c.detail ? ' — ' + c.detail : ''), ok: c.ok })) : [], (c) => (c.ok ? 'good' : 'bad'));
    fill(exitReasons, d.exitIntent.reasons || []);
    preIn.textContent = ld && ld.decisionInput ? JSON.stringify(ld.decisionInput, null, 2) : 'Karar motoru çağrılmadı (sert kurallar engelledi veya karar yok).';
    preOut.textContent = ld && ld.decisionOutput ? JSON.stringify(ld.decisionOutput, null, 2) : '—';

    histBody.replaceChildren();
    d.offerHistory.concat(d.activeOffer ? [d.activeOffer] : []).sort((a, b) => b.createdAt - a.createdAt).forEach((o) => {
      const tr = doc.createElement('tr');
      tr.append(el('td', fmtTime(o.createdAt)), el('td', (o.product.name || o.productId).slice(0, 26) + (o.isTest ? ' [test]' : '')), el('td', fmtTL(o.originalPrice) + ' → ' + fmtTL(o.discountedPrice)), el('td', o.status));
      histBody.appendChild(tr);
    });

    const m = d.metrics;
    cmp.replaceChildren();
    const rows = [
      ['Metrik', 'V1 (kapalı)', 'V2 (açık)'],
      ['Oturum', m.v1.sessions, m.v2.sessions],
      ['İncelenen ürün', m.v1.productsViewed, m.v2.productsViewed],
      ['Exit intent', m.v1.exitIntents, m.v2.exitIntents],
      ['Teklif gösterimi', m.v1.offersShown, m.v2.offersShown],
      ['Kabul oranı', fmtPct(m.v1.acceptanceRate), fmtPct(m.v2.acceptanceRate)],
      ['Ret oranı', fmtPct(m.v1.rejectionRate), fmtPct(m.v2.rejectionRate)],
      ['Kupon kullanım', fmtPct(m.v1.couponUseRate), fmtPct(m.v2.couponUseRate)],
      ['Demo satın alma', m.v1.demoPurchases, m.v2.demoPurchases],
      ['Demo satın alma oranı', fmtPct(m.v1.demoPurchaseRate), fmtPct(m.v2.demoPurchaseRate)],
      ['NO_OFFER oranı', fmtPct(m.v1.noOfferRate), fmtPct(m.v2.noOfferRate)],
      ['Hatalı tetik. (vekil)', fmtPct(m.v1.falseTriggerProxyRate), fmtPct(m.v2.falseTriggerProxyRate)],
      ['Ort. karar gecikmesi', '—', m.decisionLatency.avgMs == null ? '—' : m.decisionLatency.avgMs + ' ms (p95 ' + m.decisionLatency.p95Ms + ')']
    ];
    rows.forEach((r, i) => r.forEach((c) => cmp.appendChild(el('div', String(c), i === 0 ? 'h' : null))));
  }

  return { update };
}

/** Sayfa içi, gizlenebilir panel (Shadow DOM). Alt+Shift+J veya init({debug:true}) / ?jev-debug=1 */
export function createDebugPanel({ win, doc, getView, actions, hotkey = true }) {
  let host = null;
  let timer = null;
  let view = null;

  function open() {
    if (host) return;
    host = doc.createElement('div');
    host.id = 'jev-flash-debug';
    const shadow = host.attachShadow({ mode: 'open' });
    const mount = doc.createElement('div');
    shadow.appendChild(mount);
    doc.documentElement.appendChild(host);
    view = createDebugView(doc, mount, Object.assign({}, actions, { close }), { confirm: (m) => win.confirm(m) });
    const refresh = async () => view.update(await getView());
    refresh();
    timer = setInterval(refresh, 1000);
  }
  function close() {
    if (!host) return;
    clearInterval(timer);
    host.remove();
    host = null;
  }
  const onKey = (e) => {
    if (e.altKey && e.shiftKey && (e.key === 'J' || e.key === 'j')) {
      e.preventDefault();
      host ? close() : open();
    }
  };
  if (hotkey) doc.addEventListener('keydown', onKey);
  return { open, close, toggle: () => (host ? close() : open()), isOpen: () => !!host, destroy: () => { close(); doc.removeEventListener('keydown', onKey); } };
}
