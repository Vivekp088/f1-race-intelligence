#!/usr/bin/env bash
# macOS / Linux setup. Uses a project-local uv-managed Python, never Homebrew's ensurepip.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../.."

if ! command -v uv >/dev/null 2>&1; then
  echo "uv is required. Install it from https://docs.astral.sh/uv/getting-started/installation/"
  exit 1
fi

uv python install 3.11
if ! test -x .venv/bin/python; then
  uv venv --python 3.11 --managed-python .venv
fi

.venv/bin/python -c 'import sys; assert sys.version_info[:2] == (3, 11), "The existing .venv must use Python 3.11. Back it up before rebuilding."'
uv pip install --python .venv/bin/python -r requirements.txt
if [[ "$#" -ge 1 && "$1" == "--dev" ]]; then
  uv pip install --python .venv/bin/python -r requirements/dev.txt
fi
uv pip check --python .venv/bin/python
printf '\nSetup complete.\nRun: .venv/bin/python -m streamlit run app.py\nOpen: http://localhost:8501\n'
