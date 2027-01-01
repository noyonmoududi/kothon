import { resolve } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'electron-vite'
import type { Plugin } from 'vite'
import { contentSecurityPolicy } from './src/shared/csp'

const shared = resolve(import.meta.dirname, 'src/shared')

const csp: Plugin = {
  name: 'kothon-csp',
  transformIndexHtml: (_html, context) => [
    {
      tag: 'meta',
      attrs: {
        'http-equiv': 'Content-Security-Policy',
        content: contentSecurityPolicy(context.server !== undefined),
      },
      injectTo: 'head-prepend',
    },
  ],
}

export default defineConfig({
  main: {
    resolve: { alias: { '@shared': shared } },
  },
  preload: {
    resolve: { alias: { '@shared': shared } },
    build: {
      // A sandboxed preload must be CommonJS and cannot require packages, so bundle them.
      externalizeDeps: false,
      rollupOptions: { output: { format: 'cjs', entryFileNames: '[name].cjs' } },
    },
  },
  renderer: {
    resolve: {
      alias: { '@': resolve(import.meta.dirname, 'src/renderer'), '@shared': shared },
    },
    plugins: [react(), tailwindcss(), csp],
    // Inlined assets become data: URLs, which the CSP blocks for fonts.
    build: {
      assetsInlineLimit: 0,
      rollupOptions: {
        input: {
          index: resolve(import.meta.dirname, 'src/renderer/index.html'),
          overlay: resolve(import.meta.dirname, 'src/renderer/overlay.html'),
          edit: resolve(import.meta.dirname, 'src/renderer/edit.html'),
        },
      },
    },
  },
})
