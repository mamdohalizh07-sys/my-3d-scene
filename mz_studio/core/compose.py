"""FFmpeg composition: frames -> clips -> crossfaded 9:16 video + subtitles + audio."""
import json
import re
import subprocess
from pathlib import Path

from . import config as C

XFADE = 0.5
TRANSITIONS = {"tense": ["slideleft", "wipeleft", "smoothleft", "fadeblack"],
               "epic": ["fade", "circleopen", "smoothup", "fade"],
               "calm": ["fade", "dissolve", "fade", "smoothright"],
               "neutral": ["fade", "smoothleft", "circleopen", "slideup"]}
SUB_FONT = {"ar": "Noto Naskh Arabic", "en": "DejaVu Sans"}


def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError("ffmpeg failed:\n" + " ".join(map(str, cmd))[:1500] + "\n" + r.stderr[-2500:])
    return r


def encode_frames(frames_dir, fps, out):
    frames = sorted(Path(frames_dir).glob("f_*.png"))
    if not frames:
        raise RuntimeError(f"no frames in {frames_dir}")
    first = int(re.search(r"(\d+)", frames[0].stem).group(1))
    run(["ffmpeg", "-y", "-v", "error", "-framerate", str(fps), "-start_number", str(first),
         "-i", str(Path(frames_dir) / "f_%04d.png"),
         "-vf", f"scale={C.FINAL_W}:{C.FINAL_H}:flags=lanczos,fps=30,format=yuv420p",
         "-c:v", "libx264", "-preset", "medium", "-crf", "17", str(out)])
    return out


def probe(path):
    r = run(["ffprobe", "-v", "error", "-show_entries", "stream=codec_type,width,height,r_frame_rate:format=duration",
             "-of", "json", str(path)])
    d = json.loads(r.stdout)
    v = next((s for s in d["streams"] if s["codec_type"] == "video"), {})
    a = any(s["codec_type"] == "audio" for s in d["streams"])
    return f"{v.get('width')}x{v.get('height')} @{v.get('r_frame_rate')} {float(d['format']['duration']):.2f}s audio={'yes' if a else 'no'}"


def _ass_time(t):
    t = max(0, t)
    h, rem = divmod(t, 3600)
    m, s = divmod(rem, 60)
    return f"{int(h)}:{int(m):02d}:{s:05.2f}"


def _chunks(text, max_words=6):
    words = text.split()
    out, cur = [], []
    for w in words:
        cur.append(w)
        if len(cur) >= max_words or re.search(r"[.!?؟،,…]$", w) and len(cur) >= 3:
            out.append(" ".join(cur))
            cur = []
    if cur:
        if out and len(cur) <= 2:
            out[-1] += " " + " ".join(cur)
        else:
            out.append(" ".join(cur))
    return out


def write_ass(path, script, starts):
    lang = script.get("language", "ar")
    font = SUB_FONT.get(lang, "DejaVu Sans")
    head = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {C.FINAL_W}
PlayResY: {C.FINAL_H}
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Sub,{font},72,&H00FFFFFF,&H000000FF,&H00101010,&H96000000,1,0,0,0,100,100,0,0,1,5,2,2,90,90,430,1
Style: Brand,DejaVu Sans,30,&H50FFFFFF,&H000000FF,&H80000000,&H00000000,1,0,0,0,100,100,2,0,1,1,0,8,40,40,70,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    lines = []
    total = starts[-1] + script["scenes"][-1]["duration"] if starts else 0
    lines.append(f"Dialogue: 0,{_ass_time(0)},{_ass_time(total)},Brand,,0,0,0,,MZ AI 3D STUDIO")
    for s, st in zip(script["scenes"], starts):
        text = s.get("narration", "").strip()
        if not text:
            continue
        chunks = _chunks(text)
        speak = s.get("voice_len") or max(1.5, s["duration"] - 0.8)
        wc = [len(c.split()) for c in chunks]
        t = st + 0.35
        for c, n in zip(chunks, wc):
            d = speak * n / sum(wc)
            lines.append(f"Dialogue: 0,{_ass_time(t)},{_ass_time(t + d - 0.03)},Sub,,0,0,0,,{{\\fad(120,80)}}{c}")
            t += d
    Path(path).write_text(head + "\n".join(lines) + "\n", encoding="utf-8")
    return path


def assemble(clips, durations, mix_wav, subs, out, mood="neutral"):
    """Crossfade clips; durations[i] is the clip length; every clip except the last is XFADE longer than its visible slot."""
    total = sum(d for d in durations) - XFADE * (len(durations) - 1)
    inputs = []
    for c in clips:
        inputs += ["-i", str(c)]
    inputs += ["-i", str(mix_wav)]
    trans = TRANSITIONS.get(mood, TRANSITIONS["neutral"])
    fc = []
    if len(clips) == 1:
        last = "[0:v]"
    else:
        last = "[0:v]"
        offset = 0.0
        for i in range(1, len(clips)):
            offset += durations[i - 1] - XFADE
            lbl = f"[v{i}]"
            fc.append(f"{last}[{i}:v]xfade=transition={trans[(i - 1) % len(trans)]}:duration={XFADE}:offset={offset:.3f}{lbl}")
            last = lbl
    post = "setsar=1,format=yuv420p"
    if subs:
        sp = str(subs).replace("\\", "/").replace(":", "\\:").replace("'", "\\'")
        post = f"ass='{sp}',{post}"
    fc.append(f"{last}{post}[vout]")
    a_idx = len(clips)
    cmd = ["ffmpeg", "-y", "-v", "error", *inputs, "-filter_complex", ";".join(fc),
           "-map", "[vout]", "-map", f"{a_idx}:a", "-t", f"{total:.3f}",
           "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-r", "30", "-pix_fmt", "yuv420p",
           "-c:a", "aac", "-b:a", "192k", "-ar", "44100", "-movflags", "+faststart", str(out)]
    run(cmd)
    return out
