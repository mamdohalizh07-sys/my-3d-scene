"""Audio: narration (Piper TTS, offline), procedural music, ambience and SFX, final mix.

Everything here is free and local:
  * TTS   - Piper neural voices (ar_JO-kareem, en_US-ryan) from Hugging Face
  * music - synthesized with numpy per mood (no licensing issues); if you drop
            your own royalty-free tracks into data/music/<mood>*.mp3|wav they are used instead
  * SFX   - transition whooshes, impacts, environment ambience, synthesized
"""
import subprocess
import wave
from pathlib import Path

import numpy as np

from . import config as C

SR = 44100
VOICES = {"ar": "ar_JO-kareem-medium.onnx", "en": "en_US-ryan-medium.onnx"}


# --------------------------------------------------------------------------- io
def write_wav(path, x, sr=SR):
    x = np.asarray(x, dtype=np.float32)
    if x.ndim == 1:
        x = np.stack([x, x], axis=1)
    x = np.clip(x, -1, 1)
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes((x * 32767).astype(np.int16).tobytes())


def read_audio(path, sr=SR):
    """Decode any audio file to float32 stereo at `sr` via ffmpeg."""
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-f", "f32le", "-ac", "2", "-ar", str(sr), "-"],
                       capture_output=True, check=True)
    return np.frombuffer(r.stdout, dtype=np.float32).reshape(-1, 2).copy()


def duration(path):
    with wave.open(str(path)) as w:
        return w.getnframes() / w.getframerate()


# --------------------------------------------------------------------------- TTS
def tts(text, lang, out_wav, length_scale=1.0):
    """Synthesize narration with Piper; returns duration in seconds."""
    model = C.VOICES / VOICES.get(lang, VOICES["en"])
    if not model.exists():
        raise FileNotFoundError(f"Piper voice missing: {model} (run setup.sh)")
    raw = Path(out_wav).with_suffix(".raw.wav")
    subprocess.run([C.PIPER, "-m", str(model), "-f", str(raw), "--length-scale", str(length_scale),
                    "--sentence-silence", "0.25"], input=text.encode("utf-8"), check=True, capture_output=True)
    # normalize loudness, light compression, resample to 44.1k stereo
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(raw), "-af",
                    "highpass=f=70,acompressor=threshold=-18dB:ratio=3:attack=5:release=80,loudnorm=I=-16:TP=-1.5:LRA=7",
                    "-ar", str(SR), "-ac", "2", str(out_wav)], check=True)
    raw.unlink(missing_ok=True)
    return round(duration(out_wav), 3)


# --------------------------------------------------------------------------- synthesis helpers
def t_axis(sec):
    return np.arange(int(sec * SR)) / SR


def env_adsr(n, a=0.01, r=0.3):
    e = np.ones(n)
    na, nr = int(a * SR), int(r * SR)
    if na:
        e[:na] = np.linspace(0, 1, na)
    if nr and nr < n:
        e[-nr:] *= np.linspace(1, 0, nr)
    return e


def midi(n):
    return 440.0 * 2 ** ((n - 69) / 12)


PROGRESSIONS = {
    "epic":    [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]],   # Am F C G
    "tense":   [[52, 55, 59], [52, 55, 60], [50, 53, 57], [51, 54, 58]],   # Em-ish chromatic
    "calm":    [[60, 64, 67, 71], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 65]],  # Cmaj7 Am7 Fmaj7 G7
    "neutral": [[57, 60, 64], [55, 59, 62], [53, 57, 60], [52, 55, 59]],   # Am G F Em
}
TEMPO = {"epic": 84, "tense": 120, "calm": 72, "neutral": 92}


def _add(buf, sig, j, gain=1.0):
    """Add mono `sig` into 1-D `buf` at sample j, clipped to the buffer."""
    if j >= len(buf) or j < 0:
        return
    end = min(len(buf), j + len(sig))
    buf[j:end] += sig[: end - j] * gain


def pad_note(freq, sec):
    t = t_axis(sec)
    x = np.zeros_like(t)
    for det in (-0.12, 0.0, 0.11):
        f = freq * 2 ** (det / 12)
        x += np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * 2 * f * t) + 0.12 * np.sin(2 * np.pi * 3 * f * t)
    return x / 4 * env_adsr(len(t), a=min(0.6, sec / 3), r=min(0.8, sec / 3))


