import { copyFile } from 'node:fs/promises'
import { resolve } from 'node:path'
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

export default defineConfig({
  plugins: [react(), notFoundPage()],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
})
