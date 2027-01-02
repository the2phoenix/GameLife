import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

const isMobile = process.env.VITE_MOBILE === '1';

function resolveBuildHash(): string {
  if (process.env.VITE_BUILD_HASH) {
    return process.env.VITE_BUILD_HASH.trim();
  }
  try {
    return execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim();
  } catch {
    return 'dev';
  }
}

function readMobileCspMeta(): string {
  const headersPath = resolve(import.meta.dirname, 'public/_headers');
  const raw = readFileSync(headersPath, 'utf8');
  const match = raw.match(/^\s*Content-Security-Policy:\s*(.+)$/m);
  if (!match?.[1]) {
    throw new Error('Could not find Content-Security-Policy in public/_headers');
  }
  // Meta tags ignore frame-ancestors and upgrade-insecure-requests; keep every other directive identical.
  return match[1]
    .split(';')
    .map((d) => d.trim())
    .filter((d) => d && !/^frame-ancestors\b/i.test(d) && !/^upgrade-insecure-requests$/i.test(d))
    .join('; ');
}

function mobileCspPlugin(): Plugin {
  const csp = readMobileCspMeta();
  return {
    name: 'gamelife-mobile-csp',
    transformIndexHtml(html) {
      const metaTag = `    <meta http-equiv="Content-Security-Policy" content="${csp}" />\n`;
      return html.replace('<meta name="theme-color"', `${metaTag}    <meta name="theme-color"`);
    },
  };
}

const buildHash = resolveBuildHash();
const buildTime = process.env.VITE_BUILD_TIME?.trim() || new Date().toISOString();

export default defineConfig({
  base: isMobile ? './' : '/',
  define: {
    __BUILD_HASH__: JSON.stringify(buildHash),
    __BUILD_TIME__: JSON.stringify(buildTime),
  },
  resolve: isMobile
    ? {
        alias: {
          'virtual:pwa-register/react': resolve(import.meta.dirname, 'src/pwa-register-noop.ts'),
        },
      }
    : undefined,
  plugins: [
    react(),
    tailwindcss(),
    ...(isMobile
      ? [mobileCspPlugin()]
      : [
          VitePWA({
            registerType: 'prompt',
            includeAssets: ['icons/apple-touch-icon.png', 'icons/icon.svg'],
            manifest: {
              id: '/',
              name: 'Gamelife',
              short_name: 'Gamelife',
              start_url: '/?source=pwa',
              scope: '/',
              display: 'standalone',
              orientation: 'portrait',
              background_color: '#05070D',
              theme_color: '#05070D',
              icons: [
                {
                  src: '/icons/icon-192.png',
                  sizes: '192x192',
                  type: 'image/png',
                },
                {
                  src: '/icons/icon-512.png',
                  sizes: '512x512',
                  type: 'image/png',
                },
                {
                  src: '/icons/maskable-512.png',
                  sizes: '512x512',
                  type: 'image/png',
                  purpose: 'maskable',
                },
              ],
            },
            workbox: {
              globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
              navigateFallback: 'index.html',
              navigateFallbackDenylist: [/^\/api\//, /^\/\.well-known\//],
              runtimeCaching: [
                {
                  // Never cache Supabase responses to avoid stale or leaked authenticated data.
                  urlPattern: /^https:\/\/[^/]+\.supabase\.co(\/|$)/i,
                  handler: 'NetworkOnly',
                },
                {
                  urlPattern: /^http:\/\/(127\.0\.0\.1|localhost):54321(\/|$)/i,
                  handler: 'NetworkOnly',
                },
              ],
            },
            devOptions: {
              enabled: false,
            },
          }),
        ]),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
          'supabase-vendor': ['@supabase/supabase-js'],
          'dexie-vendor': ['dexie', 'dexie-react-hooks'],
        },
      },
    },
  },
  server: {
    host: true,
    port: 5173,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
