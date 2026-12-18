#!/usr/bin/env python3
"""Prepare ÖIF B1 Hören Live2D Demo with female Austrian Prüferin voice (Qwen3-TTS),
WhisperX forced alignment, German phoneme visemes, NO 'Unabhängige', and NO 'Bereit zum Hören'.
Run with: /home/ronggong/lang/german/.venvs/qwen-tts-test/bin/python -B -X utf8 oeif_b1_web_studio/prepare_hoeren_demo.py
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
LISTENING_BUILD = REPO / "listening_2d" / "builds" / "oeif_b1_listening_02_r2"
VOICE_DIR = Path("/home/ronggong/lang/german/shared-voices/gemini_3.8_flash_tts/austrain")
FEMALE_REF_WAV = VOICE_DIR / "female_middle_adult_austrian.wav"
FEMALE_REF_TXT = (VOICE_DIR / "phrase.txt").read_text(encoding="utf-8").strip()

QWEN_MODEL = "Qwen/Qwen3-TTS-12Hz-1.7B-Base"
ALIGN_MODEL = "VOXPOPULI_ASR_BASE_10K_DE"
FPS = 24
SR = 48000
ATEMPO = 0.85

sys.path.insert(0, str(ROOT))
from prepare_lea_demo import build_phoneme_timeline, smooth_envelope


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


def synthesize_female_narrator(turns: list[dict], cache_dir: Path):
    """Synthesize female Austrian narrator lines with Qwen3-TTS + atempo + WhisperX alignment."""
    cache_dir.mkdir(parents=True, exist_ok=True)
    pending = []
    for t in turns:
        tempo_wav = cache_dir / f"{t['id']}_tempo.wav"
        raw_wav = cache_dir / f"{t['id']}_raw.wav"
        t["raw_wav"] = raw_wav
        t["tempo_wav"] = tempo_wav
        if not tempo_wav.is_file():
            pending.append(t)

    if pending:
        import torch
        from huggingface_hub import snapshot_download
        from qwen_tts import Qwen3TTSModel
        from faster_whisper import WhisperModel

        threads = min(12, os.cpu_count() or 8)
        torch.set_num_threads(threads)
        torch.set_num_interop_threads(4)

        print(f"Loading faster-whisper-small for completeness checks...", flush=True)
        asr = WhisperModel(snapshot_download("Systran/faster-whisper-small", local_files_only=True),
                           device="cpu", compute_type="int8", cpu_threads=min(8, threads))

        print(f"Loading {QWEN_MODEL} (cpu, {threads} threads) for {len(pending)} female Prüferin turns...", flush=True)
        tts = Qwen3TTSModel.from_pretrained(
            snapshot_download(QWEN_MODEL, local_files_only=True),
            device_map="cpu",
            dtype=torch.float32,
            attn_implementation="sdpa",
            local_files_only=True,
        )
        ref_samples, ref_sr = sf.read(FEMALE_REF_WAV, dtype="float32", always_2d=False)
        if ref_samples.ndim > 1:
            ref_samples = ref_samples.mean(axis=1)
        prompt = tts.create_voice_clone_prompt(
            ref_audio=(ref_samples, ref_sr),
            ref_text=FEMALE_REF_TXT,
            x_vector_only_mode=False,
        )

        for idx, t in enumerate(pending):
            max_tokens = max(180, min(900, math.ceil(len(t["tts_text"]) * 6)))
            best_wav = None
            for attempt in range(3):
                seed = 20261213 + idx * 17 + attempt * 101
                torch.manual_seed(seed)
                print(f"  [TTS {idx+1}/{len(pending)}] {t['id']} (attempt {attempt+1})...", flush=True)
                wavs, rate = tts.generate_voice_clone(
                    text=t["tts_text"],
                    language="German",
                    voice_clone_prompt=prompt,
                    non_streaming_mode=True,
                    max_new_tokens=max_tokens,
                    do_sample=True,
                    top_k=50,
                    top_p=1.0,
                    temperature=0.82,
                    repetition_penalty=1.05,
                    subtalker_dosample=True,
                    subtalker_top_k=50,
                    subtalker_top_p=1.0,
                    subtalker_temperature=0.82,
                )
                tmp = t["raw_wav"].with_suffix(".tmp.wav")
                sf.write(tmp, np.asarray(wavs[0]), rate, subtype="PCM_16")
                segs, _ = asr.transcribe(str(tmp), language="de", beam_size=1)
                rec = " ".join(s.text.strip() for s in segs).strip()
                exp_words = len(t["tts_text"].split())
                rec_words = len(rec.split())
                print(f"    -> ASR ({rec_words}/{exp_words} words): {rec}", flush=True)
                best_wav = tmp
                # Accept if reasonable word coverage
                if rec_words >= max(1, int(exp_words * 0.65)):
                    break
            best_wav.replace(t["raw_wav"])
            # Trim silence + apply atempo=0.85 + resample to 48kHz mono
            subprocess.check_call([
                "ffmpeg", "-y", "-v", "error", "-i", str(t["raw_wav"]),
                "-af", f"silenceremove=start_periods=1:start_threshold=-42dB:stop_periods=-1:stop_duration=0.35:stop_threshold=-42dB,atempo={ATEMPO}",
                "-ac", "1", "-ar", str(SR), "-c:a", "pcm_s16le",
                str(t["tempo_wav"]),
            ])
        del tts, asr

    # WhisperX forced alignment for all narrator turns
    import torch
    import whisperx
    torch.set_num_threads(8)
    print("Running WhisperX forced alignment on female Prüferin turns...", flush=True)
    align_model, align_meta = whisperx.load_align_model(language_code="de", device="cpu", model_name=ALIGN_MODEL)

    for t in turns:
        wav_samples = normalize_rms(load_wav_mono_48k(t["tempo_wav"]))
        dur = len(wav_samples) / SR
        t["samples"] = wav_samples
        t["duration"] = dur
        t["lip_env"] = compute_lip_env(wav_samples)

        tokens = t["tts_text"].split()
        words = []
        try:
            res = whisperx.align(
                [{"start": 0.0, "end": dur, "text": t["tts_text"]}],
                align_model, align_meta, str(t["tempo_wav"]), "cpu", interpolate_method="nearest",
            )
            segs = res.get("word_segments", [])
            if len(segs) == len(tokens):
                prev_e = 0.0
                for tok, s in zip(tokens, segs):
                    st = max(prev_e, min(float(s.get("start", prev_e)), max(0.0, dur - 0.01)))
                    en = max(st + 0.01, min(float(s.get("end", st + 0.12)), dur))
                    words.append({"w": tok, "s": round(st, 3), "e": round(en, 3)})
                    prev_e = en
        except Exception as exc:
            print(f"  [warn] align fallback on {t['id']}: {exc}")

        if not words:
            total_c = max(1, sum(len(x) for x in tokens))
            cur = 0.0
            for tok in tokens:
                d = dur * (len(tok) / total_c)
                words.append({"w": tok, "s": round(cur, 3), "e": round(cur + d, 3)})
                cur += d
            if words:
                words[-1]["e"] = round(dur, 3)

        t["aligned_words"] = words
        t["phonemes"] = build_phoneme_timeline([{"words": words}])


def main():
    out_dir = ROOT / "build" / "hoeren_demo"
    cache_dir = out_dir / "audio_cache"
    out_dir.mkdir(parents=True, exist_ok=True)

    content = json.loads((LISTENING_BUILD / "sample_content.json").read_text(encoding="utf-8"))
    instr_1_text = content["instructions"]["sections"][0]["instruction"]

    # 6 female Austrian Prüferin narrator turns (NO "Unabhängige", NO "Bereit zum Hören"!)
    narrator_turns = [
        {
            "id": "title",
            "tts_text": "Ö I F B eins Hören. Prüfungssimulation.",
            "display_map": [("ÖIF", 0, 3), ("B1", 3, 5), ("Hören", 5, 6), ("Prüfungssimulation", 6, 7)],
        },
        {
            "id": "instruction_1",
            "tts_text": instr_1_text,
        },
        {"id": "example_cue_1", "tts_text": "Beispiel."},
        {"id": "cue_1", "tts_text": "Nummer eins."},
        {"id": "end_part_1", "tts_text": "Ende von Teil eins."},
        {
            "id": "cta",
            "tts_text": "Mehr Hörübungen, Transkripte und Erklärungen finden Sie im Buch. Den Amazon-Link finden Sie in der Beschreibung.",
        },
    ]

    synthesize_female_narrator(narrator_turns, cache_dir)
    nt = {x["id"]: x for x in narrator_turns}

    # Build display words for title (mapping "Ö I F B eins Hören. Prüfungssimulation." -> 4 display tokens)
    tw_raw = nt["title"]["aligned_words"]
    if len(tw_raw) == 7:
        title_display_words = [
            {"w": lbl, "s": tw_raw[a]["s"], "e": tw_raw[b - 1]["e"]}
            for lbl, a, b in nt["title"]["display_map"]
        ]
    else:
        title_display_words = [
            {"w": "ÖIF", "s": 0.0, "e": round(nt["title"]["duration"] * 0.25, 3)},
            {"w": "B1", "s": round(nt["title"]["duration"] * 0.25, 3), "e": round(nt["title"]["duration"] * 0.45, 3)},
            {"w": "Hören", "s": round(nt["title"]["duration"] * 0.45, 3), "e": round(nt["title"]["duration"] * 0.65, 3)},
            {"w": "Prüfungssimulation", "s": round(nt["title"]["duration"] * 0.65, 3), "e": round(nt["title"]["duration"], 3)},
        ]

    # Load verified chimes & Teil 1 example/task 1 audio from existing listening build
    src_audio = LISTENING_BUILD / "audio"
    chime_start = load_wav_mono_48k(src_audio / "chime_start.wav")
    chime_back = load_wav_mono_48k(src_audio / "chime_back.wav")
    chime_remove = load_wav_mono_48k(src_audio / "chime_remove.wav")
    ex_audio = normalize_rms(load_wav_mono_48k(src_audio / "p1_example_audio_1.wav"))
    t1_audio = normalize_rms(load_wav_mono_48k(src_audio / "p1_task_1_audio_1.wav"))

    audio_buf: list[float] = []
    events = []
    cur = 0.0

    def add_prueferin(ev_id, card, phase, part, turn_obj, extra=None):
        nonlocal cur
        lead = 0.35
        tail = 0.45
        start = round(cur, 3)
        mix_at(audio_buf, turn_obj["samples"], cur + lead)
        dur = lead + turn_obj["duration"] + tail
        ev = {
            "id": ev_id,
            "kind": "speech",
            "card": card,
            "phase": phase,
            "part": part,
            "prueferin": True,
            "start": start,
            "end": round(cur + dur, 3),
            "speech_offset": lead,
            "duration": round(dur, 3),
            "lip_env": turn_obj["lip_env"],
            "phonemes": turn_obj["phonemes"],
            "words": turn_obj["aligned_words"],
        }
        if extra:
            ev.update(extra)
        events.append(ev)
        cur += dur

    def add_chime(ev_id, card, phase, part, samples):
        nonlocal cur
        d = len(samples) / SR
        mix_at(audio_buf, samples, cur)
        events.append({
            "id": ev_id, "kind": "chime", "card": card, "phase": phase, "part": part,
            "prueferin": False, "start": round(cur, 3), "end": round(cur + d, 3), "duration": round(d, 3),
        })
        cur += d

    def add_silence(ev_id, card, phase, part, seconds):
        nonlocal cur
        events.append({
            "id": ev_id, "kind": "silence", "card": card, "phase": phase, "part": part,
            "prueferin": False, "start": round(cur, 3), "end": round(cur + seconds, 3), "duration": round(seconds, 3),
        })
        cur += seconds

    def add_clip(ev_id, card, phase, part, samples):
        nonlocal cur
        d = len(samples) / SR
        mix_at(audio_buf, samples, cur)
        events.append({
            "id": ev_id, "kind": "speech", "card": card, "phase": phase, "part": part,
            "prueferin": False, "start": round(cur, 3), "end": round(cur + d, 3), "duration": round(d, 3),
        })
        cur += d

    def add_reveal(ev_id, card, part, seconds=3.0):
        nonlocal cur
        mix_at(audio_buf, chime_remove, cur)
        events.append({
            "id": ev_id, "kind": "reveal", "card": card, "phase": "Lösung ansehen", "part": part,
            "prueferin": False, "start": round(cur, 3), "end": round(cur + seconds, 3), "duration": round(seconds, 3),
        })
        cur += seconds

    # 1. Title Intro (Live2D Prüferin, NO "Unabhängige", NO "Bereit zum Hören"!)
    add_prueferin("title", "title", "Start", 0, nt["title"], {"display_words": title_display_words})

    # 2. Teil 1 Instruction (Live2D Prüferin + WhisperX word highlights)
    add_prueferin("instruction_1", "instruction_1", "Anleitung", 1, nt["instruction_1"])

    # 3. Teil 1 Beispiel (compact 6s pauses for crisp demo pacing)
    add_chime("chime_ex", "p1_example", "Beispiel", 1, chime_start)
    add_clip("cue_ex", "p1_example", "Beispiel", 1, nt["example_cue_1"]["samples"])
    add_silence("ex_read", "p1_example", "Lesen", 1, 6.0)
    add_clip("ex_audio", "p1_example", "Jetzt hören", 1, ex_audio)
    add_silence("ex_ans", "p1_example", "Antwort notieren", 1, 5.0)
    add_reveal("ex_rev", "p1_example", 1, 3.0)

    # 4. Teil 1 Aufgabe 1
    add_chime("chime_t1", "p1_task_1", "Nächste Aufgabe", 1, chime_back)
    add_clip("cue_t1", "p1_task_1", "Aufgabe 1", 1, nt["cue_1"]["samples"])
    add_silence("t1_read", "p1_task_1", "Lesen", 1, 6.0)
    add_clip("t1_audio", "p1_task_1", "Jetzt hören", 1, t1_audio)
    add_silence("t1_ans", "p1_task_1", "Antwort notieren", 1, 5.0)
    add_reveal("t1_rev", "p1_task_1", 1, 3.0)

    # 5. Teil 1 Transition (Live2D Prüferin returns!)
    add_prueferin("end_part_1", "end", "Teil beendet", 1, nt["end_part_1"])

    # 6. End CTA (Live2D Prüferin + Book Cover!)
    add_prueferin("cta", "cta", "Mehr üben", 0, nt["cta"])

    total_samples = int(round(cur * SR))
    if len(audio_buf) < total_samples:
        audio_buf.extend([0.0] * (total_samples - len(audio_buf)))
    write_wav_stereo_48k(out_dir / "dialogue.wav", audio_buf[:total_samples])

    data = {
        "video": "hoeren_demo",
        "title": "ÖIF B1 Hören",
        "subtitle": "Prüfungssimulation · Teil 1 (Demo)",
        "fps": FPS,
        "duration": round(cur, 3),
        "events": events,
        "cards": {
            "p1_example": content["cards"]["p1_example"],
            "p1_task_1": content["cards"]["p1_task_1"],
        },
        "amazon_label": "Amazon: Link in der Beschreibung",
    }
    (out_dir / "data.json").write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[hoeren_demo] READY: duration={cur:.2f}s ({cur/60:.2f}m), events={len(events)}")


if __name__ == "__main__":
    main()
