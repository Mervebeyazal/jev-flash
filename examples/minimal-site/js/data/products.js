import { productArt } from '../art.js';
import { PHOTOS } from './photos.js';

export const CATEGORIES = ['Ayakkabı', 'Giyim', 'Elektronik', 'Çanta', 'Aksesuar', 'Ev & Yaşam', 'Kozmetik'];

// [id, ad, marka, kategori, çizim, renk, fiyat, eskiFiyat|0, puan, yorumSayısı, çok-satan, renk-adı]
// Markalar KURGUSALDIR; gerçek markalarla ilgisi yoktur.
const RAW = [
  ['P001', 'Beyaz Deri Sneaker', 'Nova', 'Ayakkabı', 'sneaker', '#e9ecf2', 1500, 1850, 4.7, 1284, 1, 'Beyaz'],
  ['P002', 'Siyah Omuz Çantası', 'Urbania', 'Çanta', 'handbag', '#1f2430', 1200, 0, 4.5, 842, 1, 'Siyah'],
  ['P003', 'Yüksek Bel Kot Pantolon', 'Pera', 'Giyim', 'jeans', '#3d5a8a', 1800, 2100, 4.4, 623, 0, 'Mavi'],
  ['P004', 'Koşu Ayakkabısı Hafif', 'Volt', 'Ayakkabı', 'sneaker', '#e4572e', 1350, 0, 4.6, 2110, 1, 'Turuncu'],
  ['P005', 'Süet Topuklu Bot', 'Maren', 'Ayakkabı', 'boot', '#7a5230', 1980, 2400, 4.3, 311, 0, 'Kahve'],
  ['P006', 'Retro Spor Ayakkabı', 'Nova', 'Ayakkabı', 'sneaker', '#2f8f6b', 1690, 0, 4.5, 905, 0, 'Yeşil'],
  ['P007', 'Chelsea Deri Bot', 'Kuzey', 'Ayakkabı', 'boot', '#222831', 2250, 2650, 4.6, 478, 0, 'Siyah'],
  ['P008', 'Günlük Sneaker Lacivert', 'Atlas', 'Ayakkabı', 'sneaker', '#27408b', 1120, 1390, 4.2, 1530, 1, 'Lacivert'],
  ['P009', 'Basic Pamuklu Tişört', 'Ege', 'Giyim', 'tshirt', '#e8b4a0', 290, 390, 4.5, 5120, 1, 'Pudra'],
  ['P010', 'Oversize Sweatshirt Tişört', 'Pera', 'Giyim', 'tshirt', '#5b6c5d', 480, 0, 4.4, 2203, 0, 'Haki'],
  ['P011', 'Kapitone Mont', 'Kuzey', 'Giyim', 'jacket', '#c0392b', 2890, 3490, 4.6, 764, 0, 'Kırmızı'],
  ['P012', 'Çiçek Desenli Midi Elbise', 'Lumi', 'Giyim', 'dress', '#d98cb3', 960, 1290, 4.3, 1432, 1, 'Pembe'],
  ['P013', 'Rüzgarlık Ceket', 'Atlas', 'Giyim', 'jacket', '#2c7a9b', 1640, 0, 4.4, 556, 0, 'Petrol'],
  ['P014', 'Düz Kesim Kot', 'Pera', 'Giyim', 'jeans', '#222b3a', 1250, 1500, 4.5, 3340, 1, 'Antrasit'],
  ['P015', 'Saten Gece Elbisesi', 'Lumi', 'Giyim', 'dress', '#5e2b7a', 2150, 0, 4.7, 288, 0, 'Mor'],
  ['P016', 'Akıllı Telefon 128 GB', 'Zeyn', 'Elektronik', 'phone', '#3a3f4b', 14990, 16990, 4.6, 4210, 1, 'Uzay Grisi'],
  ['P017', 'Kablosuz Kulaklık Pro', 'Volt', 'Elektronik', 'headphones', '#2b2d42', 2490, 2990, 4.5, 6780, 1, 'Siyah'],
  ['P018', 'İnce Dizüstü Bilgisayar 14"', 'Zeyn', 'Elektronik', 'laptop', '#9aa5b1', 27500, 0, 4.4, 912, 0, 'Gümüş'],
  ['P019', 'Orta Segment Akıllı Telefon', 'Orbit', 'Elektronik', 'phone', '#1f6f8b', 8990, 9990, 4.3, 3050, 0, 'Okyanus Mavisi'],
  ['P020', 'Oyuncu Kulaklığı', 'Orbit', 'Elektronik', 'headphones', '#b8323a', 1390, 0, 4.2, 1870, 0, 'Kırmızı'],
  ['P021', 'Deri Sırt Çantası', 'Urbania', 'Çanta', 'backpack', '#6b4a2f', 1650, 1990, 4.6, 701, 0, 'Taba'],
  ['P022', 'Kanvas Günlük Çanta', 'Ege', 'Çanta', 'handbag', '#d4b483', 640, 0, 4.2, 2204, 1, 'Bej'],
  ['P023', 'Laptop Sırt Çantası', 'Atlas', 'Çanta', 'backpack', '#31404f', 890, 1090, 4.5, 3902, 1, 'Füme'],
  ['P024', 'Mini Zincir Askılı Çanta', 'Maren', 'Çanta', 'handbag', '#c9a227', 1480, 0, 4.4, 540, 0, 'Altın'],
  ['P025', 'Spor Omuz Çantası', 'Volt', 'Çanta', 'handbag', '#3b7d3b', 720, 890, 4.1, 1020, 0, 'Yeşil'],
  ['P026', 'Minimal Kol Saati', 'Aura', 'Aksesuar', 'watch', '#b08d57', 1890, 2290, 4.5, 2780, 1, 'Roze'],
  ['P027', 'Güneş Gözlüğü Aviator', 'Aura', 'Aksesuar', 'sunglasses', '#b8860b', 780, 0, 4.3, 1640, 0, 'Altın'],
  ['P028', 'Akıllı Saat Spor', 'Zeyn', 'Aksesuar', 'watch', '#1d3557', 3450, 3990, 4.4, 2260, 0, 'Lacivert'],
  ['P029', 'Polarize Güneş Gözlüğü', 'Kuzey', 'Aksesuar', 'sunglasses', '#3a3a3a', 1150, 1450, 4.6, 905, 0, 'Siyah'],
  ['P030', 'Klasik Çelik Kol Saati', 'Aura', 'Aksesuar', 'watch', '#8d99ae', 2650, 0, 4.7, 470, 0, 'Çelik'],
  ['P031', 'Seramik Masa Lambası', 'Dilara Home', 'Ev & Yaşam', 'lamp', '#e9c46a', 860, 1050, 4.5, 1180, 1, 'Hardal'],
  ['P032', 'El Yapımı Seramik Kupa Seti', 'Dilara Home', 'Ev & Yaşam', 'mug', '#2a9d8f', 420, 0, 4.7, 3660, 1, 'Turkuaz'],
  ['P033', 'Başucu Lambası Modern', 'Dilara Home', 'Ev & Yaşam', 'lamp', '#264653', 1190, 1390, 4.4, 402, 0, 'Petrol'],
  ['P034', 'Çift Duvarlı Termos Kupa', 'Atlas', 'Ev & Yaşam', 'mug', '#e76f51', 540, 690, 4.6, 2910, 0, 'Mercan'],
  ['P035', 'Çiçeksi Eau de Parfum 50 ml', 'Lumi', 'Kozmetik', 'perfume', '#e5989b', 1290, 1590, 4.5, 1980, 1, 'Pembe'],
  ['P036', 'Mat Ruj Seti', 'Maren', 'Kozmetik', 'lipstick', '#b5179e', 390, 0, 4.4, 6210, 1, 'Fuşya']
];

