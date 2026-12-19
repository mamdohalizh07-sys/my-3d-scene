"""Automatic 3D asset search + download (GLB).

Search order for a concept / query (first hit wins):
  1. cache        data/assets/<concept>/...glb  (anything downloaded before)
  2. local        GLBs that ship in the repository (car1.glb, ship.glb ...)
  3. polyhaven    api.polyhaven.com models (CC0) - glTF converted to GLB
  4. objaverse    Objaverse-LVIS on Hugging Face (Sketchfab models, CC licences;
                  non-commercial licences are skipped by default)
  5. polypizza    only when POLYPIZZA_API_KEY is set and the host is reachable
  6. sketchfab    only when SKETCHFAB_API_TOKEN is set and the host is reachable
  7. procedural   generated in Blender (blender/procedural.py) - never fails

Every downloaded asset is recorded with its licence/author in
data/assets/manifest.json so credits can be produced for each video.
"""
import gzip
import json
import random
import re
import shutil
import subprocess
import time
from pathlib import Path

import requests

from . import config as C
from .concepts import CONCEPTS, concept_for_query

MANIFEST = C.ASSET_DIR / "manifest.json"
HF_OBJAVERSE = "https://huggingface.co/datasets/allenai/objaverse/resolve/main"
PH_API = "https://api.polyhaven.com"
OK_LICENSES = ("cc0", "by", "by-sa")          # commercial-use friendly
MAX_BYTES = 40 * 1024 * 1024
TIMEOUT = 60


def log(*a):
    print("[assets]", *a, flush=True)


# --------------------------------------------------------------------------- helpers
def _get(url, **kw):
    kw.setdefault("timeout", TIMEOUT)
    headers = dict(C.HTTP_HEADERS)
    headers.update(kw.pop("headers", {}))
    for attempt in range(3):
        try:
            r = requests.get(url, headers=headers, **kw)
            r.raise_for_status()
            return r
        except requests.RequestException as e:
            if attempt == 2:
                raise
            log(f"retry {url}: {e}")
            time.sleep(1.5 * (attempt + 1))


def _download(url, dest: Path, headers=None, max_bytes=MAX_BYTES):
    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp = dest.with_suffix(dest.suffix + ".part")
    with _get(url, stream=True, headers=headers or {}) as r:
        size = int(r.headers.get("content-length") or 0)
        if size and size > max_bytes:
            raise ValueError(f"too large ({size} bytes)")
        n = 0
        with open(tmp, "wb") as f:
            for chunk in r.iter_content(1 << 16):
                n += len(chunk)
                if n > max_bytes:
                    raise ValueError("too large")
                f.write(chunk)
    tmp.rename(dest)
    return dest


def _cached_json(name, url, gz=False, max_age=7 * 86400):
    p = C.CACHE / name
    if not p.exists() or time.time() - p.stat().st_mtime > max_age:
        _download(url, p, max_bytes=200 * 1024 * 1024)
    if gz:
        return json.load(gzip.open(p))
    return json.loads(p.read_text())


def load_manifest():
    if MANIFEST.exists():
        return json.loads(MANIFEST.read_text())
    return {}


def _record(path: Path, info: dict):
    m = load_manifest()
    m[str(path.relative_to(C.ASSET_DIR))] = info
    MANIFEST.write_text(json.dumps(m, indent=1, ensure_ascii=False))


def is_valid_glb(path: Path):
    """Magic, declared length == file size, and a complete JSON(+BIN) chunk layout."""
    import struct
    try:
        path = Path(path)
        size = path.stat().st_size
        with open(path, "rb") as f:
            head = f.read(12)
            if len(head) < 12 or size < 200:
                return False
            magic, _ver, length = struct.unpack("<4sII", head)
            if magic != b"glTF" or length != size:
                return False
            off, first = 12, True
            while off < size:
                f.seek(off)
                ch = f.read(8)
                if len(ch) < 8:
                    return False
                clen, ctype = struct.unpack("<I4s", ch)
                if first and ctype != b"JSON":
                    return False
                first = False
                off += 8 + clen
            return off == size
    except OSError:
        return False


def decompress_if_needed(path: Path):
    """Blender's bundled glTF importer cannot decode Draco/meshopt in the bpy wheel,
    so compressed GLBs are decoded with gltf-transform (tools/gltf_undraco.mjs)."""
    head = path.read_bytes()[:400_000]
    if b"KHR_draco_mesh_compression" not in head and b"EXT_meshopt_compression" not in head:
        return path
    tmp = path.with_suffix(".plain.glb")
    r = subprocess.run(["node", str(C.ROOT / "tools" / "gltf_undraco.mjs"), str(path), str(tmp)],
                       capture_output=True, text=True, timeout=300)
    if r.returncode != 0 or not is_valid_glb(tmp):
        raise RuntimeError(f"could not decode compressed GLB: {r.stderr[-300:]}")
    tmp.replace(path)
    log(f"decoded compressed GLB {path.name}")
    return path


