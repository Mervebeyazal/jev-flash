/**
 * Ürün görselleri: kendi ürettiğimiz vektör çizimler (SVG data URI). Telifli/üçüncü taraf görsel yok.
 * Her ürün için 4 görsel (farklı arka plan/kompozisyon) üretilir -> detay sayfasında galeri.
 */
const mix = (hex, to, t) => {
  const a = parseInt(hex.slice(1), 16), b = parseInt(to.slice(1), 16);
  const c = (s) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
  return '#' + [16, 8, 0].map((s) => c(s).toString(16).padStart(2, '0')).join('');
};
const dark = (c, t = 0.25) => mix(c, '#000000', t);
const light = (c, t = 0.35) => mix(c, '#ffffff', t);

const SHAPES = {
  sneaker: (c) => `<path d="M105 365 Q105 305 168 292 L250 282 Q292 248 335 262 L432 300 Q505 322 515 372 L515 402 H105Z" fill="${c}"/>
    <path d="M168 292 L250 282 Q292 248 335 262 L300 300 Q250 318 168 322Z" fill="${light(c, .25)}"/>
    <rect x="100" y="396" width="420" height="38" rx="19" fill="#fff" stroke="${dark(c, .3)}" stroke-width="4"/>
    <path d="M200 318 L228 290 M236 322 L264 294 M272 326 L300 298" stroke="#fff" stroke-width="7" stroke-linecap="round"/>
    <path d="M130 372 Q300 330 500 380" stroke="${dark(c, .35)}" stroke-width="10" fill="none" stroke-linecap="round"/>`,
  boot: (c) => `<path d="M190 130 H330 L335 330 Q430 340 480 380 Q500 400 490 425 H180 Q170 425 170 410Z" fill="${c}"/>
    <rect x="165" y="418" width="335" height="34" rx="12" fill="${dark(c, .55)}"/>
    <rect x="190" y="130" width="140" height="34" rx="8" fill="${dark(c, .2)}"/>
    <path d="M205 190 H320 M205 230 H322 M205 270 H324" stroke="${light(c, .4)}" stroke-width="5" stroke-linecap="round"/>`,
  tshirt: (c) => `<path d="M205 130 L262 112 Q300 150 338 112 L395 130 L478 205 L425 262 L392 235 V470 H208 V235 L175 262 L122 205Z" fill="${c}"/>
    <path d="M262 112 Q300 150 338 112 Q300 128 262 112Z" fill="${dark(c, .3)}"/>
    <circle cx="300" cy="320" r="40" fill="${light(c, .5)}" opacity=".9"/>`,
  jeans: (c) => `<path d="M205 110 H395 L418 490 H322 L300 270 L278 490 H182Z" fill="${c}"/>
    <rect x="205" y="110" width="190" height="34" fill="${dark(c, .25)}"/>
    <path d="M300 144 V270" stroke="${dark(c, .4)}" stroke-width="5"/>
    <path d="M222 165 q22 4 30 30 M378 165 q-22 4 -30 30" stroke="${light(c, .5)}" stroke-width="5" fill="none" stroke-linecap="round"/>
    <circle cx="300" cy="127" r="7" fill="#e6c35c"/>`,
  jacket: (c) => `<path d="M200 120 L262 100 Q300 130 338 100 L400 120 L500 330 L440 350 L395 250 V480 H205 V250 L160 350 L100 330Z" fill="${c}"/>
    <path d="M300 118 V480" stroke="${dark(c, .4)}" stroke-width="6"/>
    <rect x="235" y="330" width="46" height="60" rx="8" fill="${dark(c, .2)}"/><rect x="319" y="330" width="46" height="60" rx="8" fill="${dark(c, .2)}"/>`,
  dress: (c) => `<path d="M255 100 L290 100 L300 150 L310 100 L345 100 L350 210 L440 500 H160 L250 210Z" fill="${c}"/>
    <path d="M250 210 H350" stroke="${dark(c, .35)}" stroke-width="12"/>
    <path d="M190 420 Q300 450 410 420" stroke="${light(c, .45)}" stroke-width="6" fill="none"/>`,
  phone: (c) => `<rect x="205" y="90" width="190" height="420" rx="34" fill="${c}"/>
    <rect x="218" y="106" width="164" height="388" rx="24" fill="#10131a"/>
    <rect x="228" y="120" width="144" height="360" rx="14" fill="${light(c, .1)}" opacity=".35"/>
    <circle cx="300" cy="126" r="6" fill="#222"/>
    <circle cx="332" cy="150" r="10" fill="${light(c, .55)}" opacity=".55"/><circle cx="268" cy="150" r="22" fill="${light(c, .3)}" opacity=".3"/>`,
  headphones: (c) => `<path d="M160 330 Q160 130 300 130 Q440 130 440 330" fill="none" stroke="${c}" stroke-width="28" stroke-linecap="round"/>
    <rect x="130" y="300" width="70" height="140" rx="30" fill="${dark(c, .15)}"/><rect x="400" y="300" width="70" height="140" rx="30" fill="${dark(c, .15)}"/>
    <rect x="144" y="320" width="42" height="100" rx="20" fill="${light(c, .25)}"/><rect x="414" y="320" width="42" height="100" rx="20" fill="${light(c, .25)}"/>`,
  laptop: (c) => `<rect x="130" y="150" width="340" height="230" rx="16" fill="${c}"/>
    <rect x="146" y="166" width="308" height="198" rx="8" fill="#10131a"/>
    <rect x="160" y="180" width="140" height="10" rx="5" fill="${light(c, .5)}" opacity=".6"/><rect x="160" y="200" width="200" height="8" rx="4" fill="${light(c, .5)}" opacity=".35"/>
    <path d="M80 392 H520 L498 428 H102Z" fill="${dark(c, .15)}"/><rect x="250" y="396" width="100" height="8" rx="4" fill="${light(c, .3)}"/>`,
  handbag: (c) => `<path d="M215 230 Q215 120 300 120 Q385 120 385 230" fill="none" stroke="${dark(c, .3)}" stroke-width="18" stroke-linecap="round"/>
    <path d="M140 230 H460 L490 470 H110Z" fill="${c}"/>
    <path d="M140 230 H460 L468 290 H132Z" fill="${dark(c, .15)}"/>
    <rect x="276" y="286" width="48" height="40" rx="8" fill="#e6c35c"/><circle cx="300" cy="306" r="6" fill="${dark(c, .5)}"/>`,
  backpack: (c) => `<path d="M230 130 Q230 90 300 90 Q370 90 370 130" fill="none" stroke="${dark(c, .3)}" stroke-width="16" stroke-linecap="round"/>
    <rect x="170" y="130" width="260" height="360" rx="70" fill="${c}"/>
    <rect x="205" y="330" width="190" height="120" rx="28" fill="${dark(c, .15)}"/><path d="M205 380 H395" stroke="${light(c, .4)}" stroke-width="5"/>
    <path d="M250 190 H350" stroke="${light(c, .45)}" stroke-width="10" stroke-linecap="round"/>`,
  watch: (c) => `<rect x="255" y="60" width="90" height="140" rx="22" fill="${dark(c, .3)}"/><rect x="255" y="400" width="90" height="140" rx="22" fill="${dark(c, .3)}"/>
    <circle cx="300" cy="300" r="130" fill="${c}"/><circle cx="300" cy="300" r="108" fill="#f6f7fa"/>
    <path d="M300 300 V220 M300 300 L360 330" stroke="#1b1f2a" stroke-width="9" stroke-linecap="round"/><circle cx="300" cy="300" r="9" fill="${c}"/>
    <path d="M300 205 V218 M395 300 H382 M300 395 V382 M205 300 H218" stroke="#98a0ae" stroke-width="6" stroke-linecap="round"/>`,
  sunglasses: (c) => `<rect x="110" y="250" width="170" height="120" rx="48" fill="${c}"/><rect x="320" y="250" width="170" height="120" rx="48" fill="${c}"/>
    <rect x="124" y="264" width="142" height="92" rx="38" fill="#1a1d28" opacity=".85"/><rect x="334" y="264" width="142" height="92" rx="38" fill="#1a1d28" opacity=".85"/>
    <path d="M280 285 Q300 262 320 285" stroke="${dark(c, .2)}" stroke-width="14" fill="none"/>
    <path d="M110 275 L70 250 M490 275 L530 250" stroke="${dark(c, .2)}" stroke-width="12" stroke-linecap="round"/>`,
  lamp: (c) => `<path d="M215 120 H385 L430 290 H170Z" fill="${c}"/><path d="M215 120 H385 L395 160 H205Z" fill="${light(c, .35)}"/>
    <rect x="290" y="290" width="20" height="170" fill="${dark(c, .35)}"/><ellipse cx="300" cy="470" rx="90" ry="20" fill="${dark(c, .35)}"/>`,
  mug: (c) => `<path d="M170 190 H400 V400 Q400 470 335 470 H235 Q170 470 170 400Z" fill="${c}"/>
    <path d="M400 235 H440 Q490 235 490 300 Q490 365 440 365 H400" fill="none" stroke="${c}" stroke-width="26"/>
    <ellipse cx="285" cy="190" rx="115" ry="22" fill="${dark(c, .35)}"/><path d="M230 140 q-14 -30 0 -60 M285 140 q-14 -30 0 -60 M340 140 q-14 -30 0 -60" stroke="#b9c0cd" stroke-width="8" fill="none" stroke-linecap="round" opacity=".7"/>`,
  perfume: (c) => `<rect x="190" y="210" width="220" height="270" rx="34" fill="${c}" opacity=".92"/>
    <rect x="190" y="210" width="220" height="270" rx="34" fill="none" stroke="${light(c, .6)}" stroke-width="6"/>
    <rect x="250" y="140" width="100" height="70" rx="10" fill="${dark(c, .45)}"/><rect x="274" y="100" width="52" height="46" rx="8" fill="#e6c35c"/>
    <rect x="225" y="310" width="150" height="90" rx="10" fill="#fff" opacity=".9"/><path d="M245 345 H355 M245 370 H325" stroke="${dark(c, .3)}" stroke-width="6" stroke-linecap="round"/>`,
  lipstick: (c) => `<rect x="238" y="290" width="124" height="210" rx="16" fill="#23262f"/><rect x="238" y="270" width="124" height="40" fill="#e6c35c"/>
    <path d="M254 270 V170 Q254 120 300 100 Q346 120 346 170 V270Z" fill="${c}"/><path d="M254 170 Q300 140 346 190" stroke="${light(c, .5)}" stroke-width="6" fill="none" opacity=".6"/>`
};

