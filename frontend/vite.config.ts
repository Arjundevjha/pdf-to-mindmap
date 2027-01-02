import { copyFileSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

function copySpaRouteFallback(routes: string[]): Plugin {
  let outDir = 'dist'
  return {
    name: 'copy-spa-route-fallback',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir)
    },
    closeBundle() {
      const indexHtml = resolve(outDir, 'index.html')
      for (const route of routes) {
        const targetDir = resolve(outDir, route)
        mkdirSync(targetDir, { recursive: true })
        copyFileSync(indexHtml, resolve(targetDir, 'index.html'))
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), copySpaRouteFallback(['research', 'reset-password'])],
})
