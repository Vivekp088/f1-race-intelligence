#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

if command -v uv >/dev/null 2>&1; then
  uv python install 3.11
  uv venv --python 3.11 --managed-python --clear .venv
  uv pip install --python .venv/bin/python -r requirements.txt
else
  echo "uv is recommended for Intel macOS, to avoid Homebrew Python ensurepip issues."
  echo "Install from https://docs.astral.sh/uv/getting-started/installation/"
  echo "Then re-run: bash setup_mac.sh"
  exit 1
fi

mkdir -p upstream
if ! test -d upstream/f1-race-replay; then
  git clone https://github.com/IAmTomShaw/f1-race-replay.git upstream/f1-race-replay
fi

printf '\nSetup complete. Run:\n  source .venv/bin/activate\n  python -m streamlit run app.py\n\n'
