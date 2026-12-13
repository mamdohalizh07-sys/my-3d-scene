# المصعد — الجزء الثاني: مؤثرات صوتية مولّدة بالكود → sfx_earhart.wav (67 ث)
import numpy as np, wave
from scipy.signal import lfilter
SR = 44100; D = 137.0; N = int(SR * D); out = np.zeros(N)
rs = np.random.RandomState(7)
def add(sig, t, g=1.0):
    i = int(t * SR); j = min(N, i + len(sig))
    if 0 <= i < N: out[i:j] += sig[:j - i] * g
def mix(*xs):
    n = max(len(x) for x in xs); o = np.zeros(n)
    for x in xs: o[:len(x)] += x
    return o
def env(n, a=0.005, r=0.2): t = np.arange(n) / SR; return np.minimum(1, t / a) * np.exp(-t / r)
def tone(f, dur, r=0.3, a=0.005): n = int(dur * SR); t = np.arange(n) / SR; return np.sin(2 * np.pi * f * t) * env(n, a, r)
def noise(dur): return rs.randn(int(dur * SR))
def lpf(x, cut): a = 1 - np.exp(-2 * np.pi * cut / SR); return lfilter([a], [1, a - 1], x)
def hpf(x, cut): return x - lpf(x, cut)
def fade(x, a=0.05, b=0.05): n = len(x); t = np.arange(n) / SR; return x * np.minimum(1, t / a) * np.minimum(1, (n / SR - t) / b)
def thud(dur=0.35, f=60, g=1):
    n = int(dur * SR); t = np.arange(n) / SR; fr = f * (1 + 1.5 * np.exp(-t / 0.03)); ph = 2 * np.pi * np.cumsum(fr) / SR
    return (np.sin(ph) * env(n, 0.002, dur / 3) + lpf(noise(dur), 900) * env(n, 0.001, 0.04) * 0.6) * g
def bang(g=1):  # fist on a steel door
    n = int(0.6 * SR); t = np.arange(n) / SR
    ring = sum(np.sin(2 * np.pi * f * t) * np.exp(-t / d) * a for f, d, a in [(180, 0.25, 0.5), (433, 0.12, 0.3), (911, 0.06, 0.2), (1520, 0.04, 0.1)])
    return mix(ring * 0.6, thud(0.6, 70, 0.8)) * g
def step(g=0.35, heavy=False): s = lpf(noise(0.12), 500 if heavy else 900) * env(int(0.12 * SR), 0.002, 0.03); return s * g
def slide(dur, cut=700, g=0.25): n = int(dur * SR); s = lpf(noise(dur), cut); w = np.sin(np.linspace(0, np.pi, n)); return s * w * g
def click(): return mix((lpf(noise(0.03), 4000) * env(int(0.03 * SR), 0.0005, 0.006)) * 0.6, tone(2200, 0.03, 0.01) * 0.1)
def creak(dur=0.7, f0=180):
    n = int(dur * SR); t = np.arange(n) / SR; f = f0 + 80 * np.sin(2 * np.pi * 1.3 * t); ph = 2 * np.pi * np.cumsum(f) / SR
    s = np.sign(np.sin(ph)) * 0.5 + np.sin(ph * 2.01) * 0.4; s *= (np.sin(2 * np.pi * 22 * t) > 0) * 0.6 + 0.4
    return lpf(s, 1800) * np.sin(np.linspace(0, np.pi, n)) * 0.25
def screech(dur, f0=2400):
    n = int(dur * SR); t = np.arange(n) / SR; f = f0 + 300 * np.sin(2 * np.pi * 7 * t) + rs.randn(n).cumsum() * 0.5
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.3 + hpf(noise(dur), 2500) * 0.5
    return s * np.sin(np.linspace(0, np.pi, n)) ** 0.5 * 0.35
def crackle(dur, dens=180):
    n = int(dur * SR); s = np.zeros(n); k = rs.rand(n) < dens / SR; s[k] = rs.randn(k.sum()); return hpf(lfilter([1], [1, -0.6], s), 1500) * 0.6
def drone(dur, f=41, g=0.07, rise=0.6):
    n = int(dur * SR); tt = np.arange(n) / SR
    d = (np.sin(2 * np.pi * f * tt) + 0.7 * np.sin(2 * np.pi * f * 1.015 * tt) + 0.4 * np.sin(2 * np.pi * f * 2.007 * tt)) * g + lpf(noise(dur), 150) * 0.25 * g
    return d * np.minimum(1, tt / 1.5) * np.minimum(1, (dur - tt) / 0.3) * (1 + rise * tt / dur)
