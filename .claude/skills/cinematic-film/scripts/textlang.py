"""Language helpers shared by the voice, timing, caption and drawing code (no third-party imports).

Arabic needs three things English does not: letters outside a-z count towards timing, spoken text may
carry tashkeel (short-vowel marks) that must not break word lookup, and lines read right to left.
"""
import re
import unicodedata

_ARABIC = re.compile(r"[\u0620-\u064A\u066E-\u06D3\u06FA-\u06FF\u0750-\u077F\u08A0-\u08C7\uFB50-\uFDFF\uFE70-\uFEFC]")
_LATIN = re.compile(r"[A-Za-z\u00C0-\u024F]")
TATWEEL = "\u0640"
_FOLD = str.maketrans({"أ": "ا", "إ": "ا", "آ": "ا", "ٱ": "ا", "ى": "ي", "ؤ": "و", "ئ": "ي", "ة": "ه"})

COMMAS = ",،؛"          # pauses inside a sentence
BREAKS = ".,?!;:،؛؟"    # places a caption may break


def is_rtl(text):
    """True when the text holds Arabic letters, so it is shaped, joined and laid out right to left."""
    return bool(text) and bool(_ARABIC.search(text))


def script_is_rtl(script):
    """True when any line of a script.json is Arabic."""
    return any(is_rtl(l.get("spoken", "") + l.get("text", "")) for t in script["takes"] for l in t["lines"])


def count_letters(text):
    """Letters in any alphabet; digits, punctuation, tashkeel and tatweel do not count."""
    return sum(ch.isalpha() and ch != TATWEEL for ch in text)


def _fold(text):
    """(comparable text, index of each kept character in the original): no tashkeel or tatweel, alef/ya/ta forms unified."""
    out, idx = [], []
    for i, ch in enumerate(text):
        if ch == TATWEEL or unicodedata.category(ch) == "Mn":
            continue
        out.append(ch.lower().translate(_FOLD)[:1]); idx.append(i)
    return "".join(out), idx


def find_word(text, word, nth=0):
    """Index in `text` of occurrence nth of `word`, or -1. Arabic ignores tashkeel and hamza forms, and
    prefers whole words, then word starts, then any match: short words like "في" hide inside longer ones."""
    if not is_rtl(word):
        idx, start = -1, 0
        for _ in range(nth + 1):
            idx = text.lower().find(word.lower(), start); start = idx + 1
            if idx < 0:
                return -1
        return idx
    hay, where = _fold(text)
    w = re.escape(_fold(word.strip())[0])
    for pat in (rf"(?<!\w){w}(?!\w)", rf"(?<!\w){w}", w):
        hits = [m.start() for m in re.finditer(pat, hay)]
        if len(hits) > nth:
            return where[hits[nth]]
    return -1


def visual_order(words):
    """Indexes of `words` from left to right on screen, for a right-to-left line drawn word by word.
    Neighbouring Latin words (and numbers after them) keep their own left-to-right order."""
    runs = []
    for i, w in enumerate(words):
        latin = not is_rtl(w) and (bool(_LATIN.search(w)) or (bool(runs) and runs[-1][0] and any(ch.isdigit() for ch in w)))
        if latin and runs and runs[-1][0]:
            runs[-1][1].append(i)
        else:
            runs.append((latin, [i]))
    return [i for _, run in reversed(runs) for i in run]


def arabic_digits(text):
    """1903 -> ١٩٠٣, for films that use Arabic-Indic numerals on screen."""
    return text.translate(str.maketrans("0123456789,", "٠١٢٣٤٥٦٧٨٩٬"))
