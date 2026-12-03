import { describe, it, expect } from 'vitest';
import { decide, sanitizeInput, allowedOrigin, buildJevRequest, mapJevAnswers } from '../api/decide.js';

describe('/api/decide yardımcıları', () => {
  it('girdi doğrulama: şema/kimlik/boyut', () => {
    expect(sanitizeInput(null)).toBeNull();
    expect(sanitizeInput({ schema: 'x', candidates: [] })).toBeNull();
    expect(sanitizeInput({ schema: 'jev-flash.decision-input/v2', candidates: [{ productId: '<script>' }] })).toBeNull();
  });
  it('CORS: izin listesi', () => {
    expect(allowedOrigin('https://a.com', { ALLOWED_ORIGINS: 'https://a.com' })).toBe('https://a.com');
    expect(allowedOrigin('https://evil.com', { ALLOWED_ORIGINS: 'https://a.com' })).toBeNull();
  });
});

describe('JEV (TypeSafe System One) sağlayıcısı — SAHTE yanıtla; gerçek çağrı yapılmaz', () => {
  const inp = sanitizeInput({
    schema: 'jev-flash.decision-input/v2',
    candidates: [
      { productId: 'P001', price: 1500, intentScore: 62, visitCount: 2, returnCount: 1, favorite: true },
      { productId: 'P002', price: 1200, intentScore: 20, visitCount: 1 }
    ],
    exit: { probability: 0.8 }
  });
  const jenv = { TYPESAFE_API_KEY: 'jev-test-key' };
  const reply = (pick, strong) => async () => ({ ok: true, status: 200, json: async () => ({ model: 'jev-latest', answers: { pick, strong } }) });

  it('istek resmi biçimde: model, state, choice + noul soruları; NO_OFFER seçeneği var', () => {
    const r = buildJevRequest(inp);
    expect(r.model).toBe('jev-latest');
    expect(r.questions.pick.type).toBe('choice');
    expect(Object.keys(r.questions.pick.criteria)).toEqual(['P001', 'P002', 'NO_OFFER']);
    expect(r.questions.strong.type).toBe('noul');
    expect(JSON.stringify(r.state)).not.toMatch(/name|email|adres/i);
  });
  it('güçlü seçim -> SHOW_OFFER; gerekçe kodu deterministik (favori)', async () => {
    const r = await decide(inp, { env: jenv, fetchImpl: reply({ type: 'choice', choice: 'P001', confidence: 0.8 }, { type: 'noul', noul: 0.9 }) });
    expect(r).toEqual({ status: 200, body: { decision: 'SHOW_OFFER', selectedProductId: 'P001', reasonCode: 'FAVORITED' } });
  });
  it('düşük güven veya zayıf noul -> NO_OFFER (INSUFFICIENT_INTEREST)', async () => {
    let r = await decide(inp, { env: jenv, fetchImpl: reply({ type: 'choice', choice: 'P001', confidence: 0.3 }, { type: 'noul', noul: 0.9 }) });
    expect(r.body).toMatchObject({ decision: 'NO_OFFER', reasonCode: 'INSUFFICIENT_INTEREST' });
    r = await decide(inp, { env: jenv, fetchImpl: reply({ type: 'choice', choice: 'P001', confidence: 0.9 }, { type: 'noul', noul: 0.2 }) });
    expect(r.body.decision).toBe('NO_OFFER');
  });
  it('NO_OFFER seçimi -> NO_CLEAR_LEADER (≥2 aday)', async () => {
    const r = await decide(inp, { env: jenv, fetchImpl: reply({ type: 'choice', choice: 'NO_OFFER', confidence: 0.9 }, { type: 'noul', noul: 0.1 }) });
    expect(r.body).toEqual({ decision: 'NO_OFFER', selectedProductId: null, reasonCode: 'NO_CLEAR_LEADER' });
  });
  it('havuz dışı seçim / eksik yanıt reddedilir (502)', async () => {
    expect((await decide(inp, { env: jenv, fetchImpl: reply({ type: 'choice', choice: 'P999', confidence: 1 }, { noul: 1 }) })).status).toBe(502);
    expect(mapJevAnswers({}, inp)).toBeNull();
  });
  it('doğru URL ve Bearer başlığı; anahtar gövdeye sızmaz; hata/anahtarsız/zaman aşımı', async () => {
    let url, opts;
    const spy = async (u, o) => { url = u; opts = o; return { ok: true, status: 200, json: async () => ({ answers: { pick: { type: 'choice', choice: 'NO_OFFER', confidence: 1 }, strong: { noul: 0 } } }) }; };
    await decide(inp, { env: jenv, fetchImpl: spy });
    expect(url).toBe('https://api.typesafe.ai/v1/systemone');
    expect(opts.headers.authorization).toBe('Bearer jev-test-key');
    expect(opts.body).not.toContain('jev-test-key');
    expect((await decide(inp, { env: {}, fetchImpl: spy })).status).toBe(503);
    expect((await decide(inp, { env: jenv, fetchImpl: async () => ({ ok: false, status: 401 }) })).status).toBe(502);
    const slow = (u, o) => new Promise((_, rej) => o.signal.addEventListener('abort', () => rej(Object.assign(new Error('x'), { name: 'AbortError' }))));
    expect((await decide(inp, { env: jenv, fetchImpl: slow, timeoutMs: 20 })).status).toBe(504);
  });
});
