import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';

const here = (f: string) => fileURLToPath(new URL(f, import.meta.url));

// the casual player's median session in seconds, measured by scripts/runlength.mjs into numbers.json (scripts/measure.py);
// null until it has been measured, and the attract screen then leaves its run-length line out
function runMedian(): number | null {
  const file = here('../numbers.json');
  if (!fs.existsSync(file)) return null;
  const m = JSON.parse(fs.readFileSync(file, 'utf8')).run_length_s?.casual?.median;
  return typeof m === 'number' ? m : null;
}

// three pages (the game, the second-monitor board and the line's phone page) and the service worker, kept at the
// site root as sw.js
export default defineConfig({
  base: './',
  define: { __RUN_MEDIAN_S__: JSON.stringify(runMedian()) },
  build: {
    outDir: 'dist',
    target: 'es2020',
    rollupOptions: {
      input: { main: here('index.html'), board: here('board.html'), call: here('call.html'), sw: here('sw.js') },
      output: { entryFileNames: chunk => (chunk.name === 'sw' ? 'sw.js' : 'assets/[name]-[hash].js') },
    },
  },
});
