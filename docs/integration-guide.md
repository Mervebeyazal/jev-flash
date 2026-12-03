# Entegrasyon rehberi

1. **Tek satır:** `<script src="/sdk/jev-flash.min.js" defer data-discount="15" data-duration="120"></script>` (SDK'yı `packages/jev-flash-sdk/dist/jev-flash.min.js` olarak kendi sitenizden servis edin).
2. **Ürün sayfası verisi:** ürün öğesine `data-jev-product-id`, `-name`, `-price`, `-image`, `-url`, `-category`, `-campaign-eligible` ekleyin (veya JSON-LD Product / özel `productAdapter`). Ödeme sayfasına `data-jev-page="checkout"`, sipariş sonrasına `data-jev-page="order-complete"` (+ `data-jev-order-id`).
3. **Kuponu karşılayın:** `window.addEventListener('jev-flash:coupon-accepted', e => ...)`; `e.detail.coupon = {code, productId, discountPct, expiresAt, singleUse}`. Sepette ürün kimliği, son kullanım ve tek kullanımı **kendi sunucunuzda** doğrulayın.
4. **npm:** `import { init } from 'jev-flash'` (bkz. SDK README).
5. **Uzak karar (isteğe bağlı):** `engine:'jev', endpoint:'/api/decide'`. Vercel'de `TYPESAFE_API_KEY` ortam değişkenini tanımlayın; anahtar asla istemciye gitmez. Hata/zaman aşımında SDK yerel motora düşer.
6. **Olaylar:** `jev-flash:ready|offer-shown|offer-accepted|coupon-accepted|offer-declined|offer-closed|offer-expired`.
7. **Debug:** `Alt+Shift+J` veya `?jev-debug=1`.
