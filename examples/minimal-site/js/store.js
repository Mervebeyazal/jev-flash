/**
 * Demo mağaza durumu (sepet, favoriler, kupon cüzdanı, siparişler). Tamamen yerel (localStorage).
 * NOT: Bu mağazada JEV Flash iş mantığı YOKTUR. Yalnızca SDK'nın yayınladığı genel bir olayı
 * ("jev-flash:coupon-accepted") dinleyip kuponu kendi cüzdanına koyar. SDK yoksa bu dinleyici hiç tetiklenmez.
 */
import { byId } from './data/products.js';

const KEY = 'ornek-site:v1';
const listeners = new Set();
const blank = () => ({ cart: [], favorites: [], compare: [], wallet: [], usedCoupons: [], appliedCoupon: null, orders: [], recent: [] });

function load() {
  try {
    return Object.assign(blank(), JSON.parse(localStorage.getItem(KEY) || '{}'));
  } catch (e) {
    return blank();
  }
}
let state = load();
const save = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) {
    /* yoksay */
  }
  listeners.forEach((fn) => fn());
};

export const subscribe = (fn) => (listeners.add(fn), () => listeners.delete(fn));
export const get = () => state;
export const reset = () => {
  state = blank();
  save();
};

// ---- Kupon doğrulama (DEMO; ürün kimliği, son kullanım, tek kullanım). Gerçek ticari güvenlik değildir. ----
export function validateCoupon(coupon, cart, now = Date.now(), used = state.usedCoupons) {
  if (!coupon) return { ok: false, reason: 'Kupon bulunamadı.' };
  if (used.indexOf(coupon.code) !== -1) return { ok: false, reason: 'Bu kupon daha önce kullanıldı.' };
  if (now >= coupon.expiresAt) return { ok: false, reason: 'Kuponun süresi doldu.' };
  if (!cart.some((l) => l.id === coupon.productId)) return { ok: false, reason: 'Kupon yalnızca ilgili ürün sepette iken geçerli.' };
  return { ok: true };
}
export const findCoupon = (code) => state.wallet.find((c) => c.code.toUpperCase() === String(code || '').trim().toUpperCase()) || null;
export const couponFor = (productId, now = Date.now()) => state.wallet.find((c) => c.productId === productId && now < c.expiresAt && state.usedCoupons.indexOf(c.code) === -1) || null;

export function addCoupon(c) {
  if (!c || !c.code || state.wallet.some((x) => x.code === c.code)) return;
  state.wallet.push(c);
  save();
}

export function applyCoupon(code) {
  const c = findCoupon(code);
  const v = validateCoupon(c, state.cart);
  if (!v.ok) return v;
  state.appliedCoupon = c.code;
  save();
  return { ok: true, coupon: c };
}
export function removeCoupon() {
  state.appliedCoupon = null;
  save();
}

// ---- Sepet ----
export function addToCart(id, size, withCoupon) {
  const line = state.cart.find((l) => l.id === id && l.size === (size || null));
  if (line) line.qty++;
  else state.cart.push({ id, qty: 1, size: size || null });
  if (withCoupon) {
    const c = couponFor(id);
    if (c) state.appliedCoupon = c.code;
  }
  save();
}
export function setQty(idx, qty) {
  if (!state.cart[idx]) return;
  if (qty <= 0) state.cart.splice(idx, 1);
  else state.cart[idx].qty = Math.min(qty, 10);
  save();
}
export const removeLine = (idx) => setQty(idx, 0);

export function totals(now = Date.now()) {
  const lines = state.cart.map((l) => ({ ...l, product: byId(l.id) })).filter((l) => l.product);
  const subtotal = lines.reduce((s, l) => s + l.product.price * l.qty, 0);
  let discount = 0;
  let applied = null;
  let couponNote = null;
  if (state.appliedCoupon) {
    const c = findCoupon(state.appliedCoupon);
    const v = validateCoupon(c, state.cart, now);
    if (v.ok) {
      const line = lines.find((l) => l.id === c.productId);
      discount = Math.round(((line.product.price * c.discountPct) / 100) * 100) / 100; // yalnızca 1 adet
      applied = c;
    } else couponNote = v.reason;
  }
  const afterDiscount = subtotal - discount;
  const shipping = afterDiscount === 0 || afterDiscount >= 500 ? 0 : 39.9;
  return { lines, subtotal, discount, applied, couponNote, shipping, total: Math.round((afterDiscount + shipping) * 100) / 100 };
}

export function placeOrder() {
  const t = totals();
  if (!t.lines.length) return null;
  const id = 'D' + Date.now().toString(36).toUpperCase();
  const order = { id, total: t.total, couponCode: t.applied ? t.applied.code : null, lines: t.lines.map((l) => ({ id: l.id, qty: l.qty, price: l.product.price })), at: Date.now() };
  if (t.applied) state.usedCoupons.push(t.applied.code); // tek kullanımlık
  state.orders.unshift(order);
  state.cart = [];
  state.appliedCoupon = null;
  save();
  return order;
}

export function toggleFavorite(id) {
  const i = state.favorites.indexOf(id);
  if (i === -1) state.favorites.push(id);
  else state.favorites.splice(i, 1);
  save();
  return i === -1;
}
export function toggleCompare(id) {
  const i = state.compare.indexOf(id);
  if (i === -1) state.compare = state.compare.concat(id).slice(-3);
  else state.compare.splice(i, 1);
  save();
}
export function pushRecent(id) {
  state.recent = [id].concat(state.recent.filter((x) => x !== id)).slice(0, 8);
  save();
}
export const cartCount = () => state.cart.reduce((s, l) => s + l.qty, 0);
