#!/usr/bin/env python3
"""Prepare short Live2D Prüferin previews for ALL 5 December 2026 listening videos:
  - oeif_a2 (Austrian DE female)
  - oeif_b1 (Austrian DE female — reuses already-cached audio!)
  - oeif_b2 (Austrian DE female)
  - fide    (Swiss DE female, title: "fide A2-B1 Hören Dezember")
  - tef     (Quebec FR female, title: "TEF Canada. Compréhension orale. Décembre.", skips Entraînement corrigé)

Rules enforced across all 5:
  - Displayed text uses A2, B1, B2, Teil 1..4 (never "A zwei", "B eins", "B zwei").
  - No "Unabhängige", no "Bereit zum Hören", no "Entraînement corrigé", no "Lösungen im Überblick".

Run with: /home/ronggong/lang/german/.venvs/qwen-tts-test/bin/python -B -X utf8 oeif_b1_web_studio/prepare_december_previews.py
"""

import json
import math
import os
import re
import shutil
import struct
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parent
REPO = ROOT.parent
BUILDS = REPO / "listening_2d" / "builds"
VOICE_AT = Path("/home/ronggong/lang/german/shared-voices/gemini_3.8_flash_tts/austrain")
VOICE_CH = Path("/home/ronggong/lang/german/shared-voices/gemini_3.8_flash_tts/swiss")
VOICE_QC_WAV = Path("/home/ronggong/lang/french/french_exam_books/tef_canada/listening/audio/voices/references/fr_ca_qc_narrator_f01.wav")
VOICE_QC_TXT = (REPO / "pilot_3d" / "assets" / "voices" / "fr_ca_qc_narrator_f01_reference.txt").read_text(encoding="utf-8").strip()

QWEN_MODEL = "Qwen/Qwen3-TTS-12Hz-1.7B-Base"
ALIGN_DE = "VOXPOPULI_ASR_BASE_10K_DE"
ALIGN_FR = "VOXPOPULI_ASR_BASE_10K_FR"
FPS = 24
SR = 48000

sys.path.insert(0, str(ROOT))
from prepare_lea_demo import build_phoneme_timeline, smooth_envelope


def french_word_to_visemes(word: str) -> list[tuple[str, float]]:
    """Map a French word into weighted (viseme, weight) units:
    handles accents, French digraphs (eau/au->O, ou->U, oi->U+A, ai/ei->E, eu/oeu->O),
    nasals (on->O, an/en->A, in/un->E), bilabials (b/p/m/f/v->C), and silent final -e/-es/-ent."""
    w = re.sub(r"[^a-zàâäéèêëîïôöùûüÿçœæ]", "", word.lower())
    if not w:
        return [("C", 1.0)]
    # Strip silent French final -ent (3+ chars), -es, -e (keeping single-syllable 'le','de','ce','je','ne','se')
    if len(w) > 4 and w.endswith("ent"):
        w = w[:-3]
    elif len(w) > 3 and w.endswith("es") and not w.endswith(("les", "des", "mes", "tes", "ses", "ces")):
        w = w[:-2]
    elif len(w) > 2 and w.endswith("e") and any(c in w[:-1] for c in "aàâeéèêëiîïoôuùûüyœ"):
        w = w[:-1]

    units: list[tuple[str, float]] = []
    i = 0
    n = len(w)
    while i < n:
        tri = w[i : i + 3]
        if tri in ("eau", "œu"):
            units.append(("O", 1.15))
            i += 3
            continue
        if tri in ("ain", "ein", "aim"):
            units.append(("E", 1.1))
            i += 3
            continue
        if tri == "oin":
            units.append(("U", 0.6))
            units.append(("E", 0.85))
            i += 3
            continue

        pair = w[i : i + 2]
        if pair in ("au", "eu", "œu"):
            units.append(("O", 1.05))
            i += 2
            continue
        if pair in ("ou", "où", "oû"):
            units.append(("U", 1.1))
            i += 2
            continue
        if pair in ("oi", "oy"):
            units.append(("U", 0.65))
            units.append(("A", 0.9))
            i += 2
            continue
        if pair in ("ai", "ei", "ay", "ey", "et", "er") and (pair not in ("et", "er") or i + 2 == n):
            units.append(("E", 1.0))
            i += 2
            continue
        if pair == "ui":
            units.append(("U", 0.65))
            units.append(("I", 0.85))
            i += 2
            continue
        if pair == "ie":
            units.append(("I", 0.95))
            i += 2
            continue
        # Nasals when followed by consonant or end of word
        next_is_c = (i + 2 >= n) or (w[i + 2] not in "aàâeéèêëiîïoôuùûüy")
        if next_is_c:
            if pair in ("on", "om"):
                units.append(("O", 1.1))
                i += 2
                continue
            if pair in ("an", "am", "en", "em"):
                units.append(("A", 1.1))
                i += 2
                continue
            if pair in ("in", "im", "un", "um", "yn", "ym"):
                units.append(("E", 1.05))
                i += 2
                continue

        ch = w[i]
        if ch in ("a", "à", "â"):
            units.append(("A", 1.0))
        elif ch in ("e", "é", "è", "ê", "ë"):
            units.append(("E", 0.95))
        elif ch in ("i", "î", "ï", "y", "ÿ"):
            units.append(("I", 0.95))
        elif ch in ("o", "ô", "ö", "œ"):
            units.append(("O", 1.0))
        elif ch in ("u", "ù", "û", "ü"):
            units.append(("U", 1.0))
        elif ch in ("b", "p", "m"):
            units.append(("C", 0.36))
        elif ch in ("f", "v"):
            units.append(("C", 0.22))
        i += 1

    merged: list[tuple[str, float]] = []
    for v, wt in units:
        if merged and merged[-1][0] == v:
            merged[-1] = (v, merged[-1][1] + wt)
        else:
            merged.append((v, wt))
    return merged or [("E", 1.0)]


