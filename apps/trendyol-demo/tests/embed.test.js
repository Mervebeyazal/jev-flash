import { describe, it, expect } from 'vitest';
import { JSDOM } from 'jsdom';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const min = resolve(dirname(fileURLToPath(import.meta.url)), '../../../packages/jev-flash-sdk/dist/jev-flash.min.js');

async function boot(html = '<!doctype html><body><div id="app"></div></body>', url = 'https://shop.test/') {
  const dom = new JSDOM(html, { url, runScripts: 'outside-only', pretendToBeVisual: true });
  dom.window.eval(readFileSync(min, 'utf8'));
  await new Promise((r) => setTimeout(r, 60)); // DOMContentLoaded sonrası otomatik başlatma
  return dom;
}

describe.skipIf(!existsSync(min))('tek satır gömme (IIFE bundle, jsdom)', () => {
  it('window.JEVFlash API ve sürümü sunar', async () => {
    const { window } = await boot();
    expect(typeof window.JEVFlash).toBe('object');
    for (const k of ['setEnabled', 'grantConsent', 'simulateExit', 'openDebug', 'getDebugView', 'destroy']) expect(typeof window.JEVFlash[k]).toBe('function');
    expect(window.JEVFlash.version).toMatch(/^\d+\.\d+\.\d+$/);
  });
  it('script yokken sayfa etkilenmez (yan etki yok)', () => {
    const dom = new JSDOM('<!doctype html><body><div id="app">x</div></body>', { url: 'https://shop.test/' });
    expect(dom.window.JEVFlash).toBeUndefined();
    expect(dom.window.document.getElementById('app').textContent).toBe('x');
  });
  it('izin banner modunda onay olmadan takip etkin değil', async () => {
    const { window } = await boot();
    const ctx = window.JEVFlash.getContext();
    expect(ctx.consent).toBeNull();
    expect(ctx.trackingActive).toBe(false);
  });
  it('iki kez yüklenirse tek örnek döner', async () => {
    const { window } = await boot();
    const first = window.JEVFlash;
    window.eval(readFileSync(min, 'utf8'));
    expect(window.JEVFlash).toBe(first);
  });
});
