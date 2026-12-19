"""End-to-end pipeline: idea -> script -> assets -> Blender scenes -> audio -> final 9:16 video.

Each run creates outputs/<project_id>/ containing
  script.json            parsed / expanded scenario
  status.json            live progress (read by the web UI)
  scenes/scene_XX.blend  Blender file per scene (all textures packed)
  scenes/scene_XX.glb    GLB export of each scene
  frames/scene_XX/       rendered PNG frames (deleted after encoding unless keep_frames)
  clips/scene_XX.mp4     encoded scene clips (1080x1920)
  audio/                 narration, music, ambience, sfx, final mix
  subtitles.ass
  final.mp4              the finished vertical video
  credits.txt            licences / authors of every asset used
"""
import datetime as dt
import hashlib
import json
import shutil
import subprocess
import time
import traceback
from pathlib import Path

from . import assets, audio, compose
from . import config as C
from .concepts import CONCEPTS
from .script_parser import parse

DRESSING = {
    "city":         [("building", 10, "background"), ("streetlight", 8, "roadside"), ("tree", 4, "scatter")],
    "desert":       [("palm", 4, "scatter"), ("rock", 8, "scatter")],
    "sea":          [("rock", 3, "background")],
    "nature":       [("tree", 14, "scatter"), ("rock", 5, "scatter")],
    "construction": [("crane", 2, "background"), ("box", 6, "scatter"), ("barrel", 4, "scatter"), ("building", 3, "background")],
    "indoor":       [("plant", 1, "scatter")],
    "space":        [("planet", 2, "background")],
}
GROUND_TEX = {  # Poly Haven texture categories / tags per environment
    "city":         dict(categories=["asphalt", "road"], tags=["asphalt"]),
    "desert":       dict(categories=["sand", "terrain"], tags=["sand", "desert"]),
    "nature":       dict(categories=["terrain", "natural"], tags=["grass", "forest"]),
    "construction": dict(categories=["terrain", "natural"], tags=["gravel", "dirt", "ground"]),
    "indoor":       dict(categories=["floor", "wood"], tags=["wood", "floor", "planks"]),
}
HDRI = {  # Poly Haven HDRI selection: pure skies for outdoor scenes (our ground covers the horizon)
    "day":     dict(categories=["skies"], require=["skies"], tags=["clear", "sunny", "partly cloudy", "midday"], avoid=["night", "sunset", "sunrise", "dusk"], prefer="puresky"),
    "sunset":  dict(categories=["sunrise-sunset"], require=["skies", "sunrise-sunset"], tags=["sunset", "golden hour"], avoid=["night"], prefer="puresky"),
    "night":   dict(categories=["night"], require=["night"], tags=["night", "urban", "moon"], avoid=[]),
    "indoor":  dict(categories=["indoor"], require=["indoor"], tags=["interior", "studio", "room"], avoid=["night"]),
}


class Cancelled(Exception):
    """Raised when the user asked to stop the project (a `cancel` file in its folder)."""


