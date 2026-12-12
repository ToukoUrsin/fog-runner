#!/bin/bash
# Qodana's Python inspections on pipeline/ and scripts/ with the repo's qodana.yaml; fails on any problem.
# Runs natively (no Docker): the CLI downloads Qodana for Python Community (QDPYC) itself. Installs the Qodana CLI into
# ~/.local/bin when it is missing.
set -e
cd "$(dirname "$0")/.."
export PATH="$HOME/.local/bin:$PATH"
if ! command -v qodana >/dev/null; then
  curl -fsSL https://jb.gg/qodana-cli/install | bash
fi
# the pipeline's own packages, so the inspections resolve numpy and the rest
python3 -m pip install -q --user -r pipeline/requirements.txt 2>/dev/null || python3 -m pip install -q -r pipeline/requirements.txt
qodana scan --project-dir . --ide QDPYC --results-dir "${QODANA_RESULTS:-.qodana-results}" --disable-update-checks \
  --fail-threshold 0 --print-problems    # reads ./qodana.yaml
