/**
 * Exit Intent Detector – OLASILIKSAL davranış sinyali.
 * Sekmenin gerçekten kapanacağı bilinemez; imlecin sayfanın üstünden çıkması yalnızca bir ipucudur.
 * Saf değerlendirme (evaluate) + DOM dinleyici (createExitDetector) birlikte.
 */
import { clamp01 } from './utils.js';

export function evaluate(signal, ctx, cfg) {
  const ei = cfg.exitIntent;
  const reasons = [];
  if (!signal || typeof signal !== 'object') return { detected: false, probability: 0, reasons: ['sinyal yok'], debounced: false };
  if (signal.type === 'simulated') {
    return { detected: true, probability: 1, reasons: ['simüle edilmiş çıkış sinyali'], debounced: false };
  }
  if (signal.type !== 'mouse-top') return { detected: false, probability: 0, reasons: ['bilinmeyen sinyal türü'], debounced: false };
  if (ctx && ctx.lastSignalAt && ctx.now - ctx.lastSignalAt < ei.debounceMs) {
    return { detected: false, probability: 0, reasons: ['debounce: çok yakın zamanda sinyal işlendi'], debounced: true };
  }
  if (typeof signal.clientY !== 'number' || signal.clientY > ei.edgePx) {
    return { detected: false, probability: 0, reasons: ['imleç sayfanın üst sınırından çıkmadı'], debounced: false };
  }
  let p = ei.baseProbability;
  reasons.push('imleç üst sınırdan çıktı (+' + ei.baseProbability + ')');
  const v = Math.max(0, signal.upwardSpeed || 0);
  if (v >= ei.fastUpwardSpeed) {
    p += ei.fastUpwardBonus;
    reasons.push('hızlı yukarı hareket (+' + ei.fastUpwardBonus + ')');
  } else if (v >= ei.fastUpwardSpeed / 2) {
    p += ei.mediumUpwardBonus;
    reasons.push('orta hızlı yukarı hareket (+' + ei.mediumUpwardBonus + ')');
  } else {
    reasons.push('yavaş hareket: bonus yok (yanlış alarm riski yüksek)');
  }
  if ((signal.pageAgeMs || 0) < ei.minPageAgeMs) {
    p -= ei.youngPagePenalty;
    reasons.push('sayfa çok yeni (-' + ei.youngPagePenalty + ')');
  }
  p = clamp01(p);
  const detected = p >= ei.probabilityThreshold;
  reasons.push('olasılık ' + p.toFixed(2) + (detected ? ' >= ' : ' < ') + 'eşik ' + ei.probabilityThreshold);
  return { detected, probability: Math.round(p * 100) / 100, reasons, debounced: false };
}

export function createMouseTracker(maxSamples = 6) {
  const samples = [];
  return {
    record(y, t) {
      samples.push({ y, t });
      if (samples.length > maxSamples) samples.shift();
    },
    upwardSpeed() {
      if (samples.length < 2) return 0;
      const a = samples[0];
      const b = samples[samples.length - 1];
      const dt = b.t - a.t;
      return dt > 0 ? (a.y - b.y) / dt : 0;
    },
    reset() {
      samples.length = 0;
    }
  };
}

/**
 * DOM dinleyici. onSignal(signal) çağrılır; karar tamamen servis katmanındadır.
 * getPageType: () => 'product' | 'checkout' | ... ; isBlocked: () => boolean (ör. modal açık)
 */
export function createExitDetector({ win, doc, cfg, onSignal, getPageType, isBlocked, now = () => Date.now() }) {
  const mouse = createMouseTracker(6);
  const loadedAt = now();
  const onMove = (e) => mouse.record(e.clientY, now());
  const onOut = (e) => {
    if (e.relatedTarget) return; // imleç pencereden çıkmadı
    if (e.clientY > cfg.exitIntent.edgePx) return; // üst sınır değil
    if (doc.visibilityState !== 'visible') return;
    if (isBlocked && isBlocked()) return;
    onSignal({
      type: 'mouse-top',
      clientY: e.clientY,
      upwardSpeed: mouse.upwardSpeed(),
      pageAgeMs: now() - loadedAt,
      pageType: getPageType ? getPageType() : 'other'
    });
  };
  win.addEventListener('mousemove', onMove, { passive: true });
  doc.addEventListener('mouseout', onOut);
  return {
    destroy() {
      win.removeEventListener('mousemove', onMove);
      doc.removeEventListener('mouseout', onOut);
    }
  };
}
