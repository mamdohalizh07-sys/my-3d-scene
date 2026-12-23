#!/usr/bin/env python3
"""Fetch open-licensed fonts for any text role this machine cannot match (Linux and Windows lack the
Mac faces the looks were designed with), into <project>/fonts/<role>.ttf where the engine finds them.

  python3 get_fonts.py --project my-film            # only roles that would fall back to the system default
  python3 get_fonts.py --project my-film --force    # replace them all

  cond -> Bebas Neue (SIL Open Font License): condensed caps for labels, numbers, stamps, captions
  hand -> Homemade Apple (Apache 2.0): handwriting for ledger entries
  Arabic (--arabic, or found in script.json) -> <role>_ar.ttf: Lalezar, Tajawal, Amiri, Aref Ruqaa, IBM Plex Sans Arabic

All come from the Google Fonts repository on GitHub. Keep the licence notes with the project if
you share it.
"""
import argparse
import json
import pathlib
import sys
import urllib.request

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
UA = "cinematic-film/1.0 (+https://github.com/Moh4696/cinematic-skill)"
FONTS = {
    "cond": ("https://raw.githubusercontent.com/google/fonts/main/ofl/bebasneue/BebasNeue-Regular.ttf", "Bebas Neue", "SIL Open Font License 1.1"),
    "hand": ("https://raw.githubusercontent.com/google/fonts/main/apache/homemadeapple/HomemadeApple-Regular.ttf", "Homemade Apple", "Apache License 2.0"),
}

GF = "https://raw.githubusercontent.com/google/fonts/main/ofl"
OFL = "SIL Open Font License 1.1"
AR_FONTS = {
    "cond": (f"{GF}/lalezar/Lalezar-Regular.ttf", "Lalezar", OFL),
    "label": (f"{GF}/tajawal/Tajawal-ExtraBold.ttf", "Tajawal ExtraBold", OFL),
    "labelm": (f"{GF}/tajawal/Tajawal-Medium.ttf", "Tajawal Medium", OFL),
    "serif": (f"{GF}/amiri/Amiri-Regular.ttf", "Amiri", OFL),
    "hand": (f"{GF}/arefruqaa/ArefRuqaa-Regular.ttf", "Aref Ruqaa", OFL),
    "mono": (f"{GF}/ibmplexsansarabic/IBMPlexSansArabic-Bold.ttf", "IBM Plex Sans Arabic Bold", OFL),
}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--project", required=True)
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--arabic", action="store_true", help="also fetch the Arabic faces (automatic when script.json has Arabic)")
    a = ap.parse_args()
    from engine import resolve_typeface
    from textlang import script_is_rtl
    fdir = pathlib.Path(a.project) / "fonts"; fdir.mkdir(parents=True, exist_ok=True)
    notes = []
    sp = pathlib.Path(a.project) / "script.json"
    arabic = a.arabic or (sp.exists() and script_is_rtl(json.loads(sp.read_text(encoding="utf-8"))))
    jobs = [(r, r, *v) for r, v in FONTS.items()]
    jobs += [(r, f"{r}_ar", *v) for r, v in AR_FONTS.items()] if arabic else []
    for role, fname, url, name, lic in jobs:
        if fname != role:                                  # Arabic: fetch unless the project already has a file
            have = (fdir / f"{fname}.ttf").exists() or (fdir / f"{fname}.otf").exists()
            desc = f"{fname} (project file)" if have else "system default"
        else:
            _, desc = resolve_typeface(role, fdir)
        if not a.force and not desc.startswith("system default"):
            print(f"{fname:<9} already {desc}"); continue
        req = urllib.request.Request(url, headers={"User-Agent": UA})
        with urllib.request.urlopen(req, timeout=60) as r:
            (fdir / f"{fname}.ttf").write_bytes(r.read())
        print(f"{fname:<9} -> fonts/{fname}.ttf  ({name}, {lic})")
        notes.append(f"{fname}.ttf: {name}, {lic}, from {url}")
    if notes:
        with open(fdir / "LICENSES.txt", "a") as f:
            f.write("\n".join(notes) + "\n")


if __name__ == "__main__":
    main()
