// Gecikme ölçümü: SDK karar hattı (aday havuzu + yerel motor + doğrulama). GERÇEK ölçümdür, tahmin değil.
// Uzak (JEV) motor burada ÖLÇÜLMEZ: ağ/anahtar gerektirir; ölçmek için kendi anahtarınızla /api/decide'a istek atın.
import { performance } from 'node:perf_hooks';
import { makeWorld } from '../packages/jev-flash-sdk/tests/helpers.js';

const N = 500;
const times = [];
for (let i = 0; i < N; i++) {
  const w = await makeWorld({ testMode: true }).setup();
  await w.d({ type: 'LOAD_SAMPLE', scenario: 'spec' });
  const t0 = performance.now();
  await w.d({ type: 'SIMULATE_EXIT' });
  times.push(performance.now() - t0);
}
times.sort((a, b) => a - b);
const q = (p) => times[Math.min(times.length - 1, Math.floor(p * times.length))];
console.log(JSON.stringify({ runs: N, scope: 'tüm çıkış işlemi (durum oku/yaz + havuz + karar + doğrulama), bellek içi depolama', medianMs: +q(0.5).toFixed(2), p95Ms: +q(0.95).toFixed(2), maxMs: +times[N - 1].toFixed(2), node: process.version }, null, 2));
const w = await makeWorld({ testMode: true }).setup();
await w.d({ type: 'LOAD_SAMPLE', scenario: 'spec' });
await w.d({ type: 'SIMULATE_EXIT' });
console.log('yalnızca karar adımı (meta.latencyMs):', (await w.debug()).lastDecision.meta.latencyMs, 'ms');
