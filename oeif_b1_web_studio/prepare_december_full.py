#!/usr/bin/env python3
"""Prepare FULL-LENGTH December 2026 production listening videos (all 5 exams) with Live2D Prüferin/Animatrice:
  - oeif_a2 (full 4 parts, 15 tasks, Austrian DE female)
  - oeif_b1 (full 4 parts, 20 tasks, Austrian DE female, Teil 4 Beispiel grey-out)
  - oeif_b2 (full 3 parts, 20 tasks, Austrian DE female, p2_interview split into 2 pages)
  - fide    (full A2 + B1, 12 tasks, Swiss DE female, title: "fide A2-B1 Hören Dezember")
  - tef     (full 8 families, 16 questions, Quebec FR female, title: "TEF Canada. Compréhension orale. Décembre.")

Usage:
  /home/ronggong/lang/german/.venvs/qwen-tts-test/bin/python -B -X utf8 oeif_b1_web_studio/prepare_december_full.py --exam=tef|oeif_b2|oeif_a2|oeif_b1|fide|all
"""

import argparse
import json
import math
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parent
REPO = ROOT.parent
BUILDS = REPO / "listening_2d" / "builds"

sys.path.insert(0, str(ROOT))
from prepare_december_previews import (
    ALIGN_DE,
    ALIGN_FR,
    FPS,
    QWEN_MODEL,
    SR,
    VOICE_AT,
    VOICE_CH,
    VOICE_QC_TXT,
    VOICE_QC_WAV,
    build_french_phoneme_timeline,
    build_phoneme_timeline,
    compute_lip_env,
    copy_dec_assets,
    load_wav_mono_48k,
    mix_at,
    normalize_display_text,
    normalize_rms,
    proportional_words,
    remap_aligned_to_display,
    write_wav_stereo_48k,
)


def copy_full_assets():
    copy_dec_assets()
    dec = ROOT / "assets" / "dec"
    # Copy all 6 fide images + TEF P26 images
    fide_img_dir = REPO / "listening_2d" / "assets" / "december_images" / "generated"
    for n in range(7, 13):
        src = fide_img_dir / f"fide_ep02_q{n:02d}.jpg"
        if src.is_file():
            shutil.copy2(src, dec / f"fide_q{n:02d}.jpg")
    tef_assets = BUILDS / "tef_canada_listening_02_r3" / "landscape" / "assets"
    for pset in ("P23", "P26"):
        for letter in ("A", "B", "C", "D"):
            src = tef_assets / f"{pset}-{letter}.png"
            if src.is_file():
                shutil.copy2(src, dec / f"tef_{pset}-{letter}.png")


def clean_display(text: str) -> str:
    """Extended display normalizer covering all spelled-out numbers across full A2/B1/B2/fide/TEF exams."""
    out = normalize_display_text(text)
    extra = [
        (r"\bsechsundvierzig\s+bis\s+fünfundfünfzig\b", "46 bis 55"),
        (r"\bsechsundfünfzig\s+bis\s+sechzig\b", "56 bis 60"),
        (r"\bfünf\s+bis\s+neun\b", "5 bis 9"),
        (r"\bzehn\s+bis\s+siebzehn\b", "10 bis 17"),
        (r"\bachtzehn\s+bis\s+zwanzig\b", "18 bis 20"),
        (r"\bsechzig\s+Sekunden\b", "60 Sekunden"),
        (r"\bzwanzig\s+Sekunden\b", "20 Sekunden"),
        (r"\bfünfzehn\s+Sekunden\b", "15 Sekunden"),
        (r"\bzwölf\s+Sekunden\b", "12 Sekunden"),
        (r"\bquinze\s+secondes\b", "15 secondes"),
        (r"\bvingt\s+secondes\b", "20 secondes"),
    ]
    for pat, rep in extra:
        out = re.sub(pat, rep, out, flags=re.IGNORECASE)
    return out


