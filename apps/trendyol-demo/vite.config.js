import { defineConfig, loadEnv } from 'vite';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const dynImport = new Function('p', 'return import(p)'); // yapılandırma paketlenirken çözümlenmesin

// Yerelde (npm run dev / preview) /api/decide uç noktasını Vercel olmadan çalıştırır.
// Anahtar yalnızca bu Node sürecinde (.env) okunur; tarayıcıya gönderilmez.
function localApi(mode) {
  const env = loadEnv(mode, process.cwd(), '');
  Object.assign(process.env, env);
  const mount = (server) => {
    server.middlewares.use('/api/decide', async (req, res) => {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const raw = Buffer.concat(chunks).toString('utf8');
      const mod = await dynImport(pathToFileURL(resolve(process.cwd(), 'api/decide.js')).href + '?t=' + Date.now());
      const r = {
        statusCode: 200, headers: {},
        setHeader(k, v) { res.setHeader(k, v); },
        status(n) { res.statusCode = n; return r; },
        json(o) { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(o)); },
        end() { res.end(); }
      };
      await mod.default({ method: req.method, headers: req.headers, body: raw || null }, r);
    });
  };
  return { name: 'local-api', configureServer: mount, configurePreviewServer: mount };
}

export default defineConfig(({ mode }) => ({
  plugins: [localApi(mode)],
  build: { outDir: 'dist', emptyOutDir: true, target: 'es2019' },
  server: { port: 5173, host: true },
  preview: { port: 4173, host: true }
}));
