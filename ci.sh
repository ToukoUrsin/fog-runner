#!/bin/bash
# Checks run on drun (never on the dev box): type check, builds, unit tests, then the browser tests when data exists.
set -e
npm install --no-audit --no-fund >/dev/null 2>&1 || npm install --no-audit --no-fund
npm run typecheck
npm run build
npm run build:test
# the scoreboard server needs no GRID data, so its tests always run
npx vitest run tests/server.test.ts
if [ -f web/public/data/index.json ]; then
  npx vitest run
  if [ "${E2E:-1}" = "1" ]; then
    npx playwright install --with-deps chromium >/dev/null 2>&1 || npx playwright install chromium
    npx playwright test
  fi
fi