def build_french_phoneme_timeline(words: list[dict]) -> list[dict]:
    segs = []
    for wobj in words:
        ws, we = float(wobj["s"]), float(wobj["e"])
        dur = max(0.04, we - ws)
        units = french_word_to_visemes(wobj["w"])
        total_w = sum(wt for _, wt in units)
        cur = ws
        for v, wt in units:
            d = dur * (wt / total_w)
            segs.append({"s": round(cur, 3), "e": round(cur + d, 3), "v": v})
            cur += d
    clean = []
    for seg in segs:
        if clean and clean[-1]["v"] == seg["v"] and (seg["s"] - clean[-1]["e"]) < 0.055:
            clean[-1]["e"] = seg["e"]
        else:
            clean.append(seg)
    return clean


def normalize_display_text(text: str) -> str:
    """Ensure displayed text NEVER shows spelled-out level/part numbers like 'A zwei', 'B eins', 'Teil eins'."""
    replacements = [
        (r"\bÖ\s*I\s*F\b", "ÖIF"),
        (r"\bA\s+zwei\s+B\s+eins\b", "A2-B1"),
        (r"\bA\s+zwei\b", "A2"),
        (r"\bB\s+eins\b", "B1"),
        (r"\bB\s+zwei\b", "B2"),
        (r"\bTeil\s+eins\b", "Teil 1"),
        (r"\bTeil\s+zwei\b", "Teil 2"),
        (r"\bTeil\s+drei\b", "Teil 3"),
        (r"\bTeil\s+vier\b", "Teil 4"),
        (r"\beins\s+bis\s+vier\b", "1 bis 4"),
        (r"\beinundvierzig\s+bis\s+fünfundvierzig\b", "41 bis 45"),
        (r"\bdreißig\s+Sekunden\b", "30 Sekunden"),
        (r"\bfünf\s+Sekunden\b", "5 Sekunden"),
        (r"\bzehn\s+Sekunden\b", "10 Sekunden"),
        (r"\bcinq\s+secondes\b", "5 secondes"),
        (r"\bdix\s+secondes\b", "10 secondes"),
    ]
    out = text
    for pat, rep in replacements:
        out = re.sub(pat, rep, out, flags=re.IGNORECASE)
    return out


def load_wav_mono_48k(path: Path) -> list[float]:
    raw = subprocess.check_output([
        "ffmpeg", "-v", "error", "-i", str(path),
        "-ac", "1", "-ar", str(SR), "-f", "s16le", "pipe:1",
    ])
    count = len(raw) // 2
    return [s / 32768.0 for s in struct.unpack(f"<{count}h", raw)]


def normalize_rms(samples: list[float], target_rms: float = 0.145) -> list[float]:
    active = [s * s for s in samples if abs(s) > 0.01]
    if not active:
        return samples
    rms = math.sqrt(sum(active) / len(active))
    gain = min(target_rms / max(rms, 1e-6), 4.0)
    peak = max(abs(s) for s in samples) * gain
    if peak > 0.92:
        gain *= 0.92 / peak
    return [max(-0.98, min(0.98, s * gain)) for s in samples]


def compute_lip_env(samples: list[float]) -> list[float]:
    spf = SR // FPS
    n_frames = max(1, math.ceil(len(samples) / spf))
    raw = []
    for f in range(n_frames):
        chunk = samples[f * spf : (f + 1) * spf]
        if not chunk:
            raw.append(0.0)
        else:
            rms = math.sqrt(sum(x * x for x in chunk) / len(chunk))
            raw.append(round(max(0.0, min(1.0, (rms - 0.014) / 0.175)), 3))
    return smooth_envelope(raw)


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


def proportional_words(display_text: str, dur: float) -> list[dict]:
    tokens = display_text.strip().split()
    total_c = max(1, sum(len(t) for t in tokens))
    cur = 0.0
    out = []
    for tok in tokens:
        d = dur * (len(tok) / total_c)
        out.append({"w": tok, "s": round(cur, 3), "e": round(cur + d, 3)})
        cur += d
    if out:
        out[-1]["e"] = round(dur, 3)
    return out


