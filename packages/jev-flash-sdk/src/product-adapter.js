/**
 * Product Adapter – sitedeki ürün verisini standart modele çevirir.
 * Sıra: özel adapter (options.productAdapter) → önayar (trendyol) → data-attribute → JSON-LD.
 *
 * data-attribute sözleşmesi (ürün DETAY sayfası kökünde):
 *   data-jev-page="product"  data-jev-product-id  data-jev-product-name  data-jev-product-price
 *   data-jev-product-image   data-jev-product-url (yoksa mevcut URL)  data-jev-campaign-eligible="true|false"
 * Diğer sayfalar: data-jev-page="checkout" | "order-complete" (+ data-jev-order-id, -order-total, -coupon-code)
 * Etkileşimler:   data-jev-action="favorite|cart|image|compare"   ·  bölüm: data-jev-section="reviews"
 */
import { parsePrice } from './utils.js';

function attr(el, name) {
  const v = el && el.getAttribute && el.getAttribute(name);
  return v == null || v === '' ? null : v;
}
const abs = (u, base) => {
  try {
    return u ? new URL(u, base).href : null;
  } catch (e) {
    return null;
  }
};

export function dataAttributeAdapter(doc, url) {
  let root = doc.querySelector('[data-jev-page="product"][data-jev-product-id]') || doc.querySelector('[data-jev-product-id][data-jev-context="detail"]');
  if (!root) {
    // Kolaylık: sayfada TEK bir data-jev-product-id öğesi varsa (liste/kart sayfası değilse) detay sayfası kabul et.
    const all = doc.querySelectorAll('[data-jev-product-id]');
    if (all.length === 1 && all[0].getAttribute('data-jev-context') !== 'list') root = all[0];
  }
  if (!root) return null;
  const price = parsePrice(attr(root, 'data-jev-product-price'));
  const info = {
    id: attr(root, 'data-jev-product-id'),
    name: attr(root, 'data-jev-product-name'),
    price,
    image: abs(attr(root, 'data-jev-product-image'), url) && attr(root, 'data-jev-product-image'),
    url: abs(attr(root, 'data-jev-product-url'), url) || url,
    campaignEligible: attr(root, 'data-jev-campaign-eligible') === 'false' ? false : true,
    category: attr(root, 'data-jev-product-category')
  };
  // Göreli görsel yolunu mutlaklaştır (data: ve https: aynen kalır)
  if (info.image && !/^(https:|data:)/i.test(info.image)) info.image = abs(info.image, url);
  info.complete = !!(info.id && info.name && info.price);
  info.source = 'data-attributes';
  return info;
}

function flattenLd(node, out) {
  if (!node) return;
  if (Array.isArray(node)) return node.forEach((n) => flattenLd(n, out));
  if (typeof node !== 'object') return;
  out.push(node);
  if (node['@graph']) flattenLd(node['@graph'], out);
}

export function jsonLdAdapter(doc, url) {
  let nodes = [];
  try {
    nodes = Array.prototype.slice.call(doc.querySelectorAll('script[type="application/ld+json"]'));
  } catch (e) {
    return null;
  }
  for (const n of nodes) {
    try {
      const flat = [];
      flattenLd(JSON.parse(n.textContent), flat);
      const p = flat.find((x) => x['@type'] === 'Product' || (Array.isArray(x['@type']) && x['@type'].indexOf('Product') !== -1));
      if (!p) continue;
      const off = Array.isArray(p.offers) ? p.offers[0] : p.offers;
      const image = Array.isArray(p.image) ? p.image[0] : typeof p.image === 'string' ? p.image : null;
      const id = p.sku || p.productID || p.mpn || null;
      const info = {
        id: id != null ? String(id) : null, name: typeof p.name === 'string' ? p.name : null,
        price: off ? parsePrice(off.price != null ? off.price : off.lowPrice) : null,
        image, url, campaignEligible: true, category: typeof p.category === 'string' ? p.category : null, source: 'json-ld'
      };
      info.complete = !!(info.id && info.name && info.price);
      return info;
    } catch (e) {
      /* bozuk JSON-LD: sıradakine geç */
    }
  }
  return null;
}

/** Sayfa türü: 'product' | 'checkout' | 'order-complete' | 'other' */
export function detectPageType(doc, url, productInfo) {
  const el = doc.querySelector('[data-jev-page]');
  const t = el && el.getAttribute('data-jev-page');
  if (t === 'checkout' || t === 'order-complete' || t === 'product') return t === 'product' && !productInfo ? 'other' : t;
  return productInfo ? 'product' : 'other';
}

export function readOrderInfo(doc) {
  const el = doc.querySelector('[data-jev-page="order-complete"]');
  if (!el) return null;
  const id = attr(el, 'data-jev-order-id');
  if (!id) return null;
  return { orderId: id, total: Number(attr(el, 'data-jev-order-total')) || null, couponCode: attr(el, 'data-jev-coupon-code') };
}

/**
 * @param {object} options { productAdapter?: (doc,url)=>info|null, preset?: {read(doc,url), classifyClick?(el)} }
 */
export function createProductAdapter(options = {}) {
  const custom = options.productAdapter;
  const preset = options.preset;
  function read(doc, url) {
    let info = null;
    try {
      if (typeof custom === 'function') info = custom(doc, url);
      if (!info && preset && preset.read) info = preset.read(doc, url);
      if (!info) info = dataAttributeAdapter(doc, url);
      if (!info) info = jsonLdAdapter(doc, url);
    } catch (e) {
      info = null;
    }
    return info;
  }
  return {
    read,
    pageType(doc, url) {
      if (preset && preset.pageType) {
        const t = preset.pageType(doc, url);
        if (t) return t;
      }
      return detectPageType(doc, url, read(doc, url));
    },
    signature(doc, url) {
      // Sayfa değişimi imzası: URL + (varsa) ürün kimliği
      const i = read(doc, url);
      return url + '|' + (i && i.id ? i.id : '');
    },
    classifyClick: preset && preset.classifyClick ? preset.classifyClick : null
  };
}
