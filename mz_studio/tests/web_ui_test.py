"""Web UI self-test (Flask test client, no server needed): every page renders, the
plan API returns an editable script, an edited script is queued as a project,
cancel stops it and delete removes it."""
import json
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from core import config as C  # noqa: E402
from web import app as W  # noqa: E402

c = W.app.test_client()
for url in ("/", "/projects", "/library", "/system"):
    r = c.get(url)
    assert r.status_code == 200, (url, r.status_code)
assert c.get("/p/../../etc").status_code == 404
assert c.get("/p/no_such_project").status_code == 404

r = c.post("/api/plan", json={"text": "قافلة جمال تعبر الصحراء نحو الأهرامات", "max_scenes": 2})
plan = r.get_json()
assert r.status_code == 200 and len(plan["scenes"]) == 2 and plan["environment"] == "desert", plan
assert c.post("/api/plan", json={"text": ""}).status_code == 400

# edit the plan like the storyboard does, then queue it (preview stills only, no voice)
plan["title"] = "selftest_ui"
plan["scenes"] = plan["scenes"][:1]
plan["scenes"][0]["camera"] = "crane"
r = c.post("/make", data={"script": json.dumps(plan, ensure_ascii=False), "quality": "preview", "preview_only": "1"})
assert r.status_code == 302, r.status_code
pid = r.headers["Location"].rstrip("/").split("/")[-1]
d = C.OUTPUTS / pid
try:
    assert c.get(f"/p/{pid}").status_code == 200
    queued = json.loads((d / "input.txt").read_text())
    assert queued["scenes"][0]["camera"] == "crane", queued
    c.post(f"/p/{pid}/cancel")
    for _ in range(90):
        st = c.get(f"/api/status/{pid}").get_json()
        if st["state"] in ("cancelled", "done", "error"):
            break
        time.sleep(1)
    assert st["state"] in ("cancelled", "done"), st["state"]
    assert c.post(f"/p/{pid}/delete").status_code == 302
    assert not d.exists()
finally:
    import shutil
    shutil.rmtree(d, ignore_errors=True)
print("web ui ok")
