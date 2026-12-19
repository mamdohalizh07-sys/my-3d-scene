"""Scenario analysis: idea / scenario text -> structured scene list (script.json).

Accepted inputs
  * a short idea ("سيارة شرطة تطارد شاحنة في المدينة ليلاً") -> expanded to 5 scenes
  * a full scenario: scenes separated by "مشهد 1:" / "Scene 2 -" markers,
    blank lines, or simply sentences (grouped into 2-6 s narration chunks)
  * a JSON script (same schema as the output) - lets Claude Code or any LLM
    write a detailed plan and feed it straight into the pipeline

Output schema
  {title, language, mood, environment, time, scenes:[{id, narration, environment,
   time, camera, objects:[{concept, query, count, role}], duration_est}]}
"""
import json
import re

from .concepts import CONCEPTS, find

CAMERAS = ["flyover", "orbit", "pan", "push_in", "crane", "orbit", "pull_out"]
ENV_FROM_CONCEPT = {
    "ship": "sea", "boat": "sea", "fish": "sea", "lighthouse": "sea",
    "camel": "desert", "palm": "desert", "tent": "desert", "pyramid": "desert",
    "rocket": "space", "planet": "space",
    "chair": "indoor", "table": "indoor", "sofa": "indoor", "laptop": "indoor", "book": "indoor",
    "cup": "indoor", "lamp": "indoor", "phone": "indoor", "clock": "indoor",
    "tree": "nature", "flower": "nature", "plant": "nature", "horse": "nature", "mountain": "nature",
    "crane": "construction", "worker": "construction",
    "car": "city", "police_car": "city", "truck": "city", "bus": "city", "building": "city",
}
AR_ENV_NAME = {"city": "المدينة", "desert": "الصحراء", "sea": "البحر", "space": "الفضاء", "nature": "الطبيعة",
               "indoor": "المكان", "construction": "موقع العمل"}
EN_ENV_NAME = {"city": "the city", "desert": "the desert", "sea": "the sea", "space": "space", "nature": "nature",
               "indoor": "this place", "construction": "the site"}

MARKER = re.compile(r"^\s*(?:\[?\s*(?:المشهد|مشهد|scene)\s*[\d\u0660-\u0669]*\s*\]?\s*[:：\-–—.)]?)", re.I | re.M)
SENT_SPLIT = re.compile(r"(?<=[.!?؟…])\s+|\n+")


def detect_language(text):
    ar = len(re.findall(r"[\u0600-\u06FF]", text))
    lat = len(re.findall(r"[A-Za-z]", text))
    return "ar" if ar >= lat else "en"


def words(text):
    return re.findall(r"[\w\u0600-\u06FF]+", text)


def concept_name(cid, lang):
    c = CONCEPTS[cid]
    if lang != "ar":
        return c["en"][0]
    n = c["ar"][0]
    return n if (" " in n or n.startswith("ال")) else "ال" + n


def _split_scenes(text):
    text = text.strip()
    if MARKER.search(text):
        parts = [p.strip() for p in MARKER.split(text) if p.strip()]
        if len(parts) > 1:
            return parts
    paras = [p.strip() for p in re.split(r"\n\s*\n", text) if p.strip()]
    if len(paras) > 1:
        return paras
    sents = [s.strip() for s in SENT_SPLIT.split(text) if s.strip()]
    chunks, cur = [], ""
    for s in sents:
        if cur and len(words(cur)) + len(words(s)) > 22:
            chunks.append(cur)
            cur = s
        else:
            cur = (cur + " " + s).strip()
        if len(words(cur)) >= 9:
            chunks.append(cur)
            cur = ""
    if cur:
        if chunks and len(words(cur)) < 4:
            chunks[-1] += " " + cur
        else:
            chunks.append(cur)
    return chunks


def _expand_idea(idea, lang, objs, env, mood):
    """Turn a one-line idea into a 5-scene mini story (hook -> ending)."""
    hero = objs[0] if objs else None
    support = objs[1] if len(objs) > 1 else hero
    if lang == "ar":
        hn = concept_name(hero, lang) if hero else "البطل"
        sn = concept_name(support, lang) if support else hn
        en = AR_ENV_NAME.get(env, "المكان")
        action = {"tense": "فجأة تتسارع الأحداث، ولا مجال للتراجع.",
                  "calm": "هدوء تام، وكل تفصيلة هنا لها حكاية.",
                  "epic": "عمل ضخم يتشكل أمام أعيننا خطوة بخطوة."}.get(mood, "وتبدأ الحكاية تتحرك أمام أعيننا.")
        lines = [idea.strip().rstrip(".") + ".",
                 f"في قلب {en}... {hn} في الصدارة، بكل التفاصيل.",
                 action,
                 f"أما {sn} فجزء أساسي من المشهد، وكل حركة محسوبة بدقة.",
                 "وهكذا تكتمل القصة... تابعنا للمزيد."]
    else:
        hn = concept_name(hero, lang) if hero else "our hero"
        sn = concept_name(support, lang) if support else hn
        en = EN_ENV_NAME.get(env, "this place")
        action = {"tense": "Suddenly everything speeds up, and there is no turning back.",
                  "calm": "Total calm, and every detail tells a story.",
                  "epic": "Something huge takes shape before our eyes, step by step."}.get(mood, "And the story starts to move.")
        lines = [idea.strip().rstrip(".") + ".", f"In the heart of {en}, the {hn} appears in full detail.", action,
                 f"The {sn} completes the picture, every move precisely timed.", "And that is how the story ends... follow for more."]
    return lines


