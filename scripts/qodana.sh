#!/bin/bash
# Qodana's Python inspections on pipeline/ and scripts/ with the repo's qodana.yaml; fails on any problem.
# Needs Docker (the linter runs in its image). Installs the Qodana CLI into ~/.local/bin when it is missing.
set -e
cd "$(dirname "$0")/.."
export PATH="$HOME/.local/bin:$PATH"
if ! command -v qodana >/dev/null; then
  curl -fsSL https://jb.gg/qodana-cli/install | bash
fi
qodana scan --project-dir . --fail-threshold 0 --print-problems    # reads ./qodana.yaml
