import { createServer, build, preview } from 'vite';
import { mkdtemp, mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { createApp } from '../../server/app.js';
import { closeDatabase } from '../../server/postgres.js';

let api;
let dev;
let previewServer;
let outputDirectory;

async function check(response, expected, label) {
  if (response.status !== expected) {
    throw new Error(`${label}: HTTP ${response.status}, esperado ${expected}`);
  }
  return response;
}

try {
  api = createApp().listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    api.once('listening', resolve);
    api.once('error', reject);
  });
  const target = `http://127.0.0.1:${api.address().port}`;
  dev = await createServer({
    logLevel: 'silent',
    server: {
      host: '127.0.0.1', port: 0, strictPort: true,
      proxy: { '/api': { target, changeOrigin: true }, '/uploads': { target, changeOrigin: true } },
    },
  });
  await dev.listen();
  const devUrl = `http://127.0.0.1:${dev.httpServer.address().port}`;
  const developmentHtml = await (await check(await fetch(`${devUrl}/familias/42`), 200, 'Rota SPA em dev')).text();
  const client = await (await check(await fetch(`${devUrl}/src/pages/LoginPage.jsx`), 200, 'JSX em dev')).text();
  const health = await (await check(await fetch(`${devUrl}/api/health`), 200, 'Proxy da API')).json();
  await check(await fetch(`${devUrl}/api/auth/me`), 401, 'Sessão anônima pelo proxy');

  const cache = join(process.cwd(), 'node_modules', '.cache');
  await mkdir(cache, { recursive: true });
  outputDirectory = await mkdtemp(join(cache, 'vite-security-'));
  await build({ logLevel: 'silent', build: { outDir: outputDirectory } });
  previewServer = await preview({
    logLevel: 'silent',
    build: { outDir: outputDirectory },
    preview: { host: '127.0.0.1', port: 0, strictPort: true },
  });
  const previewUrl = `http://127.0.0.1:${previewServer.httpServer.address().port}`;
  const productionHtml = await (await check(await fetch(`${previewUrl}/familias/42`), 200, 'Rota SPA no preview')).text();
  const script = productionHtml.match(/src="([^"]+\.js)"/)?.[1];
  if (!script) throw new Error('Bundle JS ausente no HTML de produção');
  await check(await fetch(new URL(script, previewUrl)), 200, 'Bundle de produção');

  process.stdout.write(JSON.stringify({
    developmentSpa: developmentHtml.includes('/src/main.jsx'),
    jsxAndHmr: client.includes('createHotContext') && client.includes('useLogin'),
    apiProxy: health.ok,
    previewSpa: productionHtml.includes('/assets/'),
  }));
} finally {
  if (previewServer) await new Promise((resolve, reject) => {
    previewServer.httpServer.close((error) => error ? reject(error) : resolve());
  });
  if (dev) await dev.close();
  if (api) await new Promise((resolve, reject) => {
    api.close((error) => error ? reject(error) : resolve());
  });
  await closeDatabase();
  if (outputDirectory) await rm(outputDirectory, { recursive: true, force: true });
}
