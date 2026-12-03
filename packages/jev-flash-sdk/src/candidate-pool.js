/**
 * Candidate Pool Builder – oturumda incelenen ve kampanyaya uygun ürünlerden SINIRLI aday havuzu.
 * Karar katmanı yalnızca bu havuzdaki ürün kimlikleri veya NO_OFFER arasından seçim yapabilir.
 */
import { rank } from './interest.js';
import { validateProduct, campaignValid } from './offer-engine.js';

export function buildCandidatePool(products, now, cfg) {
  const ranking = rank(products, now, cfg);
  const candidates = [];
  const excluded = [];
  for (const r of ranking) {
    const p = r.product;
    const v = validateProduct(p);
    if (!v.ok) {
      excluded.push({ productId: r.productId, reason: 'INVALID_DATA: ' + v.errors.join(',') });
      continue;
    }
    const c = campaignValid(p, now, cfg);
    if (!c.ok) {
      excluded.push({ productId: r.productId, reason: 'CAMPAIGN: ' + c.detail });
      continue;
    }
    if (candidates.length >= cfg.pool.maxCandidates) {
      excluded.push({ productId: r.productId, reason: 'POOL_FULL' });
      continue;
    }
    const i = p.interactions || {};
    candidates.push({
      productId: p.id,
      name: p.name,
      price: p.price,
      visitCount: r.visits,
      activeViewingSeconds: Math.round(r.activeMs / 1000),
      returnCount: r.returns,
      favorite: (i.favorite || 0) > 0,
      cartAdded: (i.cart || 0) > 0,
      imageViews: i.image || 0,
      reviewViews: i.reviews || 0,
      campaignEligible: true,
      intentScore: r.score,
      lastSeenSecondsAgo: Math.max(0, Math.round((now - r.lastSeenAt) / 1000))
    });
  }
  return { at: now, candidates, excluded };
}

/** Karar katmanına giden girdi: serbest metin yok, yalnızca kimlik + sayısal sinyaller (ad/PII yok). */
export function toDecisionInput(pool, exit, session, now, cfg) {
  return {
    schema: 'jev-flash.decision-input/v2',
    at: now,
    options: pool.candidates.map((c) => c.productId).concat(['NO_OFFER']),
    candidates: pool.candidates.map((c) => ({
      productId: c.productId,
      price: c.price,
      visitCount: c.visitCount,
      activeViewingSeconds: c.activeViewingSeconds,
      returnCount: c.returnCount,
      favorite: c.favorite,
      cartAdded: c.cartAdded,
      imageViews: c.imageViews,
      reviewViews: c.reviewViews,
      intentScore: c.intentScore,
      lastSeenSecondsAgo: c.lastSeenSecondsAgo
    })),
    exit: { probability: exit ? exit.probability : 0 },
    session: {
      ageSeconds: session ? Math.round((now - session.startedAt) / 1000) : 0,
      activeSeconds: session ? Math.round((session.activeMs || 0) / 1000) : 0,
      offersShown: session ? session.offersShown : 0
    },
    policy: { discountPct: cfg.offer.discountPct }
  };
}
