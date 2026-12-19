"""Central configuration for MZ AI 3D STUDIO."""
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent          # mz_studio/
REPO = ROOT.parent                                     # repository root (has the original GLBs)
PY = str(ROOT / ".venv" / "bin" / "python")           # interpreter that has bpy
PIPER = str(ROOT / ".venv" / "bin" / "piper")
DATA = ROOT / "data"
CACHE = DATA / "cache"
ASSET_DIR = DATA / "assets"            # normalized GLBs, one per concept/source
VOICES = DATA / "voices"
MUSIC_DIR = DATA / "music"             # drop your own royalty-free tracks here (optional)
OUTPUTS = ROOT / "outputs"

for d in (DATA, CACHE, ASSET_DIR, VOICES, MUSIC_DIR, OUTPUTS):
    d.mkdir(parents=True, exist_ok=True)

# Vertical 9:16 everywhere. Final video is always 1080x1920.
FINAL_W, FINAL_H = 1080, 1920
QUALITY = {
    #           render size     fps  cycles samples
    "preview":  dict(w=432,  h=768,  fps=24, samples=6,  bounces=2),
    "standard": dict(w=720,  h=1280, fps=24, samples=12, bounces=3),
    "final":    dict(w=1080, h=1920, fps=30, samples=32, bounces=4),
}

# Optional keys - never assumed. Each source is skipped when its key is missing.
POLYPIZZA_KEY = os.environ.get("POLYPIZZA_API_KEY", "")
SKETCHFAB_TOKEN = os.environ.get("SKETCHFAB_API_TOKEN", "")

HTTP_HEADERS = {"User-Agent": "MZ-AI-3D-Studio/1.0"}