def blender_run(script, *args, timeout=900):
    """Run a script from blender/ inside the bpy interpreter."""
    cmd = [C.PY, str(C.ROOT / "blender" / script), *map(str, args)]
    r = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)
    if r.returncode != 0:
        raise RuntimeError(f"{script} failed:\n{r.stdout[-2000:]}\n{r.stderr[-2000:]}")
    return r.stdout


# --------------------------------------------------------------------------- sources
class Source:
    name = "base"

    def available(self):
        return True

    def search(self, concept, query, limit=5):
        """Return list of candidate dicts (must include 'id' and 'title')."""
        return []

    def fetch(self, cand, dest_dir: Path) -> Path:
        raise NotImplementedError


class LocalSource(Source):
    name = "local"

    def search(self, concept, query, limit=5):
        c = CONCEPTS.get(concept, {})
        out = []
        for f in c.get("local", []):
            p = C.REPO / f
            if p.exists() and is_valid_glb(p):
                out.append(dict(id=f, title=f, path=str(p), license="project asset"))
        return out[:limit]

    def fetch(self, cand, dest_dir):
        return Path(cand["path"])


class PolyHavenSource(Source):
    name = "polyhaven"
    _assets = None

    def _all(self):
        if PolyHavenSource._assets is None:
            PolyHavenSource._assets = _cached_json("polyhaven_models.json", f"{PH_API}/assets?t=models")
        return PolyHavenSource._assets

    def search(self, concept, query, limit=5):
        words = list(CONCEPTS.get(concept, {}).get("polyhaven", []))
        if not words and concept is None and query and query.isascii():
            words = [w for w in query.lower().split() if len(w) > 2]
        if not words:
            return []
        scored = []
        for aid, a in self._all().items():
            name_toks = set(re.split(r"[^a-z0-9]+", (aid + " " + a.get("name", "")).lower()))
            hay = name_toks | {t.lower() for t in a.get("tags", []) + a.get("categories", [])}
            score = sum(3 if w in name_toks else 1 for w in words if w in hay)
            if score:
                scored.append((score, a.get("download_count", 0), aid, a))
        scored.sort(reverse=True)
        return [dict(id=aid, title=a.get("name", aid), license="CC0",
                     author=", ".join(a.get("authors", {}).keys()),
                     url=f"https://polyhaven.com/a/{aid}") for _, _, aid, a in scored[:limit]]

    def fetch(self, cand, dest_dir):
        aid = cand["id"]
        files = _get(f"{PH_API}/files/{aid}").json()
        g = files["gltf"].get("1k") or next(iter(files["gltf"].values()))
        g = g["gltf"]
        work = C.CACHE / "polyhaven" / aid
        gltf_path = work / Path(g["url"]).name
        _download(g["url"], gltf_path)
        for rel, inc in g.get("include", {}).items():
            _download(inc["url"], work / rel)
        out = dest_dir / f"polyhaven_{aid}.glb"
        blender_run("convert.py", "gltf2glb", gltf_path, out)
        return out


