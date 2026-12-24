import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import leetcodeProgressHandler from './api/leetcode-progress.js';
import emailOtpHandler from './api/email-otp.js';

function attachJsonHandler(server, routePath, handler) {
  server.middlewares.use(routePath, (req, res) => {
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
      await handler(compatReq, compatRes);
    });
  });
}

function localApiFallbackPlugin() {
  return {
    name: 'planli-local-api-fallback',
    configureServer(server) {
      attachJsonHandler(server, '/api/leetcode-progress', leetcodeProgressHandler);
      attachJsonHandler(server, '/api/email-otp', emailOtpHandler);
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