const KIND_TEXT = {
  sneaker: ['Günlük kullanıma uygun, hafif ve esnek taban yapısı. Nefes alan iç astar ile gün boyu konfor.', ['Taban', 'Kauçuk'], ['Kalıp', 'Standart']],
  boot: ['Soğuk günler için dayanıklı yapı, kaymaz taban ve rahat ayak desteği.', ['Taban', 'Kaymaz'], ['Kalıp', 'Standart']],
  tshirt: ['Yumuşak dokulu kumaş, rahat kesim. Yıkamada formunu korur.', ['Kumaş', 'Pamuk karışımı'], ['Kesim', 'Rahat']],
  jeans: ['Dayanıklı denim kumaş, rahat hareket sağlayan esnek yapı.', ['Kumaş', 'Esnek denim'], ['Kesim', 'Normal']],
  jacket: ['Mevsim geçişleri için hafif ama sıcak tutan dış katman, kolay hareket.', ['Astar', 'Polyester'], ['Kesim', 'Rahat']],
  dress: ['Akışkan kumaşı ve şık siluetiyle özel günlerden günlük kullanıma uygun.', ['Kumaş', 'Viskon'], ['Boy', 'Midi']],
  phone: ['Akıcı ekran, uzun pil ömrü ve gelişmiş kamera sistemi.', ['Depolama', '128 GB'], ['Ekran', '6.4"']],
  headphones: ['Aktif gürültü azaltma, yüksek ses kalitesi ve uzun süreli kullanım.', ['Bağlantı', 'Bluetooth 5'], ['Pil', '30 saat']],
  laptop: ['Günlük iş ve eğitim için hafif gövde, hızlı işlemci ve parlak ekran.', ['RAM', '16 GB'], ['Depolama', '512 GB SSD']],
  handbag: ['Gün boyu rahat taşınabilen, yeterli iç hacme sahip şık çanta.', ['Malzeme', 'Suni deri'], ['Kapanış', 'Fermuarlı']],
  backpack: ['Ergonomik askılar ve geniş iç hacim; günlük yoğun tempoya uygun.', ['Hacim', '22 L'], ['Malzeme', 'Su itici kumaş']],
  watch: ['Şık kasa tasarımı, günlük kullanımda rahat kayış ve net kadran.', ['Kasa', '40 mm'], ['Su geçirmezlik', '3 ATM']],
  sunglasses: ['UV400 korumalı camlar ve hafif çerçeve ile uzun süre rahat kullanım.', ['Koruma', 'UV400'], ['Çerçeve', 'Hafif metal']],
  lamp: ['Sıcak ışık veren, odanıza karakter katan dekoratif aydınlatma.', ['Duy', 'E27'], ['Yükseklik', '38 cm']],
  mug: ['Dayanıklı yapı, ısıyı uzun süre koruyan tasarım; bulaşık makinesinde yıkanabilir.', ['Hacim', '350 ml'], ['Malzeme', 'Seramik']],
  perfume: ['Çiçeksi ve odunsu notalardan oluşan kalıcı, zarif bir koku.', ['Hacim', '50 ml'], ['Koku ailesi', 'Çiçeksi']],
  lipstick: ['Yüksek pigmentli, uzun süre kalıcı mat formül.', ['Formül', 'Mat'], ['İçerik', '4 renk']]
};

