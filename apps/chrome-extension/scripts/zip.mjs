import { execSync } from 'node:child_process';
import { mkdirSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
if (!existsSync(resolve(root, 'dist/manifest.json'))) { console.error('önce: npm run build'); process.exit(1); }
mkdirSync(resolve(root, 'release'), { recursive: true });
const out = resolve(root, 'release/jev-flash-extension.zip');
try { execSync(`cd "${resolve(root, 'dist')}" && zip -r -q "${out}" .`); }
catch (e) { execSync(`powershell -NoProfile -Command "Compress-Archive -Path '${resolve(root, 'dist')}\\*' -DestinationPath '${out}' -Force"`); }
console.log('ZIP hazır:', out);
