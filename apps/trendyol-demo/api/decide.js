/**
 * Vercel serverless uç noktası: POST /api/decide  (karar sağlayıcı: JEV = TypeSafe AI System One)
 * - API anahtarı YALNIZCA burada (ortam değişkeni TYPESAFE_API_KEY); istemciye asla gönderilmez.
 * - Model serbest metin üretemez: seçim + olasılık döner, gerekçe kodunu sunucu türetir, çıktı decision-contract.js ile doğrulanır.
 * - Kısa zaman aşımı; hata/geçersiz çıktı => 5xx; SDK yerel motora düşer.
 * - Girdi sınırlı ve kişisel veri içermez (ürün kimliği + sayısal sinyaller).
 *
 * DÜRÜSTLÜK NOTU: Gerçek JEV API'sine karşı bu depoda ÇALIŞTIRILMADI; yalnızca sahte yanıtla test edildi.
 */
import { validateDecision } from './_lib/decision-contract.js';

const MAX_BODY = 8 * 1024;

export function allowedOrigin(origin, env = process.env) {
  const list = (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!list.length) return '*';
  return list.includes(origin) ? origin : null;
}

export function sanitizeInput(body) {
  if (!body || typeof body !== 'object' || body.schema !== 'jev-flash.decision-input/v2') return null;
  if (!Array.isArray(body.candidates) || body.candidates.length === 0 || body.candidates.length > 8) return null;
  const idRe = /^[A-Za-z0-9_-]{1,40}$/;
  const num = (v) => (typeof v === 'number' && isFinite(v) ? v : 0);
  const candidates = [];
  for (const c of body.candidates) {
    if (!c || !idRe.test(String(c.productId))) return null;
    candidates.push({
      productId: String(c.productId), price: num(c.price), visitCount: num(c.visitCount), activeViewingSeconds: num(c.activeViewingSeconds),
      returnCount: num(c.returnCount), favorite: !!c.favorite, cartAdded: !!c.cartAdded, imageViews: num(c.imageViews),
      reviewViews: num(c.reviewViews), intentScore: num(c.intentScore), lastSeenSecondsAgo: num(c.lastSeenSecondsAgo)
    });
  }
  return { candidates, exitProbability: num(body.exit && body.exit.probability) };
}

// ---------------- JEV (TypeSafe AI "System One", model jev-latest) ----------------
// Biçim resmi dokümana göre: POST {base}/v1/systemone, Authorization: Bearer, {model,state,questions}.
// Yanıt: answers.<soru>.choice/confidence ve answers.<soru>.noul (olasılık). Referans: https://docs.typesafe.ai/api
// DÜRÜSTLÜK: Gerçek çağrı bu depoda test EDİLMEDİ (anahtar/ağ yok); yalnızca sahte yanıtla test edildi.
const JEV_MIN_CONFIDENCE = 0.5;
const JEV_MIN_NOUL = 0.5;

export function buildJevRequest(input, env = process.env) {
  const ids = input.candidates.map((c) => c.productId);
  const criteria = {};
  for (const c of input.candidates) {
    criteria[c.productId] =
      `Ürün ${c.productId}: ilgi skoru ${c.intentScore}/100, ${c.visitCount} ziyaret, ${Math.round(c.activeViewingSeconds)} sn aktif inceleme, ` +
      `${c.returnCount} geri dönüş, favori: ${c.favorite ? 'evet' : 'hayır'}, sepette: ${c.cartAdded ? 'evet' : 'hayır'}`;
  }
  criteria.NO_OFFER = 'Hiçbir ürün belirgin biçimde diğerlerinden ayrışmıyor veya ilgi yetersiz; teklif verme.';
  return {
    model: env.JEV_MODEL || 'jev-latest',
    state: {
      task: 'Mağazadan çıkmak üzere olan ziyaretçiye, yalnızca en yüksek satın alma niyetli tek ürün için indirim teklif edilecek mi?',
      exitProbability: input.exitProbability,
      candidates: input.candidates
    },
    questions: {
      pick: { type: 'choice', instructions: 'Hangi ürün için teklif verilmeli? Emin değilsen NO_OFFER seç.', criteria },
      strong: {
        type: 'noul',
        instructions: 'En çok ilgilenilen ürün için satın alma niyeti açıkça güçlü mü (diğer adaylardan belirgin ayrışıyor mu)?',
        criteria: { true: 'Evet, belirgin lider ve güçlü niyet var.', false: 'Hayır, niyet zayıf veya dağınık.' }
      }
    },
    _ids: ids
  };
}