const NAMES = ['Ayşe', 'Mehmet', 'Elif', 'Burak', 'Zeynep', 'Can', 'Selin', 'Emre', 'Derya', 'Kerem', 'Merve', 'Onur'];
const TEXTS = [
  'Beklediğimden çok daha kaliteli geldi, kargo da hızlıydı.',
  'Fiyatına göre gayet iyi. Görseldeki gibi, tavsiye ederim.',
  'Kalıbı biraz farklı olabilir, bir beden büyük almanızı öneririm.',
  'Üç haftadır kullanıyorum, şimdilik hiçbir sorun yok.',
  'Rengi fotoğraftakinden biraz daha koyu ama yine de beğendim.',
  'Paketleme özenliydi. Hediye olarak aldım, çok sevildi.',
  'Ortalama bir ürün, fiyatı biraz yüksek geldi.',
  'Tam aradığım gibiydi, tekrar alırım.'
];

function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function buildReviews(id, rating) {
  const h = hash(id);
  return Array.from({ length: 5 }, (_, i) => {
    const r = Math.max(2, Math.min(5, Math.round(rating + ((h >> (i * 3)) % 3) - 1)));
    return { name: NAMES[(h + i * 5) % NAMES.length] + ' ' + String.fromCharCode(65 + ((h + i) % 26)) + '.', rating: r, text: TEXTS[(h + i * 3) % TEXTS.length], date: (3 + ((h >> i) % 25)) + ' gün önce' };
  });
}

export const PRODUCTS = RAW.map(([id, name, brand, category, kind, color, price, oldPrice, rating, reviewCount, bestseller, colorName]) => {
  const [desc, s1, s2] = KIND_TEXT[kind];
  const sizes = category === 'Ayakkabı' ? ['38', '39', '40', '41', '42', '43'] : category === 'Giyim' ? ['S', 'M', 'L', 'XL'] : null;
  return {
    id, name, brand, category, kind, price, oldPrice: oldPrice || null, rating, reviewCount, bestseller: !!bestseller,
    colorName, sizes, description: name + ' — ' + desc,
    specs: [['Marka', brand], ['Renk', colorName], s1, s2, ['Ürün kodu', id]],
    // Gerçek fotoğraf tanımlıysa onu kullan (js/data/photos.js); değilse çizim görseller.
    images: PHOTOS[id] && PHOTOS[id].length ? PHOTOS[id].slice(0, 4) : [0, 1, 2, 3].map((v) => productArt(kind, color, v)),
    reviews: buildReviews(id, rating),
    campaignEligible: true
  };
});

export const byId = (id) => PRODUCTS.find((p) => p.id === id) || null;
export const BRANDS = Array.from(new Set(PRODUCTS.map((p) => p.brand))).sort();
