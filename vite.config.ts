import { existsSync } from 'node:fs';
import { defineConfig } from 'vite';

export default defineConfig({
  // Baked in at build time so the page never asks for an avatar file that isn't there.
  define: { __HAS_AVATAR__: JSON.stringify(existsSync('public/models/avatar.glb')) },
  build: {
    target: 'es2022', sourcemap: false, chunkSizeWarningLimit: 900,
    rollupOptions: { input: { main: 'index.html', classic: 'classic.html', workshop: 'workshop.html', game: 'game.html' } },
  },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
} as any);