class SynthAlignPool:
    """Lazy-loaded Qwen3-TTS + WhisperX DE/FR aligner with per-turn disk caching."""

    def __init__(self, cache_dir: Path):
        self.cache_dir = cache_dir
        self.cache_dir.mkdir(parents=True, exist_ok=True)
        self.tts = None
        self.prompts = {}
        self.align_de = None
        self.align_fr = None

    def _ensure_tts(self):
        if self.tts is not None:
            return
        import torch
        from huggingface_hub import snapshot_download
        from qwen_tts import Qwen3TTSModel

        threads = min(12, os.cpu_count() or 8)
        torch.set_num_threads(threads)
        torch.set_num_interop_threads(4)
        print(f"[TTS] Loading {QWEN_MODEL} (cpu, {threads}t)...", flush=True)
        self.tts = Qwen3TTSModel.from_pretrained(
            snapshot_download(QWEN_MODEL, local_files_only=True),
            device_map="cpu", dtype=torch.float32, attn_implementation="sdpa", local_files_only=True,
        )

    def unload_tts(self):
        if self.tts is not None:
            del self.tts
            self.tts = None
            self.prompts = {}

    def _ensure_align(self, locale: str):
        import torch
        import whisperx
        torch.set_num_threads(8)
        if locale == "qc":
            if self.align_fr is None:
                print("[WhisperX] Loading French alignment model...", flush=True)
                self.align_fr = whisperx.load_align_model(language_code="fr", device="cpu", model_name=ALIGN_FR)
            return self.align_fr
        if self.align_de is None:
            print("[WhisperX] Loading German alignment model...", flush=True)
            self.align_de = whisperx.load_align_model(language_code="de", device="cpu", model_name=ALIGN_DE)
        return self.align_de

    def get_wav(self, key: str, tts_text: str, locale: str, reuse_wav: Path | None = None) -> Path:
        out_wav = self.cache_dir / f"{key}.wav"
        if out_wav.is_file():
            return out_wav
        if reuse_wav and Path(reuse_wav).is_file():
            shutil.copy2(reuse_wav, out_wav)
            return out_wav

        self._ensure_tts()
        import torch
        voice_cfg = {
            "at": (VOICE_AT / "female_middle_adult_austrian.wav", (VOICE_AT / "phrase.txt").read_text(encoding="utf-8").strip(), "German", 0.85),
            "ch": (VOICE_CH / "female_middle_aged.wav", (VOICE_CH / "text_female_middle_aged.txt").read_text(encoding="utf-8").strip(), "German", 0.85),
            "ch_fy": (VOICE_CH / "female_young_adult.wav", (VOICE_CH / "text_female_young_adult.txt").read_text(encoding="utf-8").strip(), "German", 0.85),
            "ch_fe": (VOICE_CH / "female_elderly.wav", (VOICE_CH / "text_female_elderly.txt").read_text(encoding="utf-8").strip(), "German", 0.85),
            "ch_mm": (VOICE_CH / "male_middle_aged.wav", (VOICE_CH / "text_male_middle_aged.txt").read_text(encoding="utf-8").strip(), "German", 0.85),
            "qc": (VOICE_QC_WAV, VOICE_QC_TXT, "French", 1.0),
        }
        v_wav, v_txt, lang_name, tempo = voice_cfg[locale]
        if locale not in self.prompts:
            ref_s, ref_sr = sf.read(v_wav, dtype="float32", always_2d=False)
            if ref_s.ndim > 1:
                ref_s = ref_s.mean(axis=1)
            self.prompts[locale] = self.tts.create_voice_clone_prompt(
                ref_audio=(ref_s, ref_sr), ref_text=v_txt, x_vector_only_mode=False
            )

        max_tok = max(140, min(950, math.ceil(len(tts_text) * 6)))
        seed = 20261213 + (abs(hash(key)) % 100000)
        torch.manual_seed(seed)
        print(f"  [TTS] {key} ({locale}): {tts_text[:72]}", flush=True)
        wavs, rate = self.tts.generate_voice_clone(
            text=tts_text, language=lang_name, voice_clone_prompt=self.prompts[locale],
            non_streaming_mode=True, max_new_tokens=max_tok,
            do_sample=True, top_k=50, top_p=1.0, temperature=0.82, repetition_penalty=1.05,
            subtalker_dosample=True, subtalker_top_k=50, subtalker_top_p=1.0, subtalker_temperature=0.82,
        )
        raw_tmp = self.cache_dir / f"{key}_raw.wav"
        sf.write(raw_tmp, np.asarray(wavs[0]), rate, subtype="PCM_16")
        af = "silenceremove=start_periods=1:start_threshold=-42dB:stop_periods=-1:stop_duration=0.35:stop_threshold=-42dB"
        if abs(tempo - 1.0) > 0.01:
            af += f",atempo={tempo}"
        subprocess.check_call([
            "ffmpeg", "-y", "-v", "error", "-i", str(raw_tmp),
            "-af", af, "-ac", "1", "-ar", str(SR), "-c:a", "pcm_s16le", str(out_wav),
        ])
        return out_wav

    def align_host(self, wav_path: Path, tts_text: str, display_text: str, locale: str) -> dict:
        import whisperx
        samples = normalize_rms(load_wav_mono_48k(wav_path))
        dur = len(samples) / SR
        lip_env = compute_lip_env(samples)
        disp = clean_display(display_text)
        am, ame = self._ensure_align(locale)
        is_fr = locale == "qc"

        aligned_tts = None
        try:
            res = whisperx.align(
                [{"start": 0.0, "end": dur, "text": tts_text}],
                am, ame, str(wav_path), "cpu", interpolate_method="nearest",
            )
            segs = res.get("word_segments", [])
            toks = tts_text.split()
            if len(segs) == len(toks):
                aligned_tts = []
                prev_e = 0.0
                for tok, s in zip(toks, segs):
                    st = max(prev_e, min(float(s.get("start", prev_e)), max(0.0, dur - 0.01)))
                    en = max(st + 0.01, min(float(s.get("end", st + 0.1)), dur))
                    aligned_tts.append({"w": tok, "s": round(st, 3), "e": round(en, 3)})
                    prev_e = en
        except Exception as exc:
            print(f"  [warn] align fallback {wav_path.name}: {exc}")

        if aligned_tts:
            words = remap_aligned_to_display(aligned_tts, disp, dur)
            phonemes = build_french_phoneme_timeline(aligned_tts) if is_fr else build_phoneme_timeline([{"words": aligned_tts}])
        else:
            words = proportional_words(disp, dur)
            phonemes = build_french_phoneme_timeline(words) if is_fr else build_phoneme_timeline([{"words": words}])

        return {"samples": samples, "duration": dur, "lip_env": lip_env, "words": words, "phonemes": phonemes}


