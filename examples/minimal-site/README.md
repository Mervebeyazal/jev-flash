# Örnek site — JEV Flash'ı sitenin kendi özelliği yapmak

36 ürünlü, çok sayfalı (ana sayfa, listeleme+filtre, detay, favoriler, sepet, ödeme, sipariş) örnek mağaza. Derleme/Node GEREKTİRMEZ: düz HTML + JS modülleri. Sitenin kendisi JEV Flash'ı hiç bilmez; tek bağlantı noktası `jev-flash:coupon-accepted` olayıdır (`js/app.js`).

## Çalıştırma
```
cd examples/minimal-site
python -m http.server 8080      # veya: npx serve .
```
Tarayıcıda http://localhost:8080 → "İzin ver" → bir ürüne (örn. Beyaz Deri Sneaker) 10-15 sn bak, favorile, başka ürüne bak, geri dön → fareyi sayfanın üstüne çıkar → teklif.

## Kendi sitene eklemek için 4 şey
1. `sdk/jev-flash.min.js` dosyasını sitene kopyala.
2. Her sayfaya tek satır (örnek: `urun.html` sonu):
   `<script src="sdk/jev-flash.min.js" defer data-consent="banner" data-discount="15" data-duration="120"></script>`
3. Ürün sayfasındaki ürün kutusuna `data-jev-product-id|name|price|image|url|category` ve (önerilir) `data-jev-page="product"` ekle (`js/pages.js` → `product()` içinde örneği var). Etkileşimler için düğmelere `data-jev-action="favorite|cart|image"`.
4. Ödeme sayfasına `data-jev-page="checkout"`, sipariş-tamam sayfasına `data-jev-page="order-complete"` ekle.
5. Kuponu al: `window.addEventListener('jev-flash:coupon-accepted', e => ...)` (örnek: `js/app.js`). **Kuponu gerçek sitede sunucuda doğrula.**

Satırı silersen site aynen çalışır. JEV (sunucu) motorunu kullanmak için `data-engine="jev" data-endpoint="/api/decide"` ekle ve `apps/trendyol-demo/api/decide.js` dosyasını kendi sunucuna taşı (anahtar yalnızca sunucuda).

## Süre ayarları
- `data-duration="120"`: teklif geri sayımı (saniye). 2 dakika.
- `data-profile="demo"`: sunum için KISA eşikler (≈8 sn inceleme, 1 ürün yeterli). Gerçek kullanımda bu özniteliği kaldırın; varsayılanlar (≥20 sn aktif inceleme, ≥2 ziyaret) uygulanır.

## Gerçek fotoğraf ekleme
`img/OKU-BENI.txt` ve `js/data/photos.js`: fotoğrafı `img/` klasörüne koyup ürün koduna bağlayın. Tanımsız ürünlerde çizim görsel kullanılır.

## Teklif sayısı (demo profili)
Demo profilinde ≈3 sn inceleme + favori yeterli; teklif hakkı ilgiye göre artar: oturum başına 1 hak + her 10 sn aktif gezinme için +1 + her 2 farklı ürün için +1 (en fazla 6), teklifler arası 10 sn bekleme. Panelde "Oturum teklif limiti" satırı `gösterilen/izin verilen` yazar. Her teklifte yine en yüksek ilgili TEK ürün seçilir; liderlik belirsizse bilerek teklif verilmez.
