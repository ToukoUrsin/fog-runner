import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

const here = (f: string) => fileURLToPath(new URL(f, import.meta.url));

// two pages (the game and the second-monitor board) and the service worker, kept at the site root as sw.js
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    target: 'es2020',
    rollupOptions: {
      input: { main: here('index.html'), board: here('board.html'), sw: here('sw.js') },
      output: { entryFileNames: chunk => (chunk.name === 'sw' ? 'sw.js' : 'assets/[name]-[hash].js') },
    },
  },
});
