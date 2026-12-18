#!/usr/bin/env python3
"""Prepare audio, WhisperX word timings, spectral visemes, and timelines for all 3 ÖIF B1 videos.
Run with: /home/ronggong/lang/german/.venvs/qwen-tts-test/bin/python -B -X utf8 oeif_b1_web_studio/prepare_all.py
"""

import json
import math
import shutil
import struct
import subprocess
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parent
REPO = ROOT.parent
BOOKS_B1 = Path("/home/ronggong/lang/german/german_exam_books/b1")
SPEAKING_BOOK = BOOKS_B1 / "speaking_oeif_gpt_v1"
SEG_DIR = SPEAKING_BOOK / "audio" / "qwen-1.7b" / "work" / "segments"
LISTENING_BUILD = REPO / "listening_2d" / "builds" / "oeif_b1_listening_02_r2"

FPS = 24
SR = 48000
ALIGN_MODEL = "VOXPOPULI_ASR_BASE_10K_DE"


def copy_assets():
    assets = ROOT / "assets"
    assets.mkdir(exist_ok=True)
    copies = [
        (REPO / "pilot_3d" / "assets" / "deutschkompass-logo.png", assets / "logo.png"),
        (BOOKS_B1 / "listening_oeif" / "oeif_b1_hoeren.jpg", assets / "cover_hoeren.jpg"),
        (BOOKS_B1 / "combined_oeif_gpt_v1" / "oeif_b1_combined.jpg", assets / "cover_speaking.jpg"),
        (SPEAKING_BOOK / "images" / "01.jpg", assets / "bild_01.jpg"),
        (SPEAKING_BOOK / "images" / "02.jpg", assets / "bild_02.jpg"),
        (SPEAKING_BOOK / "images" / "03.jpg", assets / "bild_03.jpg"),
    ]
    for src, dst in copies:
        if not src.exists():
            raise FileNotFoundError(f"Missing asset: {src}")
        shutil.copy2(src, dst)


def load_wav_mono_48k(path: Path) -> list[float]:
    cmd = [
        "ffmpeg", "-v", "error", "-i", str(path),
        "-ac", "1", "-ar", str(SR), "-f", "s16le", "pipe:1",
    ]
    raw = subprocess.check_output(cmd)
    count = len(raw) // 2
    samples = struct.unpack(f"<{count}h", raw)
    return [s / 32768.0 for s in samples]


def normalize_peak(samples: list[float], target_rms: float = 0.14) -> list[float]:
    if not samples:
        return samples
    active = [s * s for s in samples if abs(s) > 0.01]
    if not active:
        return samples
    rms = math.sqrt(sum(active) / len(active))
    gain = min(target_rms / max(rms, 1e-6), 4.0)
    peak = max(abs(s) for s in samples) * gain
    if peak > 0.92:
        gain *= 0.92 / peak
    return [max(-0.98, min(0.98, s * gain)) for s in samples]


def synth_chime(duration: float = 0.75, freqs=(523.25, 659.25, 783.99), gain: float = 0.12) -> list[float]:
    n = int(duration * SR)
    out = [0.0] * n
    for idx, f in enumerate(freqs):
        delay = int(idx * 0.065 * SR)
        for i in range(delay, n):
            t = (i - delay) / SR
            env = math.exp(-t * 5.5) * min(1.0, t / 0.012)
            out[i] += (gain / len(freqs)) * env * (
                math.sin(2 * math.pi * f * t) + 0.25 * math.sin(4 * math.pi * f * t)
            )
    return out


