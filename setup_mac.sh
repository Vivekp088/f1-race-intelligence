#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
if ! command -v uv >/dev/null 2>&1; then
  echo 'Install standalone uv from https://docs.astral.sh/uv/getting-started/installation/ then rerun this script.'
  exit 1
fi
if ! test -x .venv/bin/python; then
  uv venv --python 3.11 --managed-python .venv
fi
.venv/bin/python -c 'import sys; assert sys.version_info[:2] == (3, 11), "This project requires Python 3.11"'
uv pip install --python .venv/bin/python -r requirements.txt
uv pip check --python .venv/bin/python
printf '\nStart with: .venv/bin/python -m streamlit run app.py\n'
