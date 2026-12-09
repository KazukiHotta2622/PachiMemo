import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    // ホーム画面に追加して、アプリのように全画面で起動できるようにする
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'PachiMemo',
        short_name: 'PachiMemo',
        description: 'パチスロの実践を、方眼の記録表に1行ずつ記録するアプリ',
        lang: 'ja',
        start_url: '/',
        display: 'standalone',
        background_color: '#f7f6f3',
        theme_color: '#c41e3a',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
})
