export const clone = (o) => JSON.parse(JSON.stringify(o));
export const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const round2 = (x) => Math.round(x * 100) / 100;

/** "1.500,50 TL" | "1.275 TL" | "1500" | 1500 -> number | null */
export function parsePrice(input) {
  if (typeof input === 'number') return isFinite(input) && input > 0 ? input : null;
  if (typeof input !== 'string') return null;
  let s = input.replace(/[^\d.,]/g, '');
  if (!s) return null;
  if (s.indexOf(',') !== -1) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = parseFloat(s);
  return isFinite(n) && n > 0 ? n : null;
}

export function formatCountdown(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
}

export function formatTL(n) {
  if (typeof n !== 'number' || !isFinite(n)) return '—';
  const frac = Math.round(n * 100) % 100 !== 0;
  return n.toLocaleString('tr-TR', { minimumFractionDigits: frac ? 2 : 0, maximumFractionDigits: 2 }) + ' TL';
}

export function hostAllowed(url, security) {
  try {
    const u = new URL(url, security.origin || undefined);
    const host = u.hostname;
    if (security.origin) {
      try {
        if (new URL(security.origin).hostname === host) return true;
      } catch (e) {
        /* yoksay */
      }
    }
    return (security.allowedHosts || []).some((h) => host === h || host.endsWith('.' + h));
  } catch (e) {
    return false;
  }
}

const SAFE_IMG = /^(https:\/\/|data:image\/(png|jpeg|jpg|gif|webp|svg\+xml)[;,]|\/)/i;

/** Ürün anlık görüntüsünü doğrular/temizler. Geçersizse null. */
export function sanitizeProduct(raw, security) {
  if (!raw || typeof raw !== 'object') return null;
  const id = raw.id != null ? String(raw.id) : '';
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(id)) return null;
  const url = typeof raw.url === 'string' && hostAllowed(raw.url, security) ? raw.url : null;
  if (!url) return null;
  return {
    id,
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 200) : null,
    price: parsePrice(raw.price),
    image: typeof raw.image === 'string' && SAFE_IMG.test(raw.image) && raw.image.length < 200000 ? raw.image : null,
    url,
    campaignEligible: raw.campaignEligible === false ? false : true,
    category: typeof raw.category === 'string' ? raw.category.slice(0, 60) : null
  };
}
