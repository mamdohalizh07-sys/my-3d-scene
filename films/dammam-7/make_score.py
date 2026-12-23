"""A sparse, quiet bed made in code (no samples, no licence): a low drone, held minor notes at section starts."""
import json, wave
import numpy as np
SR = 48000
d = json.load(open("audio/timing.json")); T = d["total_duration"]; st = {s["id"]: s["start"] for s in d["segments"]}; en = {s["id"]: s["end"] for s in d["segments"]}
n = int(T * SR); t = np.arange(n) / SR; out = np.zeros((n, 2))
swell = 0.6 + 0.4 * np.sin(2 * np.pi * t / 17)
for f, g, p in ((73.42, .20, -.2), (73.9, .16, .25), (110.0, .09, .1), (146.83, .06, -.1)):
    s = (np.sin(2 * np.pi * f * t) + 0.25 * np.sin(4 * np.pi * f * t)) * swell * g
    out[:, 0] += s * (1 - p) / 2; out[:, 1] += s * (1 + p) / 2
def note(at, f, g=.16, dur=6.0, pan=0.0):
    i = int(max(0, at) * SR); m = min(int(dur * SR), n - i)
    if m <= 0: return
    u = np.arange(m) / SR
    s = sum(a * np.sin(2 * np.pi * f * k * u) * np.exp(-u * (0.55 + 0.5 * k)) for k, a in ((1, 1), (2, .45), (3, .2), (4, .08)))
    s *= g * np.minimum(1, u / .012) * np.minimum(1, (dur - u) / .8)
    for dl, gg in ((0, 1), (.31, .35), (.62, .16)):
        j = i + int(dl * SR); q = min(m, n - j)
        if q > 0: out[j:j+q, 0] += s[:q] * gg * (1 - pan) / 1.4; out[j:j+q, 1] += s[:q] * gg * (1 + pan) / 1.4
D, F, G, A, Bb, C, D5, F5 = 293.66, 349.23, 392.0, 440.0, 466.16, 523.25, 587.33, 698.46
for at, seq in ((0.3, (D, A)), (en[2] + .35, (D, F, A)), (st[4], (G,)), (st[6], (F, D)), (st[8], (Bb, A)), (st[10], (D, F, A)), (st[12], (A,)),
                (en[12] + .3, (D, F, A, D5)), (st[14], (Bb, D5, F5)), (st[15] + 3, (C, F5)), (st[16], (D, A)), (en[16] - 1, (D, F, A, D5))):
    for k, f in enumerate(seq): note(at + .55 * k, f, .15, 7, (-.3, .3, 0, .15)[k % 4])
gate = np.interp(t, [0, 2, st[9], st[9] + 1, st[10] - .3, st[10] + 1, st[11] - .2, T - 3, T], [0, 1, 1, .35, .35, 1, 1, 1, 0])
out *= gate[:, None]; out *= .5 / np.abs(out).max()
w = wave.open("audio/score.wav", "wb"); w.setparams((2, 2, SR, 0, "NONE", "")); w.writeframes((out * 32767).astype(np.int16).tobytes()); w.close()
