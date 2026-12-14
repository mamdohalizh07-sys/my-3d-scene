# The Camel Pool — code-generated sound effects -> sfx_camels.wav
# cue times come from the page (window.__cues()) saved as camels_cues.json
import json, sys, numpy as np, wave
from scipy.signal import lfilter
CUES = json.load(open(sys.argv[1] if len(sys.argv) > 1 else 'camels_cues.json'))
SR = 44100; D = CUES['DURATION']; N = int(SR * D); out = np.zeros((N, 2))
rs = np.random.RandomState(11)
def add(sig, t, g=1.0, pan=0.0):
    i = int(t * SR); j = min(N, i + len(sig))
    if 0 <= i < N: out[i:j, 0] += sig[:j - i] * g * (1 - max(0, pan)); out[i:j, 1] += sig[:j - i] * g * (1 + min(0, pan))
def env(n, a=0.005, r=0.2): t = np.arange(n) / SR; return np.minimum(1, t / a) * np.exp(-t / r)
def noise(dur): return rs.randn(int(dur * SR))
def lpf(x, cut): a = 1 - np.exp(-2 * np.pi * cut / SR); return lfilter([a], [1, a - 1], x)
def hpf(x, cut): return x - lpf(x, cut)
def bpf(x, lo, hi): return lpf(hpf(x, lo), hi)
def fade(x, a=0.05, b=0.05): n = len(x); t = np.arange(n) / SR; return x * np.minimum(1, t / max(a, 1e-3)) * np.minimum(1, (n / SR - t) / max(b, 1e-3))
def tone(f, dur, r=0.3, a=0.005): n = int(dur * SR); t = np.arange(n) / SR; return np.sin(2 * np.pi * f * t) * env(n, a, r)
def thud(dur=0.35, f=60, g=1):
    n = int(dur * SR); t = np.arange(n) / SR; fr = f * (1 + 1.5 * np.exp(-t / 0.03)); ph = 2 * np.pi * np.cumsum(fr) / SR
    return (np.sin(ph) * env(n, 0.002, dur / 3) + lpf(noise(dur), 900) * env(n, 0.001, 0.04) * 0.6) * g
def clank(f0=520, g=1):  # steel pipe rail
    n = int(0.9 * SR); t = np.arange(n) / SR
    return sum(np.sin(2 * np.pi * f * t) * np.exp(-t / d) * a for f, d, a in [(f0, 0.35, 0.5), (f0 * 2.76, 0.15, 0.3), (f0 * 5.4, 0.06, 0.2)]) * g + lpf(noise(0.9), 3000) * env(n, 0.001, 0.01) * 0.4 * g
def creak(dur=0.7, f0=200):
    n = int(dur * SR); t = np.arange(n) / SR; f = f0 + 70 * np.sin(2 * np.pi * 1.1 * t); ph = 2 * np.pi * np.cumsum(f) / SR
    s = np.sign(np.sin(ph)) * 0.5 + np.sin(ph * 2.01) * 0.4; s *= (np.sin(2 * np.pi * 26 * t) > 0) * 0.6 + 0.4
    return lpf(s, 1800) * np.sin(np.linspace(0, np.pi, n)) * 0.22
def water(dur, cut=3500, g=0.3, wob=6):  # running water / spray
    n = int(dur * SR); t = np.arange(n) / SR; s = bpf(noise(dur), 300, cut) * (0.75 + 0.25 * np.sin(2 * np.pi * wob * t + rs.rand() * 6))
    return fade(s, 0.08, 0.2) * g
def splash(g=1): return fade(bpf(noise(0.9), 200, 5000) * env(int(0.9 * SR), 0.003, 0.25), 0.003, 0.2) * g
def drip(g=0.4):
    n = int(0.12 * SR); t = np.arange(n) / SR; f = 900 + 1400 * t / 0.12; return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.001, 0.03) * g
