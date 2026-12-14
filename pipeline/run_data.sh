#!/bin/bash
# Runs on a remote machine: clones the public GRID starter data (never on the dev box), extracts Cloud9 Kia games,
# builds the footprint map from every game, finds and tunes the levels, re-runs the bots and the chase gate (Tasks 23
# and 24), then installs the game's data folder in web/public/data. Run from anywhere: pipeline/run_data.sh
set -e
cd "$(dirname "$0")"
pip -q install zstandard numpy scipy pillow >/dev/null 2>&1 || true
if [ ! -d /tmp/g ]; then
  git clone -q --filter=blob:none --sparse https://github.com/cloud9esports/stl-hackathon-2026-grid-starter.git /tmp/g
  if [ -f out/foot50.npy ]; then
    SP="/meta/ $(cut -d, -f6 c9_series.csv | sed 's#^#/#' | tr '\n' ' ')"
  else
    SP="/meta/ /lol/"
  fi
  (cd /tmp/g && git sparse-checkout set --no-cone $SP >/dev/null)
fi
mkdir -p out
[ -f out/foot50.npy ] || python3 footprints.py /tmp/g/lol
C9FILES=$(cut -d, -f6 c9_series.csv | sed 's#^#/tmp/g/#')
python3 extract.py /tmp/g/meta/games.csv $C9FILES
rm -rf out/levels
python3 levels.py
rm -rf web_data && python3 publish.py web_data
python3 rebot.py web_data
python3 publish.py --chase web_data
# Task 42.2: the arrow follower's rate on every shipped level (out/arrow_rates.json, Node 22.18+) into the index as
# arrow_rate: level 1 is drawn only from levels it gets out of 80% of the time (web/src/daily.ts isGuided)
(cd .. && node scripts/arrow.mjs pipeline/web_data)
python3 publish.py --index web_data
du -sh out web_data
rm -rf ../web/public/data && cp -r web_data ../web/public/data
