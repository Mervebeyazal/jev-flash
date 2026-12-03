# jev-flash

Framework'ten bağımsız, **çıkış anı kişisel kupon** SDK'sı (prototip). Ziyaretçinin gezinme davranışından (yalnızca bu tarayıcıda) bir **satın alma eğilimi skoru** hesaplar, çıkış niyetinde **sınırlı bir aday havuzundan** tek ürünü seçer (veya hiç teklif vermez) ve süreli, tek kullanımlık bir **DEMO kuponu** sunar.

> Dürüstlük notu: skor, doğrulanmış bir satın alma *olasılığı* değil; açıklanabilir bir *eğilim* skorudur. `engine:'jev'` TypeSafe AI System One (`jev-latest`) için sunucu uç noktasını çağırır; biçim resmi dokümana göre yazıldı, gerçek çağrı bu depoda test edilmedi. Hata/anahtarsızlıkta yerel motora düşer. Dönüşüm artışı iddiası yoktur.

## Tek satır
```html
<script src="/sdk/jev-flash.min.js" defer data-discount="15" data-duration="120" data-consent="banner"></script>
```
Satır silinirse mağaza aynen çalışır. Mağaza kupon için yalnızca `jev-flash:coupon-accepted` olayını dinler.

## npm
```js
import { init } from 'jev-flash';
const jev = init({ discountPercent: 15, offerDurationSeconds: 300, trigger: 'exit_intent', consent: 'banner', engine: 'local' });
window.addEventListener('jev-flash:coupon-accepted', (e) => saveCoupon(e.detail.coupon));
```
Seçenekler: `discountPercent`, `offerDurationSeconds`, `engine` (`local|remote|jev`), `endpoint` (remote için sunucu uç noktası), `inferenceTimeoutMs`, `consent` (`banner|granted|manual`), `preset` (`'trendyol'` veya özel), `productAdapter`, `theme`, `allowedHosts`, `debug`.

Ürün verisi: `data-jev-product-id|name|price|image|url|category|campaign-eligible` öznitelikleri, JSON-LD `Product` veya özel `productAdapter(doc,url)`.

## Karar katmanı
Model/motor serbest metin üretemez; yalnızca `{decision, selectedProductId, reasonCode}` döner ve `validateDecision` ile doğrulanır. Geçersiz çıktı/zaman aşımı/kesinti → yerel deterministik motor. Sert korumalar (ödeme/satın alma sonrası yok, bekleme süresi, oturum sınırı, kampanya uygunluğu) karardan **önce** uygulanır. API anahtarı yalnızca sunucuda (bkz. `apps/trendyol-demo/api/decide.js`).

## Gizlilik
Yalnızca ürün kimliği/ad/fiyat/görsel/URL ve sayısal sinyaller, izinle, bu tarayıcıda. Kişisel veri, ödeme, şifre toplanmaz.

Lisans: MIT
