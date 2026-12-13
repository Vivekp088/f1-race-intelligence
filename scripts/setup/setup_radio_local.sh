#!/bin/bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../.."
if ! command -v ffmpeg >/dev/null 2>&1; then
  echo 'FFmpeg is required for local audio decoding. Install an Intel-compatible prebuilt FFmpeg binary and add it to PATH.'
  exit 1
fi
uv pip install --python .venv/bin/python --only-binary :all: 'cmake>=3.22,<5'
if ! test -d upstream/whisper.cpp; then
  git clone --depth 1 --branch v1.7.6 https://github.com/ggml-org/whisper.cpp.git upstream/whisper.cpp
fi
.venv/bin/cmake -S upstream/whisper.cpp -B upstream/whisper.cpp/build -DCMAKE_BUILD_TYPE=Release -DGGML_METAL=OFF -DGGML_NATIVE=OFF -DWHISPER_BUILD_TESTS=OFF -DBUILD_SHARED_LIBS=OFF
.venv/bin/cmake --build upstream/whisper.cpp/build --config Release --target whisper-cli -j 2
if ! test -s upstream/whisper.cpp/models/ggml-tiny.en.bin; then
  bash upstream/whisper.cpp/models/download-ggml-model.sh tiny.en upstream/whisper.cpp/models
fi
printf '\nLocal transcription is ready. Restart Streamlit, then select Read transcript on a radio clip.\n'
