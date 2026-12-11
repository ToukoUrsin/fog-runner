#!/bin/bash
# Remote machine only: fetch the public GRID starter files for Cloud9 Kia series, extract, then tune one shard (SHARD=k/n)
# or merge the shards and publish (MERGE=n).
set -e
pip -q install zstandard numpy scipy pillow >/dev/null 2>&1 || true
if [ ! -d /tmp/g ]; then
  git clone -q --filter=blob:none --sparse https://github.com/cloud9esports/stl-hackathon-2026-grid-starter.git /tmp/g
  SP="/meta/ $(cut -d, -f6 c9_series.csv | sed 's#^#/#' | tr '\n' ' ')"
  (cd /tmp/g && git sparse-checkout set --no-cone $SP >/dev/null)
fi
C9FILES=$(cut -d, -f6 c9_series.csv | sed 's#^#/tmp/g/#')
python3 extract.py /tmp/g/meta/games.csv $C9FILES
if [ -n "$MERGE" ]; then
  rm -rf out/levels
  python3 levels.py
  rm -rf web_data && python3 publish.py web_data
  du -sh out web_data
else
  python3 levels.py
fi
