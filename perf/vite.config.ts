import { resolve } from 'node:path'
import { defineConfig } from 'vite'

// Bundles the React side of the performance harness to perf/dist/react.js.
export default defineConfig({
  root: import.meta.dirname,
  logLevel: 'warn',
  define: { 'process.env.NODE_ENV': '"production"' },
  build: {
    outDir: resolve(import.meta.dirname, 'dist'),
    emptyOutDir: true,
    minify: true,
    lib: {
      entry: resolve(import.meta.dirname, 'react-harness.tsx'),
      formats: ['es'],
      fileName: () => 'react.js',
    },
  },
})