export const KINDS = Object.keys(SHAPES);

function bg(variant, c) {
  const l = light(c, 0.82), l2 = light(c, 0.6);
  switch (variant % 4) {
    case 0: return `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${l}"/><stop offset="1" stop-color="#fff"/></linearGradient></defs><rect width="600" height="600" fill="url(#g)"/>`;
    case 1: return `<rect width="600" height="600" fill="${l2}"/><circle cx="300" cy="320" r="230" fill="#fff" opacity=".55"/>`;
    case 2: return `<defs><linearGradient id="g" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="${dark(c, .55)}"/><stop offset="1" stop-color="${dark(c, .15)}"/></linearGradient></defs><rect width="600" height="600" fill="url(#g)"/><circle cx="470" cy="120" r="70" fill="#fff" opacity=".08"/>`;
    default: return `<rect width="600" height="600" fill="#f4f5f8"/><g fill="${l2}" opacity=".7">${Array.from({ length: 36 }, (_, i) => `<circle cx="${50 + (i % 6) * 100}" cy="${50 + Math.floor(i / 6) * 100}" r="6"/>`).join('')}</g>`;
  }
}

export function productArt(kind, color, variant = 0) {
  const shape = (SHAPES[kind] || SHAPES.tshirt)(color);
  const tf = ['', 'translate(-30 -20) scale(1.1)', 'translate(0 0)', 'translate(-150 -120) scale(1.5)'][variant % 4];
  const shadow = `<ellipse cx="300" cy="510" rx="190" ry="16" fill="#000" opacity="${variant % 4 === 2 ? .35 : .12}"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600">${bg(variant, color)}${shadow}<g transform="${tf}"><g stroke="${dark(color, .35)}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${shape}</g></g></svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}
