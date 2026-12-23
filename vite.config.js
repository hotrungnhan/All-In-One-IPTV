import { getRequestListener } from '@hono/node-server';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import app, { apiPaths } from './lib/api.js';

export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'iptv-api-dev',
      configureServer(server) {
        process.env.IPTV_LOCAL_M3U = '1';
        const handler = getRequestListener(app.fetch, { overrideGlobalObjects: false });
        server.middlewares.use((request, response, next) => {
          const path = request.url?.split('?', 1)[0];
          if (apiPaths.includes(path)) return handler(request, response);
          next();
        });
      },
    },
  ],
});