def write_full_output(exam_id: str, meta: dict, audio_buf: list[float], events: list[dict], cur: float):
    out_dir = ROOT / "build" / f"dec_full_{exam_id}"
    out_dir.mkdir(parents=True, exist_ok=True)
    total_samples = int(round(cur * SR))
    if len(audio_buf) < total_samples:
        audio_buf.extend([0.0] * (total_samples - len(audio_buf)))
    write_wav_stereo_48k(out_dir / "dialogue.wav", audio_buf[:total_samples])
    data = {**meta, "exam": exam_id, "fps": FPS, "duration": round(cur, 3), "events": events}
    (out_dir / "data.json").write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[FULL dec_full_{exam_id}] READY: {cur:.2f}s ({cur/60:.2f} min), {len(events)} events", flush=True)


def append_host(audio_buf, events, cur, ev_id, card, phase, part_label, aligned, eyebrow="", heading="", subtitle=""):
    lead, tail = 0.32, 0.65
    start = round(cur, 3)
    mix_at(audio_buf, aligned["samples"], cur + lead)
    dur = lead + aligned["duration"] + tail
    events.append({
        "id": ev_id, "kind": "speech", "card": card, "phase": phase, "part_label": part_label,
        "prueferin": True, "start": start, "end": round(cur + dur, 3), "speech_offset": lead,
        "duration": round(dur, 3), "eyebrow": eyebrow, "heading": heading, "subtitle": subtitle,
        "words": aligned["words"], "lip_env": aligned["lip_env"], "phonemes": aligned["phonemes"],
    })
    return cur + dur


def append_nonhost_audio(audio_buf, events, cur, ev_id, kind, card, phase, part_label, samples, duration_override=None, post_pad=0.0):
    base_d = duration_override if duration_override is not None else (len(samples) / SR)
    d = base_d + post_pad
    if samples:
        mix_at(audio_buf, samples, cur)
    events.append({
        "id": ev_id, "kind": kind, "card": card, "phase": phase, "part_label": part_label,
        "prueferin": False, "start": round(cur, 3), "end": round(cur + d, 3), "duration": round(d, 3),
    })
    return cur + d


def append_silence(events, cur, ev_id, card, phase, part_label, seconds):
    d = float(seconds)
    events.append({
        "id": ev_id, "kind": "silence", "card": card, "phase": phase, "part_label": part_label,
        "prueferin": False, "start": round(cur, 3), "end": round(cur + d, 3), "duration": round(d, 3),
    })
    return cur + d


