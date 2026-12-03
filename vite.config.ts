import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: '/manakeep/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        id: '/manakeep/',
        name: 'ManaKeep',
        short_name: 'ManaKeep',
        description: 'Your personal Magic collection and deck companion.',
        start_url: '/manakeep/',
        scope: '/manakeep/',
        display: 'standalone',
        background_color: '#10151c',
        theme_color: '#10151c',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        navigateFallback: 'index.html',
        runtimeCaching: [{
          urlPattern: /^https:\/\/cards\.scryfall\.io\//,
          handler: 'CacheFirst',
          options: { cacheName: 'manakeep-card-images', cacheableResponse: { statuses: [0, 200] }, expiration: { maxEntries: 300, maxAgeSeconds: 30 * 24 * 60 * 60 } },
        }],
      },
    }),
  ],
  test: { environment: 'jsdom', setupFiles: './src/test-setup.ts' },
})