def chime(fs, g=0.2): return mix(*[mix(tone(f, 1.2, 0.5) * g, tone(f * 2, 1.0, 0.3) * g * 0.15) for f in fs])
def hum(dur, g=0.12):
    n = int(dur * SR); tt = np.arange(n) / SR
    h = (np.sin(2 * np.pi * 55 * tt) * 0.5 + np.sin(2 * np.pi * 110 * tt) * 0.25 + lpf(noise(dur), 200) * 0.6) * g
    return h * np.minimum(1, tt / 0.5) * np.minimum(1, (dur - tt) / 0.3)
def buzz(dur, g=0.12): n = int(dur * SR); return lpf(noise(dur) * (np.sin(2 * np.pi * 100 * np.arange(n) / SR) > 0.3), 3000) * g
def boom(g=1): return mix(thud(2.0, 38, 1.2 * g), lpf(noise(2.0), 300) * env(int(2.0 * SR), 0.01, 0.6) * 0.5 * g)
def room(dur, g=0.03): return fade(lpf(noise(dur), 400) * g, 0.3, 0.3)



def seg_env(n, a, b):
    e = np.ones(n); fa, fb = int(a * SR), int(b * SR); e[:fa] = np.linspace(0, 1, fa) if fa else 1; e[n - fb:] = np.linspace(1, 0, fb) if fb else 1; return e
def engine(dur, g=0.12, rev=0.0):
    n = int(dur * SR); tt = np.arange(n) / SR; f0 = 38 * (1 + rev * np.clip(tt / dur, 0, 1) * 0.6)
    ph = 2 * np.pi * np.cumsum(f0) / SR; s = sum(np.sin(ph * k + k) / k for k in range(1, 9)) * 0.5
    s *= 0.8 + 0.2 * np.sin(2 * np.pi * 1.7 * tt); s = lpf(s, 900) + lpf(noise(dur), 350) * 0.5
    return s * g * seg_env(n, 0.4, 0.4)
def wind(dur, g=0.06): n = int(dur * SR); tt = np.arange(n) / SR; return lpf(noise(dur), 500) * g * (0.7 + 0.3 * np.sin(2 * np.pi * 0.23 * tt)) * seg_env(n, 0.4, 0.4)
def waves(dur, g=0.08):
    n = int(dur * SR); tt = np.arange(n) / SR; sw = 0.55 + 0.45 * np.sin(2 * np.pi * 0.16 * tt) ** 2
    return (lpf(noise(dur), 900) * 0.7 + lpf(noise(dur), 250)) * sw * g * seg_env(n, 0.3, 0.3)
def static(dur, g=0.05): n = int(dur * SR); tt = np.arange(n) / SR; s = hpf(noise(dur), 1200) * (0.6 + 0.4 * (np.sin(2 * np.pi * 7 * tt) > 0)); s += crackle(dur, 120) * 0.6; return s * g * seg_env(n, 0.05, 0.1)
def morse(t0, pattern, unit=0.07, f=760, g=0.07):
    t = t0
    for ch in pattern:
        if ch == '.': add(tone(f, unit, unit) * g, t); t += unit * 2
        elif ch == '-': add(tone(f, unit * 3, unit * 3) * g, t); t += unit * 4
        else: t += unit * 3
