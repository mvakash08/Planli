import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import leetcodeProgressHandler from './api/leetcode-progress.js';

function localApiFallbackPlugin() {
  return {
    name: 'planli-local-api-fallback',
    configureServer(server) {
      server.middlewares.use('/api/leetcode-progress', (req, res) => {
        let raw = '';
        req.on('data', (chunk) => { raw += chunk; });
        req.on('end', async () => {
          let body = {};
          try { body = raw ? JSON.parse(raw) : {}; } catch { /* ignore */ }
          const compatReq = { method: req.method, headers: req.headers, body };
          const compatRes = {
            statusCode: 200,
            setHeader: (k, v) => res.setHeader(k, v),
            status(code) { this.statusCode = code; return this; },
            json(payload) {
              res.writeHead(this.statusCode, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify(payload));
            },
            end(chunk = '') {
              res.writeHead(this.statusCode);
              res.end(chunk);
            },
          };
          await leetcodeProgressHandler(compatReq, compatRes);
        });
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), localApiFallbackPlugin()],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
});
