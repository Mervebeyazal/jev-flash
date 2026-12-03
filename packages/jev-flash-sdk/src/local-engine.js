/**
 * Yerel karar motoru: deterministik. Aynı girdi -> her zaman aynı çıktı.
 * Eşitlik çözme kuralı aday havuzu sıralamasında (interest.rank) sabittir:
 * skor ↓, geri dönüş ↓, aktif süre ↓, son görülme ↓, ürün kimliği ↑.
 */
export function localDecide(pool, context, cfg) {
  const c = pool.candidates;
  const d = cfg.decision;
  if (!c.length) return out('NO_OFFER', null, 'NO_ELIGIBLE_CANDIDATES', 0);
  const top = c[0];
  const second = c[1];
  const dominance = second && top.intentScore > 0 ? Math.max(0, (top.intentScore - second.intentScore) / top.intentScore) : 1;
  const strength = Math.min(top.intentScore / d.scoreForFullConfidence, 1);
  const confidence = Math.round(strength * (0.5 + 0.5 * dominance) * 100) / 100;
  if (top.intentScore < d.minScore) return out('NO_OFFER', null, 'INSUFFICIENT_INTEREST', confidence);
  if (confidence < d.minConfidence) return out('NO_OFFER', null, 'NO_CLEAR_LEADER', confidence);
  const reason = top.returnCount >= 2 ? 'REPEATED_RETURN' : top.favorite ? 'FAVORITED' : 'HIGH_PURCHASE_INTENT';
  return out('SHOW_OFFER', top.productId, reason, confidence);
}

function out(decision, selectedProductId, reasonCode, confidence) {
  // confidence sözleşmenin parçası değil; hata ayıklama için _meta'da taşınır.
  const o = { decision, selectedProductId, reasonCode };
  Object.defineProperty(o, '_confidence', { value: confidence, enumerable: false });
  return o;
}
