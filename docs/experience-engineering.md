# Deneyim Mühendisliği — "Deneyime Katkısı Ne?"

> Dönüşüm artışı iddiası yoktur; ölçümler yerel demo verisidir.

**1. Hangi kullanıcı sorununu çözüyor?**
Bir ürüne uzun süre bakıp karar veremeyen ziyaretçi, mağazaya hiçbir iz bırakmadan çıkıyor. Esnafın bu kararsız anı fark etmesi ve doğru ürüne doğru zamanda küçük bir teşvik sunması için basit bir aracı yok. Genel, herkese gösterilen pop-up'lar ise ilgisiz ve rahatsız edici kalıyor.

**2. Deneyimi nasıl kişiselleştiriyor?**
Kullanıcının oturum içindeki davranışı (kaç kez baktığı, ne kadar kaldığı, favori/sepet gibi etkileşimleri, geri dönüşleri) açıklanabilir bir ilgi skoruna çevrilir. Kullanıcı siteden ayrılmak üzereyken, yalnızca en yüksek ilgi gösterdiği **tek ürüne**, süreli (demoda 2 dakika) ve tek kullanımlık bir kupon sunulur. İlgi azsa veya dağınıksa sistem teklif **vermez**. Gösterilen teklif sayısı, kullanıcının gösterdiği ilgiye (kalma süresi, baktığı ürün sayısı) göre artabilir. Karar JEV (TypeSafe AI System One) ile verilir; JEV yalnızca sınırlı bir havuzdan seçim yapar, serbest metin üretmez.

**3. Nasıl ölçülüyor ve doğrulanıyor?**
V1 (özellik kapalı) ve V2 (açık) için gösterim, kabul, ret, kupon kullanımı, karar gecikmesi sayaçları tutulur ve debug panelinde görülür. Bu veriler yerel demo verisidir; küçük örneklemle nedensel etki kanıtlanamaz. Gerçek bir ölçüm için yeterli trafikle A/B testi gerekir. Yazılım doğruluğu tarafında Vitest birim testleri, Playwright ile uçtan uca tarayıcı testleri ve karar katmanı için sahte-yanıt testleri vardır. Canlı sitede JEV çağrısını, panelde `motor: jev-system-one` görerek elle doğruladım.

**4. Etik ve gizlilik nasıl ele alındı?**
Takip yalnızca kullanıcı izin verirse başlar (çerez/izin bandı). Veri yalnızca kullanıcının tarayıcısında tutulur; modele kişisel veri gitmez, yalnızca ürün kimliği ve davranış özeti gider. Her teklifte "DEMO" ve açıklama etiketi vardır; kullanıcı tek tıkla kapatabilir ve verilerini sıfırlayabilir. Sert kurallar (satın alma sonrası teklif yok, bekleme süresi, oturum başına sınır) modelden önce çalışır, model bu kuralları aşamaz. API anahtarı yalnızca sunucuda durur.

## Yapay zekâ kullanım beyanı
Bu proje Claude (Anthropic) yardımıyla geliştirilmiştir. Kodun (SDK, demo mağaza, Chrome eklentisi, örnek site), testlerin ve belge taslaklarının büyük bölümü Claude tarafından yazıldı.

**Benim katkılarım:**
- Projenin amacını ve gereksinimlerini belirledim: çıkış niyetinde kişisel kupon, sınırlı karar havuzu, V1/V2 karşılaştırması, debug paneli, dürüst beyan.
- Karar motoru olarak JEV (TypeSafe AI System One) kullanılmasına karar verdim, kendi API anahtarımı aldım ve Groq'u projeden çıkarttırdım.
- Özelliğin tarayıcı eklentisi olarak değil, sitenin kendi JavaScript koduna eklenen bir bileşen olarak çalışmasını istedim; bu yüzden örnek site ve tek satırlık gömme yöntemi eklendi.
- Daha gerçekçi ve çok ürünlü bir demo mağaza, çok kısa bekleme süreleri ve ilgiye göre birden fazla teklif gösterilmesi gibi gereksinimleri tarayıcıda kendim deneyerek belirledim.
- Uygulamayı kendi bilgisayarımda ve canlı sitede elle test ettim; teklifin gelmemesi, "teklif 1/1" sınırı ve yanıltıcı panel yazıları gibi sorunları buldum ve düzeltilmesini istedim.
- GitHub deposunu açtım, Vercel'e dağıttım, JEV anahtarını Vercel'de ortam değişkeni olarak ekledim ve canlı sitede JEV'in çalıştığını doğruladım.

**Doğrulama:** Üretilen kodu çalıştırdım ve doğruladım (yerelde ve canlı sitede). Doğrulanmayanlar: gerçek Trendyol sayfalarındaki seçiciler (eklenti en iyi çabadır) ve gerçek dönüşüm etkisi.
