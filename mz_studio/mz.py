#!/usr/bin/env python3
"""MZ AI 3D STUDIO command line.

  mz.py make "فكرة الفيديو" [--quality preview|standard|final] [--preview-only] [--no-voice] [--no-music] [--no-subs]
  mz.py make --file scenario.txt|script.json
  mz.py plan "فكرة"              show the parsed scene plan (no rendering)
  mz.py search "كرسي"            search all model libraries
  mz.py fetch "car"              download the best GLB for a query
  mz.py ui [--port 7860]         start the web interface
"""
import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))


def main():
    ap = argparse.ArgumentParser(description="MZ AI 3D STUDIO")
    sub = ap.add_subparsers(dest="cmd", required=True)
    m = sub.add_parser("make")
    m.add_argument("text", nargs="?")
    m.add_argument("--file")
    m.add_argument("--quality", default="preview", choices=["preview", "standard", "final"])
    m.add_argument("--name")
    m.add_argument("--preview-only", action="store_true")
    m.add_argument("--no-voice", action="store_true")
    m.add_argument("--no-music", action="store_true")
    m.add_argument("--no-subs", action="store_true")
    m.add_argument("--max-scenes", type=int, default=8)
    m.add_argument("--keep-frames", action="store_true")
    p = sub.add_parser("plan")
    p.add_argument("text")
    s = sub.add_parser("search")
    s.add_argument("query")
    f = sub.add_parser("fetch")
    f.add_argument("query")
    u = sub.add_parser("ui")
    u.add_argument("--port", type=int, default=7860)
    u.add_argument("--host", default="0.0.0.0")
    a = ap.parse_args()

    if a.cmd == "make":
        from core.pipeline import Project
        text = Path(a.file).read_text(encoding="utf-8") if a.file else a.text
        if not text:
            ap.error("give the idea text or --file")
        pr = Project(text, quality=a.quality, name=a.name, voice=not a.no_voice, music=not a.no_music,
                     subtitles=not a.no_subs, max_scenes=a.max_scenes, keep_frames=a.keep_frames,
                     preview_only=a.preview_only).run()
        print("\nOUTPUT DIR:", pr.dir)
    elif a.cmd == "plan":
        from core.script_parser import parse
        print(json.dumps(parse(a.text), ensure_ascii=False, indent=1))
    elif a.cmd == "search":
        from core import assets
        print(json.dumps(assets.search(a.query), ensure_ascii=False, indent=1))
    elif a.cmd == "fetch":
        from core import assets
        path, info = assets.fetch(a.query)
        print(path)
        print(json.dumps(info, ensure_ascii=False, indent=1))
    elif a.cmd == "ui":
        from web.app import app
        app.run(host=a.host, port=a.port, debug=False, threaded=True)


if __name__ == "__main__":
    main()
