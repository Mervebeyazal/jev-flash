# JEV Flash · Trendyol Esnaf Modu (MVP V2)

**Canlı demo:** https://jev-flash-trendyol-demo.vercel.app/ · **Depo:** https://github.com/Mervebeyazal/jev-flash

Eğitim amaçlı, **Trendyol'dan bağımsız** prototip. Üç parça:

| Parça | Yol | Ne |
|---|---|---|
| SDK (`jev-flash`) | `packages/jev-flash-sdk` | davranış → skor → aday havuzu → karar → süreli kupon; ESM + tek satır tarayıcı paketi |
| Demo mağaza | `apps/trendyol-demo` | 36 ürünlü Trendyol benzeri mağaza (liste/filtre/detay/sepet/kupon/ödeme/sipariş, hepsi DEMO) + `/api/decide` |
| Chrome eklentisi | `apps/chrome-extension` | **aynı** SDK'yı gömer; Trendyol'da çalışır (MV3, uzak kod yok) |

> Markalar/ürünler kurgusaldır; ödeme alınmaz. **JEV** = TypeSafe AI "System One" (model `jev-latest`). Entegrasyon resmi dokümana (docs.typesafe.ai/api) göre yazıldı, otomatik testlerde sahte yanıtla denendi; canlı sitede gerçek anahtarla çalıştığını, debug panelinde `motor: jev-system-one` görerek elle doğruladım. Anahtar yoksa/hata olursa yerel motora düşer. Dönüşüm artışı iddiası yoktur.

## Hızlı başlangıç
```bash
npm install
npm run build          # SDK + demo + eklenti
npm test               # Vitest
npm run test:e2e       # Playwright (Chrome gerekir)
npm run dev -w apps/trendyol-demo   # http://localhost:5173
```
Demo'da çıkış simülasyonu: `Alt+Shift+J` → Test modu → Örnek davranış → Çıkışı simüle et.
Eklenti: `apps/chrome-extension/dist` klasörünü `chrome://extensions` → Geliştirici modu → Paketlenmemiş öğe yükle ile seçin; popup'tan izni verin. **Canlı Trendyol seçicileri doğrulanmadı** (en iyi çaba).

## JEV anahtarı
`apps/trendyol-demo/.env` içine `TYPESAFE_API_KEY=...` yazın (anahtar yalnızca sunucuda; Vercel'de ortam değişkeni olarak). Demo sayfası `data-engine="jev" data-endpoint="/api/decide"` ile çağırır; panelde `motor: jev-system-one` ve gecikme görünür, hata olursa nedeniyle birlikte `local`e düştüğü görünür.

## Karar katmanı kuralları
Serbest metin yok; yalnızca havuzdaki ürün veya `NO_OFFER`; şema doğrulama; zaman aşımı/geçersiz çıktı/kesintide yerel motor; gerçek gecikme ölçümü; API anahtarı yalnızca sunucuda; ödeme ve satın alma sonrası teklif yok.

## Deneyime Katkısı Ne?
Tam metin: [docs/experience-engineering.md](docs/experience-engineering.md)

- **Sorun:** Kullanıcı bir ürüne uzun bakıp kararsız çıkıyor; mağazanın bu anı yakalama aracı yok.
- **Çözüm:** Davranıştan açıklanabilir bir ilgi skoru çıkarılır; kullanıcı siteden ayrılmak üzereyken yalnızca en çok ilgi gösterdiği **tek ürüne** süreli (demoda 2 dk), tek kullanımlık kupon sunulur. İlgi yetersiz veya dağınıksa teklif **verilmez**. Özellik tarayıcı eklentisi değil, sitenin kendi JavaScript'ine tek satırla eklenen bir SDK'dır.
- **Sınırlar ve güven:** İzin tabanlı, veri yalnızca tarayıcıda, ödeme/satın alma sonrası teklif yok, model serbest metin üretmez (yalnızca havuzdaki ürün veya teklif yok), "DEMO" etiketi, tek tıkla kapatma ve sıfırlama.
- **Ölçüm:** V1 (kapalı) / V2 (açık) sayaçları ve debug paneli; küçük örneklemle nedensel etki **iddia edilmez**, dönüşüm artışı ölçülmemiştir.
- **Yapay zekâ kullanımı ve kendi katkım:** Kodun büyük bölümü Claude (Anthropic) ile üretildi; ayrıntılı beyan ve benim katkılarım [docs/experience-engineering.md](docs/experience-engineering.md) içinde.

## Dağıtım (yayınlanmış DEĞİLDİR)
- **Vercel:** `apps/trendyol-demo` kök dizini; `TYPESAFE_API_KEY` ortam değişkeni (JEV anahtarı). Build: `npm run build`.
- **npm:** `cd packages/jev-flash-sdk && npm run build && npm pack --dry-run`; kullanıcı adı `package.json` içinde ayarlıdır, ad uygunluğunu `npm view jev-flash` ile yayın anında kontrol edin.
- **GitHub Releases:** `npm run zip:extension` çıktısını (`dist/jev-flash-extension.zip`) yükleyin.

Dokümanlar: [mimari](docs/architecture.md) · [entegrasyon](docs/integration-guide.md) · [test planı](docs/test-plan.md) · [demo senaryosu](docs/demo-script.md)
