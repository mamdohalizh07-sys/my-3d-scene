"""MZ AI 3D STUDIO - minimal web interface (Flask).

Run:  .venv/bin/python mz.py ui   ->  http://localhost:7860
"""
import json
import queue
import sys
import threading
import traceback
from pathlib import Path

from flask import Flask, abort, jsonify, redirect, render_template, request, send_from_directory, url_for

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from core import assets  # noqa: E402
from core import config as C  # noqa: E402
from core.pipeline import Project  # noqa: E402
from core.script_parser import parse  # noqa: E402

app = Flask(__name__)
JOBS = queue.Queue()


def worker():
    while True:
        pr = JOBS.get()
        try:
            pr.run()
        except Exception:
            traceback.print_exc()
        finally:
            JOBS.task_done()


threading.Thread(target=worker, daemon=True).start()


def projects():
    out = []
    for st in sorted(C.OUTPUTS.glob("*/status.json"), key=lambda p: p.stat().st_mtime, reverse=True):
        try:
            d = json.loads(st.read_text())
        except Exception:
            continue
        d["has_video"] = (st.parent / "final.mp4").exists()
        script = st.parent / "script.json"
        d["title"] = json.loads(script.read_text()).get("title", d["id"]) if script.exists() else d["id"]
        out.append(d)
    return out


@app.get("/")
def index():
    return render_template("index.html", projects=projects()[:30], qualities=list(C.QUALITY))


@app.post("/make")
def make():
    text = (request.form.get("text") or "").strip()
    if not text:
        return redirect(url_for("index"))
    pr = Project(text, quality=request.form.get("quality", "preview"),
                 voice=bool(request.form.get("voice")), music=bool(request.form.get("music")),
                 subtitles=bool(request.form.get("subs")), max_scenes=int(request.form.get("max_scenes", 6)),
                 preview_only=bool(request.form.get("preview_only")))
    pr.update(msg=f"queued (position {JOBS.qsize() + 1})", state="queued")
    (pr.dir / "input.txt").write_text(text, encoding="utf-8")
    JOBS.put(pr)
    return redirect(url_for("project", pid=pr.id))


@app.get("/p/<pid>")
def project(pid):
    if not (C.OUTPUTS / pid).is_dir():
        abort(404)
    return render_template("project.html", pid=pid)


@app.get("/api/status/<pid>")
def status(pid):
    p = C.OUTPUTS / pid / "status.json"
    if not p.exists():
        abort(404)
    d = json.loads(p.read_text())
    d["previews"] = sorted(str(x.relative_to(C.OUTPUTS / pid)) for x in (C.OUTPUTS / pid / "scenes").glob("*_preview.png"))
    d["has_video"] = (C.OUTPUTS / pid / "final.mp4").exists()
    return jsonify(d)


@app.get("/api/plan")
def plan():
    try:
        return jsonify(parse(request.args.get("text", "")))
    except Exception as e:
        return jsonify(error=str(e)), 400


@app.get("/api/search")
def search():
    return jsonify(assets.search(request.args.get("q", "")))


@app.get("/files/<pid>/<path:rel>")
def files(pid, rel):
    base = (C.OUTPUTS / pid).resolve()
    target = (base / rel).resolve()
    if base not in target.parents or not target.is_file():
        abort(404)
    return send_from_directory(base, rel, as_attachment=request.args.get("dl") == "1")


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=7860, threaded=True)
