import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  worker: {
    format: 'es',
    // An iPhone runs the worker twice, and loses its messages, if the scenes import the engine from the worker's own file
    rollupOptions: { output: { manualChunks: (id) => (id.endsWith('scenes/engine.js') ? 'engine' : undefined) } },
  },
  // One stylesheet, so ready-made pages arrive already styled
  build: { cssCodeSplit: false },
})