def compute_lip_and_viseme(samples: list[float]) -> tuple[list[float], list[str]]:
    """Compute per-frame (24fps) mouth openness [0..1] AND 6-shape viseme (C/A/I/U/E/O)
    from RMS energy + zero-crossing rate (spectral brightness)."""
    spf = SR // FPS
    n_frames = max(1, math.ceil(len(samples) / spf))
    raw_open = []
    raw_zcr = []
    for f in range(n_frames):
        chunk = samples[f * spf : (f + 1) * spf]
        if not chunk:
            raw_open.append(0.0)
            raw_zcr.append(0.0)
            continue
        rms = math.sqrt(sum(x * x for x in chunk) / len(chunk))
        val = max(0.0, min(1.0, (rms - 0.014) / 0.175))
        zc = 0
        prev = chunk[0] >= 0
        for x in chunk[1:]:
            cur = x >= 0
            if cur != prev:
                zc += 1
                prev = cur
        zcr = zc / max(1, len(chunk))
        raw_open.append(val)
        raw_zcr.append(zcr)

    smooth_open = []
    visemes = []
    for i in range(n_frames):
        a = raw_open[max(0, i - 1)]
        b = raw_open[i]
        c = raw_open[min(n_frames - 1, i + 1)]
        op = round(0.25 * a + 0.5 * b + 0.25 * c, 3)
        smooth_open.append(op)
        z = raw_zcr[i]
        if op < 0.08:
            v = "C"
        elif op > 0.62:
            v = "A" if z < 0.08 else "E"
        elif z > 0.095:
            v = "I"
        elif z > 0.055:
            v = "E"
        elif op > 0.34:
            v = "O"
        else:
            v = "U"
        visemes.append(v)
    return smooth_open, visemes


def write_wav_stereo_48k(path: Path, mono: list[float]):
    path.parent.mkdir(parents=True, exist_ok=True)
    buf = bytearray(len(mono) * 4)
    pack_into = struct.pack_into
    for i, s in enumerate(mono):
        v = int(max(-32767, min(32767, round(s * 32767))))
        pack_into("<hh", buf, i * 4, v, v)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(buf)


def mix_at(buf: list[float], clip: list[float], start_sec: float):
    offset = int(round(start_sec * SR))
    end = offset + len(clip)
    if end > len(buf):
        buf.extend([0.0] * (end - len(buf)))
    for i, s in enumerate(clip):
        buf[offset + i] = max(-0.98, min(0.98, buf[offset + i] + s))


def cast_from_voice(voice_id: str, is_examiner: bool = False) -> tuple[str, str]:
    """Strictly match character gender to voice_id so a male voice never plays a female character."""
    is_female = voice_id.startswith("female")
    if is_examiner:
        return ("examiner_f", "Prüferin") if is_female else ("examiner_m", "Prüfer")
    return ("lea", "Lea") if is_female else ("samir", "Samir")


class WordAligner:
    """WhisperX forced aligner (VOXPOPULI_ASR_BASE_10K_DE) with safe fallback."""

    def __init__(self):
        import torch
        import whisperx
        torch.set_num_threads(8)
        print("Loading WhisperX German forced alignment model...", flush=True)
        self.whisperx = whisperx
        self.model, self.meta = whisperx.load_align_model(
            language_code="de", device="cpu", model_name=ALIGN_MODEL
        )

    def align_segment(self, wav_path: Path, text: str, duration: float) -> list[dict]:
        tokens = text.strip().split()
        if not tokens:
            return []
        try:
            res = self.whisperx.align(
                [{"start": 0.0, "end": duration, "text": text.strip()}],
                self.model,
                self.meta,
                str(wav_path),
                "cpu",
                interpolate_method="nearest",
            )
            segs = res.get("word_segments", [])
            if len(segs) == len(tokens):
                words = []
                prev_end = 0.0
                for tok, s in zip(tokens, segs):
                    st = float(s.get("start", prev_end))
                    en = float(s.get("end", min(duration, st + 0.12)))
                    st = max(prev_end, min(st, max(0.0, duration - 0.01)))
                    en = max(st + 0.01, min(en, duration))
                    words.append({"w": tok, "s": round(st, 3), "e": round(en, 3)})
                    prev_end = en
                return words
        except Exception as exc:
            print(f"  [warn] align fallback for {wav_path.name}: {exc}")
        total_c = max(1, sum(len(tok) for tok in tokens))
        cur = 0.0
        words = []
        for tok in tokens:
            d = duration * (len(tok) / total_c)
            words.append({"w": tok, "s": round(cur, 3), "e": round(cur + d, 3)})
            cur += d
        if words:
            words[-1]["e"] = round(duration, 3)
        return words


