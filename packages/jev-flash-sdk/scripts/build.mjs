import { build } from 'esbuild';
import { mkdirSync, statSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

mkdirSync('dist', { recursive: true });
const common = { bundle: true, logLevel: 'warning', target: ['es2019'], legalComments: 'none' };

// 1) Tarayıcı: tek script etiketi (IIFE, otomatik başlatır) – minified
await build({ ...common, entryPoints: ['src/auto-init.js'], outfile: 'dist/jev-flash.min.js', format: 'iife', minify: true, sourcemap: true });
// 2) ESM (npm import)
await build({ ...common, entryPoints: ['src/index.js'], outfile: 'dist/jev-flash.esm.js', format: 'esm', sourcemap: true });
// 3) CommonJS
await build({ ...common, entryPoints: ['src/index.js'], outfile: 'dist/jev-flash.cjs', format: 'cjs' });

for (const f of ['jev-flash.min.js', 'jev-flash.esm.js', 'jev-flash.cjs']) {
  const b = readFileSync('dist/' + f);
  console.log(f.padEnd(20), (statSync('dist/' + f).size / 1024).toFixed(1) + ' KB', '(gzip ' + (gzipSync(b).length / 1024).toFixed(1) + ' KB)');
}
