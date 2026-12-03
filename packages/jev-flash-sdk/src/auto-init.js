/**
 * Tek satırlık embed girişi:
 *   <script src="/sdk/jev-flash.min.js" defer></script>
 * Otomatik başlatır. İsteğe bağlı data-* öznitelikleri:
 *   data-discount="15" data-duration="300" data-consent="banner|granted|manual" data-debug="true"
 *   data-profile="demo" data-engine="local|remote|jev" data-endpoint="/api/decide" data-auto-init="false"
 */
import { init, VERSION } from './index.js';

const script = typeof document !== 'undefined' ? document.currentScript : null;

function readOptions(s) {
  if (!s) return {};
  const d = s.dataset || {};
  const o = {};
  if (d.discount) o.discountPercent = Number(d.discount);
  if (d.duration) o.offerDurationSeconds = Number(d.duration);
  if (d.consent) o.consent = d.consent;
  if (d.debug === 'true') o.debug = true;
  if (d.engine) o.engine = d.engine;
  if (d.profile) o.profile = d.profile; // 'demo' = kısa eşikler (sunum için)
  if (d.endpoint) o.endpoint = d.endpoint;
  if (d.accent) o.theme = { accent: d.accent };
  return o;
}

const ns = { init, version: VERSION };
window.JEVFlash = Object.assign(window.JEVFlash || {}, ns);

if (!script || script.dataset.autoInit !== 'false') {
  const start = () => {
    try {
      const instance = init(readOptions(script));
      window.JEVFlash = Object.assign(window.JEVFlash, ns, instance); // setEnabled, openDebug ...
    } catch (e) {
      if (window.console) window.console.error('[JEV Flash] başlatılamadı:', e && e.message);
    }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
}