class Project:
    def __init__(self, text, quality="preview", name=None, voice=True, music=True, subtitles=True,
                 keep_frames=False, allow_download=True, max_scenes=8, preview_only=False):
        self.text = text
        self.quality = quality
        self.q = C.QUALITY[quality]
        self.voice, self.music, self.subtitles = voice, music, subtitles
        self.keep_frames = keep_frames
        self.allow_download = allow_download
        self.max_scenes = max_scenes
        self.preview_only = preview_only
        stamp = dt.datetime.now().strftime("%Y%m%d_%H%M%S")
        self.id = name or f"mz_{stamp}"
        self.dir = C.OUTPUTS / self.id
        for sub in ("scenes", "frames", "clips", "audio", "specs"):
            (self.dir / sub).mkdir(parents=True, exist_ok=True)
        self.status = dict(id=self.id, state="queued", step="", progress=0.0, log=[], started=time.time(),
                           quality=quality, outputs={})
        self.credits = {}

    # ------------------------------------------------------------------ status
    def cancel_requested(self):
        return (self.dir / "cancel").exists()

    def update(self, step=None, progress=None, msg=None, check=True, **extra):
        if check and self.status.get("state") == "running" and self.cancel_requested():
            raise Cancelled()
        if step:
            self.status["step"] = step
        if progress is not None:
            self.status["progress"] = round(progress, 3)
        if msg:
            line = f"[{time.strftime('%H:%M:%S')}] {msg}"
            print(line, flush=True)
            self.status["log"].append(line)
            self.status["log"] = self.status["log"][-200:]
        self.status.update(extra)
        tmp = self.dir / "status.json.tmp"
        tmp.write_text(json.dumps(self.status, ensure_ascii=False, indent=1))
        tmp.replace(self.dir / "status.json")      # atomic: readers never see a half-written file

    # ------------------------------------------------------------------ steps
    def resolve(self, concept, variant=0, query=None):
        q = concept if concept in CONCEPTS else (query or concept)
        path, info = assets.fetch(q, variant=variant, allow_download=self.allow_download)
        self.credits[str(path)] = info
        return str(path)

    def pick_environment_assets(self, env, tod):
        hd = None
        tex = {}
        if env != "space":
            key = "indoor" if env == "indoor" else tod
            try:
                aid = assets.polyhaven_pick("hdris", **HDRI[key])
                hd = str(assets.polyhaven_hdri(aid))
                self.credits[hd] = dict(source="polyhaven", title=aid, license="CC0", url=f"https://polyhaven.com/a/{aid}")
            except Exception as e:
                self.update(msg=f"HDRI unavailable ({e}); using plain sky")
        if env in GROUND_TEX:
            try:
                aid = assets.polyhaven_pick("textures", **GROUND_TEX[env])
                tex["ground"] = assets.polyhaven_texture(aid)
                self.credits["tex:" + aid] = dict(source="polyhaven", title=aid, license="CC0", url=f"https://polyhaven.com/a/{aid}")
            except Exception as e:
                self.update(msg=f"ground texture unavailable ({e}); using flat colour")
        return hd, tex

    def run(self):
        try:
            self._run()
        except Cancelled:
            (self.dir / "cancel").unlink(missing_ok=True)
            self.update(msg="Cancelled by the user", state="cancelled", check=False,
                        outputs=self.list_outputs())
        except Exception as e:
            self.update(msg="ERROR: " + repr(e), state="error", error=traceback.format_exc(), check=False)
            raise
        return self

    def _run(self):
        self.update(step="script", progress=0.02, msg="Analysing the scenario", state="running")
        script = parse(self.text)
        script["scenes"] = script["scenes"][: self.max_scenes]
        (self.dir / "script.json").write_text(json.dumps(script, ensure_ascii=False, indent=1))
        n = len(script["scenes"])
        self.update(msg=f"{n} scenes, language={script['language']}, mood={script['mood']}")

        # ---- narration first: its length decides each scene's duration
        self.update(step="voice", progress=0.06, msg="Generating narration")
        for s in script["scenes"]:
            wav = self.dir / "audio" / f"narration_{s['id']:02d}.wav"
            if self.voice and s["narration"].strip():
                s["voice_len"] = audio.tts(s["narration"], script["language"], wav)
                s["voice_file"] = str(wav)
            else:
                s["voice_len"] = 0.0
            s["duration"] = round(max(3.0, s.get("voice_len", 0) + 0.9, s["duration_est"] if not self.voice else 0), 2)
        xf = compose.XFADE

        # ---- assets
        self.update(step="assets", progress=0.12, msg="Searching / downloading 3D assets")
        env_cache = {}
        specs = []
        for i, s in enumerate(script["scenes"]):
            env, tod = s["environment"], s["time"]
            if (env, tod) not in env_cache:
                env_cache[(env, tod)] = self.pick_environment_assets(env, tod)
            hdri, tex = env_cache[(env, tod)]
            objs = []
            for j, o in enumerate(s["objects"]):
                c = o["concept"] if o["concept"] in CONCEPTS else None
                cd = CONCEPTS.get(c, dict(kind="prop", size=1.5))
                objs.append(dict(concept=c or o["concept"], kind=cd["kind"], size=float(o.get("size") or cd["size"]),
                                 count=int(o.get("count", 1)), role=o.get("role"),
                                 glb=self.resolve(c or o["concept"], variant=j, query=o.get("query"))))
            dressing = []
            hero_concepts = {o["concept"] for o in objs}
            for concept, count, zone in DRESSING.get(env, []):
                if concept in hero_concepts:
                    continue
                cd = CONCEPTS[concept]
                dressing.append(dict(concept=concept, kind=cd["kind"], size=cd["size"], count=count, zone=zone,
                                     glb=self.resolve(concept)))
            last = i == n - 1
            spec = dict(id=s["id"], duration=s["duration"] + (0 if last else xf), fps=self.q["fps"],
                        width=self.q["w"], height=self.q["h"], samples=self.q["samples"], bounces=self.q["bounces"],
                        environment=env, time=tod, mood=script["mood"], camera=s["camera"], hdri=hdri,
                        textures=tex, objects=objs, dressing=dressing,
                        out_blend=str(self.dir / "scenes" / f"scene_{s['id']:02d}.blend"),
                        out_glb=str(self.dir / "scenes" / f"scene_{s['id']:02d}.glb"),
                        frames_dir=str(self.dir / "frames" / f"scene_{s['id']:02d}"),
                        still=str(self.dir / "scenes" / f"scene_{s['id']:02d}_preview.png"),
                        render=not self.preview_only)
            p = self.dir / "specs" / f"scene_{s['id']:02d}.json"
            p.write_text(json.dumps(spec, ensure_ascii=False, indent=1))
            specs.append((s, spec, p))
            self.update(progress=0.12 + 0.08 * (i + 1) / n, msg=f"scene {s['id']}: assets ready ({', '.join(o['concept'] for o in objs)})")
        (self.dir / "script.json").write_text(json.dumps(script, ensure_ascii=False, indent=1))

        # ---- build + render each scene in Blender
        clips = []
        for i, (s, spec, p) in enumerate(specs):
            base = 0.2 + 0.6 * i / n
            self.update(step="render", progress=base, msg=f"scene {s['id']}/{n}: building & rendering in Blender ({spec['camera']}, {spec['environment']}, {spec['time']})")
            t = time.time()
            clip = self.dir / "clips" / f"scene_{s['id']:02d}.mp4"
            digest = hashlib.sha1(json.dumps(spec, sort_keys=True).encode()).hexdigest()
            hfile = clip.with_suffix(".hash")
            if not self.preview_only and clip.exists() and hfile.exists() and hfile.read_text() == digest:
                clips.append((clip, spec["duration"]))
                self.update(msg=f"scene {s['id']}: unchanged, reusing rendered clip")
                continue
            self._blender(p, s["id"], base, 0.6 / n, spec)
            if self.preview_only:
                self.update(msg=f"scene {s['id']} preview ready in {time.time() - t:.0f}s")
                continue
            compose.encode_frames(spec["frames_dir"], spec["fps"], clip)
            hfile.write_text(digest)
            clips.append((clip, spec["duration"]))
            if not self.keep_frames:
                shutil.rmtree(spec["frames_dir"], ignore_errors=True)
            self.update(msg=f"scene {s['id']} done in {time.time() - t:.0f}s")

        if self.preview_only:
            self.update(step="done", progress=1.0, state="done", msg="Preview stills ready", outputs=self.list_outputs())
            return
        # ---- audio + compose
        self.update(step="audio", progress=0.82, msg="Music, ambience and sound effects")
        total = sum(s["duration"] for s in script["scenes"])
        starts, acc = [], 0.0
        for s in script["scenes"]:
            starts.append(acc)
            acc += s["duration"]
        mix = audio.build_mix(self.dir / "audio", script, starts, total, music=self.music)
        subs = None
        if self.subtitles:
            subs = self.dir / "subtitles.ass"
            compose.write_ass(subs, script, starts)
        self.update(step="compose", progress=0.9, msg="Assembling the final video (FFmpeg)")
        final = self.dir / "final.mp4"
        compose.assemble([c for c, _ in clips], [d for _, d in clips], mix, subs, final, mood=script["mood"])
        self.write_credits()
        info = compose.probe(final)
        self.update(step="done", progress=1.0, state="done", msg=f"Finished: {final} ({info})",
                    outputs=self.list_outputs(), elapsed=round(time.time() - self.status["started"], 1))

    def _blender(self, spec_path, sid, base, span, spec):
        log_path = self.dir / "specs" / f"scene_{sid:02d}.log"
        frames_total = int(round(spec["duration"] * spec["fps"]))
        with open(log_path, "w") as lf:
            proc = subprocess.Popen([C.PY, str(C.ROOT / "blender" / "worker.py"), str(spec_path)],
                                    stdout=lf, stderr=subprocess.STDOUT)
            while proc.poll() is None:
                time.sleep(2)
                if self.cancel_requested():
                    proc.kill()
                    proc.wait()
                    raise Cancelled()
                done = len(list(Path(spec["frames_dir"]).glob("f_*.png"))) if Path(spec["frames_dir"]).exists() else 0
                self.update(progress=base + span * min(1.0, done / max(1, frames_total)),
                            render_frames=f"scene {sid}: {done}/{frames_total}")
        out = log_path.read_text()
        if proc.returncode != 0 or "WORKER_OK" not in out:
            raise RuntimeError(f"Blender worker failed for scene {sid}; see {log_path}\n{out[-1500:]}")

    def write_credits(self):
        lines = ["MZ AI 3D STUDIO - asset credits", ""]
        for path, info in self.credits.items():
            if info.get("source") in ("local", "procedural", None, "cache") and not info.get("license"):
                continue
            lines.append(f"- {info.get('title', Path(path).name)} | {info.get('source')} | {info.get('license', '')} | "
                         f"{info.get('author', '')} {info.get('url', '')}".rstrip())
        lines += ["", "Voice: Piper TTS (rhasspy/piper-voices)", "Music / SFX: generated procedurally by MZ AI 3D STUDIO"]
        (self.dir / "credits.txt").write_text("\n".join(lines), encoding="utf-8")

    def list_outputs(self):
        out = {}
        for p in sorted(self.dir.rglob("*")):
            if p.is_file() and p.suffix in (".mp4", ".blend", ".glb", ".json", ".ass", ".txt", ".png", ".wav"):
                if "/frames/" in str(p) or p.name.startswith("narration_"):
                    continue
                out[str(p.relative_to(self.dir))] = p.stat().st_size
        return out


def make_video(text, **kw):
    return Project(text, **kw).run()
