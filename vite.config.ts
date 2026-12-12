import { cloudflare } from '@cloudflare/vite-plugin'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { gzipSync } from 'node:zlib'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig, type Plugin } from 'vite'

/*
  The dev server serves every module uncompressed. The lab's entry graph is
  about 20 MB (lucide-react 4.5 MB, three 3 MB, motion 3.7 MB, radix 1.5 MB),
  which a phone never finishes loading, so the catalogue looks empty. Gzip the
  module responses in development the way a built site is served.
*/
function devCompression(): Plugin {
  return {
    name: 'lab-dev-compression',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const accepts = String(req.headers['accept-encoding'] ?? '')
        if (!accepts.includes('gzip') || !/\.(?:[cm]?[jt]sx?|css|html|json|svg)(?:\?|$)/.test(req.url ?? '')) {
          return next()
        }
        /* Modules come from sirv as a stream, so catch writes too, not just a
           single end() buffer. Dev only; the whole file is already in memory
           in the browser's request either way. */
        const chunks: Buffer[] = []
        const write = res.write.bind(res)
        const end = res.end.bind(res)
        res.write = ((chunk: unknown, encoding?: unknown, callback?: unknown) => {
          /* A stream can end after the app already wrote a header, and a
             browser can abort a preview mid-response. Pass those through so
             the dev server never dies on a second writeHead. */
          if (res.headersSent) return write(chunk as Buffer, encoding as BufferEncoding, callback as () => void)
          if (typeof chunk === 'string' || Buffer.isBuffer(chunk)) {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, (encoding as BufferEncoding) ?? 'utf8'))
            if (typeof encoding === 'function') (encoding as () => void)()
            else if (typeof callback === 'function') (callback as () => void)()
            return true
          }
          return write(chunk as Buffer, encoding as BufferEncoding, callback as () => void)
        }) as typeof res.write
        res.end = ((chunk?: unknown, encoding?: unknown, callback?: unknown) => {
          if (res.headersSent || res.writableEnded) {
            return end(chunk as Buffer, encoding as BufferEncoding, callback as () => void)
          }
          if (typeof chunk === 'string' || Buffer.isBuffer(chunk)) {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, (encoding as BufferEncoding) ?? 'utf8'))
          }
          if (typeof chunk === 'function') callback = chunk
          const body = Buffer.concat(chunks)
          if (body.length > 1024 && res.statusCode === 200) {
            res.setHeader('Content-Encoding', 'gzip')
            res.setHeader('Vary', 'Accept-Encoding')
            res.removeHeader('Content-Length')
            res.removeHeader('ETag')
            return end(gzipSync(body), callback as () => void)
          }
          return end(body, callback as () => void)
        }) as typeof res.end
        next()
      })
    },
  }
}

export default defineConfig(({ command, mode }) => {
  /* The APK build is a plain static bundle served from the WebView asset
     origin. It needs no Worker, no edge runtime and no absolute site base. */
  const apk = mode === 'apk'
  return {
  /* Compression is first so it wraps every module response. The Cloudflare
     plugin only runs the Worker on build; in development it fronts the whole
     dev server and bypasses the response pipeline. */
  define: { __BUILD_TAG__: JSON.stringify(apk ? 'apk' : 'dev') },
  plugins: [devCompression(), react(), tailwindcss(), ...(command === 'serve' || apk ? [] : [cloudflare()])],
  build: apk
    ? { outDir: 'dist/apk', emptyOutDir: true, target: 'es2020', sourcemap: false }
    : undefined,
  // The registry components installed from beUI, React Bits, blocks.so and
  // Bencho import through the `@/` alias in components.json and tsconfig.json.
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      /* App-router blocks installed from blocks.so keep their imports; this
         Vite app supplies the three modules they expect. */
      'next/image': fileURLToPath(new URL('./src/lib/next-image.tsx', import.meta.url)),
      'next/link': fileURLToPath(new URL('./src/lib/next-link.tsx', import.meta.url)),
      'next/navigation': fileURLToPath(new URL('./src/lib/next-navigation.ts', import.meta.url)),
    },
  },
  server: {
    // The cloud preview panel only reaches this reserved port, and only through
    // the *.freebuff.site / *.agent37.app hostnames. Both belong here so a plain
    // `bun run dev` is previewable without exporting anything first.
    port: 3000,
    strictPort: true,
    host: '0.0.0.0',
    allowedHosts: ['.freebuff.site', '.agent37.app'],
    // Transform the entry graph up front so the first request after a restart
    // does not pay for it module by module.
    warmup: { clientFiles: ['./src/main.tsx', './src/studio.ts', './src/app/studio/Block.tsx'] },
  },
  }
})