def remap_aligned_to_display(aligned_tts_words: list[dict], display_text: str, dur: float) -> list[dict]:
    """Map WhisperX aligned TTS word intervals cleanly onto normalized display tokens (e.g. 'A zwei' -> 'A2')."""
    disp_tokens = display_text.strip().split()
    if len(aligned_tts_words) == len(disp_tokens):
        return [{"w": dt, "s": aw["s"], "e": aw["e"]} for dt, aw in zip(disp_tokens, aligned_tts_words)]
    # Proportional remap anchored to exact measured speech span [first_s .. last_e]
    s0 = aligned_tts_words[0]["s"] if aligned_tts_words else 0.0
    e1 = aligned_tts_words[-1]["e"] if aligned_tts_words else dur
    span = max(0.1, e1 - s0)
    total_c = max(1, sum(len(t) for t in disp_tokens))
    cur = s0
    out = []
    for tok in disp_tokens:
        d = span * (len(tok) / total_c)
        out.append({"w": tok, "s": round(cur, 3), "e": round(cur + d, 3)})
        cur += d
    if out:
        out[-1]["e"] = round(e1, 3)
    return out


def copy_dec_assets():
    dec_assets = ROOT / "assets" / "dec"
    dec_assets.mkdir(parents=True, exist_ok=True)
    copies = [
        ("/home/ronggong/lang/german/german_exam_books/a2/listening_oeif/oeif_a2_hoeren.jpg", "cover_oeif_a2.jpg"),
        ("/home/ronggong/lang/german/german_exam_books/b1/listening_oeif/oeif_b1_hoeren.jpg", "cover_oeif_b1.jpg"),
        ("/home/ronggong/lang/german/german_exam_books/b2/listening_oeif/oeif_b2_hoeren.jpg", "cover_oeif_b2.jpg"),
        (str(REPO / "pilot_3d" / "assets" / "fide_a2_b1_complete.png"), "cover_fide.png"),
        (str(BUILDS / "tef_canada_listening_02_r3" / "landscape" / "assets" / "book.png"), "cover_tef.png"),
        (str(BUILDS / "tef_canada_listening_02_r3" / "landscape" / "assets" / "logo.png"), "logo_fr.png"),
        (str(BUILDS / "tef_canada_listening_02_r3" / "landscape" / "assets" / "flag.png"), "flag_ca.png"),
        (str(REPO / "listening_2d" / "assets" / "december_images" / "generated" / "fide_ep02_q07.jpg"), "fide_q07.jpg"),
        (str(BUILDS / "tef_canada_listening_02_r3" / "landscape" / "assets" / "P23-A.png"), "tef_P23-A.png"),
        (str(BUILDS / "tef_canada_listening_02_r3" / "landscape" / "assets" / "P23-B.png"), "tef_P23-B.png"),
        (str(BUILDS / "tef_canada_listening_02_r3" / "landscape" / "assets" / "P23-C.png"), "tef_P23-C.png"),
        (str(BUILDS / "tef_canada_listening_02_r3" / "landscape" / "assets" / "P23-D.png"), "tef_P23-D.png"),
    ]
    for src, dst_name in copies:
        shutil.copy2(src, dec_assets / dst_name)


