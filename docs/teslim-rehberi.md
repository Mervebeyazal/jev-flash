# Teslim rehberi (Google Classroom)

## 1) GitHub (açık depo)
1. github.com → New repository → ad: `jev-flash` → **Public** → Create (README/.gitignore EKLEME).
2. Proje klasöründe (içinde `package.json` olan) terminalde:
```powershell
git init
git add .
git commit -m "JEV Flash V2: SDK, demo magaza, Chrome eklentisi"
git branch -M main
git remote add origin https://github.com/KULLANICI_ADIN/jev-flash.git
git push -u origin main
```
3. `.env` dosyası `.gitignore`'da; anahtarın GitHub'a GİTMEZ. Kontrol: depoda `.env` görünmemeli.
4. `packages/jev-flash-sdk/package.json` içindeki `KULLANICI_ADI` yerine kullanıcı adını yaz.

## 2) Vercel (canlı bağlantı)
1. vercel.com → GitHub ile giriş → Add New → Project → `jev-flash` deposunu seç.
2. **Root Directory:** `apps/trendyol-demo` (Edit ile seç). Framework: Other. Build/Install komutları `vercel.json`'dan gelir.
3. Environment Variables: `TYPESAFE_API_KEY` = JEV anahtarın (yalnızca burada!). Deploy.
4. Çıkan `https://....vercel.app` adresini aç: ürüne bak, favorile, fareyi yukarı çıkar, teklifi gör. `Alt+Shift+J` panelinde `motor: jev-system-one` yazıyorsa JEV çalışıyor; `local` yazıyorsa nedeni panelde yazar.

## 3) Demo videosu (30–60 sn)
`docs/demo-script.md` adımlarıyla ekran kaydı (Windows: Win+Alt+R veya Xbox Game Bar). Video yerine 4–5 ekran görüntüsü de olur: ürün gezinme, karar paneli, teklif, sepette indirimli fiyat, sipariş.

## 4) "Deneyime Katkısı Ne?"
README'deki bölüm + `docs/experience-engineering.md`. **Kendi cümlelerinle düzenle, YZ kullanım beyanını ve kendi katkını doldur.**

## 5) Classroom'a yükle
- Vercel URL'si
- GitHub deposu linki
- Demo videosu / ekran görüntüleri
- (İsteğe bağlı) Chrome eklentisi: GitHub → Releases → `jev-flash-extension.zip` yükle
