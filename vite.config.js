import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // works from any folder, inside Playvora, and inside Capacitor
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 3000,
    rollupOptions: {
      output: { manualChunks: (id) => (id.includes('@babylonjs') ? 'babylon' : undefined) },
    },
  },
  test: { include: ['tests/**/*.test.js'] },
});