def group_word_cues(words: list[dict], max_chars: int = 82) -> list[dict]:
    cues = []
    cur_words = []
    cur_len = 0
    for item in words:
        w = item["w"]
        add_len = len(w) + (1 if cur_words else 0)
        ends_sent = bool(cur_words) and cur_words[-1]["w"].endswith((".", "!", "?"))
        if cur_words and (ends_sent or cur_len + add_len > max_chars):
            cues.append({
                "start": cur_words[0]["s"],
                "end": cur_words[-1]["e"],
                "words": cur_words,
            })
            cur_words = [item]
            cur_len = len(w)
        else:
            cur_words.append(item)
            cur_len += add_len
    if cur_words:
        cues.append({
            "start": cur_words[0]["s"],
            "end": cur_words[-1]["e"],
            "words": cur_words,
        })
    for i in range(len(cues) - 1):
        cues[i]["end"] = cues[i + 1]["start"]
    if cues:
        cues[0]["start"] = 0.0
    return cues


def prepare_hoeren():
    out_dir = ROOT / "build" / "hoeren"
    out_dir.mkdir(parents=True, exist_ok=True)
    wav_dst = out_dir / "dialogue.wav"
    shutil.copy2(LISTENING_BUILD / "dialogue.wav", wav_dst)
    timeline = json.loads((LISTENING_BUILD / "timeline.json").read_text(encoding="utf-8"))
    content = json.loads((LISTENING_BUILD / "sample_content.json").read_text(encoding="utf-8"))
    full_samples = load_wav_mono_48k(wav_dst)

    turns_by_id = {t["id"]: t for t in timeline.get("turns", [])}
    title_words = []
    if "title" in turns_by_id and turns_by_id["title"].get("words"):
        tturn = turns_by_id["title"]
        w = tturn["words"]
        if len(w) == 8:
            mapping = [("ÖIF", 0, 3), ("B1", 3, 5), ("Hören", 5, 6), ("Unabhängige", 6, 7), ("Prüfungssimulation", 7, 8)]
            for lbl, a, b in mapping:
                title_words.append({
                    "w": lbl,
                    "s": round(tturn["start"] + w[a]["start"], 3),
                    "e": round(tturn["start"] + w[b - 1]["end"], 3),
                })

    instruction_words = {}
    for p in (1, 2, 3, 4):
        tid = f"instruction_{p}"
        if tid in turns_by_id and turns_by_id[tid].get("words"):
            iturn = turns_by_id[tid]
            instruction_words[str(p)] = [
                {
                    "w": item["word"],
                    "s": round(iturn["start"] + item["start"], 3),
                    "e": round(iturn["start"] + item["end"], 3),
                }
                for item in iturn["words"]
            ]

    merged = []
    for ev in timeline["events"]:
        if (
            merged
            and ev["kind"] == "speech"
            and merged[-1]["kind"] == "speech"
            and ev["card"] == merged[-1]["card"]
            and ev["phase"] == merged[-1]["phase"]
            and ev["part"] == merged[-1]["part"]
            and ev["start_frame"] == merged[-1]["end_frame"]
        ):
            merged[-1]["end"] = ev["end"]
            merged[-1]["end_frame"] = ev["end_frame"]
            merged[-1]["duration"] = round(ev["end"] - merged[-1]["start"], 4)
        else:
            merged.append({
                "id": ev["id"],
                "kind": ev["kind"],
                "card": ev["card"],
                "phase": ev["phase"],
                "part": ev["part"],
                "start": ev["start"],
                "end": ev["end"],
                "end_frame": ev["end_frame"],
                "duration": round(ev["end"] - ev["start"], 4),
            })

    pruefer_cards = {"title", "setup", "instruction_1", "instruction_2", "instruction_3", "instruction_4", "end", "summary", "cta"}
    for ev in merged:
        if ev["card"] in pruefer_cards and ev["kind"] == "speech":
            i0 = max(0, int(ev["start"] * SR))
            i1 = min(len(full_samples), int(ev["end"] * SR))
            lip, vis = compute_lip_and_viseme(full_samples[i0:i1])
            ev["lip_env"] = lip
            ev["vis_env"] = vis

    p4_sec = next(s for s in content["episode"]["sections"] if s["part"] == 4)
    p4_example_answer = p4_sec.get("example", {}).get("answer")

    ans = content["episode"]["review"]["answer_key"]
    grouped_answers = [
        {"part": 1, "title": "Teil 1", "items": [[n, ans[str(n)]] for n in range(1, 5)]},
        {"part": 2, "title": "Teil 2", "items": [[n, ans[str(n)]] for n in range(5, 10)]},
        {"part": 3, "title": "Teil 3", "items": [[n, ans[str(n)]] for n in range(10, 18)]},
        {"part": 4, "title": "Teil 4", "items": [[n, ans[str(n)]] for n in range(18, 21)]},
    ]

    instructions_by_part = {
        str(s["part"]): s["instruction"] for s in content["instructions"]["sections"]
    }

    data = {
        "video": "hoeren",
        "title": "ÖIF B1 Hören",
        "subtitle": "Komplette Prüfungssimulation · 4 Teile · 20 Aufgaben",
        "fps": FPS,
        "duration": timeline["duration"],
        "events": merged,
        "cards": content["cards"],
        "instructions": instructions_by_part,
        "title_words": title_words,
        "instruction_words": instruction_words,
        "p4_example_answer": p4_example_answer,
        "grouped_answers": grouped_answers,
        "book_title": "ÖIF B1 Hören · Übungsbuch",
        "amazon_label": "Amazon: Link in der Beschreibung",
        "cta_text": content["episode"]["promotion"]["cta"],
    }
    (out_dir / "data.json").write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[hoeren] duration={timeline['duration']:.2f}s, title_words={len(title_words)}, instr_aligned={len(instruction_words)}")