# ==============================================================================
# 1. FULL TEF CANADA (0 new TTS — 100% existing female QC French + French WhisperX)
# ==============================================================================
def build_full_tef(pool: SynthAlignPool):
    bdir = BUILDS / "tef_canada_listening_02_r3"
    r2_audio = BUILDS / "tef_canada_listening_02_r2" / "audio"
    tl = json.loads((bdir / "timeline.json").read_text(encoding="utf-8"))
    ep = json.loads((bdir / "episode_plan.json").read_text(encoding="utf-8"))["content"]
    prev_cache = ROOT / "build" / "dec_audio_cache"

    family_headings = {g["family"]: g["heading"] for g in ep["episode"]["groups"]}
    raw_cards = ep["cards"]

    # Build cards dictionary supporting single MC, 4-picture grids (P23/P26), and 2-question pairs
    cards = {}
    def ensure_card(nums: list[int], family: str):
        cid = "q_" + "_".join(str(n) for n in nums)
        if cid in cards:
            return cid
        if len(nums) == 1:
            q = raw_cards[str(nums[0])]
            if q.get("visual_set_id") in ("P23", "P26"):
                vs = q["visual_set_id"]
                cards[cid] = {
                    "type": "picture_grid4",
                    "label": f"Question {q['number']} · {family_headings.get(family, 'Illustrations')}",
                    "question": q["question"],
                    "answer": q["answer"],
                    "explanation": q.get("explanation", ""),
                    "images": {L: f"assets/dec/tef_{vs}-{L}.png" for L in ("A", "B", "C", "D")},
                }
            else:
                cards[cid] = {
                    "type": "mc",
                    "label": f"Question {q['number']} · {family_headings.get(family, '')}",
                    "questions": [q],
                    "explanation": q.get("explanation", ""),
                }
        else:
            qs = [raw_cards[str(n)] for n in nums]
            expl = " · ".join(f"Q{q['number']} ({q['answer']}): {q.get('explanation', '')}" for q in qs)
            cards[cid] = {
                "type": "pair",
                "label": f"Questions {' & '.join(str(n) for n in nums)} · {family_headings.get(family, '')}",
                "questions": qs,
                "explanation": expl,
            }
        return cid

    audio_buf: list[float] = []
    events = []
    cur = 0.0

    # 1. Exact user-requested Title (skipping 'setup' / Entraînement corrigé!)
    title_wav = pool.get_wav("tef_title", "TEF Canada. Compréhension orale. Décembre.", "qc", prev_cache / "tef_title.wav")
    title_al = pool.align_host(title_wav, "TEF Canada. Compréhension orale. Décembre.", "TEF Canada. Compréhension orale. Décembre.", "qc")
    cur = append_host(audio_buf, events, cur, "title", "title", "Introduction", "TEF Canada · Oral",
                      title_al, eyebrow="TEF Canada · Compréhension orale", subtitle="Édition Décembre · 16 questions")

    # Track active recording card so chime + solution_N attach cleanly to the card
    last_card = None
    last_part_label = "TEF Canada · Oral"
    pending_sol_nums = {}

    # Pre-group consecutive solution_* events that belong to the same 2-question recording
    tl_events = tl["events"]
    i = 0
    while i < len(tl_events):
        ev = tl_events[i]
        eid = ev["id"]
        kind = ev["kind"]

        # Skip old title, setup (Entraînement corrigé), outro (CTA has its own tail)
        if eid in ("title", "setup", "outro"):
            i += 1
            continue

        if eid.startswith("instruction_"):
            fam = ev.get("family", "")
            heading = family_headings.get(fam, "Consigne")
            wav_p = Path(ev["audio"]) if ev.get("audio") and Path(ev["audio"]).is_file() else (r2_audio / f"{eid}.wav")
            al = pool.align_host(wav_p, ev["text"], ev["text"], "qc")
            last_part_label = heading
            cur = append_host(audio_buf, events, cur, eid, "instruction", "Consigne", heading,
                              al, eyebrow=f"Consigne · {heading}", heading=heading)
            i += 1
            continue

        if eid == "cta":
            wav_p = Path(ev["audio"]) if ev.get("audio") and Path(ev["audio"]).is_file() else (r2_audio / "cta.wav")
            al = pool.align_host(wav_p, ev["text"], ev["text"], "qc")
            cur = append_host(audio_buf, events, cur, "cta", "cta", "Continuez", "TEF Canada · Oral",
                              al, eyebrow="Votre prochaine étape")
            i += 1
            continue

        if kind == "silence":
            nums = ev.get("numbers", [1])
            fam = ev.get("family", "")
            cid = ensure_card(nums, fam)
            last_card = cid
            last_part_label = f"Question {' & '.join(str(n) for n in nums)}"
            cur = append_silence(events, cur, eid, cid, ev.get("phase", ""), last_part_label, ev["duration"])
            i += 1
            continue

        if kind == "recording":
            nums = ev.get("numbers", [1])
            fam = ev.get("family", "")
            cid = ensure_card(nums, fam)
            last_card = cid
            last_part_label = f"Question {' & '.join(str(n) for n in nums)}"
            wav_p = Path(ev["audio"])
            samples = normalize_rms(load_wav_mono_48k(wav_p))
            cur = append_nonhost_audio(audio_buf, events, cur, eid, "speech", cid, ev.get("phase", "Écoutez"), last_part_label, samples)
            i += 1
            continue

        if kind == "sfx" and eid.startswith("chime_"):
            chime_s = load_wav_mono_48k(Path(ev["audio"]))
            # Collect following solution_* speech clips for this same card so reveal stays lit continuously
            sol_samples = []
            j = i + 1
            while j < len(tl_events) and tl_events[j]["id"].startswith("solution_") and tl_events[j].get("recording_id") == ev.get("recording_id"):
                sol_samples.append(normalize_rms(load_wav_mono_48k(Path(tl_events[j]["audio"]))))
                j += 1
            combined = list(chime_s)
            offset = 0.45
            for ss in sol_samples:
                mix_at(combined, ss, offset)
                offset += len(ss) / SR + 0.35
            dur = max(len(combined) / SR, offset)
            cur = append_nonhost_audio(audio_buf, events, cur, f"rev_{eid}", "reveal", last_card, "Réponse correcte", last_part_label, combined, duration_override=dur)
            i = j
            continue

        i += 1

    write_full_output("tef", {
        "brand": "French Compass", "logo": "assets/dec/logo_fr.png", "flag": "ca",
        "title_short": "TEF Canada · Oral", "book_cover": "assets/dec/cover_tef.png",
        "book_title": "TEF Canada · Compréhension orale", "amazon_label": "Amazon : Lien en description",
        "cta_heading": "Poursuivez votre entraînement.", "host_label": "Animatrice",
        "show_explanation_on_reveal": True, "cards": cards,
    }, audio_buf, events, cur)


