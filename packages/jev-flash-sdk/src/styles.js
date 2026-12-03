/** Shadow DOM içine gömülen stiller (sayfa CSS'i sızmaz, bunlar dışarı sızmaz). Harici dosya/fetch yok. */
export const OFFER_CSS = `
:host { all: initial; }
*, *::before, *::after { box-sizing: border-box; }
.root { font-family: var(--jev-font, "Source Sans Pro", "Segoe UI", Roboto, Arial, sans-serif); color: #273142; --acc: var(--jev-accent, #f27a1a); }
.backdrop { position: fixed; inset: 0; z-index: 2147483000; display: flex; align-items: center; justify-content: center; padding: 16px;
  background: rgba(24, 28, 40, .55); backdrop-filter: blur(2px); animation: jev-fade .22s ease-out both; }
.card { position: relative; width: 100%; max-width: 480px; max-height: 100%; overflow: auto; background: #fff; border-radius: 16px;
  box-shadow: 0 24px 70px rgba(0,0,0,.35); animation: jev-pop .34s cubic-bezier(.2,.9,.3,1.15) both; }
.head { padding: 22px 60px 16px 22px; color: #fff; background: linear-gradient(135deg, var(--acc) 0%, #ff9d45 100%); }
.eyebrow { display: inline-flex; align-items: center; gap: 6px; margin: 0 0 6px; font-size: 11px; font-weight: 700; letter-spacing: .6px; text-transform: uppercase; opacity: .95; }
.dot { width: 7px; height: 7px; border-radius: 50%; background: #fff; animation: jev-pulse 1.6s ease-in-out infinite; }
.title { margin: 0 0 4px; font-size: 22px; line-height: 1.2; font-weight: 800; }
.sub { margin: 0; font-size: 14px; opacity: .96; }
.ribbon { position: absolute; top: 14px; right: 52px; padding: 3px 9px; font-size: 11px; font-weight: 800; letter-spacing: 1.2px; color: var(--acc); background: #fff; border-radius: 999px; }
.close { position: absolute; top: 10px; right: 12px; width: 30px; height: 30px; border: 0; border-radius: 50%; font: inherit; font-size: 22px; line-height: 1; color: #fff; background: rgba(0,0,0,.18); cursor: pointer; }
.close:hover { background: rgba(0,0,0,.32); }
.body { display: flex; gap: 16px; padding: 18px 22px 4px; }
.img { flex: 0 0 116px; height: 144px; border-radius: 12px; overflow: hidden; background: #f3f4f7; }
.img img { width: 100%; height: 100%; object-fit: cover; display: block; }
.img.noimg::after { content: "Görsel yok"; display: flex; height: 100%; align-items: center; justify-content: center; font-size: 12px; color: #98a0ae; }
.info { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 10px; }
.name { font-size: 15px; font-weight: 700; line-height: 1.3; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
.prices { display: flex; flex-direction: column; gap: 6px; }
.lbl { display: block; font-size: 11px; color: #8a93a3; text-transform: uppercase; letter-spacing: .4px; }
.old .val { font-size: 15px; color: #8a93a3; text-decoration: line-through; }
.new .val { font-size: 26px; font-weight: 800; color: var(--acc); }
.badge { display: inline-block; margin-left: 4px; padding: 2px 7px; font-size: 13px; font-weight: 800; color: #fff; background: #1ba25f; border-radius: 6px; vertical-align: middle; }
.timer { display: flex; align-items: center; justify-content: space-between; margin: 12px 22px 0; padding: 10px 14px; background: #fff5ec; border: 1px solid #ffdcbd; border-radius: 12px; }
.clock { font-variant-numeric: tabular-nums; font-size: 24px; font-weight: 800; color: var(--acc); }
.timer.urgent .clock { color: #d62d2d; animation: jev-pulse 1s ease-in-out infinite; }
.coupon { margin: 8px 22px 0; font-size: 12px; color: #6b7384; }
.coupon b { font-family: Consolas, monospace; color: #273142; }
.actions { display: flex; flex-direction: column; gap: 8px; padding: 14px 22px 4px; }
.btn { width: 100%; padding: 13px 16px; font: inherit; font-size: 16px; font-weight: 800; border-radius: 12px; cursor: pointer; transition: transform .12s ease, box-shadow .12s ease, background .12s ease; }
.btn.primary { color: #fff; background: var(--acc); border: 0; box-shadow: 0 8px 18px rgba(242,122,26,.32); }
.btn.primary:hover { filter: brightness(.95); transform: translateY(-1px); }
.btn.ghost { color: #4b5566; background: transparent; border: 1px solid #dde1e8; font-weight: 700; }
.btn.ghost:hover { background: #f5f6f8; }
.btn:focus-visible, .close:focus-visible { outline: 3px solid #2b6cff; outline-offset: 2px; }
.expired { margin: 16px 22px 0; padding: 14px; text-align: center; font-weight: 800; color: #a33; background: #fdeaea; border-radius: 12px; }
[hidden] { display: none !important; }
.note { margin: 12px 22px 18px; font-size: 11px; line-height: 1.45; color: #7a8394; }

.consent { position: fixed; left: 16px; bottom: 16px; z-index: 2147482000; width: min(380px, calc(100vw - 32px)); padding: 16px 16px 14px; background: #fff; border-radius: 14px;
  box-shadow: 0 14px 44px rgba(0,0,0,.28); border: 1px solid #eceef2; animation: jev-rise .3s ease-out both; }
.consent h3 { margin: 0 0 6px; font-size: 15px; font-weight: 800; }
.consent p { margin: 0 0 12px; font-size: 12.5px; line-height: 1.5; color: #4b5566; }
.consent .row { display: flex; gap: 8px; }
.consent .btn { padding: 9px 12px; font-size: 14px; }
.consent .more { display: block; margin-top: 8px; font-size: 11px; color: #8a93a3; }

@keyframes jev-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes jev-pop { from { opacity: 0; transform: translateY(18px) scale(.96); } to { opacity: 1; transform: none; } }
@keyframes jev-rise { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
@keyframes jev-pulse { 50% { opacity: .5; } }

@media (max-width: 480px) {
  .backdrop { align-items: flex-end; padding: 0; }
  .card { max-width: none; border-radius: 18px 18px 0 0; }
  .body { gap: 12px; }
  .img { flex-basis: 92px; height: 116px; }
}
@media (prefers-reduced-motion: reduce) {
  .backdrop, .card, .consent, .dot, .timer.urgent .clock { animation: none; }
  .btn { transition: none; }
}
`;

