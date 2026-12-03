/**
 * Test modu için örnek kullanıcı davranışları (sunum sırasında uzun süre beklememek için).
 * Yalnızca TEST modunda yüklenebilir; ürünler sample:true işaretlidir ve test modundan çıkınca silinir.
 */
const SCENARIOS = {
  // Ödev 8.1 örneği
  spec: [
    { visits: 4, activeSec: 95, returns: 2, fav: true },
    { visits: 2, activeSec: 35, returns: 0, fav: false },
    { visits: 1, activeSec: 12, returns: 0, fav: false }
  ],
  insufficient: [{ visits: 1, activeSec: 4, returns: 0, fav: false }],
  dispersed: [
    { visits: 2, activeSec: 30, returns: 1, fav: false },
    { visits: 2, activeSec: 30, returns: 1, fav: false },
    { visits: 2, activeSec: 29, returns: 1, fav: false }
  ],
  // Uzun bakış ≠ yüksek niyet: ilk ürün çok uzun bakılmış ama geri dönüş/etkileşim yok
  longdwell: [
    { visits: 1, activeSec: 90, returns: 0, fav: false },
    { visits: 3, activeSec: 40, returns: 2, fav: true }
  ]
};

export const SAMPLE_SCENARIOS = Object.keys(SCENARIOS);

export function builtinSampleProducts(origin) {
  const url = (id) => (origin || 'https://example.com') + '/#/product/' + id;
  return [
    { id: 'P001', name: 'Beyaz Sneaker', price: 1500, url: url('P001') },
    { id: 'P002', name: 'Siyah Çanta', price: 1200, url: url('P002') },
    { id: 'P003', name: 'Kot Pantolon', price: 1800, url: url('P003') }
  ];
}

/** @returns {object} products map */
export function buildSampleProducts(scenario, now, catalog) {
  const spec = SCENARIOS[scenario] || SCENARIOS.spec;
  const products = {};
  spec.forEach((s, i) => {
    const c = catalog[i];
    if (!c) return;
    const interactions = {};
    if (s.fav) interactions.favorite = 1;
    products[c.id] = {
      id: c.id, name: c.name, price: c.price, image: c.image || null, url: c.url, category: c.category || null,
      campaignEligible: c.campaignEligible !== false,
      visits: s.visits, returns: s.returns, activeMs: s.activeSec * 1000, currentVisitActiveMs: 0, interactions,
      firstSeenAt: now - 600000, lastVisitAt: now - (i + 1) * 20000, lastActiveAt: now - (i + 1) * 20000,
      sample: true
    };
  });
  return products;
}
