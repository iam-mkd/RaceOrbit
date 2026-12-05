/// <reference types="vitest/config" />
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const host = process.env.TAURI_DEV_HOST;

// Served on our origin, so never let the browser render a proxied reply as a page:
// plain text, no sniffing, and a sandbox if it is navigated to anyway.
const asPlainText = (p: { on: (e: 'proxyRes', cb: (res: { headers: Record<string, unknown> }) => void) => void }) =>
  p.on('proxyRes', (res) => {
    res.headers['content-type'] = 'text/plain; charset=utf-8';
    res.headers['x-content-type-options'] = 'nosniff';
    res.headers['content-security-policy'] = "sandbox; default-src 'none'";
  });

// The news feed sends no CORS headers. The Tauri app fetches it and OpenF1 through Rust; in the
// browser (dev, preview) they go through this proxy. Keep in step with src/data/news.ts and src/data/openf1.ts.
const proxy = {
  '/feeds/autosport': {
    target: 'https://www.autosport.com',
    changeOrigin: true,
    rewrite: () => '/rss/f1/news/',
    configure: asPlainText,
  },
  '/openf1': {
    target: 'https://api.openf1.org',
    changeOrigin: true,
    rewrite: (path: string) => path.replace(/^\/openf1/, ''),
    configure: asPlainText,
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
    // Two pages: the app, and the read-only view the desktop host shows as a live wallpaper.
    rolldownOptions: {
      input: {
        main: fileURLToPath(new URL('index.html', import.meta.url)),
        wallpaper: fileURLToPath(new URL('wallpaper.html', import.meta.url)),
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'scripts/**/*.test.mjs'],
  },
});