def synthesize_needed_lines(jobs: list[dict], cache_dir: Path):
    """Synthesize only uncached female narrator clips across AT/CH/QC-FR in one model load."""
    cache_dir.mkdir(parents=True, exist_ok=True)
    pending = []
    for j in jobs:
        out_wav = cache_dir / f"{j['key']}.wav"
        j["wav_path"] = out_wav
        if j.get("reuse_wav"):
            if not out_wav.is_file():
                shutil.copy2(j["reuse_wav"], out_wav)
        elif not out_wav.is_file():
            pending.append(j)

    if pending:
        import torch
        from huggingface_hub import snapshot_download
        from qwen_tts import Qwen3TTSModel

        threads = min(12, os.cpu_count() or 8)
        torch.set_num_threads(threads)
        torch.set_num_interop_threads(4)
        print(f"Loading {QWEN_MODEL} (cpu, {threads}t) for {len(pending)} female narrator lines...", flush=True)
        tts = Qwen3TTSModel.from_pretrained(
            snapshot_download(QWEN_MODEL, local_files_only=True),
            device_map="cpu", dtype=torch.float32, attn_implementation="sdpa", local_files_only=True,
        )

        voice_cfg = {
            "at": (VOICE_AT / "female_middle_adult_austrian.wav", (VOICE_AT / "phrase.txt").read_text(encoding="utf-8").strip(), "German", 0.85),
            "ch": (VOICE_CH / "female_middle_aged.wav", (VOICE_CH / "text_female_middle_aged.txt").read_text(encoding="utf-8").strip(), "German", 0.85),
            "qc": (VOICE_QC_WAV, VOICE_QC_TXT, "French", 1.0),
        }
        prompts = {}

        for idx, j in enumerate(pending):
            loc = j["locale"]
            v_wav, v_txt, lang_name, tempo = voice_cfg[loc]
            if loc not in prompts:
                ref_s, ref_sr = sf.read(v_wav, dtype="float32", always_2d=False)
                if ref_s.ndim > 1:
                    ref_s = ref_s.mean(axis=1)
                prompts[loc] = tts.create_voice_clone_prompt(
                    ref_audio=(ref_s, ref_sr), ref_text=v_txt, x_vector_only_mode=False
                )
            max_tok = max(180, min(900, math.ceil(len(j["tts_text"]) * 6)))
            torch.manual_seed(20261213 + idx * 31)
            print(f"  [TTS {idx+1}/{len(pending)}] {j['key']} ({loc}/{lang_name})...", flush=True)
            wavs, rate = tts.generate_voice_clone(
                text=j["tts_text"], language=lang_name, voice_clone_prompt=prompts[loc],
                non_streaming_mode=True, max_new_tokens=max_tok,
                do_sample=True, top_k=50, top_p=1.0, temperature=0.82, repetition_penalty=1.05,
                subtalker_dosample=True, subtalker_top_k=50, subtalker_top_p=1.0, subtalker_temperature=0.82,
            )
            raw_tmp = cache_dir / f"{j['key']}_raw.wav"
            sf.write(raw_tmp, np.asarray(wavs[0]), rate, subtype="PCM_16")
            af = "silenceremove=start_periods=1:start_threshold=-42dB:stop_periods=-1:stop_duration=0.35:stop_threshold=-42dB"
            if abs(tempo - 1.0) > 0.01:
                af += f",atempo={tempo}"
            subprocess.check_call([
                "ffmpeg", "-y", "-v", "error", "-i", str(raw_tmp),
                "-af", af, "-ac", "1", "-ar", str(SR), "-c:a", "pcm_s16le", str(j["wav_path"]),
            ])
        del tts

    # Align German lines with VOXPOPULI_ASR_BASE_10K_DE and French lines with VOXPOPULI_ASR_BASE_10K_FR!
    import torch
    import whisperx
    torch.set_num_threads(8)
    print("Running WhisperX forced alignment (DE + FR)...", flush=True)
    align_de, meta_de = whisperx.load_align_model(language_code="de", device="cpu", model_name=ALIGN_DE)
    align_fr, meta_fr = whisperx.load_align_model(language_code="fr", device="cpu", model_name=ALIGN_FR)

    for j in jobs:
        samples = normalize_rms(load_wav_mono_48k(j["wav_path"]))
        dur = len(samples) / SR
        j["samples"] = samples
        j["duration"] = dur
        j["lip_env"] = compute_lip_env(samples)

        disp = normalize_display_text(j.get("display_text", j["tts_text"]))
        j["display_text"] = disp
        is_fr = j["locale"] == "qc"
        am, ame = (align_fr, meta_fr) if is_fr else (align_de, meta_de)
        aligned_tts = None
        try:
            res = whisperx.align(
                [{"start": 0.0, "end": dur, "text": j["tts_text"]}],
                am, ame, str(j["wav_path"]), "cpu", interpolate_method="nearest",
            )
            segs = res.get("word_segments", [])
            toks = j["tts_text"].split()
            if len(segs) == len(toks):
                aligned_tts = []
                prev_e = 0.0
                for tok, s in zip(toks, segs):
                    st = max(prev_e, min(float(s.get("start", prev_e)), max(0.0, dur - 0.01)))
                    en = max(st + 0.01, min(float(s.get("end", st + 0.1)), dur))
                    aligned_tts.append({"w": tok, "s": round(st, 3), "e": round(en, 3)})
                    prev_e = en
        except Exception as exc:
            print(f"  [warn] align fallback {j['key']}: {exc}")

        if aligned_tts:
            j["words"] = remap_aligned_to_display(aligned_tts, disp, dur)
            j["phonemes"] = build_french_phoneme_timeline(aligned_tts) if is_fr else build_phoneme_timeline([{"words": aligned_tts}])
        else:
            j["words"] = proportional_words(disp, dur)
            j["phonemes"] = build_french_phoneme_timeline(j["words"]) if is_fr else build_phoneme_timeline([{"words": j["words"]}])


