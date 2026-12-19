"""MZ AI 3D STUDIO as an MCP server (stdio), so Claude Code can drive the pipeline.

Tools
  plan_video(text)                      -> parsed scene plan (no rendering)
  make_video(text, quality, ...)        -> starts a render job, returns project_id
  project_status(project_id)            -> progress, log tail, output files
  list_projects()                       -> recent projects
  search_models(query)                  -> candidates from every model library
  fetch_model(query)                    -> downloads best GLB, returns its path + licence
"""
import datetime as dt
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from mcp.server.mcpserver import MCPServer  # noqa: E402

from core import assets  # noqa: E402
from core import config as C  # noqa: E402
from core.script_parser import parse  # noqa: E402

server = MCPServer(name="mz-studio", instructions=(
    "MZ AI 3D STUDIO: turns an idea or scenario (Arabic or English) into a vertical 9:16 3D video "
    "rendered with Blender, with narration, music, SFX and subtitles. Use plan_video to preview the "
    "scene breakdown, make_video to render (returns a project_id), project_status to follow progress. "
    "make_video also accepts a JSON script (same schema plan_video returns) for full control."))


@server.tool(description="Analyse an idea or scenario and return the scene plan (objects, environment, camera, narration) without rendering.")
def plan_video(text: str) -> dict:
    return parse(text)


@server.tool(description="Start rendering a 9:16 3D video from an idea, scenario, or JSON script. quality: preview | standard | final. Returns project_id; poll project_status.")
def make_video(text: str, quality: str = "preview", voice: bool = True, music: bool = True,
               subtitles: bool = True, max_scenes: int = 6, preview_only: bool = False) -> dict:
    if quality not in C.QUALITY:
        return {"error": f"quality must be one of {list(C.QUALITY)}"}
    pid = "mz_" + dt.datetime.now().strftime("%Y%m%d_%H%M%S")
    (C.OUTPUTS / pid).mkdir(parents=True, exist_ok=True)
    src = C.OUTPUTS / pid / "input.txt"
    src.write_text(text, encoding="utf-8")
    cmd = [C.PY, str(ROOT / "mz.py"), "make", "--file", str(src), "--quality", quality, "--name", pid,
           "--max-scenes", str(max_scenes)]
    cmd += [] if voice else ["--no-voice"]
    cmd += [] if music else ["--no-music"]
    cmd += [] if subtitles else ["--no-subs"]
    cmd += ["--preview-only"] if preview_only else []
    log = open(C.OUTPUTS / pid / "run.log", "w")
    subprocess.Popen(cmd, stdout=log, stderr=subprocess.STDOUT, cwd=str(ROOT), start_new_session=True)
    return {"project_id": pid, "output_dir": str(C.OUTPUTS / pid), "status": "started"}


@server.tool(description="Progress, last log lines and output files (blend, glb, mp4) of a project.")
def project_status(project_id: str) -> dict:
    d = C.OUTPUTS / Path(project_id).name
    st = d / "status.json"
    if not st.exists():
        run_log = d / "run.log"
        return {"state": "starting" if d.exists() else "unknown",
                "log": run_log.read_text()[-1500:] if run_log.exists() else ""}
    s = json.loads(st.read_text())
    return {"state": s.get("state"), "step": s.get("step"), "progress": s.get("progress"),
            "render_frames": s.get("render_frames"), "log": s.get("log", [])[-12:],
            "error": s.get("error", "")[-1500:], "output_dir": str(d),
            "outputs": s.get("outputs", {}), "final_video": str(d / "final.mp4") if (d / "final.mp4").exists() else None}


@server.tool(description="List recent projects with their state.")
def list_projects() -> list:
    out = []
    for st in sorted(C.OUTPUTS.glob("*/status.json"), key=lambda p: p.stat().st_mtime, reverse=True)[:30]:
        s = json.loads(st.read_text())
        out.append({"project_id": s["id"], "state": s.get("state"), "quality": s.get("quality"),
                    "final_video": (st.parent / "final.mp4").exists()})
    return out


@server.tool(description="Search the 3D model libraries (local, Poly Haven, Objaverse/Sketchfab-CC, Poly Pizza, Sketchfab API, procedural) for a query in Arabic or English.")
def search_models(query: str) -> dict:
    return assets.search(query)


@server.tool(description="Download (or generate) the best GLB for a query and return its local path and licence.")
def fetch_model(query: str) -> dict:
    path, info = assets.fetch(query)
    return {"path": str(path), **info}


if __name__ == "__main__":
    server.run("stdio")
