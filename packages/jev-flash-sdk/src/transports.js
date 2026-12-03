/**
 * Taşıyıcılar (transport): çalışma zamanı ile servis arasındaki mesaj yolu. Mesaj sözleşmesi aynıdır.
 *  - Yerel (varsayılan): servis sayfanın içinde çalışır, durum localStorage'da.
 *  - Uzak (Chrome Extension): servis background'da, içerik betiği chrome.runtime.sendMessage ile konuşur.
 */

export function createLocalTransport(service, storageKey, win) {
  return {
    dispatch: (msg) => service.dispatch(msg),
    subscribe(cb) {
      const on = (e) => {
        if (e.key === storageKey || e.key === null) cb();
      };
      win.addEventListener('storage', on);
      return () => win.removeEventListener('storage', on);
    }
  };
}

export function createRemoteTransport(chromeApi, storageKey = 'jevFlashState') {
  return {
    dispatch(msg) {
      return new Promise((resolve) => {
        try {
          chromeApi.runtime.sendMessage(msg, (res) => resolve(chromeApi.runtime.lastError ? null : res));
        } catch (e) {
          resolve(null); // eklenti yeniden yüklendi: sessizce vazgeç
        }
      });
    },
    subscribe(cb) {
      const on = (changes, area) => {
        if (area === 'local' && changes[storageKey]) cb();
      };
      chromeApi.storage.onChanged.addListener(on);
      return () => chromeApi.storage.onChanged.removeListener(on);
    }
  };
}
