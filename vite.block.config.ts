import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'

/* A small second build: one page that renders any installed block by id. The
   native app serves it from its own asset origin, so every URL is rooted at
   /assets/blocks/web/ and no Cloudflare Worker is involved. */
export default defineConfig({
  base: '/assets/blocks/web/',
  publicDir: false,
  define: { __BUILD_TAG__: JSON.stringify('apk') },
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      'next/image': fileURLToPath(new URL('./src/lib/next-image.tsx', import.meta.url)),
      'next/link': fileURLToPath(new URL('./src/lib/next-link.tsx', import.meta.url)),
      'next/navigation': fileURLToPath(new URL('./src/lib/next-navigation.ts', import.meta.url)),
    },
  },
  build: {
    outDir: 'dist/block',
    emptyOutDir: true,
    target: 'es2020',
    sourcemap: false,
    rollupOptions: { input: 'block-preview.html' },
  },
})
