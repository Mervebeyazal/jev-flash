/**
 * Trendyol önayarı (Chrome Extension için). Platforma özgü, "en iyi çaba" okuyucudur:
 * Trendyol arayüzü değişebilir; seçiciler canlı sitede elle doğrulanmalıdır (docs/integration-guide.md).
 * Kişisel veri (hesap, adres, ödeme, mesaj) ASLA okunmaz.
 */
import { parsePrice } from '../utils.js';

const NAME_SELECTORS = ['h1.pr-new-br', 'h1[data-testid="product-title"]', '.product-title h1', 'h1'];
const PRICE_SELECTORS = ['.prc-dsc', '.product-price-container .prc-dsc', '[data-testid="price-current-price"]', '.price-view-original', '.prc-slg'];

export const TRENDYOL_ALLOWED_HOSTS = ['trendyol.com'];

export function extractProductId(url) {
  if (typeof url !== 'string') return null;
  let path = url;
  try {
    path = new URL(url).pathname;
  } catch (e) {
    /* göreli */
  }
  const m = /-p-(\d{3,20})(?:\/|$|\?)/.exec(path + '/');
  return m ? m[1] : null;
}

function firstText(doc, sels) {
  for (const s of sels) {
    let el = null;
    try {
      el = doc.querySelector(s);
    } catch (e) {
      /* geçersiz seçici */
    }
    const t = el && el.textContent && el.textContent.trim();
    if (t) return t;
  }
  return null;
}
function meta(doc, sel) {
  let el = null;
  try {
    el = doc.querySelector(sel);
  } catch (e) {
    /* yoksay */
  }
  const v = el && el.getAttribute && el.getAttribute('content');
  return v && v.trim() ? v.trim() : null;
}
function ldProduct(doc) {
  let nodes = [];
  try {
    nodes = Array.prototype.slice.call(doc.querySelectorAll('script[type="application/ld+json"]'));
  } catch (e) {
    return null;
  }
  const walk = (n, out) => {
    if (Array.isArray(n)) n.forEach((x) => walk(x, out));
    else if (n && typeof n === 'object') {
      out.push(n);
      if (n['@graph']) walk(n['@graph'], out);
    }
  };
  for (const n of nodes) {
    try {
      const flat = [];
      walk(JSON.parse(n.textContent), flat);
      const p = flat.find((x) => x['@type'] === 'Product' || (Array.isArray(x['@type']) && x['@type'].indexOf('Product') !== -1));
      if (p) return p;
    } catch (e) {
      /* sıradaki */
    }
  }
  return null;
}

export function readProduct(doc, url) {
  const id = extractProductId(url);
  if (!id) return null;
  let name = null, price = null, image = null, source = 'none';
  const ld = ldProduct(doc);
  if (ld) {
    name = typeof ld.name === 'string' ? ld.name : null;
    image = Array.isArray(ld.image) ? ld.image[0] : typeof ld.image === 'string' ? ld.image : null;
    const off = Array.isArray(ld.offers) ? ld.offers[0] : ld.offers;
    if (off) price = parsePrice(off.price != null ? off.price : off.lowPrice);
    source = 'json-ld';
  }
  if (!name) {
    name = meta(doc, 'meta[property="og:title"]') || firstText(doc, NAME_SELECTORS);
    if (name && source === 'none') source = 'dom';
  }
  if (!image) image = meta(doc, 'meta[property="og:image"]');
  if (!price) {
    price = parsePrice(meta(doc, 'meta[property="product:price:amount"]')) || parsePrice(firstText(doc, PRICE_SELECTORS));
    if (price && source === 'none') source = 'dom';
  }
  return { id, name, price, image, url, campaignEligible: true, category: null, complete: !!(name && price), source };
}

export function classifyClick(el) {
  const text = ((el.getAttribute('class') || '') + ' ' + (el.id || '') + ' ' + (el.getAttribute('aria-label') || '') + ' ' + (el.textContent || '').slice(0, 40)).toLowerCase();
  if (/sepete ekle|add-to-basket|add-to-cart|basket-add/.test(text)) return 'cart';
  if (/favori|favorite|fav-/.test(text)) return 'favorite';
  if (/yorum|değerlendirme|review|rating/.test(text)) return 'reviews';
  if (/gallery|slick|thumb|zoom|carousel/.test(text)) return 'image';
  return null;
}

export function pageType(doc, url) {
  let path = '';
  try {
    path = new URL(url).pathname;
  } catch (e) {
    /* yoksay */
  }
  if (/^\/(odeme|checkout|siparis)/i.test(path)) return 'checkout';
  return extractProductId(url) ? 'product' : null; // emin değilse genel algılayıcıya (data-jev-*, JSON-LD) bırak
}

export const trendyolPreset = { name: 'trendyol', read: readProduct, classifyClick, pageType };