// Model yalnızca bir seçim ve olasılık döndürür; gerekçe kodunu BİZ (deterministik) türetiriz, serbest metin yok.
export function mapJevAnswers(answers, input) {
  const pick = answers && answers.pick;
  const strong = answers && answers.strong;
  if (!pick || pick.type !== 'choice' || typeof pick.choice !== 'string') return null;
  const ids = input.candidates.map((c) => c.productId);
  const reasonForNo = ids.length >= 2 ? 'NO_CLEAR_LEADER' : 'INSUFFICIENT_INTEREST';
  const no = { decision: 'NO_OFFER', selectedProductId: null, reasonCode: reasonForNo };
  if (pick.choice === 'NO_OFFER') return no;
  if (!ids.includes(pick.choice)) return null; // havuz dışı -> geçersiz
  const conf = typeof pick.confidence === 'number' ? pick.confidence : 0;
  const noul = strong && typeof strong.noul === 'number' ? strong.noul : 0;
  if (conf < JEV_MIN_CONFIDENCE || noul < JEV_MIN_NOUL) return { decision: 'NO_OFFER', selectedProductId: null, reasonCode: 'INSUFFICIENT_INTEREST' };
  const c = input.candidates.find((x) => x.productId === pick.choice);
  const reasonCode = c.favorite ? 'FAVORITED' : c.returnCount >= 2 ? 'REPEATED_RETURN' : 'HIGH_PURCHASE_INTENT';
  return { decision: 'SHOW_OFFER', selectedProductId: pick.choice, reasonCode };
}

export async function decideJev(input, { env = process.env, fetchImpl = fetch, timeoutMs = 2500 } = {}) {
  const key = env.TYPESAFE_API_KEY || env.JEV_API_KEY;
  if (!key) return { status: 503, body: { error: 'sunucu yapılandırılmamış' } };
  const base = (env.TYPESAFE_API_BASE || 'https://api.typesafe.ai').replace(/\/$/, '');
  const { _ids, ...req } = buildJevRequest(input, env);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetchImpl(base + '/v1/systemone', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key },
      signal: ctrl.signal,
      body: JSON.stringify(req)
    });
    if (!res.ok) return { status: 502, body: { error: 'sağlayıcı hatası ' + res.status } };
    let data;
    try { data = await res.json(); } catch (e) { return { status: 502, body: { error: 'yanıt JSON değil' } }; }
    const mapped = mapJevAnswers(data && data.answers, input);
    if (!mapped) return { status: 502, body: { error: 'model çıktısı geçersiz' } };
    const v = validateDecision(mapped, _ids);
    if (!v.ok) return { status: 502, body: { error: 'model çıktısı geçersiz', details: v.errors } };
    return { status: 200, body: v.value };
  } catch (e) {
    return { status: 504, body: { error: e.name === 'AbortError' ? 'zaman aşımı' : 'ağ hatası' } };
  } finally {
    clearTimeout(timer);
  }
}

export const decide = decideJev;

export default async function handler(req, res) {
  const origin = allowedOrigin(req.headers.origin);
  if (origin) { res.setHeader('access-control-allow-origin', origin); res.setHeader('vary', 'origin'); }
  res.setHeader('access-control-allow-methods', 'POST, OPTIONS');
  res.setHeader('access-control-allow-headers', 'content-type');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (!origin) return res.status(403).json({ error: 'origin izinli değil' });
  if (req.method !== 'POST') return res.status(405).json({ error: 'yalnızca POST' });
  const body = typeof req.body === 'string' ? (req.body.length > MAX_BODY ? null : safeParse(req.body)) : req.body;
  const input = sanitizeInput(body);
  if (!input) return res.status(400).json({ error: 'geçersiz girdi' });
  const out = await decide(input);
  return res.status(out.status).json(out.body);
}

function safeParse(s) { try { return JSON.parse(s); } catch (e) { return null; } }
