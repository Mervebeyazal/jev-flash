/**
 * Karar sözleşmesi + doğrulayıcı. Bağımlılıksız; sunucu tarafı (Vercel fonksiyonu) da aynı dosyayı kullanır.
 * Model serbest metin üretemez: yalnızca bu şemaya uyan, havuzdaki bir ürün kimliği veya NO_OFFER.
 */
export const DECISIONS = ['SHOW_OFFER', 'NO_OFFER'];
export const REASON_CODES = [
  'HIGH_PURCHASE_INTENT',
  'REPEATED_RETURN',
  'FAVORITED',
  'INSUFFICIENT_INTEREST',
  'NO_CLEAR_LEADER',
  'NO_ELIGIBLE_CANDIDATES'
];

export const DECISION_JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['decision', 'selectedProductId', 'reasonCode'],
  properties: {
    decision: { enum: DECISIONS },
    selectedProductId: { type: ['string', 'null'] },
    reasonCode: { enum: REASON_CODES }
  }
};

/**
 * @param output   modelin/motorun ham çıktısı
 * @param poolIds  izin verilen ürün kimlikleri (aday havuzu)
 * @returns {{ok:boolean, errors:string[], value:object|null}}
 */
export function validateDecision(output, poolIds) {
  const errors = [];
  if (!output || typeof output !== 'object' || Array.isArray(output)) return { ok: false, errors: ['çıktı nesne değil'], value: null };
  const keys = Object.keys(output).sort().join(',');
  if (keys !== 'decision,reasonCode,selectedProductId') errors.push('beklenmeyen/eksik alan: ' + keys);
  if (DECISIONS.indexOf(output.decision) === -1) errors.push('geçersiz decision');
  if (REASON_CODES.indexOf(output.reasonCode) === -1) errors.push('geçersiz reasonCode');
  if (output.decision === 'SHOW_OFFER') {
    if (typeof output.selectedProductId !== 'string') errors.push('SHOW_OFFER için selectedProductId gerekli');
    else if ((poolIds || []).indexOf(output.selectedProductId) === -1) errors.push('selectedProductId havuzda yok: ' + output.selectedProductId);
  } else if (output.decision === 'NO_OFFER') {
    if (output.selectedProductId !== null) errors.push('NO_OFFER için selectedProductId null olmalı');
  }
  if (errors.length) return { ok: false, errors, value: null };
  return {
    ok: true,
    errors: [],
    value: { decision: output.decision, selectedProductId: output.selectedProductId, reasonCode: output.reasonCode }
  };
}
