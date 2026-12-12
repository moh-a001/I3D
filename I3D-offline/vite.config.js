import { defineConfig } from 'vite';
export default defineConfig({
  base: './',
  build: { outDir: 'dist', emptyOutDir: true, target: 'chrome87', chunkSizeWarningLimit: 2500 }
});
