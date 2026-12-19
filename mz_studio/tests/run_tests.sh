#!/usr/bin/env bash
# MZ AI 3D STUDIO self-test. Every check is executed for real; prints PASS/FAIL per tool.
#   bash tests/run_tests.sh           quick checks + a preview-only pipeline run
#   bash tests/run_tests.sh --quick   quick checks only
cd "$(dirname "$0")/.."
PY=.venv/bin/python
T=$(mktemp -d)
pass=0; fail=0
check() { local name="$1"; shift; if out=$("$@" 2>&1); then echo "PASS  $name"; pass=$((pass+1)); else echo "FAIL  $name"; echo "$out" | tail -5 | sed 's/^/      /'; fail=$((fail+1)); fi; }

check "Blender (bpy) import"            $PY -c "import bpy; assert bpy.app.version >= (5,0,0); print(bpy.app.version_string)"
check "Blender headless Cycles render"  $PY -c "
import bpy; s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.samples=4
s.render.resolution_x=108; s.render.resolution_y=192; s.render.filepath='$T/c.png'; bpy.ops.render.render(write_still=True)
import os; assert os.path.getsize('$T/c.png')>1000"
check "Blender procedural -> GLB"       $PY blender/convert.py procedural car $T/car.glb
check "glTF/GLB import (bpy)"           $PY -c "import bpy; bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath='$T/car.glb'); assert len(bpy.data.objects)>3"
check "FFmpeg libx264 + aac + libass"   bash -c "ffmpeg -hide_banner -encoders | grep -q libx264 && ffmpeg -hide_banner -filters | grep -q ' ass ' && ffmpeg -v error -f lavfi -i testsrc=s=108x192:d=1 -f lavfi -i sine=d=1 -c:v libx264 -c:a aac -shortest $T/t.mp4"
check "Piper TTS Arabic"                $PY -c "from core import audio; d=audio.tts('مرحبا بكم','ar','$T/v.wav'); assert d>0.3, d"
check "Piper TTS English"               $PY -c "from core import audio; d=audio.tts('Hello there','en','$T/e.wav'); assert d>0.3, d"
check "Music / SFX synthesis"           $PY -c "from core import audio; import numpy as np; m=audio.music('epic',6); assert m.shape[1]==2 and np.abs(m).max()>0.1"
check "Scenario parser (ar/en)"         $PY -c "
from core.script_parser import parse
s=parse('سيارة الشرطة تطارد الشاحنة في شوارع المدينة ليلاً'); assert len(s['scenes'])==5 and s['scenes'][0]['objects'][0]['concept']=='police_car' and s['time']=='night'
s=parse('Scene 1: a ship at sea.\nScene 2: a crane lifts boxes.'); assert len(s['scenes'])==2"
check "Poly Haven API"                  $PY -c "from core import assets; r=assets.search('chair',sources=['polyhaven'])['results']['polyhaven']; assert r and r[0]['license']=='CC0'"
check "Objaverse (Hugging Face) index"  $PY -c "from core import assets; r=assets.search('chair',sources=['objaverse'])['results']['objaverse']; assert r, r"
check "Draco GLB decoder (node)"        bash -c "node -e \"import('@gltf-transform/core').then(()=>console.log('ok'))\" --prefix tools 2>/dev/null || (cd tools && node -e \"import('@gltf-transform/core').then(()=>console.log('ok'))\")"
check "Asset fallback (unknown object)" $PY -c "from core import assets; p,i=assets.fetch('xyzunknownthing'); assert i['source']=='procedural' and p.exists()"
check "MZ MCP server (stdio)"           $PY tests/mcp_client_test.py
check "Web UI (pages, plan, queue, cancel, delete)" $PY tests/web_ui_test.py
check "Blender MCP add-on present"      test -s mcp/vendor/blender_mcp_addon.py

if [ "$1" != "--quick" ]; then
  check "Pipeline preview stills"       $PY mz.py make "قارب صغير في البحر" --preview-only --no-voice --max-scenes 2 --name selftest_preview
fi
echo "---- $pass passed, $fail failed"
rm -rf "$T"
[ $fail -eq 0 ]
