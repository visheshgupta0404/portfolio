import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    target: 'es2022', sourcemap: false, chunkSizeWarningLimit: 900,
    rollupOptions: { input: { main: 'index.html', classic: 'classic.html', workshop: 'workshop.html', game: 'game.html' } },
  },
  test: { environment: 'node', include: ['tests/**/*.test.ts'], testTimeout: 30_000 },
} as any);
