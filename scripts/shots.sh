#!/bin/bash
# Build the test build, serve it, take the screenshots (remote sandbox only).
set -e
npm run build:test >/dev/null
npx playwright install --with-deps chromium >/dev/null 2>&1 || npx playwright install chromium >/dev/null
WEB_ROOT=web/dist-test PORT=8090 node server/server.mjs & S=$!
sleep 1
node scripts/shots.mjs http://localhost:8090 shots
kill $S
