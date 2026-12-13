import { defineConfig } from 'tsdown'

export default defineConfig({
  entry: ['src/index.ts', 'src/debug.ts', 'src/server.ts', 'src/element.ts'],
  format: 'esm',
  platform: 'neutral',
  dts: true,
  sourcemap: true,
  clean: true,
})
