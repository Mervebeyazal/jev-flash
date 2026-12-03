/**
 * MV3 service worker. TEK karar motoru: SDK'nın createService'i (demo sitedeki ile AYNI kod).
 * Tüm sekmelerden gelen mesajlar burada sıraya alınır (tek yazıcı) ve chrome.storage.local'a yazılır.
 * Uzaktan kod yok: SDK bu pakete derleme zamanında gömülür.
 */
import { createService, chromeStorage, fromOptions, TRENDYOL_ALLOWED_HOSTS } from 'jev-flash';

const TRENDYOL = /^https:\/\/([a-z0-9-]+\.)*trendyol\.com\//;

async function deliverOffer(offer) {
  const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  const tab = tabs.find((t) => t.url && TRENDYOL.test(t.url));
  if (!tab) return { delivered: false, reason: 'Aktif sekme bir Trendyol sayfası değil.' };
  try {
    await chrome.tabs.sendMessage(tab.id, { type: 'JEV_PRESENT_OFFER', offer });
    return { delivered: true };
  } catch (e) {
    return { delivered: false, reason: 'Sayfa yenilenmeli (içerik betiği yüklü değil).' };
  }
}

const service = createService({
  storage: chromeStorage('jevFlashState', chrome),
  deliverOffer,
  overrides: fromOptions({ allowedHosts: TRENDYOL_ALLOWED_HOSTS }), // ürün URL'leri yalnızca trendyol.com alan adlarına izinli
  fetchImpl: (...a) => fetch(...a),
  perf: () => performance.now()
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  // Yalnızca bu eklentinin kendi bileşenlerinden (içerik betiği / popup) gelen mesajlar.
  if (sender.id !== chrome.runtime.id) return false;
  service.dispatch(msg).then(sendResponse, (e) => sendResponse({ ok: false, error: String(e && e.message) }));
  return true;
});