class ObjaverseSource(Source):
    """Objaverse (Deitke et al. 2022) on Hugging Face: 800k Sketchfab models,
    46k of them labelled with LVIS categories. Each model keeps its own CC licence."""
    name = "objaverse"
    _lvis = None
    _paths = None

    def _index(self):
        if ObjaverseSource._lvis is None:
            ObjaverseSource._lvis = _cached_json("objaverse_lvis.json.gz", f"{HF_OBJAVERSE}/lvis-annotations.json.gz", gz=True, max_age=10**9)
            ObjaverseSource._paths = _cached_json("objaverse_paths.json.gz", f"{HF_OBJAVERSE}/object-paths.json.gz", gz=True, max_age=10**9)
        return ObjaverseSource._lvis, ObjaverseSource._paths

    def _meta(self, shard):
        return _cached_json(f"objaverse_meta_{shard}.json.gz", f"{HF_OBJAVERSE}/metadata/{shard}.json.gz", gz=True, max_age=10**9)

    def categories_for(self, concept, query):
        lvis, _ = self._index()
        cats = list(CONCEPTS.get(concept, {}).get("lvis", []))
        if not cats and query and query.isascii():
            q = query.lower().replace(" ", "_")
            cats = [k for k in lvis if k.lower() == q or k.lower().startswith(q + "_(")]
        return [c for c in cats if c in lvis]

    def search(self, concept, query, limit=5, scan=12):
        lvis, paths = self._index()
        cands = []
        for cat in self.categories_for(concept, query):
            uids = list(lvis[cat])
            random.Random(cat).shuffle(uids)          # deterministic sample
            for uid in uids[:scan]:
                p = paths.get(uid)
                if not p:
                    continue
                shard = p.split("/")[1]
                try:
                    m = self._meta(shard).get(uid, {})
                except Exception as e:                 # metadata shard unreachable
                    log("objaverse meta failed", e)
                    continue
                lic = m.get("license", "?")
                faces = m.get("faceCount") or 0
                if lic not in OK_LICENSES or faces > 300_000 or m.get("isAgeRestricted"):
                    continue
                cands.append(dict(id=uid, title=m.get("name", uid), license=f"CC-{lic.upper()}" if lic != "cc0" else "CC0",
                                  author=(m.get("user") or {}).get("username", ""), url=m.get("viewerUrl", ""),
                                  path=p, likes=m.get("likeCount", 0), faces=faces, category=cat))
        def name_hit(c):
            words = [w for w in c["category"].lower().replace("(", " ").replace(")", " ").replace("_", " ").split() if len(w) > 2]
            words += [w.lower() for w in CONCEPTS.get(concept, {}).get("en", [])]
            return any(w in c["title"].lower() for w in words)
        cands.sort(key=lambda c: (not name_hit(c), -c["likes"], c["faces"]))
        return cands[:limit]

    def fetch(self, cand, dest_dir):
        out = dest_dir / f"objaverse_{cand['id']}.glb"
        _download(f"{HF_OBJAVERSE}/{cand['path']}", out)
        if not is_valid_glb(out):
            out.unlink(missing_ok=True)
            raise ValueError("not a GLB")
        return out


class PolyPizzaSource(Source):
    """https://poly.pizza (CC0/CC-BY low-poly models). Needs a free API key."""
    name = "polypizza"

    def available(self):
        return bool(C.POLYPIZZA_KEY)

    def search(self, concept, query, limit=5):
        q = (CONCEPTS.get(concept, {}).get("en") or [query])[0]
        r = _get(f"https://api.poly.pizza/v1.1/search/{requests.utils.quote(q)}",
                 headers={"x-auth-token": C.POLYPIZZA_KEY}).json()
        out = []
        for it in r.get("results", [])[:limit]:
            out.append(dict(id=it.get("ID"), title=it.get("Title"), license=it.get("Licence", ""),
                            author=(it.get("Creator") or {}).get("Username", ""), download=it.get("Download")))
        return [o for o in out if o["download"]]

    def fetch(self, cand, dest_dir):
        out = dest_dir / f"polypizza_{cand['id']}.glb"
        return _download(cand["download"], out)


class SketchfabSource(Source):
    """Sketchfab Data API v3. Needs a personal API token (free account)."""
    name = "sketchfab"

    def available(self):
        return bool(C.SKETCHFAB_TOKEN)

    def search(self, concept, query, limit=5):
        q = (CONCEPTS.get(concept, {}).get("en") or [query])[0]
        r = _get("https://api.sketchfab.com/v3/search",
                 params=dict(type="models", q=q, downloadable="true", archives_flavours="false",
                             max_face_count=200000, sort_by="-likeCount"),
                 headers={"Authorization": f"Token {C.SKETCHFAB_TOKEN}"}).json()
        out = []
        for it in r.get("results", []):
            lic = (it.get("license") or {}).get("label", "")
            if "NonCommercial" in lic:
                continue
            out.append(dict(id=it["uid"], title=it["name"], license=lic,
                            author=(it.get("user") or {}).get("username", ""), url=it.get("viewerUrl", "")))
        return out[:limit]

    def fetch(self, cand, dest_dir):
        d = _get(f"https://api.sketchfab.com/v3/models/{cand['id']}/download",
                 headers={"Authorization": f"Token {C.SKETCHFAB_TOKEN}"}).json()
        url = (d.get("glb") or {}).get("url")
        if not url:
            raise ValueError("no glb flavour")
        return _download(url, dest_dir / f"sketchfab_{cand['id']}.glb")


class ProceduralSource(Source):
    name = "procedural"

    def search(self, concept, query, limit=1):
        b = CONCEPTS.get(concept, {}).get("builder", "generic")
        return [dict(id=b, title=f"procedural {b}", license="generated (CC0)")]

    def fetch(self, cand, dest_dir):
        out = dest_dir / f"procedural_{cand['id']}.glb"
        if not out.exists():
            blender_run("convert.py", "procedural", cand["id"], out)
        return out


