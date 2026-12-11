#!/bin/bash
# Runs on a remote machine: clones the public GRID starter data (never on the dev box), extracts Cloud9 Kia games,
# builds the footprint map from every game, finds and tunes the levels, then publishes the game's data folder.
set -e
HERE=$PWD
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
du -sh out web_data
