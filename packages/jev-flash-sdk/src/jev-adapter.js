/**
 * JEV Adapter – karar motoru kayıt defteri (port/adapter).
 *
 * DÜRÜSTLÜK NOTU
 *  - 'local'            : yerel, deterministik, kural tabanlı motor. (Gerçek JEV DEĞİLDİR.)
 *  - 'remote'           : sunucu tarafındaki karar uç noktası (kendi API'niz). Anahtar sunucuda.
 *  - 'jev'              : JEV (TypeSafe AI "System One", model jev-latest). Aynı sunucu uç noktasına gider
 *                         (/api/decide); API anahtarı yalnızca sunucuda. İSTEK/YANIT biçimi resmi dokümana
 *                         göre (docs.typesafe.ai/api) yazıldı; GERÇEK çağrı bu depoda test EDİLMEDİ (anahtar/ağ yok).
 *                         Hata/zaman aşımı/geçersiz çıktıda yerel motora düşülür.
 *
 * JEV "yaklaşımı" (sınırlı aday havuzu + kullanıcı sinyali + anlık karar + refleks) mimari olarak
 * candidate-pool.js + decision-engine.js + offer-engine.js tarafından uygulanır.
 */
import { localDecide } from './local-engine.js';

export class EngineNotVerifiedError extends Error {
  constructor(name) {
    super('NOT_VERIFIED: ' + name + ' entegrasyonu doğrulanmış kaynaklarla yapılmadı');
    this.name = 'EngineNotVerifiedError';
  }
}

export function createEngineRegistry({ fetchImpl } = {}) {
  const engines = new Map();

  engines.set('local', { label: 'local', run: async (req) => localDecide(req.pool, req.context, req.cfg) });

  const remoteRun = () => async (req) => {
    const { cfg, input } = req;
    const ep = cfg.decision.endpoint;
    if (!ep) throw new Error('endpoint tanımlı değil');
    const f = fetchImpl || (typeof fetch === 'function' ? fetch : null);
    if (!f) throw new Error('fetch yok');
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), cfg.decision.timeoutMs) : null;
    try {
      const res = await f(ep, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(input),
        signal: ctrl ? ctrl.signal : undefined
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.json();
    } finally {
      if (timer) clearTimeout(timer);
    }
  };
  engines.set('remote', { label: 'remote-inference', run: remoteRun() });
  engines.set('jev', { label: 'jev-system-one', run: remoteRun() });

  return {
    register(name, engine) {
      engines.set(name, typeof engine === 'function' ? { label: name, run: engine } : engine);
    },
    get(name) {
      return engines.get(name) || null;
    },
    names() {
      return Array.from(engines.keys());
    }
  };
}
