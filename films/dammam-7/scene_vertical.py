"""ستون مترًا، النسخة الطولية 1080x1920 (YouTube Shorts). Same narration, well drawing and map as scene.py,
laid out for a tall frame: the hero sits around 38% of the height, captions at 70%, clear of the app's buttons.
At zoom 1 the frame shows 3840 x 6827 world px.
"""
from engine import (HILITE, MUSTARD, RED, RUST, WHITE, BigText, Card, Counter, Film, GeoMap, PenMark, Print, RegionFill,
                    Route, Stamp, StringLine, XMarker)
from scene import CX, GROUND, INKY, K, Gap, WellSection, dy

AX, AY = 15500, -5200
BX, BY = 15500, 2700
DX = 33000


def build_film(doc):
    L, E, W = doc.L, doc.E, doc.W
    film = Film(doc.duration, fps=30, look="wall")
    cue, add = film.cue, film.add

    def shot(t, x, y, zoom, rot=0.0, strength=0.5):
        """(x, y) is the hero; the camera aims lower, so the hero lands above the captions."""
        film.cam(t, x, y + 820 / zoom, zoom, rot)
        film.focus(t, x, y + 200 / zoom, 2300 / zoom, strength)

    def tag(text, x, y, size, t, **kw):
        return add(BigText(text, x, y, size, t, bar=HILITE, bar_h=0.92, rgb=INKY, shadow=False, **kw))

    ksa = add(GeoMap(doc.map("ksa"), K, look="explainer"))
    dh, rt = ksa.place("Dhahran"), ksa.place("Ras Tanura")

    # ============================================================ 1-2 the blowout, then the title
    photo = add(Print("P02v", AX, AY, 3200, rot=-1.0, t_in=-1, sfx=False))
    tag("31 ديسمبر 1937", AX, AY - 2020, 520, 0.05, type_on=0.7)
    add(Stamp("خرجت عن السيطرة", AX + 60, AY - 150, size=430, rot=-7, t_in=W(1, "السيطرة") - 0.1, t_out=L(2) + 0.3))
    add(Counter(AX, AY + 3050, 900, 1382, L(2) - 0.1, dur=1.5, suffix=" م", caption="عمق الحفر"))
    title_t = E(2) + 0.35
    add(BigText("ستون مترًا", AX, AY - 2850, 1050, title_t, rgb=(244, 240, 232)))
    cue("boom", title_t, 0.55)
    px, py = doc.on(photo, 0.5, 0.35)
    shot(0.0, AX, AY - 500, 1.0, -1.2)
    shot(W(1, "خرجت"), AX, AY - 350, 1.05, -0.6)
    shot(W(1, "السيطرة") + 0.3, px, py + 250, 1.12, 0.3)
    shot(L(2) + 0.6, AX, AY + 2350, 1.0, 0.0)
    shot(E(2) - 0.1, AX, AY + 2450, 1.04, 0.0)
    shot(title_t + 0.45, AX, AY - 1500, 0.84, -0.3)
    shot(title_t + 1.4, AX, AY - 1500, 0.87, -0.4)

    # ============================================================ 3-4 the concession, Dhahran
    add(RegionFill(ksa, ["Saudi Arabia"], RUST, L(3) + 0.4, to_rgb=MUSTARD, t_change=L(14)))
    tag("مايو 1933", 100, 0, 1500, W(3, "مايو") - 0.1, t_out=E(3) + 0.1, type_on=0.6)
    add(BigText("اتفاقية التنقيب عن النفط", 100, 1500, 720, W(3, "باتفاقية") - 0.1, t_out=E(3) + 0.1, hit=0.3))
    add(XMarker(*dh, "الظهران", W(4, "الظهران") - 0.1, side="left", size=1.5, label_size=170))
    shot(L(3) + 0.8, 300, 300, 0.33, 0.2)
    shot(W(3, "باتفاقية"), 100, 400, 0.40, 0.0)
    shot(E(3), 100, 400, 0.43, -0.2)
    shot(W(4, "الظهران") + 0.4, dh[0] - 350, dh[1], 1.05, 0.4)
    shot(E(4), dh[0] - 300, dh[1], 1.2, 0.7)

    # ============================================================ 5 three wells, one under the other
    wells = [("الأولى", "البئر 1", "فشلت", "فشلت"), ("والثانية", "البئر 2", "ماء", "الماء"), ("والرابعة", "البئر 4", "جافة", "جافة")]
    ys = [BY - 1750, BY, BY + 1750]
    for k, (w, name, verdict, word) in enumerate(wells):
        add(Card(BX, ys[k], 3000, 1500, W(5, w) - 0.25, title=name, lines=[], accent=RUST, title_size=470, rot=(1.0, -0.8, 0.9)[k]))
        add(Stamp(verdict, BX - 780, ys[k] + 250, size=430, rot=-8 + 5 * k, t_in=W(5, word) + 0.15))
    shot(L(5) + 0.55, BX, ys[0] + 100, 1.05, 0.3)
    shot(W(5, "الماء") - 0.1, BX, ys[0] + 950, 1.0, 0.0)
    shot(W(5, "جافة") + 0.1, BX, ys[1] + 100, 0.86, -0.2)
    shot(E(5) - 0.1, BX, ys[1] + 50, 0.80, 0.0)

    # ============================================================ 6-7 number seven goes down
    seven_t = W(6, "السابعة") - 0.1
    tag("البئر رقم 7", CX, GROUND - 2480, 900, seven_t, hit=0.4)
    faults = [(W(7, "المواسير"), 700, "علقت المواسير"), (W(7, "السلاسل"), 980, "انكسرت السلاسل"), (W(7, "جدران"), 1230, "انهارت الجدران")]
    oil_t = W(12, "تدفق") - 0.1
    sec = add(WellSection(L(6) - 0.6,
                    [(W(6, "مهمتها"), 0), (E(6), 560), (faults[0][0], 700), (faults[0][0] + 0.5, 700), (faults[1][0], 980),
                     (faults[1][0] + 0.4, 980), (faults[2][0], 1230), (faults[2][0] + 0.4, 1230), (E(7) + 0.6, 1382),
                     (W(11, "نزل"), 1382), (W(12, "وأربعين") + 0.3, 1440)],
                    faults, L(11) + 0.3, oil_t - 0.35, oil_t, 1.9))
    sec.labels_out = L(11)
    for t, _, _ in faults:
        film.shake(t, 14, 0.35)
    shot(seven_t + 0.55, CX, GROUND - 1100, 0.86, 0.0)
    shot(W(6, "مهمتها") + 0.2, CX, GROUND - 700, 0.82, 0.2)
    shot(E(6) + 0.1, CX - 150, dy(420), 0.76, 0.3)
    shot(faults[0][0] + 0.2, CX + 350, dy(660), 0.98, 0.6)
    shot(faults[1][0] + 0.2, CX + 350, dy(900), 0.98, -0.2)
    shot(faults[2][0] + 0.3, CX + 350, dy(1130), 0.98, 0.4)
    shot(E(7) + 0.1, CX, dy(1060), 0.80, 0.0)

    # ============================================================ 8-10 San Francisco
    cue("riser", L(8) - 1.1, 0.4, dur=1.0)
    tag("مطلع 1938", DX, -5650, 680, L(8) + 0.2, type_on=0.5)
    add(Card(DX, -3900, 3600, 2200, L(8) + 1.15, title="ماكس ستاينكي", lines=["كبير الجيولوجيين"], accent=RUST, title_size=430, body_size=300, rot=-0.8))
    add(StringLine((CX + 450, GROUND - 120), (DX - 1450, -4850), t_in=L(8) + 0.1, dur=1.5, sag=0.06, width=24, persist=True))
    add(BigText("سان فرانسيسكو", DX, -1950, 640, W(8, "سان") - 0.1, type_on=0.5))
    add(Stamp("انسحاب؟", DX - 600, -3130, size=560, rot=-8, t_in=W(9, "للانسحاب") - 0.05, t_out=W(10, "تحت") - 0.5))
    add(PenMark("ellipse", DX + 130, -4420, 3150, 900, t_in=W(10, "تمسك") - 0.1, dur=0.7, width=30, seed=4, rot=-1.5, rgb=(196, 30, 24)))
    tag("تحت هذه الأرض", DX, -650, 630, W(10, "تحت") - 0.05, type_on=0.6)
    tag("نفط", DX, 500, 1000, W(10, "نفط") - 0.1, hit=0.4)
    for k in range(4):
        cue("heartbeat", L(9) + 0.1 + k * 0.95, 0.5)
    shot(L(8) + 0.35, 28200, -4900, 0.62, 0.2)
    shot(L(8) + 1.4, DX - 100, -4500, 0.86, 0.3)
    shot(W(8, "كبير") + 0.4, DX, -4400, 0.92, 0.0)
    shot(W(8, "سان") - 0.5, DX, -4200, 0.96, -0.3)
    shot(W(8, "سان") + 0.35, DX, -3500, 0.88, -0.2)
    shot(E(8) + 0.15, DX, -3500, 0.89, -0.1)
    shot(W(9, "للانسحاب") - 0.2, DX, -3600, 0.96, 0.5)
    shot(E(9) + 0.1, DX, -3550, 1.0, 0.8)
    shot(W(10, "تمسك") + 0.4, DX, -3900, 0.98, 0.2)
    shot(W(10, "تحت") + 0.6, DX, -900, 0.88, 0.0)
    shot(E(10) + 0.3, DX, -550, 0.94, -0.2)

    # ============================================================ 11-13 the last sixty metres
    add(Gap(W(11, "ستين") - 0.1))
    add(BigText("1,440 م", CX - 740, dy(1440) + 330, 270, W(12, "ألف") - 0.1, rgb=HILITE, hit=0.35))
    cue("riser", oil_t - 1.6, 0.6, dur=1.5)
    cue("boom", oil_t, 0.6)
    film.shake(oil_t, 26, 1.4)
    shot(L(11) + 0.9, CX, dy(1260), 0.86, 0.0)
    shot(W(11, "نزل") + 0.2, CX + 60, dy(1385), 1.36, 0.3)
    shot(E(11), CX + 70, dy(1408), 1.44, 0.5)
    shot(W(12, "وأربعين"), CX + 60, dy(1415), 1.42, 0.2)
    shot(oil_t + 0.25, CX, dy(1405), 1.25, 0.0)
    shot(oil_t + 1.1, CX, dy(650), 0.78, 0.0)
    shot(oil_t + 1.85, CX, GROUND - 900, 0.80, -0.4)
    add(Print("P01", DX, 4300, 2900, rot=1.0, t_in=E(12) + 0.35))
    tag("4 مارس 1938", DX, 2080, 560, W(13, "مارس") - 0.3, type_on=0.4)
    arrive = max(E(12) + 0.75, oil_t + 2.5)
    shot(arrive, DX, 3650, 0.94, 0.3)
    shot(max(W(13, "مارس") + 0.4, arrive + 0.5), DX, 3650, 0.97, 0.6)
    add(Counter(DX, 7350, 740, 1585, W(13, "ألفا") - 0.1, dur=1.8, suffix=" برميلًا", caption="في اليوم"))
    shot(W(13, "ألفا") + 0.8, DX, 6500, 0.98, 0.0)
    shot(E(13), DX, 6550, 1.02, -0.2)

    # ============================================================ 14-16 the King, the export, the count
    KX, KY = -2600, 1400
    add(Print("P03", KX, KY, 2900, rot=-1.0, t_in=L(14) + 1.3))
    tag("1 مايو 1939", KX, KY - 2750, 620, L(14) + 0.5, type_on=0.5)
    # the portrait is not from the 1939 opening: say so inside the frame
    add(BigText("الملك عبدالعزيز · صورة من الأربعينيات", KX, KY - 2050, 270, L(14) + 1.6, bar=RED, bar_h=0.92, shadow=False, grunge=False))
    add(XMarker(*rt, "رأس تنورة", W(14, "صمام") - 0.1, side="right", size=0.6, label_size=150))
    add(Route(dh, rt, W(14, "صمام"), dur=1.0, bend=-0.35, width=14))
    shot(L(14) + 1.1, KX, KY - 750, 0.86, 0.2)
    shot(W(14, "الملك") + 0.2, KX, KY - 600, 0.88, 0.0)
    shot(W(14, "بيده") + 0.1, KX, KY - 550, 0.90, -0.2)
    shot(W(14, "أول"), rt[0] - 200, rt[1] + 130, 1.5, 0.3)
    shot(E(14) + 0.1, rt[0] - 200, rt[1] + 110, 1.6, 0.6)

    add(Counter(CX, 6000, 580, 32436877, W(15, "اثنين") - 0.3, dur=2.6, suffix=" برميلًا", t_out=L(16) + 0.4))
    tag("بئر الخير", CX, 7500, 1100, W(15, "بئر", 1) - 0.1, hit=0.45)
    shot(L(15) + 1.1, CX, 5700, 0.86, 0.0)
    shot(W(15, "بئر"), CX, 6000, 0.88, 0.2)
    shot(E(15), CX, 6500, 0.90, 0.0)
    shot(L(16) + 1.1, CX + 60, dy(1408), 1.36, 0.3)
    shot(W(16, "فصلت"), CX + 60, dy(1410), 1.44, 0.5)
    film.cam(E(16) - 0.3, CX - 150, 2600, 0.42, 0.0); film.focus(E(16) - 0.3, CX, 0, 9000, 0.15)
    film.cam(film.duration, CX - 150, 2700, 0.36, 0.0); film.focus(film.duration, CX, 0, 12000, 0.05)

    film.room_tone = [[0, film.duration]]
    film.fade_in, film.fade_out = 0.15, 1.4
    return film
