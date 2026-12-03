# Mimari

```
Mağaza sayfası ── <script jev-flash.min.js> ──► init()
                                               │
 Behavior Tracker ─► Session Manager (durum) ─► Interest (skor) ─► Candidate Pool (≤5, PII yok)
 Exit Intent ────────────────────────────────────────────────┐            │
                                                              ▼            ▼
                         Offer Engine (sert korumalar) ─► Decision Engine ─► {local | jev (TypeSafe System One, sunucu üzerinden)}
                                                              │  doğrulama + zaman aşımı + fallback + gecikme ölçümü
                                                              ▼
                                   Offer UI (Shadow DOM) ─► kabul ─► olay `jev-flash:coupon-accepted` ─► mağaza cüzdanı
                                   Analytics (V1/V2 sayaçları) · Debug panel (Alt+Shift+J)
```
- **Tek motor:** demo sitede servis sayfa içinde (localStorage), eklentide background service worker'da (chrome.storage) çalışır. İkisi de `createService` + aynı mesaj sözleşmesidir; eklentide SDK derleme zamanında gömülür (uzaktan kod yok).
- **Tek yazıcı:** durum yazımları promise zinciri + `navigator.locks` ile sıralanır (çok sekmede çift sayım yok).
- **Karar sözleşmesi:** `decision-contract.js` hem SDK'da hem sunucu fonksiyonunda aynı dosyadır.
- **Kupon:** ürüne bağlı, süreli (mutlak `expiresAt`), tek kullanımlık; mağaza tarafı doğrulama `store.js` içindedir. Bu istemci tarafı bir DEMO'dur; gerçek ticarette sunucu doğrulaması gerekir.
- **Test modu:** eşikleri atlar, örnek davranış yükler, analitiğe yazmaz; karar eşikleri gevşetilmez.
