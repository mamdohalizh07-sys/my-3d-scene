"""MZ AI 3D STUDIO - web interface (Flask).

Run:  .venv/bin/python mz.py ui   ->  http://localhost:7860

Pages: studio (idea -> editable storyboard -> render), project (live progress,
player, files), projects gallery, model library, system status.
"""
import json
import queue
import shutil
import subprocess
import sys
import threading
import time
import traceback
from pathlib import Path

from flask import Flask, abort, jsonify, redirect, render_template, request, send_from_directory, url_for

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from core import assets  # noqa: E402
from core import config as C  # noqa: E402
from core.concepts import CONCEPTS  # noqa: E402
from core.pipeline import Project  # noqa: E402
from core.script_parser import normalize, parse  # noqa: E402

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 2 * 1024 * 1024
JOBS = queue.Queue()
CURRENT = {"id": None}

# ------------------------------------------------------------------ labels (Arabic UI)
CAMERA_LABELS = {
    "flyover": "طيران فوق المشهد", "orbit": "دوران حول البطل", "tracking": "تتبّع المركبة",
    "push_in": "اقتراب تدريجي", "pull_out": "ابتعاد تدريجي", "crane": "رافعة صاعدة", "pan": "ثابتة مع حركة خفيفة",
}
ENV_LABELS = {"city": "مدينة", "desert": "صحراء", "sea": "بحر", "space": "فضاء", "nature": "طبيعة",
              "indoor": "داخلي", "construction": "موقع بناء"}
TIME_LABELS = {"day": "نهار", "sunset": "غروب", "night": "ليل"}
MOOD_LABELS = {"neutral": "محايد", "tense": "مشوّق", "calm": "هادئ", "epic": "ملحمي"}
STEPS = [("script", "تحليل النص"), ("voice", "التعليق الصوتي"), ("assets", "جلب المجسمات"),
         ("render", "التصيير في Blender"), ("audio", "الموسيقى والمؤثرات"), ("compose", "تجميع الفيديو"),
         ("done", "جاهز")]
STATE_LABELS = {"queued": "في الانتظار", "running": "قيد التنفيذ", "done": "مكتمل",
                "error": "فشل", "cancelled": "أُلغي"}


def concept_choices():
    out = []
    for cid, c in CONCEPTS.items():
        ar = (c.get("ar") or [cid])[0]
        out.append(dict(id=cid, ar=ar, en=cid.replace("_", " "), kind=c.get("kind", "")))
    return sorted(out, key=lambda x: x["ar"])


# ------------------------------------------------------------------ job worker
def worker():
    while True:
        pr = JOBS.get()
        try:
            if pr.cancel_requested():
                (pr.dir / "cancel").unlink(missing_ok=True)
                pr.update(msg="Cancelled before start", state="cancelled", check=False)
                continue
            CURRENT["id"] = pr.id
            pr.run()
        except Exception:
            traceback.print_exc()
        finally:
            CURRENT["id"] = None
            JOBS.task_done()


threading.Thread(target=worker, daemon=True).start()


# ------------------------------------------------------------------ helpers
def safe_pid(pid):
    if not pid or "/" in pid or ".." in pid or pid.startswith("."):
        abort(404)
    d = C.OUTPUTS / pid
    if not (d / "status.json").exists():
        abort(404)
    return d


def read_status(d):
    try:
        return json.loads((d / "status.json").read_text())
    except Exception:
        return None


def thumb_of(d):
    for pat in ("scenes/*_preview.png", "*.png"):
        hits = sorted(d.glob(pat))
        if hits:
            return str(hits[0].relative_to(d))
    return None


