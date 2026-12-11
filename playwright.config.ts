import { defineConfig } from '@playwright/test';
const BASE = 'http://127.0.0.1:8090';
// Two views of the same booth. "flat" runs every booth test in the 2D view (the test build reads fog-view from
// localStorage, as ?view=flat). "slab" runs the 3D checks and the booth soak in the slab view, on software WebGL2.
// The slab project runs after the flat one, not beside it: software WebGL takes whole CPU cores, and the flat booth
// tests run the game clock at 20-30x, where a starved page misses its frames and its timed presses.
// Both projects ask the test build's speed guard not to act (fog-guard=off): their frames are slow on purpose. It
// still measures, and the slow-device test turns it on with __fog.slow().
const guardOff = { name: 'fog-guard', value: 'off' };
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 120000,
  use: { baseURL: BASE, viewport: { width: 1920, height: 1080 } },
  projects: [
    {
      name: 'flat',
      testIgnore: 'slab.spec.ts',
      use: { storageState: { cookies: [], origins: [{ origin: BASE, localStorage: [{ name: 'fog-view', value: 'flat' }, guardOff] }] } },
    },
    {
      name: 'slab',
      dependencies: ['flat'],
      testMatch: ['slab.spec.ts', 'booth.spec.ts'],
      grep: /slab view|booth loop/,
      use: {
        storageState: { cookies: [], origins: [{ origin: BASE, localStorage: [guardOff] }] },
        launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] },
      },
    },
  ],
  webServer: { command: 'WEB_ROOT=web/dist-test PORT=8090 node server/server.mjs', url: `${BASE}/healthz`, reuseExistingServer: false },
});
