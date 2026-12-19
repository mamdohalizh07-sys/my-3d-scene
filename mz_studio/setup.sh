#!/usr/bin/env bash
# MZ AI 3D STUDIO - one-shot environment setup (Ubuntu 24.04, no GPU needed).
# Idempotent: safe to run again. Run from anywhere:  bash mz_studio/setup.sh
set -euo pipefail
cd "$(dirname "$0")"
BLENDER_MCP_COMMIT=4cae3ff6fd797c89a04a954a27f837d7dbcebc78   # ahujasid/mcp-for-blender, pinned

echo "== 1/6 system packages (ffmpeg, Mesa EGL for EEVEE/Workbench, espeak-ng, Arabic fonts, node)"
if command -v apt-get >/dev/null; then
  SUDO=""; [ "$(id -u)" -ne 0 ] && SUDO="sudo"
  $SUDO apt-get update -qq
  DEBIAN_FRONTEND=noninteractive $SUDO apt-get install -y -qq ffmpeg libegl1 libegl-mesa0 libgl1-mesa-dri libgles2 \
    mesa-vulkan-drivers libxkbcommon0 libsm6 libxi6 libxrender1 libxxf86vm1 espeak-ng fonts-noto-core fonts-dejavu-core git curl nodejs npm >/dev/null
fi

echo "== 2/6 Python venv with Blender as a module (bpy 5.3.1 needs Python 3.13)"
command -v uv >/dev/null || curl -LsSf https://astral.sh/uv/install.sh | sh
export PATH="$HOME/.local/bin:$PATH"
[ -x .venv/bin/python ] || uv venv .venv --python 3.13 -q
uv pip install -q --python .venv/bin/python -r requirements.txt

echo "== 3/6 Piper voices (Arabic + English) from Hugging Face"
mkdir -p data/voices
for v in ar/ar_JO/kareem/medium/ar_JO-kareem-medium en/en_US/ryan/medium/en_US-ryan-medium; do
  n=$(basename "$v")
  for ext in onnx onnx.json; do
    [ -s "data/voices/$n.$ext" ] || curl -sfL -o "data/voices/$n.$ext" "https://huggingface.co/rhasspy/piper-voices/resolve/main/$v.$ext"
  done
done

echo "== 4/6 node tools (Draco/meshopt GLB decoder)"
(cd tools && npm install --silent --no-audit --no-fund)

echo "== 5/6 Blender MCP add-on (ahujasid/mcp-for-blender @ ${BLENDER_MCP_COMMIT:0:7})"
mkdir -p mcp/vendor
if [ ! -s mcp/vendor/blender_mcp_addon.py ]; then
  curl -sfL -o mcp/vendor/blender_mcp_addon.py "https://raw.githubusercontent.com/ahujasid/blender-mcp/${BLENDER_MCP_COMMIT}/addon.py"
  curl -sfL -o mcp/vendor/LICENSE-blender-mcp "https://raw.githubusercontent.com/ahujasid/blender-mcp/${BLENDER_MCP_COMMIT}/LICENSE"
fi

echo "== 6/6 self-test"
bash tests/run_tests.sh --quick
