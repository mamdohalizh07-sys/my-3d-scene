"""Concept dictionary: maps Arabic / English words to 3D asset concepts.

Each concept knows
  ar / en   : keywords (Arabic words are normalized on load, prefixes like
              ال / و / ب / بال are stripped during matching)
  local     : GLB files already in the repository (best quality, used first)
  polyhaven : search words for the Poly Haven model API
  lvis      : Objaverse-LVIS category names (Hugging Face mirror of Sketchfab)
  builder   : procedural fallback generator in blender/procedural.py
  kind      : layout / animation behaviour
  size      : target largest dimension in metres after import
"""
import re

CONCEPTS = {
    # vehicles
    "car":        dict(ar=["سيارة", "سيارات", "عربية", "مركبة"], en=["car", "cars", "vehicle"],
                       local=["car1.glb", "car2.glb", "car3.glb"], lvis=["car_(automobile)"],
                       builder="car", kind="vehicle", size=4.5),
    "police_car": dict(ar=["سيارة الشرطة", "سيارة شرطة", "سيارات الشرطة", "شرطة", "دورية"], en=["police car", "police"], local=["police.glb"],
                       lvis=["police_cruiser"], builder="car", kind="vehicle", size=4.8),
    "truck":      dict(ar=["شاحنة", "شاحنات", "تريلا", "قلاب"], en=["truck", "trucks", "lorry"],
                       local=["truck.glb"], lvis=["truck", "pickup_truck", "trailer_truck"],
                       builder="truck", kind="vehicle", size=8),
    "bus":        dict(ar=["حافلة", "باص", "حافلات"], en=["bus"], lvis=["bus_(vehicle)", "school_bus"],
                       builder="bus", kind="vehicle", size=11),
    "bicycle":    dict(ar=["دراجة", "دراجات", "سيكل"], en=["bicycle", "bike"], lvis=["bicycle"],
                       builder="generic", kind="vehicle", size=1.8),
    "motorcycle": dict(ar=["دراجة نارية", "موتر", "موتوسيكل"], en=["motorcycle", "motorbike"],
                       lvis=["motorcycle"], builder="generic", kind="vehicle", size=2.2),
    "train":      dict(ar=["قطار", "قطارات"], en=["train"], lvis=["train_(railroad_vehicle)", "railcar_(part_of_a_train)"],
                       builder="bus", kind="vehicle", size=16),
    "ship":       dict(ar=["سفينة", "سفن", "باخرة", "ناقلة"], en=["ship", "ships", "vessel", "tanker"],
                       local=["ship.glb"], lvis=["cargo_ship", "cruise_ship", "passenger_ship"],
                       builder="ship", kind="boat", size=40),
    "boat":       dict(ar=["قارب", "قوارب", "زورق", "مركب"], en=["boat", "boats"], lvis=["boat", "canoe", "sailboat"],
                       builder="ship", kind="boat", size=7),
    "plane":      dict(ar=["طائرة", "طائرات", "طيارة"], en=["plane", "airplane", "aircraft", "jet"],
                       local=["plane.glb"], lvis=["airplane", "jet_plane"], builder="plane", kind="aircraft", size=30),
    "helicopter": dict(ar=["مروحية", "هليكوبتر"], en=["helicopter"], lvis=["helicopter"],
                       builder="plane", kind="aircraft", size=12),
    "rocket":     dict(ar=["صاروخ", "صواريخ", "مركبة فضائية"], en=["rocket", "spaceship"], lvis=["space_shuttle"],
                       builder="rocket", kind="aircraft", size=20),
    # construction / city
    "building":   dict(ar=["مبنى", "مباني", "عمارة", "برج", "أبراج", "ناطحة"], en=["building", "buildings", "tower", "skyscraper"],
                       local=["building.glb"], polyhaven=[], lvis=[], builder="building", kind="building", size=30),
    "house":      dict(ar=["بيت", "منزل", "منازل", "بيوت", "فيلا"], en=["house", "home", "villa"],
                       lvis=["birdhouse"], builder="house", kind="building", size=10),
    "crane":      dict(ar=["رافعة", "رافعات", "كرين"], en=["crane"], local=["crane.glb"],
                       builder="crane", kind="building", size=35),
    "bridge":     dict(ar=["جسر", "جسور", "كوبري"], en=["bridge"], builder="bridge", kind="building", size=60),
    "mosque":     dict(ar=["مسجد", "جامع", "مساجد", "قبة", "مئذنة"], en=["mosque", "dome", "minaret"],
                       builder="mosque", kind="building", size=25),
    "pyramid":    dict(ar=["هرم", "أهرام", "اهرامات"], en=["pyramid", "pyramids"], builder="pyramid", kind="building", size=40),
    "castle":     dict(ar=["قلعة", "قصر", "حصن"], en=["castle", "palace", "fort"], builder="castle", kind="building", size=30),
    "lighthouse": dict(ar=["منارة", "فنار"], en=["lighthouse"], lvis=["lighthouse"], builder="lighthouse", kind="building", size=20),
    "streetlight":dict(ar=["عمود إنارة", "إنارة", "فانوس"], en=["streetlight", "lamppost"], lvis=["streetlight"],
                       builder="streetlight", kind="prop", size=6),
    "traffic_light": dict(ar=["إشارة", "اشارة مرور"], en=["traffic light"], lvis=["traffic_light"],
                       builder="streetlight", kind="prop", size=4),
    "tent":       dict(ar=["خيمة", "خيام"], en=["tent"], lvis=["tent"], builder="tent", kind="prop", size=4),
    # people / animals
    "worker":     dict(ar=["عامل", "عمال", "مهندس", "مهندسين"], en=["worker", "workers", "engineer"],
                       local=["worker1.glb", "worker2.glb"], builder="person", kind="character", size=1.8),
    "person":     dict(ar=["رجل", "شخص", "إنسان", "انسان", "ناس", "بطل", "امرأة", "فتاة", "ولد", "طفل", "أطفال"],
                       en=["man", "person", "people", "woman", "girl", "boy", "child", "hero"],
                       local=["worker1.glb"], lvis=["mannequin"], builder="person", kind="character", size=1.8),
    "robot":      dict(ar=["روبوت", "روبوتات", "إنسان آلي"], en=["robot", "robots"], lvis=["robot"], builder="robot", kind="character", size=2.2),
    "dog":        dict(ar=["كلب", "كلاب"], en=["dog", "dogs"], lvis=["dog"], builder="animal", kind="character", size=1.0),
    "cat":        dict(ar=["قطة", "قط", "قطط", "بسة"], en=["cat", "cats"], lvis=["cat"], builder="animal", kind="character", size=0.6),
    "horse":      dict(ar=["حصان", "خيل", "خيول"], en=["horse", "horses"], lvis=["horse"], builder="animal", kind="character", size=2.4),
    "camel":      dict(ar=["جمل", "جمال", "ناقة", "إبل"], en=["camel", "camels"], lvis=["camel"], builder="animal", kind="character", size=2.8),
    "bird":       dict(ar=["طائر", "طيور", "عصفور", "صقر", "نسر"], en=["bird", "birds", "falcon", "eagle"],
                       lvis=["bird", "eagle", "falcon"], builder="bird", kind="flyer", size=0.8),
    "fish":       dict(ar=["سمكة", "سمك", "أسماك", "حوت", "قرش"], en=["fish", "whale", "shark"], lvis=["fish", "shark"],
                       builder="fish", kind="boat", size=3),
    "elephant":   dict(ar=["فيل", "فيلة"], en=["elephant"], lvis=["elephant"], builder="animal", kind="character", size=4),
    "lion":       dict(ar=["أسد", "اسد", "أسود"], en=["lion"], lvis=["lion"], builder="animal", kind="character", size=2.4),
    # nature
    "tree":       dict(ar=["شجرة", "أشجار", "اشجار", "شجر", "غابة"], en=["tree", "trees", "forest"],
                       local=["tree.glb"], polyhaven=["tree"], lvis=["Christmas_tree"], builder="tree", kind="nature", size=8),
    "palm":       dict(ar=["نخلة", "نخيل", "نخل"], en=["palm", "palms"], builder="palm", kind="nature", size=9),
    "rock":       dict(ar=["صخرة", "صخور", "حجر", "حجارة"], en=["rock", "rocks", "stone"], polyhaven=["rock", "boulder"],
                       builder="rock", kind="nature", size=2.5),
    "flower":     dict(ar=["زهرة", "زهور", "ورد", "وردة"], en=["flower", "flowers", "rose"], polyhaven=["flower", "plant"],
                       lvis=["flower_arrangement"], builder="plant", kind="prop", size=0.6),
    "plant":      dict(ar=["نبتة", "نبات", "نباتات", "عشب"], en=["plant", "plants", "bush"], polyhaven=["potted", "plant", "shrub"],
                       builder="plant", kind="prop", size=1.2),
    "mountain":   dict(ar=["جبل", "جبال"], en=["mountain", "mountains"], builder="mountain", kind="building", size=80),
    "planet":     dict(ar=["كوكب", "كواكب", "الأرض", "المريخ", "قمر"], en=["planet", "earth", "mars", "moon"],
                       lvis=["globe"], builder="planet", kind="prop", size=6),
    # objects
    "table":      dict(ar=["طاولة", "طاولات", "مكتب"], en=["table", "desk"], polyhaven=["table"], lvis=["table", "desk"],
                       builder="table", kind="prop", size=1.6),
    "chair":      dict(ar=["كرسي", "كراسي"], en=["chair", "chairs"], polyhaven=["chair"], lvis=["chair"], builder="chair", kind="prop", size=1.0),
    "sofa":       dict(ar=["كنبة", "أريكة", "كنب"], en=["sofa", "couch"], polyhaven=["sofa"], lvis=["sofa"], builder="generic", kind="prop", size=2.2),
    "lamp":       dict(ar=["مصباح", "لمبة", "أباجورة"], en=["lamp"], polyhaven=["lamp"], lvis=["lamp"], builder="streetlight", kind="prop", size=1.2),
    "laptop":     dict(ar=["حاسوب", "كمبيوتر", "لابتوب", "حاسب"], en=["laptop", "computer"], lvis=["laptop_computer"],
                       builder="laptop", kind="prop", size=0.4),
    "phone":      dict(ar=["جوال", "هاتف", "موبايل", "تلفون"], en=["phone", "smartphone", "mobile"], lvis=["cellular_telephone"],
                       builder="phone", kind="prop", size=0.18),
    "book":       dict(ar=["كتاب", "كتب"], en=["book", "books"], polyhaven=["book"], lvis=["book"], builder="book", kind="prop", size=0.3),
    "box":        dict(ar=["صندوق", "صناديق", "حاوية", "حاويات", "كرتون"], en=["box", "crate", "container", "boxes"],
                       polyhaven=["crate", "box"], lvis=["crate", "cardboard"], builder="box", kind="prop", size=1.2),
    "barrel":     dict(ar=["برميل", "براميل"], en=["barrel", "barrels"], polyhaven=["barrel"], lvis=["barrel"], builder="barrel", kind="prop", size=1.0),
    "ball":       dict(ar=["كرة", "كورة"], en=["ball", "football"], lvis=["soccer_ball", "ball"], builder="ball", kind="prop", size=0.4),
    "clock":      dict(ar=["ساعة", "ساعات"], en=["clock", "watch"], polyhaven=["clock"], lvis=["clock", "wall_clock"],
                       builder="clock", kind="prop", size=0.5),
    "cup":        dict(ar=["كوب", "فنجان", "قهوة", "شاي"], en=["cup", "mug", "coffee", "tea"], polyhaven=["mug", "cup"],
                       lvis=["mug", "cup"], builder="cup", kind="prop", size=0.15),
    "bottle":     dict(ar=["زجاجة", "قارورة", "علبة"], en=["bottle"], polyhaven=["bottle"], lvis=["bottle"], builder="barrel", kind="prop", size=0.3),
    "bench":      dict(ar=["مقعد", "مقاعد", "كنبة حديقة"], en=["bench"], polyhaven=["bench"], lvis=["bench"], builder="bench", kind="prop", size=2),
    "guitar":     dict(ar=["جيتار", "عود", "قيثارة"], en=["guitar"], lvis=["guitar"], builder="generic", kind="prop", size=1.0),
    "sword":      dict(ar=["سيف", "سيوف"], en=["sword"], lvis=["sword"], builder="generic", kind="prop", size=1.1),
    "treasure":   dict(ar=["كنز", "ذهب", "جوهرة"], en=["treasure", "gold", "gem"], lvis=["treasure_chest"], builder="box", kind="prop", size=1.0),
}

