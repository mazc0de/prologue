import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname, './src') },
  },
  // Fixed so Supabase Auth redirect URLs stay valid (supabase/config.jsonc, dashboard URL Configuration).
  server: { port: 2345, strictPort: true },
  preview: { port: 2345, strictPort: true },
})
