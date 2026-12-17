import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// The backend port and the frontend port can be changed by the end-to-end
// tests, so they run next to `npm run dev` without touching it.
const backendPort = process.env.ACCOUNTABLE_BACKEND_PORT ?? '8000';
const frontendPort = Number(process.env.ACCOUNTABLE_FRONTEND_PORT ?? '5173');

export default defineConfig({
  plugins: [react()],
  cacheDir: process.env.ACCOUNTABLE_VITE_CACHE ?? 'node_modules/.vite',
  server: {
    host: 'localhost',
    port: frontendPort,
    strictPort: true,
    proxy: {
      // Keep the browser's Host header: the backend refuses a write whose
      // Origin isn't the page's own (backend/accountable/guard.py).
      '/api': { target: `http://127.0.0.1:${backendPort}`, changeOrigin: false },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    unstubGlobals: true,
    css: false,
    coverage: {
      provider: 'istanbul',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/test/**'],
      thresholds: { lines: 80, statements: 80, functions: 80, branches: 80 },
    },
  },
});