# Environment keywords -> environment preset used by the scene builder.
ENVIRONMENTS = {
    "city":    dict(ar=["مدينة", "شارع", "شوارع", "طريق", "مدن", "حي"], en=["city", "street", "road", "town", "urban"]),
    "desert":  dict(ar=["صحراء", "رمال", "رمل", "كثبان", "بادية"], en=["desert", "sand", "dunes"]),
    "sea":     dict(ar=["بحر", "بحار", "محيط", "ميناء", "شاطئ", "خليج", "ماء"], en=["sea", "ocean", "port", "harbor", "beach", "water"]),
    "space":   dict(ar=["فضاء", "مجرة", "نجوم", "الفضاء"], en=["space", "galaxy", "stars", "orbit"]),
    "nature":  dict(ar=["غابة", "حديقة", "ريف", "مزرعة", "وادي", "طبيعة"], en=["forest", "garden", "park", "farm", "nature", "valley"]),
    "indoor":  dict(ar=["غرفة", "مكتب", "بيت", "داخل", "قاعة", "مطبخ"], en=["room", "office", "indoor", "hall", "kitchen", "inside"]),
    "construction": dict(ar=["بناء", "إنشاء", "موقع", "مشروع", "حفر", "ورشة"], en=["construction", "site", "build", "workshop"]),
}
TIMES = {
    "night":  dict(ar=["ليل", "ليلا", "ليلاً", "مساء", "ظلام", "منتصف الليل"], en=["night", "dark", "midnight", "evening"]),
    "sunset": dict(ar=["غروب", "شروق", "فجر", "الغروب"], en=["sunset", "sunrise", "dawn", "dusk"]),
}
MOODS = {
    "tense": dict(ar=["مطاردة", "تطارد", "يطارد", "خطر", "انفجار", "هروب", "يهرب", "معركة", "سرعة", "مسرعة", "حادث"], en=["chase", "chases", "chasing", "danger", "explosion", "escape", "battle", "fast", "crash"]),
    "calm":  dict(ar=["هدوء", "هادئ", "سلام", "جميل", "استرخاء"], en=["calm", "peace", "relax", "quiet", "beautiful"]),
    "epic":  dict(ar=["عظيم", "ضخم", "عملاق", "إنجاز", "تاريخ", "أعظم", "مذهل"], en=["epic", "huge", "giant", "history", "amazing"]),
}