def groan(dur=1.3, f0=95, g=0.5):  # camel bellow: buzzy low formant with gurgle
    n = int(dur * SR); t = np.arange(n) / SR; f = f0 * (1 + 0.25 * np.sin(np.pi * t / dur) + 0.04 * np.sin(2 * np.pi * 5 * t)); ph = 2 * np.pi * np.cumsum(f) / SR
    src = np.sign(np.sin(ph)) * 0.6 + np.sin(ph * 2) * 0.3; gurg = 1 + 0.5 * (np.sin(2 * np.pi * 23 * t) > 0.3)
    s = bpf(src * gurg, 120, 900) + bpf(src, 900, 1600) * 0.3
    return fade(s * np.sin(np.linspace(0, np.pi, n)) ** 0.6, 0.05, 0.2) * g
def hooves(dur, rate=9, g=0.25):
    n = int(dur * SR); s = np.zeros(n)
    for k in range(int(dur * rate)): i = int((k + rs.rand() * 0.6) / rate * SR); h = thud(0.12, 70 + rs.rand() * 40, 0.5 + rs.rand() * 0.5); j = min(n, i + len(h)); s[i:j] += h[:j - i]
    return s * g
def rumble(dur, g=0.4): n = int(dur * SR); t = np.arange(n) / SR; return fade(lpf(noise(dur), 140) * (0.8 + 0.2 * np.sin(2 * np.pi * 0.7 * t)), 1.0, 1.0) * g
def wind(dur, g=0.12): n = int(dur * SR); t = np.arange(n) / SR; return fade(bpf(noise(dur), 200, 1400) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.13 * t + 1) * np.sin(2 * np.pi * 0.07 * t)), 1.0, 1.0) * g
def crickets(dur, g=0.05):
    n = int(dur * SR); t = np.arange(n) / SR; s = np.zeros(n)
    for f, r, ph in [(4300, 14, 0), (4700, 17, 1.3), (5100, 12, 2.1)]: s += np.sin(2 * np.pi * f * t) * (np.sin(2 * np.pi * r * t + ph) > 0.4) * (np.sin(2 * np.pi * 0.45 * t + ph) > -0.2)
    return fade(s, 0.8, 0.8) * g
def bird(g=0.08):
    n = int(0.35 * SR); t = np.arange(n) / SR; f = 2600 + 900 * np.sin(2 * np.pi * 9 * t); return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.01, 0.12) * g
def click(g=0.6): return (hpf(noise(0.03), 2000) * env(int(0.03 * SR), 0.0005, 0.005) + tone(3200, 0.03, 0.008) * 0.3) * g
def squeak(dur=0.9, g=0.18):
    n = int(dur * SR); t = np.arange(n) / SR; f = 1400 + 500 * np.sin(2 * np.pi * 1.4 * t); s = np.sin(2 * np.pi * np.cumsum(f) / SR) * ((np.sin(2 * np.pi * 18 * t)) > 0)
    return fade(bpf(s, 800, 4000), 0.03, 0.1) * g
def crash(g=1): return (thud(0.5, 55, 1.0) + hpf(noise(0.5), 1500) * env(int(0.5 * SR), 0.001, 0.08) * 0.7 + clank(330, 0.4)[:int(0.5 * SR)]) * g
def rip(g=1): n = int(0.6 * SR); s = bpf(noise(0.6), 400, 4000) * (np.abs(np.sin(2 * np.pi * 31 * np.arange(n) / SR)) ** 3); return fade(s, 0.01, 0.1) * g
def smash(g=1):
    s = thud(0.8, 50, 1.2); n = len(s); s = s + bpf(noise(0.8), 800, 6000) * env(n, 0.001, 0.12) * 0.8
    return s * g
def whoosh(g=0.25): n = int(0.4 * SR); t = np.arange(n) / SR; return bpf(noise(0.4), 400, 2500) * np.sin(np.pi * t / 0.4) ** 2 * g
def pop(g=0.3): n = int(0.12 * SR); t = np.arange(n) / SR; f = 500 + 900 * t / 0.12; return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.002, 0.04) * g
def engine(dur, g=0.25):
    n = int(dur * SR); t = np.arange(n) / SR; f = 38 + 3 * np.sin(2 * np.pi * 0.2 * t); ph = 2 * np.pi * np.cumsum(f) / SR
    return fade(lpf(np.sign(np.sin(ph)) * 0.6 + np.sin(ph * 2) * 0.4, 400) + lpf(noise(dur), 200) * 0.3, 0.5, 0.8) * g