def prepare_bild(aligner: WordAligner):
    out_dir = ROOT / "build" / "bild"
    out_dir.mkdir(parents=True, exist_ok=True)
    tracks = {
        t["track_id"]: t
        for t in (json.loads(l) for l in (SPEAKING_BOOK / "audio" / "manifest.jsonl").open(encoding="utf-8"))
    }

    scenarios = [
        {
            "index": 1,
            "title": "Familie beim Essen",
            "subtitle": "In der Küche · Alltag zu Hause",
            "image": "assets/bild_01.jpg",
            "beispiel_id": "oeif_b1_007_beispiel",
            "fragen_id": "oeif_b1_008_fragen",
            "max_qa_pairs": 3,
            "tips": ["Wer ist auf dem Bild?", "Was machen die Personen?", "Wie ist das bei Ihnen zu Hause?"],
        },
        {
            "index": 2,
            "title": "Menschen im Supermarkt",
            "subtitle": "Einkaufen · Alltag in Österreich",
            "image": "assets/bild_02.jpg",
            "beispiel_id": "oeif_b1_009_beispiel",
            "fragen_id": "oeif_b1_010_fragen",
            "max_qa_pairs": 3,
            "tips": ["Ort & Atmosphäre beschreiben", "Personen & Kleidung nennen", "Eigene Einkaufsgewohnheiten"],
        },
        {
            "index": 3,
            "title": "Arztpraxis & Wartezimmer",
            "subtitle": "Gesundheit · Termin beim Arzt",
            "image": "assets/bild_03.jpg",
            "beispiel_id": "oeif_b1_011_beispiel",
            "fragen_id": "oeif_b1_012_fragen",
            "max_qa_pairs": 3,
            "tips": ["Situation & Personen beschreiben", "Stimmung im Wartezimmer", "Eigene Erfahrungen teilen"],
        },
    ]

    audio_buf: list[float] = []
    events = []
    t = 0.0

    mix_at(audio_buf, synth_chime(1.1, (440.0, 554.37, 659.25, 880.0), 0.14), 0.25)
    events.append({
        "kind": "intro",
        "start": 0.0,
        "end": 4.5,
        "title": "ÖIF B1 Sprechen · Teil 2",
        "subtitle": "3× Bildbeschreibung & Nachfragen",
    })
    t = 4.5

    for sc in scenarios:
        mix_at(audio_buf, synth_chime(0.7, (523.25, 659.25, 783.99), 0.11), t + 0.15)
        events.append({
            "kind": "chapter",
            "scenario": sc["index"],
            "title": f"Bild {sc['index']}: {sc['title']}",
            "subtitle": sc["subtitle"],
            "image": sc["image"],
            "tips": sc["tips"],
            "start": round(t, 3),
            "end": round(t + 3.8, 3),
        })
        t += 3.8

        b_track = tracks[sc["beispiel_id"]]
        for seg in b_track["segments"]:
            wav_path = SEG_DIR / f"{seg['segment_id']}.wav"
            wav = normalize_peak(load_wav_mono_48k(wav_path))
            dur = len(wav) / SR
            mix_at(audio_buf, wav, t)
            role, name = cast_from_voice(seg["voice_id"], is_examiner=False)
            lip, vis = compute_lip_and_viseme(wav)
            words = aligner.align_segment(wav_path, seg["text_original"], dur)
            cues = group_word_cues(words, max_chars=78)
            if cues:
                cues[-1]["end"] = round(dur, 3)
            events.append({
                "kind": "describe",
                "scenario": sc["index"],
                "title": f"Bild {sc['index']} · {sc['title']}",
                "image": sc["image"],
                "speaker": role,
                "speaker_name": name,
                "voice_id": seg["voice_id"],
                "start": round(t, 3),
                "end": round(t + dur, 3),
                "text": seg["text_original"],
                "cues": cues,
                "lip_env": lip,
                "vis_env": vis,
            })
            t += dur + 0.65

        f_track = tracks[sc["fragen_id"]]
        segs = f_track["segments"][: sc["max_qa_pairs"] * 2]
        q_role, q_name = cast_from_voice(segs[0]["voice_id"], is_examiner=True)
        a_role, a_name = cast_from_voice(segs[1]["voice_id"], is_examiner=False)

        mix_at(audio_buf, synth_chime(0.45, (587.33, 880.0), 0.08), t + 0.1)
        events.append({
            "kind": "qa_banner",
            "scenario": sc["index"],
            "title": f"Bild {sc['index']} · Nachfragen ({q_name} & {a_name})",
            "image": sc["image"],
            "start": round(t, 3),
            "end": round(t + 1.8, 3),
        })
        t += 1.8

        for seg in segs:
            wav_path = SEG_DIR / f"{seg['segment_id']}.wav"
            wav = normalize_peak(load_wav_mono_48k(wav_path))
            dur = len(wav) / SR
            mix_at(audio_buf, wav, t)
            is_q = seg["speaker_label"] == "Frage"
            role, name = cast_from_voice(seg["voice_id"], is_examiner=is_q)
            lip, vis = compute_lip_and_viseme(wav)
            words = aligner.align_segment(wav_path, seg["text_original"], dur)
            cues = group_word_cues(words, max_chars=74)
            if cues:
                cues[-1]["end"] = round(dur, 3)
            events.append({
                "kind": "qa",
                "scenario": sc["index"],
                "title": f"Bild {sc['index']} · Nachfrage",
                "image": sc["image"],
                "speaker": role,
                "speaker_name": name,
                "voice_id": seg["voice_id"],
                "is_question": is_q,
                "start": round(t, 3),
                "end": round(t + dur, 3),
                "text": seg["text_original"],
                "cues": cues,
                "lip_env": lip,
                "vis_env": vis,
            })
            t += dur + (0.75 if is_q else 0.9)

    mix_at(audio_buf, synth_chime(1.0, (523.25, 659.25, 783.99, 1046.5), 0.12), t + 0.2)
    events.append({
        "kind": "cta",
        "start": round(t, 3),
        "end": round(t + 5.5, 3),
        "title": "Jetzt selbst beschreiben!",
        "subtitle": "Mehr Bildimpulse & Modellantworten im Buch ÖIF B1 Sprechen + Schreiben",
        "amazon_label": "Amazon: Link in der Beschreibung",
    })
    t += 5.5

    total_samples = int(round(t * SR))
    if len(audio_buf) < total_samples:
        audio_buf.extend([0.0] * (total_samples - len(audio_buf)))
    write_wav_stereo_48k(out_dir / "dialogue.wav", audio_buf[:total_samples])

    data = {
        "video": "bild",
        "title": "ÖIF B1 Sprechen · Teil 2: Bildbeschreibung",
        "book_title": "ÖIF B1 Sprechen + Schreiben",
        "amazon_label": "Amazon: Link in der Beschreibung",
        "fps": FPS,
        "duration": round(t, 3),
        "events": events,
    }
    (out_dir / "data.json").write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[bild] duration={t:.2f}s ({t/60:.2f}m), events={len(events)}")


