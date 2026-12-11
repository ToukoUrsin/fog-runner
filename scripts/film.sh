#!/bin/bash
# Capture the booth's frames for the film (remote sandbox only), then encode each segment.
set -e
npm run build:test >/dev/null
npx playwright install --with-deps chromium >/dev/null 2>&1 || npx playwright install chromium >/dev/null
WEB_ROOT=web/dist-test PORT=8090 node server/server.mjs & S=$!
sleep 1
rm -rf film && node scripts/film.mjs http://localhost:8090 film
kill $S
command -v ffmpeg >/dev/null || (apt-get update -qq && apt-get install -y -qq ffmpeg >/dev/null 2>&1) || (sudo apt-get update -qq && sudo apt-get install -y -qq ffmpeg >/dev/null 2>&1) || true
if command -v ffmpeg >/dev/null; then
  for d in film/*/; do n=$(basename $d); ffmpeg -loglevel error -y -framerate 30 -i $d/f%05d.jpg -c:v libx264 -crf 12 -pix_fmt yuv420p film/$n.mp4 && rm -rf $d; done
fi
ls -la film
