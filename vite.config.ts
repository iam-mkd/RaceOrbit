/// <reference types="vitest/config" />
import { defineConfig, type ProxyOptions } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const host = process.env.TAURI_DEV_HOST;

type ProxyServer = Parameters<NonNullable<ProxyOptions['configure']>>[0];

// The news feed sends no CORS headers. The Tauri app fetches it through Rust;
// in the browser (dev, preview) it goes through this proxy. Keep in step with src/data/news.ts.
const proxy = {
  '/feeds/autosport': {
    target: 'https://www.autosport.com',
    changeOrigin: true,
    rewrite: () => '/rss/f1/news/',
    // Served on our origin, so never let the browser render it as a page:
    // plain text, no sniffing, and a sandbox if it is navigated to anyway.
    // No cookies cross the proxy in either direction.
    configure: (p: ProxyServer) => {
      p.on('proxyReq', (req) => req.removeHeader('cookie'));
      p.on('proxyRes', (res) => {
        delete res.headers['set-cookie'];
        res.headers['content-type'] = 'text/plain; charset=utf-8';
        res.headers['x-content-type-options'] = 'nosniff';
        res.headers['content-security-policy'] = "sandbox; default-src 'none'";
      });
    },
  },
};

// https://v2.tauri.app/start/frontend/vite/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host ? { protocol: 'ws', host, port: 1421 } : undefined,
    watch: { ignored: ['**/src-tauri/**'] },
    proxy,
  },
  preview: { proxy },
  envPrefix: ['VITE_', 'TAURI_ENV_*'],
  build: {
    // WebView2 on Windows is evergreen Chromium.
    target: 'chrome120',
    minify: process.env.TAURI_ENV_DEBUG ? false : 'oxc',
    sourcemap: !!process.env.TAURI_ENV_DEBUG,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