def projects():
    out = []
    for st in sorted(C.OUTPUTS.glob("*/status.json"), key=lambda p: p.stat().st_mtime, reverse=True):
        d = read_status(st.parent)
        if not d:
            continue
        d.setdefault("id", st.parent.name)
        d["has_video"] = (st.parent / "final.mp4").exists()
        script = st.parent / "script.json"
        try:
            d["title"] = json.loads(script.read_text()).get("title", d["id"]) if script.exists() else d["id"]
        except Exception:
            d["title"] = d["id"]
        d["thumb"] = thumb_of(st.parent)
        d["state_label"] = STATE_LABELS.get(d.get("state"), d.get("state", ""))
        d["when"] = time.strftime("%Y-%m-%d %H:%M", time.localtime(d.get("started", st.stat().st_mtime)))
        out.append(d)
    return out


def eta_seconds(d):
    p = d.get("progress") or 0
    if d.get("state") != "running" or p < 0.22:
        return None
    el = time.time() - d.get("started", time.time())
    return int(el / p * (1 - p))


def group_files(outputs):
    groups = {"video": [], "blend": [], "glb": [], "audio": [], "images": [], "other": []}
    for rel, size in sorted((outputs or {}).items()):
        ext = Path(rel).suffix.lower()
        key = {".mp4": "video", ".blend": "blend", ".glb": "glb", ".wav": "audio", ".png": "images"}.get(ext, "other")
        groups[key].append(dict(path=rel, size=size))
    return groups


def tool_version(cmd):
    try:
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=20)
        return (r.stdout or r.stderr).strip().splitlines()[0]
    except Exception as e:
        return f"غير متوفر ({e.__class__.__name__})"


_SYS_CACHE = {}


def system_info():
    if _SYS_CACHE.get("t", 0) > time.time() - 60:
        return _SYS_CACHE["d"]
    blender = tool_version([str(C.PY), "-c", "import bpy;print('Blender', bpy.app.version_string)"])
    ffmpeg = tool_version(["ffmpeg", "-hide_banner", "-version"])
    voices = sorted(p.stem for p in C.VOICES.glob("*.onnx"))
    gpu = tool_version(["nvidia-smi", "--query-gpu=name", "--format=csv,noheader"])
    du = shutil.disk_usage(C.OUTPUTS)
    srcs = [dict(name=s.name, ok=bool(s.available())) for s in assets.SOURCES]
    d = dict(blender=blender, ffmpeg=ffmpeg, voices=voices, gpu=gpu,
             gpu_ok=not gpu.startswith("غير"), disk_free_gb=round(du.free / 1e9, 1),
             sources=srcs, qualities=C.QUALITY)
    _SYS_CACHE.update(t=time.time(), d=d)
    return d


@app.context_processor
def globals_for_templates():
    return dict(nav=request.endpoint, queue_len=JOBS.qsize() + (1 if CURRENT["id"] else 0))


# ------------------------------------------------------------------ pages
@app.get("/")
def index():
    return render_template("index.html", recent=projects()[:6],
                           cameras=CAMERA_LABELS, envs=ENV_LABELS, times=TIME_LABELS, moods=MOOD_LABELS,
                           concepts=concept_choices(), qualities=C.QUALITY)


@app.get("/projects")
def projects_page():
    return render_template("projects.html", projects=projects())


@app.get("/library")
def library():
    return render_template("library.html", concepts=concept_choices(),
                           sources=[dict(name=s.name, ok=bool(s.available())) for s in assets.SOURCES])


@app.get("/system")
def system():
    return render_template("system.html", s=system_info(), current=CURRENT["id"], queued=JOBS.qsize())


@app.get("/p/<pid>")
def project(pid):
    d = safe_pid(pid)
    script = {}
    if (d / "script.json").exists():
        try:
            script = json.loads((d / "script.json").read_text())
        except Exception:
            script = {}
    return render_template("project.html", pid=pid, script=script, steps=STEPS,
                           cameras=CAMERA_LABELS, envs=ENV_LABELS, times=TIME_LABELS)


