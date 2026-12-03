/** Popup: SDK'nın aynı debug görünümü (createDebugView) — eklentide satır içi gösterilir. */
import { createDebugView } from 'jev-flash';

const send = (msg) => new Promise((res) => chrome.runtime.sendMessage(msg, (r) => res(chrome.runtime.lastError ? null : r)));
const A = {
  setConsent: (v) => send({ type: 'SET_CONSENT', consent: v }),
  setEnabled: (v) => send({ type: 'SET_ENABLED', enabled: v }),
  setTestMode: (v) => send({ type: 'SET_TEST_MODE', enabled: v }),
  loadSample: (s) => send({ type: 'LOAD_SAMPLE', scenario: s }),
  simulateExit: () => send({ type: 'SIMULATE_EXIT' }),
  testOffer: () => send({ type: 'TEST_OFFER' }),
  reset: () => send({ type: 'RESET' }),
  resetAnalytics: () => send({ type: 'RESET_ANALYTICS' })
};
const view = createDebugView(document, document.getElementById('root'), A, { inline: true, confirm: (m) => confirm(m) });
const tick = async () => { const d = await send({ type: 'GET_DEBUG' }); if (d) view.update(d); };
tick();
setInterval(tick, 1000);
