import { copyFile, readdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { brotliCompressSync } from 'node:zlib'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Static hosts answer a wrong address with 404.html. It is the same page, and the game shows its own 404 there.
function notFoundPage() {
  let out
  return {
    name: 'not-found-page',
    apply: 'build',
    configResolved(config) { out = resolve(config.root, config.build.outDir) },
    closeBundle: () => copyFile(resolve(out, 'index.html'), resolve(out, '404.html')),
  }
}

// Leaves a compressed copy next to each big file. backend/services/site.js sends it, at about a quarter of the size.
function smallCopies() {
  let assets
  return {
    name: 'small-copies',
    apply: 'build',
    configResolved(config) { assets = resolve(config.root, config.build.outDir, config.build.assetsDir) },
    async closeBundle() {
      const names = (await readdir(assets)).filter((name) => /\.(js|css)$/.test(name))
      await Promise.all(names.map(async (name) => writeFile(resolve(assets, `${name}.br`), brotliCompressSync(await readFile(resolve(assets, name))))))
    },
  }
}

export default defineConfig({
  plugins: [react(), notFoundPage(), smallCopies()],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
})