def assemble_preview(exam_id: str, meta: dict, steps: list[dict]):
    out_dir = ROOT / "build" / f"dec_{exam_id}"
    out_dir.mkdir(parents=True, exist_ok=True)
    audio_buf: list[float] = []
    events = []
    cur = 0.0

    for st in steps:
        kind = st["kind"]
        if kind == "host":
            turn = st["turn"]
            lead, tail = 0.30, 0.40
            start = round(cur, 3)
            mix_at(audio_buf, turn["samples"], cur + lead)
            dur = lead + turn["duration"] + tail
            events.append({
                "id": st["id"],
                "kind": "speech",
                "card": st["card"],
                "phase": st["phase"],
                "part_label": st.get("part_label", meta["title_short"]),
                "prueferin": True,
                "start": start,
                "end": round(cur + dur, 3),
                "speech_offset": lead,
                "duration": round(dur, 3),
                "heading": st.get("heading", ""),
                "eyebrow": st.get("eyebrow", ""),
                "subtitle": st.get("subtitle", ""),
                "words": turn["words"],
                "lip_env": turn["lip_env"],
                "phonemes": turn["phonemes"],
            })
            cur += dur
        elif kind == "chime":
            d = len(st["samples"]) / SR
            mix_at(audio_buf, st["samples"], cur)
            events.append({
                "id": st["id"], "kind": "chime", "card": st["card"], "phase": st["phase"],
                "part_label": st.get("part_label", meta["title_short"]), "prueferin": False,
                "start": round(cur, 3), "end": round(cur + d, 3), "duration": round(d, 3),
            })
            cur += d
        elif kind == "silence":
            d = float(st["seconds"])
            events.append({
                "id": st["id"], "kind": "silence", "card": st["card"], "phase": st["phase"],
                "part_label": st.get("part_label", meta["title_short"]), "prueferin": False,
                "start": round(cur, 3), "end": round(cur + d, 3), "duration": round(d, 3),
            })
            cur += d
        elif kind == "clip":
            samples = st["samples"]
            if st.get("max_sec"):
                samples = samples[: int(st["max_sec"] * SR)]
            d = len(samples) / SR
            mix_at(audio_buf, samples, cur)
            events.append({
                "id": st["id"], "kind": "speech", "card": st["card"], "phase": st["phase"],
                "part_label": st.get("part_label", meta["title_short"]), "prueferin": False,
                "start": round(cur, 3), "end": round(cur + d, 3), "duration": round(d, 3),
            })
            cur += d
        elif kind == "reveal":
            d = float(st.get("seconds", 3.2))
            if st.get("chime"):
                mix_at(audio_buf, st["chime"], cur)
            if st.get("speech_samples"):
                mix_at(audio_buf, st["speech_samples"], cur + 0.35)
                d = max(d, len(st["speech_samples"]) / SR + 0.6)
            events.append({
                "id": st["id"], "kind": "reveal", "card": st["card"], "phase": st["phase"],
                "part_label": st.get("part_label", meta["title_short"]), "prueferin": False,
                "start": round(cur, 3), "end": round(cur + d, 3), "duration": round(d, 3),
            })
            cur += d

    total_samples = int(round(cur * SR))
    if len(audio_buf) < total_samples:
        audio_buf.extend([0.0] * (total_samples - len(audio_buf)))
    write_wav_stereo_48k(out_dir / "dialogue.wav", audio_buf[:total_samples])

    data = {
        **meta,
        "exam": exam_id,
        "fps": FPS,
        "duration": round(cur, 3),
        "events": events,
    }
    (out_dir / "data.json").write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[dec_{exam_id}] READY: duration={cur:.2f}s, events={len(events)}")