# ==============================================================================
# 2. FULL ÖIF A2 / B1 / B2 (Austrian DE female Live2D Prüferin)
# ==============================================================================
def build_full_oeif(exam_id: str, pool: SynthAlignPool):
    cfg = {
        "oeif_a2": {
            "bdir": BUILDS / "oeif_a2_listening_02_r2",
            "title_tts": "Ö I F A zwei Hören.",
            "title_disp": "ÖIF A2 Hören",
            "eyebrow": "ÖIF A2 Prüfungsvorbereitung",
            "subtitle": "Komplette Prüfungssimulation · 4 Teile · 15 Aufgaben",
            "cover": "assets/dec/cover_oeif_a2.jpg",
            "book_title": "ÖIF A2 Hören · Übungsbuch",
        },
        "oeif_b1": {
            "bdir": BUILDS / "oeif_b1_listening_02_r2",
            "title_tts": "Ö I F B eins Hören. Prüfungssimulation.",
            "title_disp": "ÖIF B1 Hören",
            "eyebrow": "ÖIF B1 Prüfungsvorbereitung",
            "subtitle": "Komplette Prüfungssimulation · 4 Teile · 20 Aufgaben",
            "cover": "assets/dec/cover_oeif_b1.jpg",
            "book_title": "ÖIF B1 Hören · Übungsbuch",
        },
        "oeif_b2": {
            "bdir": BUILDS / "oeif_b2_listening_02_r2",
            "title_tts": "Ö I F B zwei Hören.",
            "title_disp": "ÖIF B2 Hören",
            "eyebrow": "ÖIF B2 Prüfungsvorbereitung",
            "subtitle": "Komplette Prüfungssimulation · 3 Teile · 20 Aufgaben",
            "cover": "assets/dec/cover_oeif_b2.jpg",
            "book_title": "ÖIF B2 Hören · Übungsbuch",
        },
    }[exam_id]

    bdir = cfg["bdir"]
    src_audio = bdir / "audio"
    prev_cache = ROOT / "build" / "dec_audio_cache"
    b1_cache = ROOT / "build" / "hoeren_demo" / "audio_cache"

    tl = json.loads((bdir / "timeline.json").read_text(encoding="utf-8"))
    sc = json.loads((bdir / "sample_content.json").read_text(encoding="utf-8"))
    sp = json.loads((bdir / "speech_plan.json").read_text(encoding="utf-8"))
    turns_by_id = {t["id"]: t for t in sp["turns"]}

    cards = json.loads(json.dumps(sc["cards"]))  # deep copy
    # Ensure every card has a clean label
    for cid, c in cards.items():
        if not c.get("label"):
            part = c.get("part", "")
            nums = [q["number"] for q in c.get("questions", []) if q.get("number")]
            if nums:
                c["label"] = (f"Aufgabe {nums[0]}" if len(nums) == 1 else f"Aufgaben {nums[0]}–{nums[-1]}") + (f" · Teil {part}" if part else "")
            else:
                c["label"] = f"Teil {part}" if part else cfg["title_disp"]

    # ÖIF B1: apply Teil 4 Beispiel grey-out
    if exam_id == "oeif_b1":
        p4_sec = next(s for s in sc["episode"]["sections"] if s["part"] == 4)
        p4_ex = p4_sec.get("example", {}).get("answer")
        for cid, c in cards.items():
            if cid.startswith("p4_task_") and p4_ex:
                c["grey_example"] = p4_ex

    # ÖIF B2: split 10-statement p2_interview into Page 1 (46–50) and Page 2 (51–55)
    b2_page2_switch = None
    if exam_id == "oeif_b2" and "p2_interview" in cards:
        qs = cards["p2_interview"]["questions"]
        cards["p2_interview_p1"] = {"type": "statements", "part": 2, "label": "Aufgaben 46–50 · Teil 2 (Seite 1/2)", "questions": qs[:5]}
        cards["p2_interview_p2"] = {"type": "statements", "part": 2, "label": "Aufgaben 51–55 · Teil 2 (Seite 2/2)", "questions": qs[5:]}
        b2_page2_switch = sc["episode"].get("interview_page2_at", "interview_q51")

    # Pre-build reuse map from already-cached female Austrian WAVs
    reuse_map = {
        "cta": b1_cache / "cta_tempo.wav",
    }
    if exam_id == "oeif_a2":
        reuse_map["title"] = prev_cache / "a2_title.wav"
        reuse_map["instruction_1"] = prev_cache / "a2_instr1.wav"
    elif exam_id == "oeif_b1":
        reuse_map["title"] = b1_cache / "title_tempo.wav"
        reuse_map["instruction_1"] = b1_cache / "instruction_1_tempo.wav"
        reuse_map["example_cue_1"] = b1_cache / "example_cue_1_tempo.wav"
        reuse_map["cue_1"] = b1_cache / "cue_1_tempo.wav"
        reuse_map["end_part_1"] = b1_cache / "end_part_1_tempo.wav"
    elif exam_id == "oeif_b2":
        reuse_map["title"] = prev_cache / "b2_title.wav"
        reuse_map["instruction_1"] = prev_cache / "b2_instr1.wav"

    # Synthesize all needed female Austrian narrator WAVs upfront, then unload TTS before WhisperX
    narr_wavs = {}
    skip_ids = {"setup_full", "review_transition"}
    for t in sp["turns"]:
        tid = t["id"]
        if t.get("speaker") != "narrator" or tid in skip_ids:
            continue
        tts_text = cfg["title_tts"] if tid == "title" else (
            "Mehr Hörübungen, Transkripte und Erklärungen finden Sie im Buch. Den Amazon-Link finden Sie in der Beschreibung."
            if tid == "cta" else t["text"]
        )
        narr_wavs[tid] = (pool.get_wav(f"{exam_id}_{tid}", tts_text, "at", reuse_map.get(tid)), tts_text)
    pool.unload_tts()

    audio_buf: list[float] = []
    events = []
    cur = 0.0
    in_b2_page2 = False

    # Walk the original timeline in exact order, skipping setup & summary!
    for ev in tl["events"]:
        eid = ev["id"]
        kind = ev["kind"]
        card = ev.get("card", "")
        part = ev.get("part", 0)
        phase = ev.get("phase", "")
        part_label = f"Teil {part} · {exam_id.split('_')[1].upper()}" if part else cfg["title_disp"]

        # Skip setup (Bereit zum Hören) and summary (Lösungen im Überblick)!
        if card in ("setup", "summary") or eid in skip_ids:
            continue
        # Skip ÖIF A2 redundant short_title_* (instruction_* already introduces Teil 1..4 cleanly)
        if eid.startswith("short_title_"):
            continue

        # B2 interview pagination
        if exam_id == "oeif_b2":
            if eid == b2_page2_switch:
                in_b2_page2 = True
            if card == "p2_interview":
                # During reveal of p2_interview, show page 1 then page 2!
                if kind == "reveal":
                    chime_s = load_wav_mono_48k(src_audio / f"{ev['audio_id']}.wav") if ev.get("audio_id") else None
                    cur = append_nonhost_audio(audio_buf, events, cur, f"{eid}_p1", "reveal", "p2_interview_p1", "Lösungen 46–50", part_label, chime_s, duration_override=3.5)
                    cur = append_nonhost_audio(audio_buf, events, cur, f"{eid}_p2", "reveal", "p2_interview_p2", "Lösungen 51–55", part_label, None, duration_override=3.5)
                    continue
                if kind == "silence" and eid == "part_2_read":
                    # Split 30s reading pause: 15s for page 1 + 15s for page 2
                    cur = append_silence(events, cur, f"{eid}_p1", "p2_interview_p1", "Lesen (Seite 1/2)", part_label, 15.0)
                    cur = append_silence(events, cur, f"{eid}_p2", "p2_interview_p2", "Lesen (Seite 2/2)", part_label, 15.0)
                    continue
                card = "p2_interview_p2" if in_b2_page2 else "p2_interview_p1"

        # Live2D Prüferin host cards: title, instruction_*, checking_instruction, end, cta
        if card == "title":
            wav_p, tts_text = narr_wavs["title"]
            al = pool.align_host(wav_p, tts_text, cfg["title_disp"], "at")
            cur = append_host(audio_buf, events, cur, "title", "title", "Start", cfg["title_disp"],
                              al, eyebrow=cfg["eyebrow"], subtitle=cfg["subtitle"])
            continue

        if card.startswith("instruction_") or card == "checking_instruction":
            wav_p, tts_text = narr_wavs[eid]
            al = pool.align_host(wav_p, tts_text, tts_text, "at")
            heading = f"Hören · Teil {part}" if part else "Überprüfung"
            eyebrow = f"Anleitung · Teil {part}" if part else "Hinweis"
            cur = append_host(audio_buf, events, cur, eid, "instruction", "Anleitung", part_label,
                              al, eyebrow=eyebrow, heading=heading)
            continue

        if card == "end" and kind == "speech":
            wav_p, tts_text = narr_wavs[eid]
            al = pool.align_host(wav_p, tts_text, tts_text, "at")
            cur = append_host(audio_buf, events, cur, eid, "instruction", "Teil beendet", part_label,
                              al, eyebrow=f"Teil {part}" if part else "Abschluss", heading=clean_display(tts_text))
            continue

        if card == "cta":
            wav_p, tts_text = narr_wavs["cta"]
            al = pool.align_host(wav_p, tts_text, tts_text, "at")
            cur = append_host(audio_buf, events, cur, "cta", "cta", "Mehr üben", cfg["title_disp"],
                              al, eyebrow="Dein nächster Schritt")
            continue

        # Non-host exam events (chime, silence, speech cues/recordings, reveal)
        if kind == "silence":
            cur = append_silence(events, cur, eid, card, phase, part_label, ev["duration"])
        elif kind == "chime":
            wav_p = src_audio / f"{ev['audio_id']}.wav"
            samples = load_wav_mono_48k(wav_p) if wav_p.is_file() else []
            cur = append_nonhost_audio(audio_buf, events, cur, eid, "chime", card, phase, part_label, samples)
        elif kind == "reveal":
            wav_p = src_audio / f"{ev['audio_id']}.wav" if ev.get("audio_id") else None
            samples = load_wav_mono_48k(wav_p) if (wav_p and wav_p.is_file()) else None
            cur = append_nonhost_audio(audio_buf, events, cur, eid, "reveal", card, phase, part_label, samples, duration_override=ev["duration"])
        elif kind == "speech":
            aid = ev.get("audio_id", eid)
            if aid in narr_wavs:
                wav_p = narr_wavs[aid][0]
            else:
                wav_p = src_audio / f"{aid}.wav"
            samples = normalize_rms(load_wav_mono_48k(wav_p))
            # Add natural breathing pauses between back-to-back speech events!
            pad = 0.0
            if eid.endswith("_cue") or eid.startswith("cue_") or eid.startswith("example_cue"):
                pad = 0.75
            elif eid.startswith("news_"):
                pad = 0.90
            elif eid.startswith("interview_"):
                pad = 0.50
            elif "_turn" in eid or "_audio_" in eid:
                pad = 0.45
            cur = append_nonhost_audio(audio_buf, events, cur, eid, "speech", card, phase, part_label, samples, post_pad=pad)

    write_full_output(exam_id, {
        "brand": "DeutschKompass", "logo": "assets/logo.png", "flag": "at",
        "title_short": cfg["title_disp"], "book_cover": cfg["cover"],
        "book_title": cfg["book_title"], "amazon_label": "Amazon: Link in der Beschreibung",
        "cta_heading": "Weiter hören. Sicherer antworten.", "host_label": "Prüferin",
        "cards": cards,
    }, audio_buf, events, cur)


