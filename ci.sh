#!/bin/bash
# Checks run on a clean remote machine: type check, builds, unit tests, then the browser tests when data exists.
set -e
npm install --no-audit --no-fund >/dev/null 2>&1 || npm install --no-audit --no-fund
npm run typecheck
npm run build
npm run build:test
# the scoreboard server and the pipeline tests need no GRID data, so they always run
npx vitest run tests/server.test.ts tests/lan.test.ts tests/qr.test.ts tests/line.test.ts
python3 -m pip install -q pytest numpy >/dev/null 2>&1 || true
python3 -m pytest -q pipeline/tests
if [ -f web/public/data/index.json ]; then
  npx vitest run
  if [ "${E2E:-1}" = "1" ]; then
    npx playwright install --with-deps chromium >/dev/null 2>&1 || npx playwright install chromium
    npx playwright test
  fi
fi
