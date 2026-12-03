// Eklenti derlemesi: SDK'yı (npm paketi 'jev-flash', çalışma alanı) background/content/popup içine GÖMER.
import { build } from 'esbuild';
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = resolve(root, 'dist');
rmSync(dist, { recursive: true, force: true });
mkdirSync(resolve(dist, 'popup'), { recursive: true });
const common = { bundle: true, minify: true, target: 'chrome110', legalComments: 'none', logLevel: 'warning' };
await build({ ...common, entryPoints: [resolve(root, 'src/background.js')], outfile: resolve(dist, 'background.js'), format: 'esm' });
await build({ ...common, entryPoints: [resolve(root, 'src/content.js')], outfile: resolve(dist, 'content.js'), format: 'iife' });
await build({ ...common, entryPoints: [resolve(root, 'src/popup.js')], outfile: resolve(dist, 'popup/popup.js'), format: 'iife' });
cpSync(resolve(root, 'manifest.json'), resolve(dist, 'manifest.json'));
cpSync(resolve(root, 'popup/popup.html'), resolve(dist, 'popup/popup.html'));
console.log('Eklenti derlendi -> apps/chrome-extension/dist (Chrome\'da "Paketlenmemiş öğe yükle" ile bu klasörü seçin)');