export const DEBUG_CSS = `
:host { all: initial; }
*, *::before, *::after { box-sizing: border-box; }
.panel { position: fixed; top: 12px; right: 12px; bottom: 12px; z-index: 2147483100; width: 440px; max-width: calc(100vw - 24px); overflow: auto; padding: 12px 14px 16px;
  font: 12.5px/1.4 "Segoe UI", Roboto, Arial, sans-serif; color: #232733; background: #fafafc; border: 1px solid #dfe2ea; border-radius: 12px; box-shadow: 0 18px 50px rgba(0,0,0,.28); }
.panel.inline { position: static; width: 100%; max-width: none; border: 0; border-radius: 0; box-shadow: none; }
h1 { margin: 0; font-size: 16px; } h2 { margin: 14px 0 6px; font-size: 11.5px; text-transform: uppercase; letter-spacing: .5px; color: #d9650a; }
.tag { padding: 1px 7px; font-size: 10px; letter-spacing: 1px; color: #fff; background: #f27a1a; border-radius: 999px; vertical-align: middle; }
.muted { color: #7a8394; margin: 2px 0; } .small { font-size: 11px; }
.box { padding: 10px; background: #fff; border: 1px solid #e4e7ee; border-radius: 8px; margin-top: 8px; }
.switch { display: flex; align-items: center; gap: 8px; font-weight: 600; cursor: pointer; margin: 4px 0; }
.buttons { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
button, select { padding: 7px 10px; font: inherit; font-weight: 600; border-radius: 6px; cursor: pointer; }
button { color: #fff; background: #f27a1a; border: 0; flex: 1 1 auto; } button:hover { background: #e06d10; }
button.danger { background: #c0392b; } button.ghost { color: #444; background: #eceef3; }
select { border: 1px solid #ccd0da; background: #fff; }
.toast { margin-top: 8px; padding: 8px 10px; background: #fff4ea; border: 1px solid #ffd9b8; border-radius: 6px; }
dl { display: grid; grid-template-columns: 150px 1fr; gap: 3px 8px; margin: 0; } dt { color: #7a8394; } dd { margin: 0; font-weight: 600; word-break: break-word; }
table { width: 100%; border-collapse: collapse; background: #fff; border: 1px solid #e4e7ee; }
th, td { padding: 4px 6px; text-align: left; border-bottom: 1px solid #eef0f4; vertical-align: top; } th { font-size: 11px; color: #7a8394; background: #f3f4f8; }
tr.top td { background: #fff4ea; font-weight: 600; } tr.sel td { box-shadow: inset 3px 0 0 #1ba25f; }
ul.plain { margin: 4px 0; padding-left: 16px; } li.bad { color: #b3261e; } li.good { color: #1b7f4b; }
details { margin: 4px 0; } summary { cursor: pointer; font-weight: 600; }
pre { max-height: 190px; overflow: auto; margin: 4px 0; padding: 8px; font: 11px/1.35 Consolas, monospace; background: #1e1f27; color: #d9dae3; border-radius: 6px; white-space: pre-wrap; word-break: break-word; }
.cmp { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 0; } .cmp div { padding: 3px 6px; border-bottom: 1px solid #eef0f4; background: #fff; } .cmp .h { background: #f3f4f8; font-weight: 700; font-size: 11px; color: #7a8394; }
`;
