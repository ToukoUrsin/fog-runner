#!/bin/bash
# Counts, from git, the commits that name Junie as co-author and the lines they added to the game (web/), the server,
# scripts/, tests/ and pipeline/, against every commit up to REV (default HEAD). Usage: bash scripts/authorship.sh [REV]
set -e
cd "$(dirname "$0")/.."
DIRS="web server scripts tests pipeline"
total=0; junie=0; tl=0; jl=0
for h in $(git rev-list "${1:-HEAD}"); do
  n=$(git show --numstat --format= "$h" -- $DIRS | awk '$1 != "-" {a += $1} END {print a + 0}')
  total=$((total + 1)); tl=$((tl + n))
  if git log -1 --format=%B "$h" | grep -qi '^Co-authored-by: Junie'; then junie=$((junie + 1)); jl=$((jl + n)); fi
done
echo "commits with Junie as co-author: $junie of $total"
echo "lines added to $DIRS by those commits: $jl of $tl"
