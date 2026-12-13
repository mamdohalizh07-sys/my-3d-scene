# المصعد — الجزء الثاني: مؤثرات صوتية مولّدة بالكود → sfx_kitchen.wav (67 ث)
import numpy as np, wave
from scipy.signal import lfilter
SR = 44100; D = 72.5; N = int(SR * D); out = np.zeros(N)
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


def heartbeat(t0, t1, bpm=70, g=0.5):
    t = t0
    while t < t1:
        add(thud(0.25, 55, g), t); add(thud(0.2, 50, g * 0.6), t + 0.22); t += 60 / bpm
def clink(g=0.12):
    n = int(0.25 * SR); tt = np.arange(n) / SR; f = 2400 + rs.rand() * 1800
    return mix(np.sin(2 * np.pi * f * tt) * np.exp(-tt / 0.06), np.sin(2 * np.pi * f * 2.7 * tt) * np.exp(-tt / 0.03) * 0.5) * g
def vib(dur, g=0.2): n = int(dur * SR); tt = np.arange(n) / SR; s = np.sign(np.sin(2 * np.pi * 180 * tt)) * (0.5 + 0.5 * np.sin(2 * np.pi * 9 * tt)); return lpf(s, 700) * g * np.minimum(1, tt / 0.02) * np.minimum(1, (dur - tt) / 0.02)
def breath(dur, g=0.05): n = int(dur * SR); s = lpf(hpf(noise(dur), 300), 1600); return s * np.sin(np.linspace(0, np.pi, n)) ** 2 * g
# AC hum + room tone, dropping to silence at "the voice stops"
n = N; tt = np.arange(n) / SR
ach = (lpf(noise(D), 220) * 0.05 + np.sin(2 * np.pi * 100 * tt) * 0.006 + np.sin(2 * np.pi * 50 * tt) * 0.01)
env_ac = np.ones(n); env_ac[:int(0.3 * SR)] = np.linspace(0, 1, int(0.3 * SR))
i0, i1 = int(43.6 * SR), int(44.0 * SR); env_ac[i0:i1] = np.linspace(1, 0.08, i1 - i0); env_ac[i1:] = 0.08
env_ac[int(10.0 * SR):int(13.6 * SR)] *= 2.2
out += ach * env_ac
add(tone(880, 0.08, 0.04) * 0.05, 0.15); add(tone(880, 0.08, 0.04) * 0.05, 0.45)  # clock beeps
add(fade(lpf(noise(1.2), 300) * 0.05, 0.3, 0.6), 2.4)  # far-off kitchen air
add(boom(0.9), 5.85); add(fade(mix(tone(1244, 1.6, 0.8) * 0.05, tone(1318, 1.6, 0.8) * 0.05), 0.1, 0.6), 5.9)
add(drone(3.0, 44, 0.05, 0.3), 7.0)
heartbeat(13.95, 20.0, 66, 0.35)
add(fade(mix(tone(523, 2.2, 1.0) * 0.03, tone(554, 2.2, 1.0) * 0.03), 0.3, 0.8), 17.85)
for t in [22.0, 23.6]: add(breath(1.4, 0.06), t)
add(boom(0.3), 24.9)
# flashback whoosh + switch
add(fade(hpf(noise(0.6), 900) * 0.12, 0.4, 0.15), 26.85); add(mix(click() * 2.5, thud(0.2, 200, 0.3)), 28.45); add(fade(hpf(noise(0.5), 900) * 0.1, 0.1, 0.4), 29.55)
# kitchen: fluorescent buzz, plates rattling, a low hit when she turns
add(buzz(5.0, 0.04), 29.9)
for i in range(20): add(clink(0.1 + rs.rand() * 0.06), 30.35 + i * 0.09 + rs.rand() * 0.04)
add(thud(1.4, 40, 0.9), 33.55); add(fade(tone(92, 1.2, 0.9) * 0.08, 0.05, 0.5), 33.6)
add(fade(hpf(noise(1.4), 700) * 0.035, 0.2, 0.4), 35.1)  # blanket rustle
for t in [37.2, 38.3, 39.4, 40.5]: add(vib(0.45, 0.22), t)
add(boom(0.7), 41.6); add(fade(tone(1480, 1.4, 0.8) * 0.035, 0.05, 0.6), 41.65)
# footsteps coming closer, then they stop
for k, t in enumerate(np.arange(46.1, 50.7, 0.5)):
    g = 0.12 + 0.5 * (k / 9); add(step(g, True), t); add(creak(0.25, 160 + k * 4) * 0.25 * g, t + 0.05)
heartbeat(48.4, 54.3, 92, 0.45)
add(thud(0.5, 60, 0.6), 50.72)
add(creak(1.4, 260) * 1.3, 53.1); add(click() * 1.5, 53.12)
# choice: drone + ticking timer
add(drone(12.3, 41, 0.07, 0.8), 54.3)
for t in np.arange(56.0, 66.0, 1.0): add(mix(click() * 1.2, tone(1800, 0.05, 0.02) * 0.05), t)
for t in [57.31, 61.20, 63.64]: add(fade(hpf(noise(0.3), 1200) * 0.08, 0.05, 0.2), t - 0.15); add(tone(660, 0.12, 0.05) * 0.06, t)
add(boom(1.0), 66.6); add(tone(880, 0.15, 0.06) * 0.08, 68.45); add(boom(0.5), 70.1)
out = np.tanh(out * 1.2) * 0.85
w = wave.open('sfx_kitchen.wav', 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype(np.int16).tobytes()); w.close()
print('ok', np.abs(out).max())
