import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: null,
      includeAssets: ['favicon.ico', 'apple-touch-icon.png'],
      manifest: {
        name: "L' Rekap - KC Falatehan",
        short_name: "L' Rekap",
        description: "Aplikasi Rekap Akuisisi Livin' & Livin' Merchant",
        theme_color: '#ffffff',
        background_color: '#f8fafc',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        icons: [
          {
            src: '/ocr-icon.svg',
            sizes: 'any',
            type: 'image/svg+xml'
          },
          {
            src: '/ocr-icon.svg',
            sizes: 'any',
            type: 'image/svg+xml'
          }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,mjs,css,html,ico,png,svg,wasm,onnx,json,gz}'],
        // Workbox retires its own old precache entries; never touch application IndexedDB.
        cleanupOutdatedCaches: true,
        globIgnores: ['**/ocr-assets/v3/**'],
        maximumFileSizeToCacheInBytes: 32 * 1024 * 1024
      }
    })
  ]
});
