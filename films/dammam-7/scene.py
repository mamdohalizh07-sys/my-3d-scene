"""ستون مترًا: قصة بئر الدمام رقم 7.

One wall, right-to-left captions: the map of Saudi Arabia on the left, the archive photograph and the
early wells beside it, the drawn cross-section of the well in the middle, San Francisco and the strike
on the right. Every time comes from the voiceover (doc.L / doc.E / doc.W).
"""
import math

import numpy as np
import skia

from engine import (HILITE, MUSTARD, RED, RUST, WHITE, BigText, Card, Counter, Film, GeoMap, Item, PenMark,
                    Print, RegionFill, Route, Stamp, StringLine, XMarker, draw_text, ease_in_out, paint, ramp)

K = 45000
AX, AY = 15500, -3900           # the archive photograph
BX, BY = 15500, 2700            # wells 1, 2, 4
CX, GROUND, PXM = 24500, -4400, 5.0   # the cross-section: 5 world px per metre
DX = 33000                      # San Francisco and the strike
INKY = (30, 26, 22)
OIL = (12, 10, 9)


def dy(m):
    """World y of a depth in metres."""
    return GROUND + m * PXM


class WellSection(Item):
    """Cross-section of the well: rock layers, a depth ruler, the bore, the bit, faults, then the oil."""
    z = 8
    HW, BOTTOM = 2150, 1700
    labels_out = None               # when the fault labels fade (None = they stay)

    def __init__(self, t_in, depth_keys, faults, mark_t, zone_t, oil_t, oil_dur):
        super().__init__(t_in)
        self.keys, self.faults = depth_keys, faults
        self.mark_t, self.zone_t, self.oil_t, self.oil_dur = mark_t, zone_t, oil_t, oil_dur
        rng = np.random.default_rng(7)
        self.layers = []
        tones = [(150, 122, 84), (131, 104, 72), (112, 92, 70), (138, 116, 88), (104, 86, 68), (90, 76, 64), (118, 98, 76), (82, 70, 60)]
        tops = [0, 130, 330, 560, 760, 1010, 1230, 1440]
        for top, rgb in zip(tops, tones):
            ph = rng.uniform(0, 6.28, 3)
            xs = np.linspace(-self.HW, self.HW, 60)
            wave = np.zeros(60) if top in (0, 1440) else 26 * np.sin(xs / 700 + ph[0]) + 14 * np.sin(xs / 260 + ph[1])
            self.layers.append((top, rgb, [(CX + x, dy(top) + w) for x, w in zip(xs, wave)]))
        self.grain = [(CX + rng.uniform(-self.HW, self.HW), dy(rng.uniform(20, self.BOTTOM - 20)), rng.uniform(20, 90)) for _ in range(900)]

    def bounds(self, res):
        return skia.Rect.MakeLTRB(CX - 3300, GROUND - 2400, CX + 3300, dy(self.BOTTOM) + 400)

    def depth(self, t):
        d = self.keys[0][1]
        for (t0, a), (t1, b) in zip(self.keys, self.keys[1:]):
            if t >= t0:
                d = a + (b - a) * ease_in_out(ramp(t, t0, t1 - t0))
        return d

    def cues(self):
        return [("pop", t, 0.5, {}) for t, _, _ in self.faults]

    def derrick(self, c, a):
        g, h = GROUND - 60, 1950
        p = paint((236, 230, 218), 0.95 * a, stroke=16); thin = paint((236, 230, 218), 0.7 * a, stroke=8)
        w = lambda u: 430 * (1 - u) + 95 * u
        for s in (-1, 1):
            c.drawLine(CX + s * w(0), g, CX + s * w(1), g - h, p)
        n = 9
        for i in range(n):
            u0, u1 = i / n, (i + 1) / n
            c.drawLine(CX - w(u0), g - h * u0, CX + w(u0), g - h * u0, thin)
            c.drawLine(CX - w(u0), g - h * u0, CX + w(u1), g - h * u1, thin)
            c.drawLine(CX + w(u0), g - h * u0, CX - w(u1), g - h * u1, thin)
        c.drawRect(skia.Rect.MakeXYWH(CX - 150, g - h - 90, 300, 90), paint((236, 230, 218), 0.95 * a))
        c.drawRect(skia.Rect.MakeXYWH(CX - 620, g, 1240, 60), paint((236, 230, 218), 0.95 * a))

    def draw(self, c, res, t):
        a = ramp(t, self.t_in, 0.5) * self.fade(t)
        if a <= 0:
            return
        top, bot = GROUND, dy(self.BOTTOM)
        r = skia.Rect.MakeLTRB(CX - self.HW, top, CX + self.HW, bot)
        c.drawRect(r.makeOffset(30, 50), paint((0, 0, 0), 0.6 * a, blur=60))
        c.save(); c.clipRect(r)
        for k, (d0, rgb, pts) in enumerate(self.layers):
            p = skia.Path(); p.moveTo(CX - self.HW, bot)
            for q in pts:
                p.lineTo(*q)
            p.lineTo(CX + self.HW, bot); p.close()
            c.drawPath(p, paint(rgb, a))
            if k:
                e = skia.Path(); e.moveTo(*pts[0])
                for q in pts[1:]:
                    e.lineTo(*q)
                c.drawPath(e, paint((50, 38, 28), 0.45 * a, stroke=7))
        gp = paint((40, 30, 22), 0.22 * a, stroke=6)
        for x, y, L in self.grain:
            c.drawLine(x, y, x + L, y, gp)
        zu = ease_in_out(ramp(t, self.zone_t, 0.5))         # the oil-bearing rock lights up
        if zu > 0:
            z = skia.Rect.MakeLTRB(CX - self.HW, dy(1440), CX + self.HW, dy(1530))
            c.drawRect(z, paint(OIL, 0.92 * a * zu))
            c.drawLine(CX - self.HW, dy(1440), CX + self.HW, dy(1440), paint(HILITE, a * zu, stroke=12))
        c.restore()
        # depth ruler on the left edge
        for m in range(0, 1601, 200):
            y = dy(m)
            c.drawLine(CX - self.HW - 130, y, CX - self.HW, y, paint(WHITE, 0.8 * a, stroke=10))
            draw_text(c, res, f"{m:,} م" if m else "0", CX - self.HW - 480, y + 62, 180, "cond", WHITE, 0.85 * a, 0.02, "center", rtl=bool(m))
        c.drawRect(r, paint((240, 234, 222), 0.75 * a, stroke=12))
        self.derrick(c, a)
        # bore
        d = self.depth(t); y = dy(d)
        c.drawRect(skia.Rect.MakeLTRB(CX - 62, top, CX + 62, y), paint((22, 18, 15), a))
        for s in (-1, 1):
            c.drawLine(CX + s * 62, top, CX + s * 62, y, paint((238, 232, 220), 0.9 * a, stroke=9))
        c.drawLine(CX, top - 60, CX, y - 60, paint((190, 184, 172), a, stroke=20))
        if d < 1440 or t < self.oil_t:                      # the bit
            j = 7 * math.sin(t * 40)
            p = skia.Path(); p.moveTo(CX - 95 + j, y - 110); p.lineTo(CX + 95 + j, y - 110); p.lineTo(CX + 45 + j, y + 30); p.lineTo(CX - 45 + j, y + 30); p.close()
            c.drawPath(p, paint(HILITE, a)); c.drawPath(p, paint(INKY, a, stroke=8))
        ou = ramp(t, self.oil_t, self.oil_dur)              # oil climbs the bore
        if ou > 0:
            oy = dy(1450) + (top - 40 - dy(1450)) * ease_in_out(ou)
            c.drawRect(skia.Rect.MakeLTRB(CX - 58, oy, CX + 58, dy(1450)), paint(OIL, a))
            for s in (-1, 1):
                c.drawLine(CX + s * 62, oy, CX + s * 62, dy(1445), paint(HILITE, a, stroke=16))
            c.drawCircle(CX, oy, 78, paint(HILITE, a)); c.drawCircle(CX, oy, 52, paint(OIL, a))
        # where the drill stood on 31 December 1937
        mu = ramp(t, self.mark_t, 0.5)
        if mu > 0:
            ym = dy(1382)
            q = paint(WHITE, a * mu, stroke=8); q.setPathEffect(skia.DashPathEffect.Make([46, 34], 0))
            c.drawLine(CX - 1500 * mu, ym, CX - 90, ym, q)
            draw_text(c, res, "1,382 م", CX - 820, ym - 58, 130, "cond", WHITE, a * mu, 0.02, "center", rtl=True)
        # faults
        for ft, m, label in self.faults:
            u = ramp(t, ft, 0.22)
            if u <= 0:
                continue
            fy, s = dy(m), 150 * (1.5 - 0.5 * u)
            for w, rgb in ((66, WHITE), (42, (196, 30, 24))):
                c.drawLine(CX - s, fy - s, CX + s, fy + s, paint(rgb, a * u, stroke=w))
                c.drawLine(CX + s, fy - s, CX - s, fy + s, paint(rgb, a * u, stroke=w))
            la = 1 - ramp(t, self.labels_out, 0.5) if self.labels_out is not None else 1
            draw_text(c, res, label, CX + 1130, fy + 75, 260, "cond", WHITE, a * u * la, 0, "center")


