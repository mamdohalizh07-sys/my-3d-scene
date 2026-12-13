# المصعد — الجزء الثاني: مؤثرات صوتية مولّدة بالكود → sfx2.wav (67 ث)
import numpy as np, wave
from scipy.signal import lfilter
SR = 44100; D = 67.0; N = int(SR * D); out = np.zeros(N)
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

# ---- recap (red, stuck) ----
add(drone(4.6, 41, 0.06, 0.2), 0)
add(hum(4.4, 0.04), 0)
for i, t in enumerate([0.25, 0.43, 0.61]): add(tone(660 + i * 110, 0.12, 0.06) * 0.08, t)
add(thud(0.5, 90, 0.4), 1.78)
# ---- option 3: pry the doors ----
add(tone(523, 0.25, 0.1) * 0.1, 4.45)
add(mix(slide(1.6, 500, 0.35), creak(1.6, 120) * 0.8), 4.95); add(thud(0.4, 80, 0.5), 6.5)
add(fade(lpf(noise(7.6), 250) * 0.07, 0.8, 0.6), 4.8)  # shaft air
add(thud(0.8, 50, 0.6), 6.95)
wind = fade(mix(lpf(noise(3.5), 180) * 0.16, lpf(noise(3.5), 900) * 0.03), 0.6, 0.8); add(wind, 9.0)
for t in [9.6, 10.9, 11.7]: add(mix(tone(1900, 0.05, 0.03) * 0.05, lpf(noise(0.05), 3000) * env(int(0.05 * SR), 0.001, 0.01) * 0.1), t)  # drips far below
add(boom(0.5), 10.25)
add(thud(0.6, 70, 0.9), 11.3); add(lpf(np.sign(np.sin(2 * np.pi * 150 * np.arange(int(0.45 * SR)) / SR)) * 0.08, 2500), 11.35)  # wrong buzzer
# ---- option 2: bang the doors ----
add(tone(523, 0.25, 0.1) * 0.1, 12.45)
for t in [12.72, 13.08, 13.44, 13.8, 14.12]: add(bang(0.9), t)
add(drone(4.0, 46, 0.05, 1.0), 14.3)
for t in [14.6, 15.0]: add(creak(0.5, 220), t)
add(lpf(noise(0.8), 600) * np.sin(np.linspace(0, np.pi, int(0.8 * SR))) * 0.15, 14.6)  # vibration
add(mix(click() * 2, thud(0.3, 140, 0.8)), 15.45); add(screech(0.7, 2600), 15.45); add(crackle(0.9), 15.4); add(thud(0.7, 45, 1.0), 15.55)
# the fall
add(fade(lpf(noise(1.3), 300) * 0.3, 0.05, 0.1), 16.6); add(buzz(1.2, 0.08), 16.6)
for t in np.arange(16.6, 17.85, 0.22): add(tone(1568, 0.08, 0.04) * 0.06, t)
wr = noise(1.5); wr = lpf(wr, 600) * np.linspace(0.2, 1, len(wr)) * 0.4; add(fade(wr, 0.05, 0.4), 17.8)
add(screech(1.2, 3000) * 0.8, 17.85); add(crackle(1.2, 300), 17.85)
add(thud(0.6, 70, 0.9), 18.15); add(lpf(np.sign(np.sin(2 * np.pi * 150 * np.arange(int(0.45 * SR)) / SR)) * 0.08, 2500), 18.2)
# ---- option 1: the right way ----
add(chime([784, 988, 1175], 0.12), 19.55)
add(drone(7.3, 41, 0.045, 0.4), 19.3)
for t in np.arange(19.65, 20.6, 0.4): add(step(0.3), t)
for t in np.arange(20.05, 21.4, 0.38): add(step(0.35, True), t)
for t in [22.3, 22.55, 22.8, 23.02]:
    add(fade(hpf(noise(0.2), 1500) * 0.05, 0.02, 0.05), t - 0.22); add(click() * 0.8, t); add(tone(3800, 0.1, 0.05) * 0.04, t + 0.05)  # screw out + tink
add(creak(0.5, 300), 23.1)
for t in np.arange(24.05, 24.5, 0.07): add(click() * 0.6, t)  # ratchet
add(thud(0.5, 90, 0.9), 24.52); add(tone(220, 0.4, 0.2) * 0.1, 24.52)
add(screech(0.6, 2000), 25.78); add(crackle(0.6, 250), 25.8); add(thud(0.8, 42, 1.3), 25.85)
add(hum(3.9, 0.1), 26.7)
for t in np.arange(26.8, 30.5, 0.9): add(creak(0.4, 140) * 0.3, t)
add(click() * 0.5, 29.6)
add(chime([1318, 1046], 0.16), 30.6)
# ---- floor 5 ----
add(slide(1.0, 900, 0.3), 31.55); add(buzz(0.4, 0.07), 31.95); add(click(), 31.95)
add(room(14.6, 0.025), 31.6)
for t in np.arange(33.25, 34.7, 0.42): add(step(0.4), t)
add(fade(hpf(noise(0.5), 800) * 0.04, 0.1, 0.2), 36.9)  # hood rustle
add(chime([523, 659, 784], 0.07), 37.55)
add(chime([880], 0.05), 39.9)
for t in np.arange(44.6, 46.3, 0.33): add(step(0.45), t); add(step(0.12), t + 0.09)  # stairs + echo
# ---- next morning ----
add(boom(0.25), 46.3)
amb = fade(lpf(noise(1.6), 500) * 0.05, 0.1, 0.3); add(amb, 46.3)
for k in range(9): t0 = 46.35 + rs.rand() * 1.2; n = int(0.12 * SR); tt = np.arange(n) / SR; add(np.sin(2 * np.pi * (3200 + 900 * np.sin(2 * np.pi * 18 * tt)) * tt) * env(n, 0.005, 0.04) * 0.04, t0)  # birds
add(room(14.0, 0.03), 47.7)
for t in np.arange(47.8, 49.8, 0.42): add(step(0.4), t)
for t in np.arange(47.9, 52.6, 0.55): add(mix(tone(2600 + rs.rand() * 800, 0.06, 0.03) * 0.04, click() * 0.2), t)  # tools
add(boom(0.8), 55.1); add(fade(mix(tone(1244, 2.0, 0.9) * 0.04, tone(1318, 2.0, 0.9) * 0.04), 0.3, 0.5), 55.15)
for t in np.arange(57.9, 58.8, 0.224): add(lpf(noise(0.04), 2500) * env(int(0.04 * SR), 0.001, 0.01) * 0.25, t)  # taps on paper
add(drone(2.8, 41, 0.08, 1.5), 59.4)
add(buzz(1.2, 0.07), 60.85); add(mix(slide(0.6, 500, 0.3), creak(0.6, 110)), 60.9)
add(thud(1.4, 40, 1.0), 61.2); add(fade(tone(98, 1.0, 0.8) * 0.1, 0.05, 0.4), 61.2)
# ---- end card ----
add(boom(1.0), 62.2); add(tone(220, 2.0, 0.9) * 0.06, 62.2)
add(tone(880, 0.15, 0.06) * 0.08, 62.4); add(tone(660, 0.15, 0.06) * 0.06, 63.3)
add(boom(0.6), 64.4)
out = np.tanh(out * 1.2) * 0.85
w = wave.open('sfx2.wav', 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype(np.int16).tobytes()); w.close()
print('ok', np.abs(out).max())
