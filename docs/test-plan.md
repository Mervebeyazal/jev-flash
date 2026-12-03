# Test planı ve gerçek sonuçlar

| Katman | Araç | Kapsam | Komut |
|---|---|---|---|
| Birim/entegrasyon | Vitest (+jsdom) | skor, havuz, karar sözleşmesi, yerel motor determinizmi (1000 koşu), fallback, kupon, analitik, test-modu izolasyonu, `/api/decide` (SAHTE fetch), IIFE gömme | `npm test` |
| E2E (mağaza) | Playwright-core + sistem Chrome | 12 adımlı akış + SDK'sız çalışma | `npm run build && npm run test:e2e` |
| E2E (eklenti) | Playwright-core, `--load-extension` | popup↔SW mesajı, içerik betiği, aynı motor, teklif | `npm run test:e2e:ext` |
| Gecikme | `scripts/bench.mjs` | karar hattı p50/p95 (yerel motor) | `npm run bench` |

Bu ortamda koşan sonuçlar: `npm test` 69/69, mağaza e2e 16/16, eklenti e2e 6/6, bench medyan ≈0.13 ms / p95 ≈0.25 ms (bellek içi, yerel motor).

**Yapılmayanlar (dürüstlük):** canlı Trendyol seçicileri doğrulanmadı (eklenti testi yerel demo ile); JEV (TypeSafe System One) gerçek API'ye karşı denenmedi, yalnızca sahte yanıtla test edildi; gerçek kullanıcı/dönüşüm verisi yok; "çıkış niyeti" e2e'de belge `mouseout` olayıyla simüle edilir.