_AR_DIAC = re.compile(r"[\u064B-\u065F\u0670\u0640]")
PREFIXES = ("وبال", "وال", "بال", "فال", "كال", "لل", "ال", "و", "ب", "ف", "ل", "ك")


def norm_ar(s: str) -> str:
    s = _AR_DIAC.sub("", s)
    s = re.sub("[إأآا]", "ا", s)
    s = s.replace("ى", "ي").replace("ة", "ه").replace("ؤ", "و").replace("ئ", "ي")
    return s.lower().strip()


def token_variants(tok: str):
    """A token plus its forms with common Arabic prefixes removed."""
    tok = norm_ar(tok)
    out = {tok}
    for p in PREFIXES:
        if tok.startswith(p) and len(tok) - len(p) >= 2:
            out.add(tok[len(p):])
    return out


def _index(table):
    single, multi = {}, []
    for cid, c in table.items():
        for w in c.get("ar", []) + c.get("en", []):
            w = norm_ar(w)
            if " " in w:
                multi.append((w, cid))
            else:
                single.setdefault(w, cid)
    multi.sort(key=lambda x: -len(x[0]))
    return single, multi


_IDX = {name: _index(t) for name, t in
        (("concepts", CONCEPTS), ("env", ENVIRONMENTS), ("time", TIMES), ("mood", MOODS))}


def find(text: str, table: str = "concepts"):
    """Return list of ids from `table` mentioned in text, in order of first appearance."""
    single, multi = _IDX[table]
    t = norm_ar(text)
    found = []
    for phrase, cid in multi:
        if phrase in t:
            found.append((t.index(phrase), cid))
            t = t.replace(phrase, " " * len(phrase))
    for m in re.finditer(r"[\w\u0600-\u06FF]+", t):
        for v in token_variants(m.group()):
            if v in single:
                found.append((m.start(), single[v]))
                break
    found.sort()
    seen, out = set(), []
    for _, cid in found:
        if cid not in seen:
            seen.add(cid)
            out.append(cid)
    return out


def concept_for_query(q: str):
    """Best concept id for a free-text asset query, or None."""
    hits = find(q)
    return hits[0] if hits else None
