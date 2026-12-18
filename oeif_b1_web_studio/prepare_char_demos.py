#!/usr/bin/env python3
"""Prepare 15s Live2D demo audio + WhisperX-pinned German phoneme timelines for Samir and Prüferin."""

import json
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent
BILD_DIR = ROOT / "build" / "bild"
GEM_DIR = ROOT / "build" / "gemeinsam"

# Import German phoneme & envelope helpers directly from prepare_lea_demo.py
import sys
sys.path.insert(0, str(ROOT))
from prepare_lea_demo import build_phoneme_timeline, smooth_envelope


def concat_segments_to_wav(src_wav: Path, windows: list[tuple[float, float]], out_wav: Path, gap: float = 0.55, lead: float = 0.45, tail: float = 0.7):
    """Extract multiple speaking windows from src_wav and join with clean silence gaps via ffmpeg."""
    tmp_parts = []
    out_wav.parent.mkdir(parents=True, exist_ok=True)
    # Build filter_complex with silence padding
    inputs = ["-i", str(src_wav)]
    filter_parts = []
    concat_labels = []
    timeline_offsets = []
    cur = 0.0

    # Lead silence
    filter_parts.append(f"aevalsrc=0:d={lead:.3f}:s=48000:c=stereo[lead]")
    concat_labels.append("[lead]")
    cur += lead

    for idx, (ws, we) in enumerate(windows):
        d = we - ws
        filter_parts.append(f"[0:a]atrim=start={ws:.3f}:end={we:.3f},asetpts=PTS-STARTPTS[s{idx}]")
        concat_labels.append(f"[s{idx}]")
        timeline_offsets.append((round(cur, 3), round(cur + d, 3)))
        cur += d
        if idx < len(windows) - 1:
            filter_parts.append(f"aevalsrc=0:d={gap:.3f}:s=48000:c=stereo[g{idx}]")
            concat_labels.append(f"[g{idx}]")
            cur += gap

    filter_parts.append(f"aevalsrc=0:d={tail:.3f}:s=48000:c=stereo[tail]")
    concat_labels.append("[tail]")
    cur += tail

    fc = ";".join(filter_parts) + f";{''.join(concat_labels)}concat=n={len(concat_labels)}:v=0:a=1[outa]"
    subprocess.check_call([
        "ffmpeg", "-y", "-v", "error", *inputs,
        "-filter_complex", fc, "-map", "[outa]",
        "-ac", "2", "-ar", "48000", "-c:a", "pcm_s16le",
        str(out_wav),
    ])
    return round(cur, 3), timeline_offsets


def build_demo(char_id: str, speaker_key: str, display_name: str, badge_color: str,
               scene_theme: str, topic_pill: str, photo: str, src_dir: Path, target_sec: float = 15.0):
    src_data = json.loads((src_dir / "data.json").read_text(encoding="utf-8"))
    segs = [e for e in src_data["events"] if e.get("speaker") == speaker_key and e.get("cues")]

    picked = []
    acc = 0.0
    for ev in segs:
        d = ev["end"] - ev["start"]
        if picked and acc + d > target_sec + 1.5:
            break
        picked.append(ev)
        acc += d + 0.55
        if acc >= target_sec - 1.5:
            break

    out_dir = ROOT / "build" / f"{char_id}_demo"
    windows = [(ev["start"], ev["end"]) for ev in picked]
    dur, offsets = concat_segments_to_wav(src_dir / "dialogue.wav", windows, out_dir / "dialogue.wav")

    events = []
    for ev, (s, e) in zip(picked, offsets):
        events.append({
            "kind": "speak",
            "start": s,
            "end": e,
            "speaker_name": display_name,
            "cues": ev["cues"],
            "phonemes": build_phoneme_timeline(ev["cues"]),
            "lip_env": smooth_envelope(ev["lip_env"]),
        })

    out = {
        "video": f"{char_id}_demo",
        "char": char_id,
        "display_name": display_name,
        "badge_color": badge_color,
        "scene_theme": scene_theme,
        "topic_pill": topic_pill,
        "photo": photo,
        "fps": 24,
        "duration": dur,
        "events": events,
    }
    (out_dir / "data.json").write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[{char_id}_demo] duration={dur:.2f}s, turns={len(events)}, phonemes={[len(x['phonemes']) for x in events]}")


if __name__ == "__main__":
    build_demo(
        char_id="samir",
        speaker_key="samir",
        display_name="Samir",
        badge_color="#26695e",
        scene_theme="park",
        topic_pill="ÖIF B1 · Gemeinsam planen mit Samir",
        photo="assets/bild_01.jpg",
        src_dir=BILD_DIR,
        target_sec=15.0,
    )
    build_demo(
        char_id="prueferin",
        speaker_key="examiner_f",
        display_name="Prüferin",
        badge_color="#283d52",
        scene_theme="studio",
        topic_pill="ÖIF B1 · Prüfungsgespräch (Prüferin)",
        photo="assets/bild_01.jpg",
        src_dir=BILD_DIR,
        target_sec=14.5,
    )
