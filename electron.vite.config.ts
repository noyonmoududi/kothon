import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'electron-vite'

const shared = resolve(import.meta.dirname, 'src/shared')

export default defineConfig({
  main: {
    resolve: { alias: { '@shared': shared } },
  },
  renderer: {
    resolve: {
      alias: { '@': resolve(import.meta.dirname, 'src/renderer'), '@shared': shared },
    },
    plugins: [react()],
  },
})
