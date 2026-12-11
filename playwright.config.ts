import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 120000,
  use: { baseURL: 'http://127.0.0.1:8090', viewport: { width: 1920, height: 1080 } },
  webServer: { command: 'WEB_ROOT=web/dist-test PORT=8090 node server/server.mjs', url: 'http://127.0.0.1:8090/healthz', reuseExistingServer: false },
});