# ------------------------------------------------------------------ actions
@app.post("/make")
def make():
    text = (request.form.get("text") or "").strip()
    script_json = (request.form.get("script") or "").strip()
    if script_json:
        try:
            script = normalize(json.loads(script_json))
            if not script.get("scenes"):
                raise ValueError("no scenes")
            text = json.dumps(script, ensure_ascii=False)
        except Exception as e:
            return render_template("error.html", msg=f"تعذّرت قراءة خطة المشاهد: {e}"), 400
    if not text:
        return redirect(url_for("index"))
    quality = request.form.get("quality", "preview")
    if quality not in C.QUALITY:
        quality = "preview"
    try:
        max_scenes = max(1, min(12, int(request.form.get("max_scenes", 8))))
    except ValueError:
        max_scenes = 8
    pr = Project(text, quality=quality,
                 voice=bool(request.form.get("voice")), music=bool(request.form.get("music")),
                 subtitles=bool(request.form.get("subs")), max_scenes=max_scenes,
                 preview_only=bool(request.form.get("preview_only")))
    pr.update(msg=f"queued (position {JOBS.qsize() + 1})", state="queued", check=False)
    (pr.dir / "input.txt").write_text(text, encoding="utf-8")
    JOBS.put(pr)
    return redirect(url_for("project", pid=pr.id))


@app.post("/p/<pid>/cancel")
def cancel(pid):
    d = safe_pid(pid)
    st = read_status(d) or {}
    if st.get("state") in ("queued", "running"):
        (d / "cancel").write_text("1")
    return redirect(url_for("project", pid=pid))


@app.post("/p/<pid>/delete")
def delete(pid):
    d = safe_pid(pid)
    st = read_status(d) or {}
    if st.get("state") in ("queued", "running"):
        return render_template("error.html", msg="أوقف المشروع أولاً قبل حذفه."), 409
    shutil.rmtree(d, ignore_errors=True)
    return redirect(url_for("projects_page"))


# ------------------------------------------------------------------ JSON API
@app.get("/api/status/<pid>")
def status(pid):
    d = safe_pid(pid)
    st = read_status(d)
    if st is None:
        return jsonify(state="unknown"), 503
    st["previews"] = sorted(str(x.relative_to(d)) for x in (d / "scenes").glob("*_preview.png"))
    st["has_video"] = (d / "final.mp4").exists()
    st["state_label"] = STATE_LABELS.get(st.get("state"), st.get("state"))
    st["eta"] = eta_seconds(st)
    st["elapsed_now"] = int(time.time() - st.get("started", time.time()))
    st["files"] = group_files(st.get("outputs"))
    st["credits"] = (d / "credits.txt").read_text(encoding="utf-8") if (d / "credits.txt").exists() else ""
    return jsonify(st)


@app.post("/api/plan")
def plan():
    data = request.get_json(silent=True) or {}
    try:
        script = parse(data.get("text", ""))
        script["scenes"] = script["scenes"][: max(1, min(12, int(data.get("max_scenes", 8))))]
        return jsonify(script)
    except Exception as e:
        return jsonify(error=str(e)), 400


@app.get("/api/search")
def search():
    q = (request.args.get("q") or "").strip()
    if not q:
        return jsonify(error="empty query"), 400
    res = assets.search(q, limit=6)
    for name, items in res["results"].items():
        if isinstance(items, list):
            for it in items:
                it.pop("path", None)
    return jsonify(res)


@app.get("/api/system")
def api_system():
    return jsonify(system_info())


@app.get("/files/<pid>/<path:rel>")
def files(pid, rel):
    base = safe_pid(pid).resolve()
    target = (base / rel).resolve()
    if base not in target.parents or not target.is_file():
        abort(404)
    return send_from_directory(base, rel, as_attachment=request.args.get("dl") == "1")


@app.errorhandler(404)
def not_found(_e):
    return render_template("error.html", msg="الصفحة أو المشروع غير موجود."), 404


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=7860, threaded=True)