SOURCES = [LocalSource(), PolyHavenSource(), ObjaverseSource(), PolyPizzaSource(), SketchfabSource(), ProceduralSource()]
SOURCE_BY_NAME = {s.name: s for s in SOURCES}


# --------------------------------------------------------------------------- public API
def concept_dir(concept):
    d = C.ASSET_DIR / (concept or "misc")
    d.mkdir(parents=True, exist_ok=True)
    return d


def search(query, sources=None, limit=5):
    """Search all (or selected) sources without downloading."""
    concept = query if query in CONCEPTS else concept_for_query(query)
    res = {"query": query, "concept": concept, "results": {}}
    for s in SOURCES:
        if sources and s.name not in sources:
            continue
        if not s.available():
            res["results"][s.name] = "unavailable (missing API key)"
            continue
        try:
            res["results"][s.name] = s.search(concept, query, limit=limit)
        except Exception as e:
            res["results"][s.name] = f"error: {e}"
    return res


def fetch(query, variant=0, prefer=None, allow_download=True):
    """Return (glb_path, info) for a concept or free-text query. Never fails:
    the procedural source is the last resort."""
    concept = query if query in CONCEPTS else concept_for_query(query)
    dest = concept_dir(concept or query.replace(" ", "_"))
    order = [s.name for s in SOURCES]
    if prefer:
        order = list(prefer) + [n for n in order if n not in prefer]

    # 1. cache (skip procedural so a real model can still be found later)
    cached = sorted(p for p in dest.glob("*.glb") if not p.name.startswith("procedural_") and is_valid_glb(p))
    if cached and (not prefer or prefer[0] != "procedural"):
        p = cached[variant % len(cached)]
        return p, load_manifest().get(str(p.relative_to(C.ASSET_DIR)), {"source": "cache"})

    for name in order:
        s = SOURCE_BY_NAME[name]
        if not s.available() or (not allow_download and name in ("polyhaven", "objaverse", "polypizza", "sketchfab")):
            continue
        try:
            cands = s.search(concept, query)
        except Exception as e:
            log(f"{name} search failed: {e}")
            continue
        if not cands:
            continue
        # try a few candidates (downloads can fail or be too large)
        for i in range(min(3, len(cands))):
            cand = cands[(variant + i) % len(cands)]
            try:
                p = s.fetch(cand, dest)
            except Exception as e:
                log(f"{name} fetch {cand.get('id')} failed: {e}")
                continue
            if not is_valid_glb(p):
                continue
            try:
                p = decompress_if_needed(p)
            except Exception as e:
                log(f"{name}: {e}")
                p.unlink(missing_ok=True)
                continue
            info = dict(source=name, concept=concept, **{k: v for k, v in cand.items() if k in ("id", "title", "license", "author", "url")})
            if name not in ("local",):
                _record(p, info)
            log(f"{query!r} -> {name}: {cand.get('title')} ({p.name})")
            return p, info
    raise RuntimeError("unreachable: procedural source failed")


# --------------------------------------------------------------------------- Poly Haven HDRI / textures
def polyhaven_pick(kind, categories=(), tags=(), avoid=(), require=(), prefer=""):
    """Pick the most downloaded Poly Haven asset matching categories (any) + require (all)."""
    data = _cached_json(f"polyhaven_{kind}.json", f"{PH_API}/assets?t={kind}")
    best = []
    for aid, a in data.items():
        cats, tg = set(a.get("categories", [])), set(a.get("tags", []))
        if categories and not set(categories) & cats:
            continue
        if require and not set(require) <= cats:
            continue
        if any(x in cats or x in tg or x in aid for x in avoid):
            continue
        score = len(set(tags) & (tg | cats)) * 10_000_000 + a.get("download_count", 0)
        if prefer and prefer in aid:
            score += 100_000_000
        best.append((score, aid))
    best.sort(reverse=True)
    return best[0][1] if best else None


def polyhaven_hdri(aid, res="1k"):
    out = C.CACHE / "hdri" / f"{aid}_{res}.hdr"
    if not out.exists():
        files = _get(f"{PH_API}/files/{aid}").json()
        _download(files["hdri"][res]["hdr"]["url"], out)
    return out


def polyhaven_texture(aid, res="1k"):
    """Download diffuse/normal/rough maps; returns dict of local paths."""
    d = C.CACHE / "tex" / aid
    files = None
    out = {}
    for key, fk in (("diffuse", "Diffuse"), ("normal", "nor_gl"), ("rough", "Rough")):
        p = d / f"{key}.jpg"
        if not p.exists():
            files = files or _get(f"{PH_API}/files/{aid}").json()
            try:
                _download(files[fk][res]["jpg"]["url"], p)
            except (KeyError, ValueError):
                continue
        out[key] = str(p)
    return out