def music(mood, sec, seed=0):
    custom = sorted(C.MUSIC_DIR.glob(f"{mood}*.*")) or sorted(C.MUSIC_DIR.glob("*.mp3")) + sorted(C.MUSIC_DIR.glob("*.wav"))
    if custom:
        x = read_audio(custom[seed % len(custom)])
        reps = int(np.ceil(sec * SR / len(x)))
        x = np.tile(x, (reps, 1))[: int(sec * SR)]
        fade = int(2 * SR)
        x[-fade:] *= np.linspace(1, 0, fade)[:, None]
        return x * 0.5
    mood = mood if mood in PROGRESSIONS else "neutral"
    prog = PROGRESSIONS[mood]
    bpm = TEMPO[mood]
    beat = 60 / bpm
    bar = beat * 4
    n = int(sec * SR) + SR
    L = np.zeros(n)
    R = np.zeros(n)
    rng = np.random.default_rng(seed)
    b = 0
    tpos = 0.0
    while tpos < sec:
        chord = prog[b % len(prog)]
        i0 = int(tpos * SR)
        # pad
        for k, note in enumerate(chord):
            p = pad_note(midi(note), bar * 1.05)
            pan = 0.35 + 0.3 * (k / max(1, len(chord) - 1))
            _add(L, p, i0, (1 - pan) * 0.22)
            _add(R, p, i0, pan * 0.22)
        # bass on beats
        for q in range(4 if mood == "tense" else 2):
            st = tpos + q * (bar / (4 if mood == "tense" else 2))
            tt = t_axis(bar / (4 if mood == "tense" else 2) * 0.9)
            f = midi(chord[0] - 12)
            bs = (np.sin(2 * np.pi * f * tt) + 0.25 * np.sin(4 * np.pi * f * tt)) * env_adsr(len(tt), 0.005, 0.15) * 0.28
            _add(L, bs, int(st * SR))
            _add(R, bs, int(st * SR))
        # arpeggio / pulse
        if mood in ("epic", "neutral", "calm"):
            steps = 8
            for q in range(steps):
                note = chord[q % len(chord)] + 12
                st = tpos + q * bar / steps
                tt = t_axis(bar / steps * 1.6)
                f = midi(note)
                pl = np.sin(2 * np.pi * f * tt) * np.exp(-tt * 7) * (0.09 if mood != "calm" else 0.07)
                pan = 0.5 + 0.3 * np.sin(q)
                _add(L, pl, int(st * SR), 1 - pan)
                _add(R, pl, int(st * SR), pan)
        # drums
        if mood in ("tense", "epic"):
            for q in range(4):
                st = tpos + q * beat
                tt = t_axis(0.35)
                kick = np.sin(2 * np.pi * (45 + 90 * np.exp(-tt * 30)) * tt) * np.exp(-tt * 9) * 0.55
                _add(L, kick, int(st * SR))
                _add(R, kick, int(st * SR))
                if mood == "tense":
                    hat = rng.standard_normal(int(0.05 * SR)) * np.exp(-np.arange(int(0.05 * SR)) / SR * 80) * 0.08
                    _add(L, hat, int((st + beat / 2) * SR))
                    _add(R, hat, int((st + beat / 2) * SR))
        tpos += bar
        b += 1
    x = np.stack([L, R], 1)[: int(sec * SR)]
    # simple stereo reverb (multi-tap delay)
    out = x.copy()
    for d, g in ((0.031, 0.35), (0.047, 0.3), (0.071, 0.25), (0.113, 0.2), (0.167, 0.15)):
        k = int(d * SR)
        out[k:, 0] += x[:-k, 1] * g
        out[k:, 1] += x[:-k, 0] * g
    fade_in, fade_out = int(1.5 * SR), int(2.5 * SR)
    out[:fade_in] *= np.linspace(0, 1, fade_in)[:, None]
    out[-fade_out:] *= np.linspace(1, 0, fade_out)[:, None]
    return out / (np.abs(out).max() + 1e-9) * 0.7


def noise(sec, seed=1):
    return np.random.default_rng(seed).standard_normal(int(sec * SR))


def smooth(x, ms):
    n = max(1, int(SR * ms / 1000))
    return np.convolve(x, np.ones(n) / n, mode="same")


