/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: './',
  test: { include: ['src/**/*.test.ts'] },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Mi Anime',
        short_name: 'Mi Anime',
        description: 'Mi lista personal de animes, mangas, waifus y tier lists',
        lang: 'es',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#0F0D0E',
        theme_color: '#0F0D0E',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.hostname.endsWith('anili.st'),
            handler: 'CacheFirst',
            options: { cacheName: 'portadas', expiration: { maxEntries: 800, maxAgeSeconds: 60 * 60 * 24 * 90 } },
          },
          {
            urlPattern: ({ url }) => url.hostname.includes('fonts.g'),
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'fuentes' },
          },
        ],
      },
    }),
  ],
});