# ==============================================================================
# 3. FULL FIDE A2-B1 HÖREN DEZEMBER (Swiss DE female Live2D Prüferin)
# ==============================================================================
def build_full_fide(pool: SynthAlignPool):
    bdir = BUILDS / "fide_a2_b1_listening_02_r3"
    r2_audio = BUILDS / "fide_a2_b1_listening_02_r2" / "audio"
    r3_audio = bdir / "audio"
    prev_cache = ROOT / "build" / "dec_audio_cache"

    tl = json.loads((bdir / "timeline.json").read_text(encoding="utf-8"))
    sc = json.loads((bdir / "sample_content.json").read_text(encoding="utf-8"))
    sp = json.loads((bdir / "speech_plan.json").read_text(encoding="utf-8"))

    # Build normalized cards with local copied images + model answers for B1 oral_response
    cards = {}
    for cid, c in sc["cards"].items():
        if c["type"] == "picture_choice":
            num = c["number"]
            cards[cid] = {
                "type": "picture_choice",
                "label": f"Aufgabe {num} · Niveau {c.get('level', 'A2')}",
                "question": c["question"],
                "image": f"assets/dec/fide_q{num:02d}.jpg",
                "answer": c["answer"],
                "options": c.get("options", ["Bild A", "Bild B", "Bild C"]),
            }
        else:
            num = c["number"]
            ans = c.get("answer") or c.get("model_answer") or c.get("solution") or ""
            if isinstance(ans, list):
                ans = " / ".join(str(x) for x in ans)
            cards[cid] = {
                "type": "oral_response",
                "number": num,
                "label": f"Aufgabe {num} · Niveau {c.get('level', 'B1')}",
                "question": c["question"],
                "model_answer": str(ans),
            }

    reuse_map = {
        "title": prev_cache / "fide_title.wav",
        "a2_instruction": prev_cache / "fide_instr.wav",
        "question_7": prev_cache / "fide_q7.wav",
        "cta": prev_cache / "fide_cta.wav",
    }

    # Recast fide exercise recordings across 4 distinct Swiss voices (none matching the female_middle_aged narrator!):
    #  - recording_7..9   (Immobilienverwaltung Limmat, female employee) -> ch_fy (female_young_adult)
    #  - recording_10..12 (Herr Keller, der Hauswart, male!)             -> ch_mm (male_middle_aged)
    #  - recording_13..15 (Nadia Moser aus dem Verkauf, female)          -> reuse existing female_young_adult
    #  - recording_16..18 (Frau Baumann von der Primarschule, mature f)  -> ch_fe (female_elderly)
    recast_map = {
        "recording_7": "ch_fy", "recording_8": "ch_fy", "recording_9": "ch_fy",
        "recording_10": "ch_mm", "recording_11": "ch_mm", "recording_12": "ch_mm",
        "recording_16": "ch_fe", "recording_17": "ch_fe", "recording_18": "ch_fe",
    }
    rec_wavs = {}
    narr_wavs = {}
    for t in sp["turns"]:
        tid = t["id"]
        if tid in recast_map:
            loc = recast_map[tid]
            rec_wavs[tid] = pool.get_wav(f"fide_recast_{loc}_{tid}", t["text"], loc)
            continue
        if t.get("speaker") != "narrator" or tid == "setup":
            continue
        if tid == "title":
            tts_text = "Fide A zwei B eins Hören Dezember."
        elif tid == "cta":
            tts_text = "Mehr Hörübungen, Transkripte und Modelldialoge finden Sie im fide A zwei B eins Komplettband. Den Amazon-Link finden Sie in der Beschreibung."
        else:
            tts_text = t["text"]
        narr_wavs[tid] = (pool.get_wav(f"fide_{tid}", tts_text, "ch", reuse_map.get(tid)), tts_text)
    pool.unload_tts()

    chime_remove = load_wav_mono_48k(r3_audio / "chime_remove.wav")
    audio_buf: list[float] = []
    events = []
    cur = 0.0

    for ev in tl["events"]:
        eid = ev["id"]
        kind = ev["kind"]
        card = ev.get("card", "")
        phase = ev.get("phase", "")

        # Skip setup (Bereit/Vorbereitung), opening_padding, outro
        if card == "setup" or eid in ("opening_padding", "outro"):
            continue

        if card == "title":
            wav_p, tts_text = narr_wavs["title"]
            al = pool.align_host(wav_p, tts_text, "fide A2-B1 Hören Dezember", "ch")
            cur = append_host(audio_buf, events, cur, "title", "title", "Start", "fide A2-B1 Hören",
                              al, eyebrow="fide Test · Schweiz", subtitle="Hörverstehen A2–B1 · 12 Aufgaben")
            continue

        if card in ("a2_instruction", "b1_instruction", "transition", "end_test") or card.startswith("context_"):
            if eid not in narr_wavs:
                continue
            wav_p, tts_text = narr_wavs[eid]
            al = pool.align_host(wav_p, tts_text, tts_text, "ch")
            if card == "a2_instruction":
                ey, hd, pl = "Anleitung · Niveau A2", "Hören · Niveau A2", "Niveau A2"
            elif card == "b1_instruction":
                ey, hd, pl = "Anleitung · Niveau B1", "Hören · Niveau B1", "Niveau B1"
            elif card == "transition":
                ey, hd, pl = "Nächster Abschnitt", "Weiter zu Niveau B1", "Niveau B1"
            elif card == "end_test":
                ey, hd, pl = "Abschluss", "Hörteil abgeschlossen", "fide A2-B1 Hören"
            else:
                lvl = "A2" if "_a2_" in card else "B1"
                ey, hd, pl = f"Situation · Niveau {lvl}", "Neue Situation", f"Niveau {lvl}"
            cur = append_host(audio_buf, events, cur, eid, "instruction", phase or "Anleitung", pl,
                              al, eyebrow=ey, heading=hd)
            continue

        if card == "cta":
            wav_p, tts_text = narr_wavs["cta"]
            al = pool.align_host(wav_p, tts_text, tts_text, "ch")
            cur = append_host(audio_buf, events, cur, "cta", "cta", "Mehr üben", "fide A2-B1 Hören",
                              al, eyebrow="Dein nächster Schritt")
            continue

        # Solution reveal cards (solution_7..18 -> reveal on item_7..18!)
        if card.startswith("solution_"):
            num = card.split("_")[1]
            item_card = f"item_{num}"
            pl = cards[item_card]["label"] if item_card in cards else "Lösung"
            if kind == "speech" and eid in narr_wavs:
                sol_s = normalize_rms(load_wav_mono_48k(narr_wavs[eid][0]))
                # Capture spoken solution text onto oral_response card if missing
                if item_card in cards and cards[item_card]["type"] == "oral_response" and not cards[item_card]["model_answer"]:
                    cards[item_card]["model_answer"] = clean_display(narr_wavs[eid][1])
                combined = list(chime_remove)
                mix_at(combined, sol_s, 0.35)
                dur = max(len(combined) / SR, len(sol_s) / SR + 0.65)
                cur = append_nonhost_audio(audio_buf, events, cur, eid, "reveal", item_card, "Lösung ansehen", pl, combined, duration_override=dur)
            elif kind == "silence":
                # Keep revealed answer visible during solution_padding
                cur = append_nonhost_audio(audio_buf, events, cur, eid, "reveal", item_card, "Lösung ansehen", pl, None, duration_override=min(1.5, ev["duration"]))
            continue

        # Standard item_7..18 events
        pl = cards[card]["label"] if card in cards else "fide A2-B1 Hören"
        if kind == "silence":
            cur = append_silence(events, cur, eid, card, phase, pl, ev["duration"])
        elif kind == "chime":
            cur = append_nonhost_audio(audio_buf, events, cur, eid, "chime", card, phase, pl, chime_remove)
        elif kind == "speech":
            aid = ev.get("audio_id", eid)
            if aid in rec_wavs:
                wav_p = rec_wavs[aid]
            elif aid in narr_wavs:
                wav_p = narr_wavs[aid][0]
            elif (r3_audio / f"{aid}.wav").is_file():
                wav_p = r3_audio / f"{aid}.wav"
            else:
                wav_p = r2_audio / f"{aid}.wav"
            samples = normalize_rms(load_wav_mono_48k(wav_p))
            # Clear 1.0s pause between 'Jetzt hören' (recording_*) and 'Frage hören' (repeat_question_*),
            # plus 0.5s after initial question before reading/listening!
            pad = 1.05 if eid.startswith("recording_") else (0.50 if eid.startswith("question_") else 0.0)
            cur = append_nonhost_audio(audio_buf, events, cur, eid, "speech", card, phase, pl, samples, post_pad=pad)

    write_full_output("fide", {
        "brand": "DeutschKompass", "logo": "assets/logo.png", "flag": "ch",
        "title_short": "fide A2-B1 Hören", "book_cover": "assets/dec/cover_fide.png",
        "book_title": "fide A2-B1 Komplettband", "amazon_label": "Amazon: Link in der Beschreibung",
        "cta_heading": "Sicher durch den fide-Test.", "host_label": "Prüferin",
        "cards": cards,
    }, audio_buf, events, cur)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--exam", default="all", choices=["all", "tef", "oeif_b2", "oeif_a2", "oeif_b1", "fide"])
    args = parser.parse_args()

    copy_full_assets()
    pool = SynthAlignPool(ROOT / "build" / "dec_full_audio_cache")
    targets = ["tef", "oeif_b2", "oeif_a2", "oeif_b1", "fide"] if args.exam == "all" else [args.exam]
    for ex in targets:
        if ex == "tef":
            build_full_tef(pool)
        elif ex == "fide":
            build_full_fide(pool)
        else:
            build_full_oeif(ex, pool)


if __name__ == "__main__":
    main()
