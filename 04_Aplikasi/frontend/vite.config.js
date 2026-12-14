import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Hasil build masuk ke ../static supaya FastAPI bisa langsung menyajikannya.
export default defineConfig({
  plugins: [react()],
  build: { outDir: '../static', emptyOutDir: true, chunkSizeWarningLimit: 1500 },
  server: { proxy: { '/api': 'http://127.0.0.1:8000' } },
})
