/**
 * Satın alma EĞİLİMİ skoru (açıklanabilir, 0-100).
 *   Skor = 100 · Σ(Wᵢ·Cᵢ) / ΣW,  Cᵢ ∈ [0,1]
 * Bu değer doğrulanmış bir satın alma OLASILIĞI değildir; yalnızca davranışsal ilgi sinyalidir.
 */
import { clamp01, round2 } from './utils.js';

export function computeInterest(p, now, cfg) {
  const sc = cfg.scoring;
  const w = sc.weights;
  const c = sc.caps;
  const returns = p.returns || 0;
  const visitBase = sc.dedupeReturnFromVisits ? Math.max(0, (p.visits || 0) - returns) : p.visits || 0;

  let inter = 0;
  Object.keys(p.interactions || {}).forEach((k) => {
    if (p.interactions[k] > 0) inter += sc.interactionWeights[k] || 0;
  });
  const lastSeen = Math.max(p.lastVisitAt || 0, p.lastActiveAt || 0);
  const age = Math.max(0, now - lastSeen);

  const components = {
    visit: clamp01(visitBase / c.visits),
    active: clamp01((p.activeMs || 0) / c.activeMs),
    return: clamp01(returns / c.returns),
    interaction: clamp01(inter),
    recency: lastSeen ? Math.pow(0.5, age / sc.recencyHalfLifeMs) : 0
  };

  // Sönümleme: yalnızca uzun bakış (geri dönüş ve etkileşim yok) -> belirsiz niyet (ör. yorumlarda sorun arama).
  let dampened = false;
  const d = sc.dwellDampening;
  if (d && d.enabled && components.active > d.activeAbove && returns === 0 && inter === 0) {
    components.active = components.active * d.factor;
    dampened = true;
  }

  const wSum = w.visit + w.active + w.return + w.interaction + w.recency;
  const weighted = {
    visit: w.visit * components.visit,
    active: w.active * components.active,
    return: w.return * components.return,
    interaction: w.interaction * components.interaction,
    recency: w.recency * components.recency
  };
  const total = weighted.visit + weighted.active + weighted.return + weighted.interaction + weighted.recency;
  return { score: round2((100 * total) / wSum), components, weighted, dampened };
}

/** Kararlı sıralama: skor ↓, geri dönüş ↓, aktif süre ↓, son görülme ↓ (yeni önce), ürün kimliği ↑ */
export function rank(products, now, cfg) {
  return Object.keys(products || {})
    .map((id) => {
      const p = products[id];
      const r = computeInterest(p, now, cfg);
      return {
        productId: id,
        score: r.score,
        components: r.components,
        weighted: r.weighted,
        dampened: r.dampened,
        visits: p.visits || 0,
        returns: p.returns || 0,
        activeMs: p.activeMs || 0,
        lastSeenAt: Math.max(p.lastVisitAt || 0, p.lastActiveAt || 0),
        product: p
      };
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.returns - a.returns ||
        b.activeMs - a.activeMs ||
        b.lastSeenAt - a.lastSeenAt ||
        (a.productId < b.productId ? -1 : a.productId > b.productId ? 1 : 0)
    );
}
