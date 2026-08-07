import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: process.env.DEPLOY_TARGET === 'github-pages'
    ? '/partial-derivatives-visualization/'
    : '/',
  plugins: [react()],
  build: {
    // Three.js is intentionally the core of this single-scene application.
    chunkSizeWarningLimit: 1100,
  },
})
