/**
 * Decision Engine – orkestratör.
 *  1. Seçilen motoru (local | remote | jev) timeout ile çalıştırır.
 *  2. Çıktıyı şemaya karşı doğrular (geçersiz ürün, fazladan alan, serbest metin => reddedilir).
 *  3. Hata / timeout / geçersiz çıktı / havuz dışı ürün => güvenli fallback: yerel motor.
 *  4. Karar gecikmesini ölçer ve meta'da döner.
 */
import { validateDecision } from './decision-contract.js';
import { localDecide } from './local-engine.js';
import { createEngineRegistry } from './jev-adapter.js';

const ENGINE_ALIAS = { local: 'local', remote: 'remote', jev: 'jev' };

export async function runDecision({ pool, input, context, cfg, registry, perf = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()) }) {
  const reg = registry || createEngineRegistry();
  const requested = ENGINE_ALIAS[cfg.decision.engine] || 'local';
  const poolIds = pool.candidates.map((c) => c.productId);
  const t0 = perf();
  let output = null;
  let engineLabel = 'local';
  let fellBack = false;
  let fallbackReason = null;
  let validation = { ok: true, errors: [] };

  if (requested !== 'local') {
    const eng = reg.get(requested);
    try {
      if (!eng) throw new Error('motor kayıtlı değil: ' + requested);
      const raw = await withTimeout(eng.run({ pool, input, context, cfg }), cfg.decision.timeoutMs + 50);
      validation = validateDecision(raw, poolIds);
      if (!validation.ok) throw new Error('doğrulama: ' + validation.errors.join('; '));
      output = validation.value;
      engineLabel = eng.label;
    } catch (e) {
      fellBack = true;
      fallbackReason = (e && e.name === 'AbortError' ? 'TIMEOUT' : e && e.message === 'TIMEOUT' ? 'TIMEOUT' : String((e && e.message) || e));
    }
  }
  if (!output) {
    const raw = localDecide(pool, context, cfg);
    const v = validateDecision(raw, poolIds);
    output = v.ok ? v.value : { decision: 'NO_OFFER', selectedProductId: null, reasonCode: 'NO_ELIGIBLE_CANDIDATES' };
    engineLabel = 'local';
    output = Object.assign({}, output);
    Object.defineProperty(output, '_confidence', { value: raw._confidence || 0, enumerable: false });
  }
  const latencyMs = Math.round((perf() - t0) * 100) / 100;
  return {
    output: { decision: output.decision, selectedProductId: output.selectedProductId, reasonCode: output.reasonCode },
    meta: { engine: engineLabel, requestedEngine: requested, fellBack, fallbackReason, latencyMs, confidence: output._confidence || 0 }
  };
}

function withTimeout(p, ms) {
  let t;
  return Promise.race([
    Promise.resolve(p),
    new Promise((_, rej) => {
      t = setTimeout(() => rej(new Error('TIMEOUT')), ms);
    })
  ]).finally(() => clearTimeout(t));
}