def slurp(g=0.25):
    n = int(0.5 * SR); t = np.arange(n) / SR; return bpf(noise(0.5), 300, 1800) * (np.sin(2 * np.pi * 7 * t) > 0) * np.sin(np.pi * t / 0.5) * g

C = CUES; sh = C['shots']
# ambience by time of day
add(wind(C['sunset'][0], 0.10), 0)
add(wind(C['sunset'][1] - C['sunset'][0], 0.08), C['sunset'][0])
add(crickets(C['night'][1] - C['night'][0], 0.035), C['night'][0])
add(wind(D - C['night'][1], 0.08), C['night'][1])
for k in range(10): add(bird(0.05), C['morning'][0] + 0.4 + k * 0.55 + rs.rand() * 0.3, pan=rs.rand() - 0.5)
# hose running into the pool
a, b = C['hose']; add(water(b - a, 2500, 0.14, 4), a)
# the herd: rumble + hooves + a few bellows
a, b = C['herd']; add(rumble(b - a + 1.5, 0.35), a - 0.3); add(hooves(b - a, 14, 0.12), a)
for k, tt in enumerate([a + 0.6, a + 1.9, a + 3.4]): add(groan(1.2 + 0.3 * k, 85 + k * 12, 0.28), tt, pan=(k - 1) * 0.4)
# fencing time-lapse clanks
a, b = C['fence']
for k in range(8): add(clank(480 + rs.rand() * 120, 0.18), a + (b - a) * k / 8)
a, b = C['gateIn']; add(creak(0.6, 260), a); add(clank(600, 0.25), b)
add(click(0.9), C['lock']); add(clank(900, 0.12), C['lock'] + 0.02)
# sunset flood
a, b = C['flood']; add(rumble(b - a + 1, 0.3), a); add(hooves(b - a, 18, 0.12), a)
add(groan(1.4, 100, 0.3), a + 0.5, pan=0.3)
add(squeak(1.2, 0.12), C['tap']); add(water(2.0, 4500, 0.12, 9), C['spray'])
add(rip(0.7), C['acRip']); add(groan(0.9, 80, 0.3), C['acRip'] - 0.4); add(crash(0.8), C['acCrash'])
a, b = C['drips']
for k in range(int((b - a) * 3)): add(drip(0.3), a + k / 3 + rs.rand() * 0.1)
add(clank(260, 0.6), C['tank']); add(splash(0.6), C['tank']); add(water(1.8, 5000, 0.25, 3), C['tank'] + 0.05)
add(smash(1.0), C['wall']); add(groan(1.1, 110, 0.3), C['wall'] + 0.35)
# the pool at night
a, b = C['night']
for k in range(5): add(creak(0.5, 230 + k * 15), a + 1.0 + k * 1.1); add(clank(560, 0.12), a + 1.5 + k * 1.1)
a, b = C['slurp']
for k in range(int((b - a) * 3)): add(slurp(0.14), a + k / 3 + rs.rand() * 0.1, pan=rs.rand() - 0.5)
add(groan(1.3, 90, 0.22), C['morning'][0] + 2.6)
a, b = C['wide']; add(rumble(b - a, 0.25), a)
a, b = C['truck']; add(engine(b - a, 0.22), a)
for tt in C['pops']: add(pop(0.22), tt); add(whoosh(0.15), tt - 0.1)
# gentle master: limit and write
pk = np.max(np.abs(out)); out *= (0.6 / pk) if pk > 0.6 else 1
with wave.open('sfx_camels.wav', 'w') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(out, -1, 1) * 32767).astype('<i2').tobytes())
print('sfx_camels.wav', D, 's')
