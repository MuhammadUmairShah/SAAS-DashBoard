/* global process, Buffer */
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Runs the api/ functions during `npm run dev`, as Vercel does after deployment.
const API_ROUTES = ['security-logs', 'security-logs/ingest', 'security-logs/backfill', 'avatar-signature', 'user-role', 'register', 'admin-invitations', 'profile-email-sync', 'profile-event'];
// Vite restarts in the same process after .env edits: remove the values injected last time.
for (const key of globalThis.injectedEnv ?? []) delete process.env[key];
globalThis.injectedEnv = new Set();

function localApi() {
  return {
    name: 'local-api',
    apply: 'serve',
    configureServer(server) {
      const env = loadEnv(server.config.mode, server.config.root, '');
      for (const [key, value] of Object.entries(env)) {
        if (process.env[key] === undefined) {
          process.env[key] = value;
          globalThis.injectedEnv.add(key);
        }
      }
      server.middlewares.use(async (request, response, next) => {
        const route = request.url.split('?')[0].replace(/^\/api\//, '');
        if (!request.url.startsWith('/api/') || !API_ROUTES.includes(route)) return next();
        const host = request.headers.host || '';
        if (/^(localhost|127\.0\.0\.1):\d+$/.test(host) && !process.env.APP_ORIGINS?.split(',').includes(`http://${host}`)) {
          process.env.APP_ORIGINS = [process.env.APP_ORIGINS, `http://${host}`].filter(Boolean).join(',');
        }
        try {
          const chunks = [];
          for await (const chunk of request) chunks.push(chunk);
          request.body = Buffer.concat(chunks).toString();
          const module = await server.ssrLoadModule(`/api/${route}.js`);
          await module.default(request, response);
        } catch (error) {
          next(error);
        }
      });
    },
  };
}

// Separate vendor files stay cached in the browser between deployments.
export default defineConfig({
  plugins: [tailwindcss(), react(), localApi()],
  build: { rolldownOptions: { output: { codeSplitting: { groups: [
    { name: 'firestore', test: /node_modules[\\/]@firebase[\\/]firestore/ },
    { name: 'firebase', test: /node_modules[\\/]@?firebase/ },
    { name: 'react', test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/ },
  ] } } } },
});
