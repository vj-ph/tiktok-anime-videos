#!/usr/bin/env python3
"""Assemble 15s ÖIF B1 Live2D Lea demo with WhisperX-pinned German phoneme visemes
(following langcore-live2d-studio/src/engine/viseme.ts) + smoothed RMS loudness envelope."""

import json
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent
BILD_DIR = ROOT / "build" / "bild"
OUT_DIR = ROOT / "build" / "lea_demo"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def german_word_to_visemes(word: str) -> list[tuple[str, float]]:
    """Map a German word into weighted (viseme, weight) units using German orthography.
    Bilabial closure 'C' only on b/p/m (and light on f/w), matching viseme.ts."""
    w = re.sub(r"[^a-zäöüß]", "", word.lower())
    if not w:
        return [("C", 1.0)]

    units: list[tuple[str, float]] = []
    i = 0
    n = len(w)
    while i < n:
        # Check German vowel digraphs first
        pair = w[i : i + 2]
        if pair in ("au",):
            units.append(("A", 0.9))
            units.append(("O", 0.7))
            i += 2
            continue
        if pair in ("ei", "ai", "ey", "ay"):
            units.append(("A", 0.85))
            units.append(("I", 0.7))
            i += 2
            continue
        if pair in ("eu", "äu"):
            units.append(("O", 0.8))
            units.append(("I", 0.7))
            i += 2
            continue
        if pair == "ie":
            units.append(("I", 1.15))
            i += 2
            continue
        if pair in ("aa", "ah"):
            units.append(("A", 1.2))
            i += 2
            continue
        if pair in ("ee", "eh"):
            units.append(("E", 1.15))
            i += 2
            continue
        if pair in ("oo", "oh"):
            units.append(("O", 1.2))
            i += 2
            continue
        if pair in ("uh",):
            units.append(("U", 1.15))
            i += 2
            continue

        ch = w[i]
        if ch == "a":
            units.append(("A", 1.0))
        elif ch in ("e", "ä"):
            units.append(("E", 0.95))
        elif ch in ("i", "y"):
            units.append(("I", 0.95))
        elif ch in ("o", "ö"):
            units.append(("O", 1.0))
        elif ch in ("u", "ü"):
            units.append(("U", 1.0))
        elif ch in ("b", "p", "m"):
            # Explicit bilabial lip closure
            units.append(("C", 0.38))
        elif ch in ("f", "v", "w"):
            # Light labiodental closure
            units.append(("C", 0.22))
        # Other consonants stay connected without forcing mouth shut (per viseme.ts)
        i += 1

    # Merge consecutive identical visemes to avoid micro-flicker
    merged: list[tuple[str, float]] = []
    for v, wt in units:
        if merged and merged[-1][0] == v:
            merged[-1] = (v, merged[-1][1] + wt)
        else:
            merged.append((v, wt))
    return merged or [("E", 1.0)]


def build_phoneme_timeline(cues: list[dict]) -> list[dict]:
    """Pin German phoneme visemes directly onto each WhisperX measured word [s, e] interval."""
    segs = []
    for cue in cues:
        for wobj in cue["words"]:
            ws, we = float(wobj["s"]), float(wobj["e"])
            dur = max(0.04, we - ws)
            units = german_word_to_visemes(wobj["w"])
            total_w = sum(wt for _, wt in units)
            cur = ws
            for v, wt in units:
                d = dur * (wt / total_w)
                segs.append({"s": round(cur, 3), "e": round(cur + d, 3), "v": v})
                cur += d
    # Merge adjacent identical visemes across close words (<55ms gap)
    clean = []
    for seg in segs:
        if clean and clean[-1]["v"] == seg["v"] and (seg["s"] - clean[-1]["e"]) < 0.055:
            clean[-1]["e"] = seg["e"]
        else:
            clean.append(seg)
    return clean


def smooth_envelope(env: list[float]) -> list[float]:
    """5-tap Gaussian-like smoothing on RMS loudness envelope so mouth openness breathes smoothly."""
    n = len(env)
    if n < 3:
        return env
    weights = (0.12, 0.22, 0.32, 0.22, 0.12)
    out = []
    for i in range(n):
        acc = 0.0
        for k, wt in enumerate(weights, -2):
            j = max(0, min(n - 1, i + k))
            acc += env[j] * wt
        out.append(round(acc, 3))
    return out


bild_data = json.loads((BILD_DIR / "data.json").read_text(encoding="utf-8"))
lea_segs = [e for e in bild_data["events"] if e.get("kind") == "describe" and e.get("speaker") == "lea"][:2]
# End cleanly at a full sentence boundary around ~15.5s
t0 = lea_segs[0]["start"] - 0.5
t1 = lea_segs[-1]["end"] + 0.8
if t1 - t0 > 18.0:
    # Snap to the end of the last complete sentence inside 16.5s
    last_ev = lea_segs[-1]
    cut_rel = 16.0 - (last_ev["start"] - t0)
    valid_cues = [c for c in last_ev["cues"] if c["end"] <= cut_rel]
    if valid_cues:
        t1 = last_ev["start"] + valid_cues[-1]["end"] + 0.7
dur = round(t1 - t0, 3)

subprocess.check_call([
    "ffmpeg", "-y", "-v", "error",
    "-ss", f"{t0:.3f}", "-t", f"{dur:.3f}",
    "-i", str(BILD_DIR / "dialogue.wav"),
    "-ac", "2", "-ar", "48000", "-c:a", "pcm_s16le",
    str(OUT_DIR / "dialogue.wav"),
])

shifted = []
for ev in lea_segs:
    s = round(ev["start"] - t0, 3)
    e = round(min(ev["end"], t1) - t0, 3)
    if e <= s:
        continue
    max_local = e - s
    trimmed_cues = [c for c in ev["cues"] if c["start"] < max_local - 0.05]
    phonemes = build_phoneme_timeline(trimmed_cues)
    shifted.append({
        "kind": "speak",
        "start": s,
        "end": e,
        "speaker_name": "Lea",
        "cues": trimmed_cues,
        "phonemes": phonemes,
        "lip_env": smooth_envelope(ev["lip_env"]),
    })

out = {
    "video": "lea_demo",
    "title": "ÖIF B1 Sprechen · Live2D Lea Demo",
    "fps": 24,
    "duration": dur,
    "image": "assets/bild_01.jpg",
    "events": shifted,
}
(OUT_DIR / "data.json").write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"[lea_demo] duration={dur:.2f}s, turns={len(shifted)}, phonemes={[len(x['phonemes']) for x in shifted]}")