def _infer_env(objs, default="city"):
    for o in objs:
        if o in ENV_FROM_CONCEPT:
            return ENV_FROM_CONCEPT[o]
    return default


def _camera_for(i, n, objs):
    if i == 0:
        return "flyover"
    if i == n - 1:
        return "pull_out"
    kinds = {CONCEPTS[o]["kind"] for o in objs if o in CONCEPTS}
    if kinds & {"vehicle", "aircraft", "boat"} and i % 2 == 0:
        return "tracking"
    return CAMERAS[i % len(CAMERAS)]


def parse(text, force_expand=None):
    text = (text or "").strip()
    if not text:
        raise ValueError("empty input")
    if text.startswith("{"):
        return normalize(json.loads(text))

    lang = detect_language(text)
    all_objs = find(text)
    env = (find(text, "env") or [_infer_env(all_objs)])[0]
    tod = (find(text, "time") or ["day"])[0]
    mood = (find(text, "mood") or ["epic" if env in ("construction", "space") else "calm" if env in ("nature", "indoor") else "neutral"])[0]

    chunks = _split_scenes(text)
    is_idea = len(chunks) == 1 and len(words(text)) <= 30
    if force_expand is True or (force_expand is None and is_idea):
        chunks = _expand_idea(text, lang, all_objs, env, mood)

    scenes = []
    for i, chunk in enumerate(chunks):
        objs = find(chunk) or list(all_objs[:2])
        # keep the story's main characters present in every scene
        for o in all_objs[:3]:
            if o not in objs and len(objs) < 4:
                objs.append(o)
        s_env = (find(chunk, "env") or [env])[0]
        s_time = (find(chunk, "time") or [tod])[0]
        obj_list = []
        for j, o in enumerate(objs[:4]):
            kind = CONCEPTS[o]["kind"]
            count = 1
            if kind in ("nature",) or (kind == "building" and o == "building"):
                count = 5
            elif kind == "character" and re.search(r"(عمال|ناس|أطفال|people|workers|crowd)", chunk):
                count = 4
            obj_list.append(dict(concept=o, query=o, count=count, role="hero" if j == 0 else "support"))
        n_words = len(words(chunk))
        scenes.append(dict(id=i + 1, narration=chunk, environment=s_env, time=s_time,
                           camera=_camera_for(i, len(chunks), objs), objects=obj_list,
                           duration_est=round(max(3.0, n_words / 2.3 + 0.8), 2)))

    title = text.split("\n")[0][:60]
    return dict(title=title, language=lang, mood=mood, environment=env, time=tod, scenes=scenes)


def normalize(script):
    """Fill defaults in a user / LLM supplied JSON script."""
    script.setdefault("language", detect_language(" ".join(s.get("narration", "") for s in script["scenes"])))
    script.setdefault("mood", "neutral")
    script.setdefault("environment", "city")
    script.setdefault("time", "day")
    script.setdefault("title", "MZ video")
    n = len(script["scenes"])
    for i, s in enumerate(script["scenes"]):
        s.setdefault("id", i + 1)
        s.setdefault("narration", "")
        s.setdefault("environment", script["environment"])
        s.setdefault("time", script["time"])
        objs = s.get("objects") or [dict(concept=c) for c in find(s["narration"])] or [dict(concept="generic", query="generic")]
        fixed = []
        for j, o in enumerate(objs):
            if isinstance(o, str):
                o = dict(concept=o)
            o.setdefault("query", o.get("concept"))
            o.setdefault("count", 1)
            o.setdefault("role", "hero" if j == 0 else "support")
            fixed.append(o)
        s["objects"] = fixed
        s.setdefault("camera", _camera_for(i, n, [o["concept"] for o in fixed]))
        s.setdefault("duration_est", round(max(3.0, len(words(s["narration"])) / 2.3 + 0.8), 2))
    return script


if __name__ == "__main__":
    import sys
    print(json.dumps(parse(sys.argv[1]), ensure_ascii=False, indent=1))