def main():
    copy_dec_assets()
    cache_dir = ROOT / "build" / "dec_audio_cache"

    # Load source content
    a2_sc = json.loads((BUILDS / "oeif_a2_listening_02_r2" / "sample_content.json").read_text(encoding="utf-8"))
    a2_sp = {t["id"]: t["text"] for t in json.loads((BUILDS / "oeif_a2_listening_02_r2" / "speech_plan.json").read_text(encoding="utf-8"))["turns"]}
    b1_sc = json.loads((BUILDS / "oeif_b1_listening_02_r2" / "sample_content.json").read_text(encoding="utf-8"))
    b2_sc = json.loads((BUILDS / "oeif_b2_listening_02_r2" / "sample_content.json").read_text(encoding="utf-8"))
    b2_sp = {t["id"]: t["text"] for t in json.loads((BUILDS / "oeif_b2_listening_02_r2" / "speech_plan.json").read_text(encoding="utf-8"))["turns"]}
    fide_sc = json.loads((BUILDS / "fide_a2_b1_listening_02_r3" / "sample_content.json").read_text(encoding="utf-8"))
    fide_sp = {t["id"]: t["text"] for t in json.loads((BUILDS / "fide_a2_b1_listening_02_r3" / "speech_plan.json").read_text(encoding="utf-8"))["turns"]}
    tef_ep = json.loads((BUILDS / "tef_canada_listening_02_r3" / "episode_plan.json").read_text(encoding="utf-8"))["content"]
    tef_sp = {t["id"]: t["text"] for t in json.loads((BUILDS / "tef_canada_listening_02_r3" / "speech_plan.json").read_text(encoding="utf-8"))["turns"]}

    b1_cache = ROOT / "build" / "hoeren_demo" / "audio_cache"
    tef_audio = BUILDS / "tef_canada_listening_02_r2" / "audio"

    jobs = [
        # ÖIF B1 (100% reused from our already-verified female Austrian Prüferin cache!)
        {"key": "b1_title", "locale": "at", "tts_text": "Ö I F B eins Hören. Prüfungssimulation.", "display_text": "ÖIF B1 Hören", "reuse_wav": b1_cache / "title_tempo.wav"},
        {"key": "b1_instr1", "locale": "at", "tts_text": b1_sc["instructions"]["sections"][0]["instruction"], "display_text": normalize_display_text(b1_sc["instructions"]["sections"][0]["instruction"]), "reuse_wav": b1_cache / "instruction_1_tempo.wav"},
        {"key": "b1_ex_cue", "locale": "at", "tts_text": "Beispiel.", "display_text": "Beispiel.", "reuse_wav": b1_cache / "example_cue_1_tempo.wav"},
        {"key": "oeif_cta", "locale": "at", "tts_text": "Mehr Hörübungen, Transkripte und Erklärungen finden Sie im Buch. Den Amazon-Link finden Sie in der Beschreibung.", "display_text": "Mehr Hörübungen, Transkripte und Erklärungen finden Sie im Buch. Den Amazon-Link finden Sie in der Beschreibung.", "reuse_wav": b1_cache / "cta_tempo.wav"},

        # ÖIF A2 (2 new short Austrian female turns!)
        {"key": "a2_title", "locale": "at", "tts_text": "Ö I F A zwei Hören.", "display_text": "ÖIF A2 Hören"},
        {"key": "a2_instr1", "locale": "at", "tts_text": a2_sp["instruction_1"], "display_text": normalize_display_text(a2_sp["instruction_1"])},

        # ÖIF B2 (2 new short Austrian female turns!)
        {"key": "b2_title", "locale": "at", "tts_text": "Ö I F B zwei Hören.", "display_text": "ÖIF B2 Hören"},
        {"key": "b2_instr1", "locale": "at", "tts_text": b2_sp["instruction_1"], "display_text": normalize_display_text(b2_sp["instruction_1"])},

        # fide A2-B1 (4 new short Swiss German female turns!)
        {"key": "fide_title", "locale": "ch", "tts_text": "Fide A zwei B eins Hören Dezember.", "display_text": "fide A2-B1 Hören Dezember"},
        {"key": "fide_instr", "locale": "ch", "tts_text": fide_sp["a2_instruction"], "display_text": normalize_display_text(fide_sp["a2_instruction"])},
        {"key": "fide_q7", "locale": "ch", "tts_text": fide_sc["cards"]["item_7"]["question"], "display_text": fide_sc["cards"]["item_7"]["question"]},
        {"key": "fide_cta", "locale": "ch", "tts_text": "Mehr Hörübungen, Transkripte und Modelldialoge finden Sie im fide A zwei B eins Komplettband. Den Amazon-Link finden Sie in der Beschreibung.", "display_text": "Mehr Hörübungen, Transkripte und Modelldialoge finden Sie im fide A2-B1 Komplettband. Den Amazon-Link finden Sie in der Beschreibung."},

        # TEF Canada (1 new Quebec French female title; reuses existing female instruction & CTA!)
        {"key": "tef_title", "locale": "qc", "tts_text": "TEF Canada. Compréhension orale. Décembre.", "display_text": "TEF Canada. Compréhension orale. Décembre."},
        {"key": "tef_instr", "locale": "qc", "tts_text": tef_sp["instruction_picture_dialogue"], "display_text": normalize_display_text(tef_sp["instruction_picture_dialogue"]), "reuse_wav": tef_audio / "instruction_picture_dialogue.wav"},
        {"key": "tef_cta", "locale": "qc", "tts_text": tef_sp["cta"], "display_text": tef_sp["cta"], "reuse_wav": tef_audio / "cta.wav"},
    ]

    synthesize_needed_lines(jobs, cache_dir)
    J = {x["key"]: x for x in jobs}

    chime_start = load_wav_mono_48k(BUILDS / "oeif_b1_listening_02_r2" / "audio" / "chime_start.wav")
    chime_remove = load_wav_mono_48k(BUILDS / "oeif_b1_listening_02_r2" / "audio" / "chime_remove.wav")

    # 1. ÖIF A2 Preview
    a2_card = a2_sc["cards"]["p1_voicemail"]
    a2_card["questions"] = a2_card["questions"][:4]  # crisp 4-question view for preview clarity
    a2_audio = normalize_rms(load_wav_mono_48k(BUILDS / "oeif_a2_listening_02_r2" / "audio" / "p1_voicemail_audio_1.wav"))
    assemble_preview("oeif_a2", {
        "brand": "DeutschKompass", "logo": "assets/logo.png", "flag": "at",
        "title_short": "ÖIF A2 Hören", "book_cover": "assets/dec/cover_oeif_a2.jpg",
        "book_title": "ÖIF A2 Hören · Übungsbuch", "amazon_label": "Amazon: Link in der Beschreibung",
        "cta_heading": "Weiter hören. Sicherer antworten.", "host_label": "Prüferin",
        "cards": {"task1": {**a2_card, "label": "Aufgaben 1–4 · Teil 1"}},
    }, [
        {"id": "title", "kind": "host", "card": "title", "phase": "Start", "eyebrow": "ÖIF A2 Prüfungsvorbereitung", "subtitle": "Prüfungssimulation · Dezember", "turn": J["a2_title"]},
        {"id": "instr", "kind": "host", "card": "instruction", "phase": "Anleitung", "part_label": "Teil 1 · A2", "eyebrow": "Anleitung · Teil 1", "heading": "Hören · Teil 1", "turn": J["a2_instr1"]},
        {"id": "read", "kind": "silence", "card": "task1", "phase": "Lesen", "part_label": "Teil 1 · A2", "seconds": 4.0},
        {"id": "chime", "kind": "chime", "card": "task1", "phase": "Jetzt hören", "part_label": "Teil 1 · A2", "samples": chime_start},
        {"id": "audio", "kind": "clip", "card": "task1", "phase": "Jetzt hören · 1/2", "part_label": "Teil 1 · A2", "samples": a2_audio, "max_sec": 9.0},
        {"id": "rev", "kind": "reveal", "card": "task1", "phase": "Lösung ansehen", "part_label": "Teil 1 · A2", "chime": chime_remove, "seconds": 3.0},
        {"id": "cta", "kind": "host", "card": "cta", "phase": "Mehr üben", "eyebrow": "Dein nächster Schritt", "turn": J["oeif_cta"]},
    ])

    # 2. ÖIF B1 Preview
    b1_audio = normalize_rms(load_wav_mono_48k(BUILDS / "oeif_b1_listening_02_r2" / "audio" / "p1_example_audio_1.wav"))
    assemble_preview("oeif_b1", {
        "brand": "DeutschKompass", "logo": "assets/logo.png", "flag": "at",
        "title_short": "ÖIF B1 Hören", "book_cover": "assets/dec/cover_oeif_b1.jpg",
        "book_title": "ÖIF B1 Hören · Übungsbuch", "amazon_label": "Amazon: Link in der Beschreibung",
        "cta_heading": "Weiter hören. Sicherer antworten.", "host_label": "Prüferin",
        "cards": {"task1": b1_sc["cards"]["p1_example"]},
    }, [
        {"id": "title", "kind": "host", "card": "title", "phase": "Start", "eyebrow": "ÖIF B1 Prüfungsvorbereitung", "subtitle": "Prüfungssimulation · Dezember", "turn": J["b1_title"]},
        {"id": "instr", "kind": "host", "card": "instruction", "phase": "Anleitung", "part_label": "Teil 1 · B1", "eyebrow": "Anleitung · Teil 1", "heading": "Hören · Teil 1", "turn": J["b1_instr1"]},
        {"id": "chime", "kind": "chime", "card": "task1", "phase": "Beispiel", "part_label": "Teil 1 · B1", "samples": chime_start},
        {"id": "read", "kind": "silence", "card": "task1", "phase": "Lesen", "part_label": "Teil 1 · B1", "seconds": 4.0},
        {"id": "audio", "kind": "clip", "card": "task1", "phase": "Jetzt hören", "part_label": "Teil 1 · B1", "samples": b1_audio, "max_sec": 9.0},
        {"id": "rev", "kind": "reveal", "card": "task1", "phase": "Lösung ansehen", "part_label": "Teil 1 · B1", "chime": chime_remove, "seconds": 3.0},
        {"id": "cta", "kind": "host", "card": "cta", "phase": "Mehr üben", "eyebrow": "Dein nächster Schritt", "turn": J["oeif_cta"]},
    ])

    # 3. ÖIF B2 Preview
    b2_audio = normalize_rms(load_wav_mono_48k(BUILDS / "oeif_b2_listening_02_r2" / "audio" / "news_1.wav"))
    assemble_preview("oeif_b2", {
        "brand": "DeutschKompass", "logo": "assets/logo.png", "flag": "at",
        "title_short": "ÖIF B2 Hören", "book_cover": "assets/dec/cover_oeif_b2.jpg",
        "book_title": "ÖIF B2 Hören · Übungsbuch", "amazon_label": "Amazon: Link in der Beschreibung",
        "cta_heading": "Weiter hören. Sicherer antworten.", "host_label": "Prüferin",
        "cards": {"task1": {**b2_sc["cards"]["p1_news"], "label": "Aufgaben 41–45 · Teil 1"}},
    }, [
        {"id": "title", "kind": "host", "card": "title", "phase": "Start", "eyebrow": "ÖIF B2 Prüfungsvorbereitung", "subtitle": "Prüfungssimulation · Dezember", "turn": J["b2_title"]},
        {"id": "instr", "kind": "host", "card": "instruction", "phase": "Anleitung", "part_label": "Teil 1 · B2", "eyebrow": "Anleitung · Teil 1", "heading": "Hören · Teil 1", "turn": J["b2_instr1"]},
        {"id": "read", "kind": "silence", "card": "task1", "phase": "Lesen", "part_label": "Teil 1 · B2", "seconds": 4.0},
        {"id": "chime", "kind": "chime", "card": "task1", "phase": "Jetzt hören", "part_label": "Teil 1 · B2", "samples": chime_start},
        {"id": "audio", "kind": "clip", "card": "task1", "phase": "Jetzt hören", "part_label": "Teil 1 · B2", "samples": b2_audio, "max_sec": 9.0},
        {"id": "rev", "kind": "reveal", "card": "task1", "phase": "Lösung ansehen", "part_label": "Teil 1 · B2", "chime": chime_remove, "seconds": 3.0},
        {"id": "cta", "kind": "host", "card": "cta", "phase": "Mehr üben", "eyebrow": "Dein nächster Schritt", "turn": J["oeif_cta"]},
    ])

    # 4. fide A2-B1 Hören Dezember Preview
    fide_item7 = fide_sc["cards"]["item_7"]
    fide_rec = normalize_rms(load_wav_mono_48k(BUILDS / "fide_a2_b1_listening_02_r2" / "audio" / "recording_7.wav"))
    assemble_preview("fide", {
        "brand": "DeutschKompass", "logo": "assets/logo.png", "flag": "ch",
        "title_short": "fide A2-B1 Hören", "book_cover": "assets/dec/cover_fide.png",
        "book_title": "fide A2-B1 Komplettband", "amazon_label": "Amazon: Link in der Beschreibung",
        "cta_heading": "Sicher durch den fide-Test.", "host_label": "Prüferin",
        "cards": {
            "task1": {
                "type": "picture_choice",
                "label": "Aufgabe 7 · Niveau A2",
                "question": fide_item7["question"],
                "image": "assets/dec/fide_q07.jpg",
                "answer": fide_item7["answer"],
                "options": fide_item7.get("options", {"A": "Bild A", "B": "Bild B", "C": "Bild C"}),
            }
        },
    }, [
        {"id": "title", "kind": "host", "card": "title", "phase": "Start", "eyebrow": "fide Test · Schweiz", "subtitle": "Hörverstehen A2–B1", "turn": J["fide_title"]},
        {"id": "instr", "kind": "host", "card": "instruction", "phase": "Anleitung", "part_label": "Niveau A2", "eyebrow": "Anleitung · Niveau A2", "heading": "Hören · Niveau A2", "turn": J["fide_instr"]},
        {"id": "q7", "kind": "clip", "card": "task1", "phase": "Frage hören", "part_label": "Aufgabe 7 · A2", "samples": J["fide_q7"]["samples"]},
        {"id": "read", "kind": "silence", "card": "task1", "phase": "Bilder ansehen", "part_label": "Aufgabe 7 · A2", "seconds": 4.0},
        {"id": "audio", "kind": "clip", "card": "task1", "phase": "Jetzt hören", "part_label": "Aufgabe 7 · A2", "samples": fide_rec, "max_sec": 9.0},
        {"id": "rev", "kind": "reveal", "card": "task1", "phase": "Lösung ansehen", "part_label": "Aufgabe 7 · A2", "chime": chime_remove, "seconds": 3.0},
        {"id": "cta", "kind": "host", "card": "cta", "phase": "Mehr üben", "eyebrow": "Dein nächster Schritt", "turn": J["fide_cta"]},
    ])

    # 5. TEF Canada. Compréhension orale. Décembre. Preview (skips Entraînement corrigé!)
    tef_card1 = tef_ep["cards"]["1"]
    tef_rec = normalize_rms(load_wav_mono_48k(tef_audio / "m02_q01_picture_caisse.wav"))
    tef_sol = normalize_rms(load_wav_mono_48k(tef_audio / "solution_1.wav"))
    tef_chime = load_wav_mono_48k(tef_audio / "reveal_chime.wav")
    assemble_preview("tef", {
        "brand": "French Compass", "logo": "assets/dec/logo_fr.png", "flag": "ca",
        "title_short": "TEF Canada · Oral", "book_cover": "assets/dec/cover_tef.png",
        "book_title": "TEF Canada · Compréhension orale", "amazon_label": "Amazon : Lien en description",
        "cta_heading": "Poursuivez votre entraînement.", "host_label": "Animatrice",
        "cards": {
            "task1": {
                "type": "picture_grid4",
                "label": "Question 1 · Illustrations",
                "question": tef_card1["question"],
                "answer": tef_card1["answer"],
                "explanation": tef_card1["explanation"],
                "images": {
                    "A": "assets/dec/tef_P23-A.png",
                    "B": "assets/dec/tef_P23-B.png",
                    "C": "assets/dec/tef_P23-C.png",
                    "D": "assets/dec/tef_P23-D.png",
                },
            }
        },
    }, [
        {"id": "title", "kind": "host", "card": "title", "phase": "Introduction", "eyebrow": "TEF Canada · Compréhension orale", "subtitle": "Édition Décembre", "turn": J["tef_title"]},
        {"id": "instr", "kind": "host", "card": "instruction", "phase": "Consigne", "part_label": "Dialogues · Illustrations", "eyebrow": "Consigne · Dialogues avec illustrations", "heading": "Dialogues avec illustrations", "turn": J["tef_instr"]},
        {"id": "read", "kind": "silence", "card": "task1", "phase": "Lisez les réponses", "part_label": "Question 1", "seconds": 4.0},
        {"id": "audio", "kind": "clip", "card": "task1", "phase": "Écoutez une seule fois", "part_label": "Question 1", "samples": tef_rec},
        {"id": "rev", "kind": "reveal", "card": "task1", "phase": "Réponse correcte", "part_label": "Question 1", "chime": tef_chime, "speech_samples": tef_sol, "seconds": 4.0},
        {"id": "cta", "kind": "host", "card": "cta", "phase": "Continuez", "eyebrow": "Votre prochaine étape", "turn": J["tef_cta"]},
    ])


if __name__ == "__main__":
    main()
