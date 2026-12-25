import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The app lives in src/. It reads the YAML in ../data at build time (bundled
// via import.meta.glob), so every push to main redeploys with the latest weeks.
export default defineConfig({
  root: 'src',
  base: '/meal-planner/', // GitHub Pages serves the repo at /<repo-name>/
  plugins: [react()],
  build: {
    outDir: '../dist',
    emptyOutDir: true,
  },
  // Allow the dev server to read ../data (outside the src/ root).
  server: { fs: { allow: ['..'] } },
})
