/** İçerik betiği: SDK çalışma zamanı + uzak taşıyıcı (karar background'daki servis tarafından verilir). */
import { init, createRemoteTransport } from 'jev-flash';

const jev = init({
  transport: createRemoteTransport(chrome, 'jevFlashState'),
  preset: 'trendyol',
  consent: 'manual', // izin yalnızca eklenti popup'ından verilir
  debugHotkey: false
});

chrome.runtime.onMessage.addListener((msg) => {
  if (msg && msg.type === 'JEV_PRESENT_OFFER' && msg.offer) jev.presentOffer(msg.offer);
});
