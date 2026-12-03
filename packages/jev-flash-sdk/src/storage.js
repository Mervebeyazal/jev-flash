/** Depolama adaptörleri: { get(), set(state) } (Promise döner). */

export function memoryStorage(initial = null) {
  let v = initial ? JSON.parse(JSON.stringify(initial)) : null;
  return {
    async get() {
      return v ? JSON.parse(JSON.stringify(v)) : null;
    },
    async set(s) {
      v = JSON.parse(JSON.stringify(s));
    }
  };
}

export function localStorageStorage(key = 'jev-flash:state', win = typeof window !== 'undefined' ? window : null) {
  return {
    key,
    async get() {
      try {
        const raw = win.localStorage.getItem(key);
        return raw ? JSON.parse(raw) : null;
      } catch (e) {
        return null; // erişim engelli / bozuk veri: sıfırdan başla
      }
    },
    async set(s) {
      try {
        win.localStorage.setItem(key, JSON.stringify(s));
      } catch (e) {
        /* kota/erişim: sessizce vazgeç, site çalışmaya devam etsin */
      }
    }
  };
}

export function chromeStorage(key = 'jevFlashState', chromeApi = typeof chrome !== 'undefined' ? chrome : null) {
  return {
    key,
    async get() {
      const o = await chromeApi.storage.local.get(key);
      return o[key] || null;
    },
    async set(s) {
      await chromeApi.storage.local.set({ [key]: s });
    }
  };
}
