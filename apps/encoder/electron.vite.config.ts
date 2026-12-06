import { defineConfig } from 'electron-vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  main: {
    build: { externalizeDeps: { exclude: ['@fala/tokens'] } },
  },
  // Sandboxed preload scripts must be CommonJS.
  preload: {
    build: { rollupOptions: { output: { format: 'cjs', entryFileNames: '[name].js' } } },
  },
  renderer: {
    plugins: [
      react(),
      { name: 'csp-dev-only-ws', apply: 'build', transformIndexHtml: (html: string) => html.replace(' ws:', '') },
    ],
    worker: { format: 'es' },
  },
});
