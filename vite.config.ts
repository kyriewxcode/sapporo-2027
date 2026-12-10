import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Local dev sync middleware: serves the exact same /api/trip contract as Vercel Serverless Functions,
 * backed by .data/trip-state.json so multiple devices on local network or localhost sync seamlessly.
 */
function localTripApiPlugin(): Plugin {
  const dataDir = path.resolve(process.cwd(), '.data');
  const dataFile = path.join(dataDir, 'trip-state.json');

  const readState = () => {
    try {
      if (!fs.existsSync(dataFile)) return null;
      return JSON.parse(fs.readFileSync(dataFile, 'utf-8'));
    } catch {
      return null;
    }
  };

  const writeState = (payload: unknown) => {
    fs.mkdirSync(dataDir, { recursive: true });
    fs.writeFileSync(dataFile, JSON.stringify(payload, null, 2), 'utf-8');
  };

  return {
    name: 'local-trip-sync-api',
    configureServer(server) {
      server.middlewares.use('/api/trip', (req, res, next) => {
        if (!req.url || (req.url !== '/' && !req.url.startsWith('/?'))) {
          return next();
        }
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');

        if (req.method === 'GET') {
          const current = readState();
          res.statusCode = 200;
          res.end(
            JSON.stringify({
              ok: true,
              backend: 'local-file',
              configured: true,
              data: current,
            }),
          );
          return;
        }

        if (req.method === 'PUT' || req.method === 'POST') {
          let body = '';
          req.on('data', (chunk) => {
            body += chunk.toString();
          });
          req.on('end', () => {
            try {
              const incoming = JSON.parse(body);
              const existing = readState();
              const incomingState = incoming.data ?? incoming;
              const nextVersion = Math.max(
                (existing?.version ?? 0) + 1,
                (incomingState?.version ?? 0) + 1,
              );
              const saved = {
                ...incomingState,
                version: nextVersion,
                updatedAt: new Date().toISOString(),
              };
              writeState(saved);
              res.statusCode = 200;
              res.end(
                JSON.stringify({
                  ok: true,
                  backend: 'local-file',
                  configured: true,
                  data: saved,
                }),
              );
            } catch (err) {
              res.statusCode = 400;
              res.end(JSON.stringify({ ok: false, error: 'Invalid JSON payload' }));
            }
          });
          return;
        }

        res.statusCode = 405;
        res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
      });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), localTripApiPlugin()],
  build: {
    cssTarget: 'chrome90',
  },
  server: {
    host: true,
    port: 5173,
  },
});
