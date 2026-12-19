import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ command, mode }) => {
  const buildTarget = process.env.VITE_APP_TARGET || mode || 'web';
  const isNativePackage = buildTarget === 'capacitor' || buildTarget === 'electron';
  const base =
    buildTarget === 'electron'
      ? './'
      : buildTarget === 'capacitor' || command === 'serve'
        ? '/'
        : process.env.VITE_BASE_PATH || '/KrishiSathi-AI/';

  return {
    base,
    plugins: [
      react(),
      tailwindcss(),
      ...(!isNativePackage
        ? [
            VitePWA({
              registerType: 'autoUpdate',
              includeAssets: ['icon.svg', 'icon-192.png', 'icon-512.png'],
              manifest: {
                name: 'KrishiSathi AI — কৃষিসাথী AI',
                short_name: 'কৃষিসাথী AI',
                description: 'Your Farm Remembers. Your AI Advisor Guides.',
                theme_color: '#1B4332',
                background_color: '#FAF7F0',
                display: 'standalone',
                scope: base,
                start_url: base,
                icons: [
                  {
                    src: `${base}icon-192.png`,
                    sizes: '192x192',
                    type: 'image/png',
                  },
                  {
                    src: `${base}icon-512.png`,
                    sizes: '512x512',
                    type: 'image/png',
                  },
                  {
                    src: `${base}icon.svg`,
                    sizes: 'any',
                    type: 'image/svg+xml',
                    purpose: 'any maskable',
                  },
                ],
              },
              workbox: {
                globPatterns: ['**/*.{js,css,html,svg,png,ico}'],
                runtimeCaching: [
                  {
                    urlPattern: /^https:\/\/fonts\.(?:googleapis|gstatic)\.com\/.*/i,
                    handler: 'CacheFirst',
                    options: {
                      cacheName: 'google-fonts-cache',
                      expiration: {
                        maxEntries: 10,
                        maxAgeSeconds: 60 * 60 * 24 * 365,
                      },
                    },
                  },
                ],
              },
            }),
          ]
        : []),
    ],
    server: {
      port: 5173,
      proxy: {
        '/api': {
          target: 'http://127.0.0.1:8000',
          changeOrigin: true,
        },
      },
    },
  };
});