def ping(g=0.12): n = int(1.2 * SR); tt = np.arange(n) / SR; return np.sin(2 * np.pi * 1450 * tt) * np.exp(-tt / 0.25) * g
def pad(dur, fs, g=0.04): n = int(dur * SR); tt = np.arange(n) / SR; s = sum(np.sin(2 * np.pi * f * tt) + 0.4 * np.sin(2 * np.pi * f * 2.003 * tt) for f in fs); return s * g * seg_env(n, 1.2, 1.2)
def stamp(): return mix(thud(0.3, 110, 0.9), lpf(noise(0.08), 2500) * env(int(0.08 * SR), 0.001, 0.02) * 0.6)
# ---- opening: typed date, then the plane at dawn
for i in range(11): add(mix(click() * 1.4, lpf(noise(0.03), 3000) * env(int(0.03 * SR), 0.001, 0.008) * 0.3), 0.22 + i * 0.09)
add(engine(9.0, 0.12), 1.8); add(wind(9.0, 0.05), 1.8)
add(static(4.0, 0.05), 2.3)
add(fade(hpf(noise(1.2), 600) * 0.12, 0.6, 0.3), 9.6)
# ---- globe: pad + ticks as each stop lights up
add(pad(12.2, [110, 164.8, 220], 0.03), 11.1); add(boom(0.5), 11.3)
for i in range(13): add(tone(1320, 0.08, 0.05) * 0.04, 13.9 + i * (5.6 / 12))
add(tone(880, 0.6, 0.4) * 0.06, 21.8); add(boom(0.4), 22.3)
# ---- take-off, open ocean, the island
add(engine(3.8, 0.16, 1.0), 23.2); add(engine(4.0, 0.08), 26.8); add(wind(4.0, 0.06), 26.8)
add(waves(5.2, 0.05), 30.7); add(wind(5.2, 0.04), 30.7)
add(waves(2.0, 0.08), 35.8); add(fade(lpf(noise(2), 120) * 0.08, 0.2, 0.2), 35.8)
# ---- radio room, the strong signal
add(hum(4.0, 0.05), 37.7); add(hum(4.5, 0.05), 39.6)
for t in np.arange(39.7, 41.1, 1.0): add(click() * 0.6, t)  # clock ticks
add(static(3.0, 0.035), 41.1); add(fade(tone(1000, 2.6, 2.0) * 0.015, 0.6, 0.3), 41.3)
# ---- overcast: her voice, the fuel
add(engine(5.4, 0.12), 44.1); add(static(2.8, 0.05), 45.0); add(mix(tone(880, 0.12, 0.05) * 0.05), 47.95); add(tone(880, 0.12, 0.05) * 0.05, 48.35); add(tone(880, 0.12, 0.05) * 0.05, 48.75)
morse(49.6, '-.- .... .- --.- --.-')
add(waves(1.9, 0.05), 50.9); add(static(1.9, 0.025), 50.9)
add(hum(2.6, 0.05), 52.8); add(click() * 0.6, 53.0); add(click() * 0.6, 54.0)
add(drone(6.9, 46, 0.05, 0.5), 55.4); add(static(5.3, 0.04), 56.6)
add(hum(1.6, 0.05), 62.3); add(fade(static(1.4, 0.05), 0.05, 1.2), 62.3)
# 63.9–64.9 silence
# ---- the search
add(waves(6.6, 0.07), 64.9); add(engine(3.0, 0.05), 64.9)
for t in [68.1, 69.2, 70.2]: add(thud(0.5, 60, 0.7), t)
# ---- theory 1
add(boom(0.9), 71.45); add(waves(2.1, 0.06), 71.45)
add(engine(2.6, 0.1), 73.5); add(waves(3.2, 0.07), 73.5)
add(mix(boom(0.8), lpf(noise(1.5), 1800) * env(int(1.5 * SR), 0.005, 0.5) * 0.4), 76.0)
add(fade(lpf(noise(1.4), 300) * 0.12, 0.05, 0.3), 76.7)
for i in range(14): add(tone(500 + rs.rand() * 700, 0.05, 0.03) * 0.03, 76.75 + rs.rand() * 1.2)
add(waves(2.7, 0.05), 78.0)
for t in [78.2, 79.1, 80.0]: add(ping(0.1), t)
# ---- theory 2
add(boom(0.9), 80.65); add(pad(6.5, [98, 146.8], 0.025), 80.6)
add(engine(4.6, 0.06), 82.7)
add(waves(11.1, 0.07), 87.3); add(wind(11.1, 0.04), 87.3)
add(boom(0.6), 90.4); add(thud(0.4, 70, 0.4), 94.95); add(thud(0.4, 70, 0.4), 96.85)
add(fade(hpf(noise(0.5), 1500) * 0.06, 0.05, 0.3), 98.5); add(stamp(), 100.45); add(drone(4.9, 41, 0.05, 0.3), 98.4)
# ---- theory 3
add(boom(0.9), 103.45); add(waves(5.5, 0.06), 103.4)
n = int(2.2 * SR); tt = np.arange(n) / SR; add(lpf(np.sign(np.sin(2 * np.pi * 110 * tt)) * 0.06 * seg_env(n, 0.1, 0.6), 600), 109.1)  # ship horn
add(waves(5.9, 0.05), 109.0); add(fade(hpf(noise(0.5), 1500) * 0.06, 0.05, 0.3), 111.0); add(stamp(), 112.5); add(drone(4.0, 41, 0.05, 0.3), 110.9)
# ---- today, and the end
add(waves(5.4, 0.06), 114.9); add(thud(0.5, 60, 0.6), 118.7)
add(pad(4.3, [87.3, 130.8, 174.6], 0.035), 120.3); add(waves(4.2, 0.04), 120.3)
add(drone(8.8, 41, 0.07, 0.6), 124.5)
for t in np.arange(126.0, 133.0, 1.0): add(mix(click() * 1.1, tone(1800, 0.05, 0.02) * 0.04), t)
for t in [126.27, 128.26, 131.18]: add(fade(hpf(noise(0.3), 1200) * 0.08, 0.05, 0.2), t - 0.15); add(tone(660, 0.12, 0.05) * 0.06, t)
add(boom(1.0), 133.2); add(boom(0.5), 134.4)
out = np.tanh(out * 1.2) * 0.85
w = wave.open('sfx_earhart.wav', 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype(np.int16).tobytes()); w.close()
print('ok', np.abs(out).max())