def ambience(env, sec):
    t = t_axis(sec)
    nz = noise(sec, 7)
    if env == "sea":
        waves = 0.5 + 0.5 * np.sin(2 * np.pi * t / 6.5) ** 2
        x = smooth(nz, 2.5) * waves * 1.2
    elif env == "desert":
        x = smooth(nz, 4) * (0.6 + 0.4 * np.sin(2 * np.pi * t / 9)) * 0.9
    elif env == "city":
        x = smooth(nz, 8) * 0.9 + 0.05 * np.sin(2 * np.pi * 55 * t)
    elif env == "space":
        x = 0.15 * np.sin(2 * np.pi * 41 * t) * (0.7 + 0.3 * np.sin(2 * np.pi * t / 7)) + smooth(nz, 20) * 0.3
    elif env == "nature":
        x = smooth(nz, 3) * 0.5
        rng = np.random.default_rng(3)
        for st in rng.uniform(0, max(0.1, sec - 1), int(sec / 2.5)):   # bird chirps
            tt = t_axis(0.18)
            f = rng.uniform(2500, 4200)
            ch = np.sin(2 * np.pi * (f + 900 * np.sin(2 * np.pi * 18 * tt)) * tt) * np.hanning(len(tt)) * 0.12
            _add(x, ch, int(st * SR))
    elif env == "construction":
        x = smooth(nz, 6) * 0.7
        for st in np.arange(1.0, sec, 1.7):   # distant hammering
            tt = t_axis(0.12)
            hit = np.sin(2 * np.pi * 900 * tt) * np.exp(-tt * 45) * 0.15
            _add(x, hit, int(st * SR))
    else:
        x = smooth(nz, 10) * 0.25
    x = x / (np.abs(x).max() + 1e-9) * 0.25
    fade = min(len(x) // 3, int(SR))
    x[:fade] *= np.linspace(0, 1, fade)
    x[-fade:] *= np.linspace(1, 0, fade)
    return x


def whoosh(sec=0.9):
    t = t_axis(sec)
    nz = noise(sec, 11)
    sweep = np.sin(np.pi * t / sec) ** 2
    lo = smooth(nz, 3)
    hi = nz - smooth(nz, 0.6)
    mix = lo * (1 - t / sec) + hi * (t / sec) * 0.5
    x = mix * sweep
    return x / (np.abs(x).max() + 1e-9) * 0.5


def impact(sec=1.6):
    t = t_axis(sec)
    boom = np.sin(2 * np.pi * (38 + 60 * np.exp(-t * 12)) * t) * np.exp(-t * 3)
    x = boom + smooth(noise(sec, 5), 1.5) * np.exp(-t * 6) * 0.6
    return x / (np.abs(x).max() + 1e-9) * 0.7


def place(track, clip, start):
    j = int(start * SR)
    if j >= len(track):
        return
    clip = clip if clip.ndim == 2 else np.stack([clip, clip], 1)
    end = min(len(track), j + len(clip))
    track[j:end] += clip[: end - j]


# --------------------------------------------------------------------------- mix
def build_mix(adir, script, starts, total, music=True):
    adir = Path(adir)
    n = int((total + 0.5) * SR)
    voice = np.zeros((n, 2))
    sfx = np.zeros((n, 2))
    amb = np.zeros((n, 2))
    for s, st in zip(script["scenes"], starts):
        if s.get("voice_file"):
            place(voice, read_audio(s["voice_file"]), st + 0.35)
        place(amb, ambience(s["environment"], s["duration"] + 0.6), max(0, st - 0.3))
        if st > 0:
            w = whoosh()
            place(sfx, w * 0.6, st - 0.45)
    if script.get("mood") in ("tense", "epic"):
        place(sfx, impact() * 0.5, 0.05)
    write_wav(adir / "voice.wav", voice)
    write_wav(adir / "sfx.wav", sfx)
    write_wav(adir / "ambience.wav", amb)
    mus = np.zeros((n, 2))
    if music:
        m = globals()["music"](script.get("mood", "neutral"), total + 0.5)
        mus[: len(m)] += m[:n]
        write_wav(adir / "music.wav", mus)
    # ducking: music drops ~10 dB while the narrator speaks
    venv = smooth(np.abs(voice[:, 0]), 120)
    duck = 1.0 - 0.68 * np.clip(venv / (venv.max() + 1e-9) * 4, 0, 1)
    duck = smooth(duck, 200)
    has_voice = np.abs(voice).max() > 0
    music_gain = 0.55 if has_voice else 0.9
    mix = voice * 1.0 + mus * (duck[:, None] if has_voice else 1) * music_gain + amb * 0.55 + sfx * 0.6
    peak = np.abs(mix).max() + 1e-9
    mix = mix / peak * 0.89
    out = adir / "mix.wav"
    write_wav(out, mix)
    return out
