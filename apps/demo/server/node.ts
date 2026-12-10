import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { createTriageHandler, providerFromEnv } from '@usmansaleem10/triage-server';
import { Hono } from 'hono';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const { provider, model } = providerFromEnv(process.env);
const port = Number(process.env.PORT ?? 8787);
const serveBuilt = process.env.SERVE_STATIC === '1';

const api = createTriageHandler({
  provider,
  model,
  streamDelayMs: Number(process.env.STREAM_DELAY_MS ?? 18),
  // Method, path, status and timing only. Bodies are never logged.
  log: (e) => {
    console.log(`${e.method} ${e.path} ${String(e.status)} ${String(e.durationMs)}ms`);
  },
});

const app = new Hono();
app.route('/api', api);

if (serveBuilt) {
  const dist = fileURLToPath(new URL('../dist', import.meta.url));
  const index = readFileSync(`${dist}/index.html`, 'utf8');
  app.use('/*', serveStatic({ root: dist }));
  app.get('*', (c) => c.html(index));
}

serve({ fetch: app.fetch, port }, () => {
  console.log(
    `API on http://localhost:${String(port)}/api (${provider.label})${serveBuilt ? ', serving dist/' : ''}`,
  );
});