class Gap(Item):
    """The bracket over the last 58 metres."""
    z = 40

    def bounds(self, res):
        return skia.Rect.MakeLTRB(CX - 200, dy(1300), CX + 2300, dy(1530))

    def draw(self, c, res, t):
        u = ease_in_out(ramp(t, self.t_in, 0.6)) * self.fade(t)
        if u <= 0:
            return
        y0 = dy(1382); y1 = y0 + (dy(1440) - y0) * u; x = CX + 300
        for w, rgb in ((30, INKY), (18, HILITE)):
            p = skia.Path(); p.moveTo(x - 110, y0); p.lineTo(x, y0); p.lineTo(x, y1); p.lineTo(x - 110, y1)
            c.drawPath(p, paint(rgb, u, stroke=w))
        draw_text(c, res, "58 مترًا", x + 560, (y0 + dy(1440)) / 2 + 75, 270, "cond", HILITE, u, 0, "center")


def build_film(doc):
    L, E, W = doc.L, doc.E, doc.W
    film = Film(doc.duration, fps=30, look="wall")
    shot, cue, add = film.shot, film.cue, film.add

    ksa = add(GeoMap(doc.map("ksa"), K, look="explainer"))
    dh, rt = ksa.place("Dhahran"), ksa.place("Ras Tanura")

    # ============================================================ T01: the blowout, then the title (1-2)
    photo = add(Print("P02", AX, AY, 4000, rot=-1.0, t_in=-1, sfx=False, label="البئر رقم 7 · الظهران 1938", label_t=W(1, "البئر")))
    add(BigText("31 ديسمبر 1937", AX, AY - 1500, 480, 0.5, type_on=1.0, bar=HILITE, bar_h=0.92, rgb=INKY, shadow=False))
    add(Stamp("خرجت عن السيطرة", AX + 500, AY - 250, size=430, rot=-7, t_in=W(1, "السيطرة") - 0.1, t_out=L(2) + 0.2))
    dry = add(Counter(AX, AY + 2650, 760, 1382, L(2) - 0.1, dur=1.5, suffix=" م", caption="عمق الحفر"))
    title_t = E(2) + 0.35
    add(BigText("ستون مترًا", AX, AY - 2550, 1150, title_t, rgb=(244, 240, 232)))
    cue("boom", title_t, 0.55)
    dx, dy_ = doc.on(photo, 0.41, 0.40)

    shot(0.0, dx, dy_ - 250, 1.2, -1.6)
    shot(1.7, AX - 150, AY - 640, 0.74, -1.0)
    shot(W(1, "البئر"), AX, AY - 420, 0.74, -0.5)
    shot(W(1, "السيطرة") + 0.3, AX + 300, AY - 150, 0.92, 0.2)
    shot(L(2) + 0.6, AX, AY + 2300, 0.78, 0.0)
    shot(E(2) - 0.1, AX, AY + 2380, 0.8, 0.0)
    shot(title_t + 0.45, AX, AY - 1500, 0.5, -0.3)
    shot(title_t + 1.4, AX, AY - 1550, 0.52, -0.4)

    # ============================================================ T02: concession, Dhahran, the first wells (3-6)
    add(RegionFill(ksa, ["Saudi Arabia"], RUST, L(3) + 0.4, to_rgb=MUSTARD, t_change=L(14)))
    add(BigText("مايو 1933", -700, 300, 1500, W(3, "مايو") - 0.1, t_out=E(3) + 0.1, type_on=0.6, bar=HILITE, bar_h=0.92, rgb=INKY, shadow=False))
    add(BigText("اتفاقية التنقيب عن النفط", -700, 1650, 580, W(3, "باتفاقية") - 0.1, t_out=E(3) + 0.1, hit=0.3))
    add(XMarker(*dh, "الظهران", W(4, "الظهران") - 0.1, side="left", size=1.5, label_size=150))
    shot(L(3) + 0.8, 300, -200, 0.25, 0.2)
    shot(W(3, "باتفاقية"), 0, 100, 0.27, 0.0)
    shot(E(3), 200, 100, 0.29, -0.2)
    shot(W(4, "الظهران") + 0.4, dh[0] - 250, dh[1] + 100, 0.85, 0.4)
    shot(E(4), dh[0] - 200, dh[1] + 50, 0.98, 0.7)

    wells = [(W(5, "الأولى"), BX + 2650, "البئر 1", "فشلت", "فشلت"), (W(5, "والثانية"), BX, "البئر 2", "ماء", "الماء"),
             (W(5, "والرابعة"), BX - 2650, "البئر 4", "جافة", "جافة")]
    for k, (t, x, name, verdict, word) in enumerate(wells):
        add(Card(x, BY, 2300, 1500, t - 0.25, title=name, lines=[], accent=RUST, title_size=430, rot=(1.2, -0.8, 1.0)[k]))
        add(Stamp(verdict, x - 100, BY + 270, size=430, rot=-8 + 5 * k, t_in=W(5, word) + 0.15))
    shot(L(5) + 0.55, BX + 2300, BY, 0.68, 0.2)
    shot(W(5, "الماء") - 0.1, BX + 250, BY, 0.62, 0.0)
    shot(W(5, "جافة") + 0.1, BX - 1900, BY, 0.64, -0.3)
    shot(E(5) - 0.15, BX, BY + 50, 0.43, 0.0)

    seven_t = W(6, "السابعة") - 0.1
    add(BigText("البئر رقم 7", CX, GROUND - 2480, 900, seven_t, bar=HILITE, bar_h=0.92, rgb=INKY, shadow=False, hit=0.4))
    faults = [(W(7, "المواسير"), 700, "علقت المواسير"), (W(7, "السلاسل"), 980, "انكسرت السلاسل"), (W(7, "جدران"), 1230, "انهارت الجدران")]
    oil_t = W(12, "تدفق") - 0.1
    sec = add(WellSection(L(6) - 0.6,
                          [(W(6, "مهمتها"), 0), (E(6), 560), (faults[0][0], 700), (faults[0][0] + 0.5, 700), (faults[1][0], 980),
                           (faults[1][0] + 0.4, 980), (faults[2][0], 1230), (faults[2][0] + 0.4, 1230), (E(7) + 0.6, 1382),
                           (W(11, "نزل"), 1382), (W(12, "وأربعين") + 0.3, 1440)],
                          faults, L(11) + 0.3, oil_t - 0.35, oil_t, 1.9))
    for t, _, _ in faults:
        film.shake(t, 14, 0.35)
    shot(seven_t + 0.55, CX, GROUND - 1500, 0.52, 0.0)
    shot(W(6, "مهمتها") + 0.2, CX, GROUND - 900, 0.52, 0.2)
    shot(E(6) + 0.1, CX + 200, dy(480), 0.62, 0.3)
    shot(faults[0][0] + 0.2, CX + 500, dy(700), 0.86, 0.6)
    shot(faults[1][0] + 0.2, CX + 500, dy(960), 0.88, -0.2)
    shot(faults[2][0] + 0.3, CX + 500, dy(1210), 0.88, 0.4)
    shot(E(7) + 0.1, CX + 200, dy(1080), 0.55, 0.0)

    # ============================================================ T03: San Francisco (8-10)
    cue("riser", L(8) - 1.1, 0.4, dur=1.0)
    name = add(Card(DX, -3900, 3900, 2100, L(8) + 1.15, title="ماكس ستاينكي", lines=["كبير الجيولوجيين"], accent=RUST, title_size=440, body_size=290, rot=-0.8))
    add(BigText("مطلع 1938", DX, -5750, 620, L(8) + 0.2, type_on=0.5, bar=HILITE, bar_h=0.92, rgb=INKY, shadow=False))
    add(StringLine((CX + 450, GROUND - 120), (DX - 1500, -4800), t_in=L(8) + 0.1, dur=1.5, sag=0.06, width=24, persist=True))
    add(BigText("سان فرانسيسكو", DX, -2050, 560, W(8, "سان") - 0.1, type_on=0.5))
    add(Stamp("انسحاب؟", DX - 850, -3180, size=520, rot=-8, t_in=W(9, "للانسحاب") - 0.05, t_out=W(10, "تحت") - 0.5))
    add(PenMark("ellipse", DX + 130, -4400, 3300, 900, t_in=W(10, "تمسك") - 0.1, dur=0.7, width=30, seed=4, rot=-1.5, rgb=(196, 30, 24)))
    under = add(BigText("تحت هذه الأرض نفط", DX, -650, 720, W(10, "تحت") - 0.05, bar=HILITE, bar_h=0.92, rgb=INKY, shadow=False, type_on=0.9))
    for k in range(4):
        cue("heartbeat", L(9) + 0.1 + k * 0.95, 0.5)
    shot(L(8) + 0.35, 27300, -5000, 0.42, 0.2)
    shot(L(8) + 1.4, 32500, -4700, 0.5, 0.3)
    shot(W(8, "كبير") + 0.4, DX, -4500, 0.62, 0.0)
    shot(W(8, "سان") - 0.5, DX, -4050, 0.72, -0.3)
    shot(W(8, "سان") + 0.35, DX, -3000, 0.56, -0.2)
    shot(E(8) + 0.15, DX, -3000, 0.57, -0.1)
    shot(W(9, "للانسحاب") - 0.2, DX, -3620, 0.8, 0.5)
    shot(E(9) + 0.1, DX, -3570, 0.86, 0.8)
    shot(W(10, "تمسك") + 0.4, DX, -3900, 0.7, 0.2)
    shot(W(10, "تحت") + 0.6, DX, -1350, 0.6, 0.0)
    shot(E(10) + 0.3, DX, -1280, 0.63, -0.2)

    # ============================================================ T04: the last sixty metres (11-13)
    add(Gap(W(11, "ستين") - 0.1))
    add(BigText("1,440 م", CX - 820, dy(1440) + 330, 270, W(12, "ألف") - 0.1, rgb=HILITE, hit=0.35))
    cue("riser", oil_t - 1.6, 0.6, dur=1.5)
    cue("boom", oil_t, 0.6)
    film.shake(oil_t, 26, 1.4)
    shot(L(11) + 0.9, CX, dy(1300), 0.7, 0.0)
    shot(W(11, "نزل") + 0.2, CX + 50, dy(1400), 1.3, 0.4)
    shot(E(11), CX + 150, dy(1415), 1.5, 0.7)
    shot(W(12, "وأربعين"), CX - 60, dy(1457), 1.5, 0.2)
    shot(oil_t + 0.25, CX, dy(1430), 1.3, 0.0)
    shot(oil_t + 1.1, CX, dy(650), 0.6, 0.0)
    shot(oil_t + 1.85, CX + 300, GROUND - 700, 0.6, -0.4)
    strike = add(Print("P01", DX, 2900, 2500, rot=1.0, t_in=E(12) + 0.35, label="البئر رقم 7 · 4 مارس 1938", label_t=W(13, "مارس")))
    shot(max(E(12) + 0.75, oil_t + 2.5), DX, 3000, 0.56, 0.3)
    shot(W(13, "مارس") + 0.4, DX, 3050, 0.61, 0.6)
    add(Counter(DX, 6050, 800, 1585, W(13, "ألفا") - 0.1, dur=1.8, suffix=" برميلًا", caption="في اليوم"))
    shot(W(13, "ألفا") + 0.8, DX, 5300, 0.55, 0.0)
    shot(E(13), DX, 5380, 0.58, -0.2)

    # ============================================================ T05: the King, the export, the count (14-16)
    KX, KY = -2600, 600
    king = add(Print("P03", KX, KY, 2700, rot=-1.2, t_in=W(14, "فتح") - 0.7, label="الملك عبدالعزيز", label_t=W(14, "الملك")))
    add(BigText("1 مايو 1939", KX, KY - 2150, 560, L(14) + 0.5, type_on=0.5, bar=HILITE, bar_h=0.92, rgb=INKY, shadow=False))
    # the portrait is not from the 1939 opening: say so inside the frame
    add(BigText("صورة من الأربعينيات", KX + 2380, KY + 500, 230, W(14, "فتح") - 0.6, bar=RED, bar_h=0.92, shadow=False, grunge=False))
    add(XMarker(*rt, "رأس تنورة", W(14, "صمام") - 0.1, side="right", size=0.55, label_size=150))
    add(Route(dh, rt, W(14, "صمام"), dur=1.0, bend=-0.35, width=14))
    shot(L(14) + 1.1, KX + 600, KY - 750, 0.5, 0.2)
    shot(W(14, "الملك") + 0.2, KX + 750, KY - 400, 0.54, 0.0)
    shot(W(14, "بيده") + 0.1, KX + 800, KY - 300, 0.57, -0.2)
    shot(W(14, "أول"), rt[0] - 180, rt[1] + 130, 1.45, 0.3)
    shot(E(14) + 0.1, rt[0] - 180, rt[1] + 110, 1.55, 0.6)

    total = add(Counter(CX, 6300, 950, 32436877, W(15, "اثنين") - 0.3, dur=2.6, suffix=" برميلًا"))
    add(BigText("بئر الخير", CX, 7900, 1000, W(15, "بئر", 1) - 0.1, bar=HILITE, bar_h=0.92, rgb=INKY, shadow=False, hit=0.45))
    shot(L(15) + 1.1, CX, 5900, 0.4, 0.0)
    shot(W(15, "بئر"), CX, 6200, 0.44, 0.2)
    shot(E(15), CX, 6900, 0.46, 0.0)
    shot(L(16) + 1.1, CX + 150, dy(1428), 1.25, 0.4)
    shot(W(16, "فصلت"), CX + 150, dy(1430), 1.3, 0.6)
    film.cam(E(16) - 0.4, 17500, 300, 0.11, 0.0); film.focus(E(16) - 0.4, 17500, 0, 20000, 0.1)
    film.cam(film.duration, 13000, 300, 0.08, 0.0); film.focus(film.duration, 13500, 0, 30000, 0.05)

    film.room_tone = [[0, film.duration]]
    film.fade_in, film.fade_out = 0.9, 1.6
    return film
