import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@tauri-apps/plugin-sql': path.resolve(__dirname, './src/lib/database/mock-sql-plugin.ts'),
    },
  },
  optimizeDeps: {
    exclude: ['@tauri-apps/api', '@tauri-apps/plugin-sql'],
  },
  build: {
    rollupOptions: {
      external: ['@tauri-apps/api', '@tauri-apps/plugin-sql'],
    },
  },
})