def prepare_gemeinsam(aligner: WordAligner):
    out_dir = ROOT / "build" / "gemeinsam"
    out_dir.mkdir(parents=True, exist_ok=True)
    tracks = {
        t["track_id"]: t
        for t in (json.loads(l) for l in (SPEAKING_BOOK / "audio" / "manifest.jsonl").open(encoding="utf-8"))
    }

    scenarios = [
        {
            "index": 1,
            "scene_theme": "cafe",
            "title": "Ein Treffen verabreden",
            "subtitle": "Deutsch üben & etwas zusammen essen",
            "track_id": "oeif_b1_069_dialog",
            "stichpunkte": [
                "Wann haben beide Zeit?",
                "Wo treffen Sie sich?",
                "Wie hoch ist das Budget?",
                "Wer bringt was mit?",
                "Was ist Ihr Plan B?",
            ],
            "summary": [
                "Treffpunkt & Zeit gemeinsam geklärt",
                "Ruhiger Ort mit kleinem Budget",
                "Aufgaben & Materialien fair verteilt",
                "Plan B für Änderungen vereinbart",
            ],
        },
        {
            "index": 2,
            "scene_theme": "park",
            "title": "Einen Ausflug planen",
            "subtitle": "Gemeinsamer Tagesausflug am Wochenende",
            "track_id": "oeif_b1_071_dialog",
            "stichpunkte": [
                "Wohin soll der Ausflug gehen?",
                "Wie fahren Sie dorthin?",
                "Was kostet die Fahrt?",
                "Was machen Sie bei schlechtem Wetter?",
                "Was nehmen Sie mit?",
            ],
            "summary": [
                "Ausflugsziel & Verkehrsmittel gewählt",
                "Kosten & Treffzeit abgestimmt",
                "Verpflegung aufgeteilt",
                "Schlechtwetter-Alternative vereinbart",
            ],
        },
        {
            "index": 3,
            "scene_theme": "livingroom",
            "title": "Eine Feier organisieren",
            "subtitle": "Abschlussfeier für den Deutschkurs",
            "track_id": "oeif_b1_075_dialog",
            "stichpunkte": [
                "Wen laden Sie ein?",
                "Wo findet die Feier statt?",
                "Wer organisiert Essen & Getränke?",
                "Welche Musik passt?",
                "Welche Regeln gelten?",
            ],
            "summary": [
                "Gästeliste & Ort festgelegt",
                "Essen, Getränke & Musik verteilt",
                "Klare Absprachen & Hausregeln",
                "Alle Punkte gemeinsam gelöst",
            ],
        },
    ]

    audio_buf: list[float] = []
    events = []
    t = 0.0

    mix_at(audio_buf, synth_chime(1.1, (440.0, 554.37, 659.25, 880.0), 0.14), 0.25)
    events.append({
        "kind": "intro",
        "scene_theme": "cafe",
        "start": 0.0,
        "end": 4.5,
        "title": "ÖIF B1 Sprechen · Teil 3",
        "subtitle": "3× Gemeinsam etwas planen",
    })
    t = 4.5

    for sc in scenarios:
        mix_at(audio_buf, synth_chime(0.7, (523.25, 659.25, 783.99), 0.11), t + 0.15)
        events.append({
            "kind": "stichpunkte",
            "scenario": sc["index"],
            "scene_theme": sc["scene_theme"],
            "title": f"Situation {sc['index']}: {sc['title']}",
            "subtitle": sc["subtitle"],
            "stichpunkte": sc["stichpunkte"],
            "start": round(t, 3),
            "end": round(t + 5.2, 3),
        })
        t += 5.2

        d_track = tracks[sc["track_id"]]
        for seg in d_track["segments"]:
            wav_path = SEG_DIR / f"{seg['segment_id']}.wav"
            wav = normalize_peak(load_wav_mono_48k(wav_path))
            dur = len(wav) / SR
            mix_at(audio_buf, wav, t)
            role, name = cast_from_voice(seg["voice_id"], is_examiner=False)
            lip, vis = compute_lip_and_viseme(wav)
            words = aligner.align_segment(wav_path, seg["text_original"], dur)
            cues = group_word_cues(words, max_chars=78)
            if cues:
                cues[-1]["end"] = round(dur, 3)
            events.append({
                "kind": "dialogue",
                "scenario": sc["index"],
                "scene_theme": sc["scene_theme"],
                "title": f"Situation {sc['index']} · {sc['title']}",
                "speaker": role,
                "speaker_name": name,
                "voice_id": seg["voice_id"],
                "start": round(t, 3),
                "end": round(t + dur, 3),
                "text": seg["text_original"],
                "cues": cues,
                "lip_env": lip,
                "vis_env": vis,
            })
            t += dur + 0.52

        mix_at(audio_buf, synth_chime(0.55, (587.33, 739.99, 880.0), 0.09), t + 0.1)
        events.append({
            "kind": "summary",
            "scenario": sc["index"],
            "scene_theme": sc["scene_theme"],
            "title": f"Situation {sc['index']} · Ergebnis",
            "items": sc["summary"],
            "start": round(t, 3),
            "end": round(t + 3.5, 3),
        })
        t += 3.5

    mix_at(audio_buf, synth_chime(1.0, (523.25, 659.25, 783.99, 1046.5), 0.12), t + 0.2)
    events.append({
        "kind": "cta",
        "scene_theme": "cafe",
        "start": round(t, 3),
        "end": round(t + 5.5, 3),
        "title": "Jetzt selbst planen!",
        "subtitle": "Mehr Modelldialoge & Redemittel im Buch ÖIF B1 Sprechen + Schreiben",
        "amazon_label": "Amazon: Link in der Beschreibung",
    })
    t += 5.5

    total_samples = int(round(t * SR))
    if len(audio_buf) < total_samples:
        audio_buf.extend([0.0] * (total_samples - len(audio_buf)))
    write_wav_stereo_48k(out_dir / "dialogue.wav", audio_buf[:total_samples])

    data = {
        "video": "gemeinsam",
        "title": "ÖIF B1 Sprechen · Teil 3: Gemeinsam planen",
        "book_title": "ÖIF B1 Sprechen + Schreiben",
        "amazon_label": "Amazon: Link in der Beschreibung",
        "fps": FPS,
        "duration": round(t, 3),
        "events": events,
    }
    (out_dir / "data.json").write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[gemeinsam] duration={t:.2f}s ({t/60:.2f}m), events={len(events)}")


if __name__ == "__main__":
    copy_assets()
    prepare_hoeren()
    aligner = WordAligner()
    prepare_bild(aligner)
    prepare_gemeinsam(aligner)
