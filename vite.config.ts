import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    target: 'es2022', sourcemap: false, chunkSizeWarningLimit: 900,
    rollupOptions: { input: { main: 'index.html', workshop: 'workshop.html', game: 'game.html', apt: 'apt.html' } },
  },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
} as any);
