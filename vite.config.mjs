import { defineConfig } from 'vite';
import { resolve } from 'path';
import fs from 'fs';

export default defineConfig({
  root: '.',
  server: {
    port: 3000,
    host: '0.0.0.0',
  },
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        app: resolve(__dirname, 'app/index.html'),
      },
    },
  },
  plugins: [
    {
      name: 'serve-app',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          // Rewrite /app to /app/index.html
          if (req.url === '/app' || req.url === '/app/') {
            req.url = '/app/index.html';
          }
          next();
        });
      },
    },
  ],
});