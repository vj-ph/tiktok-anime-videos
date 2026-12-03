#!/usr/bin/env python3
"""Prepare Qwen3-TTS multi-speaker audio, WhisperX word alignment, ASR checks, and stock SFX mix."""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
import re
import subprocess
import sys
import urllib.request
import wave
from pathlib import Path

import numpy as np
import soundfile as sf
import torch

sys.dont_write_bytecode = True

HERE = Path(__file__).resolve().parent
SAMPLE_RATE = 48_000
QWEN_MODEL = "Qwen/Qwen3-TTS-12Hz-1.7B-Base"
ALIGN_MODEL = "VOXPOPULI_ASR_BASE_10K_DE"
ASR_MODEL = "Systran/faster-whisper-small"


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def atomic_json(path: Path, payload: object) -> None:
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    tmp.replace(path)


def clean_token(word: str) -> str:
    return re.sub(r"^[^\wÄÖÜäöüß]+|[^\wÄÖÜäöüß]+$", "", word).lower()


def trim_and_normalize_speech(raw_wav: Path, target_wav: Path, target_dbfs: float = -18.5) -> None:
    pcm, rate = sf.read(raw_wav, dtype="float32")
    if pcm.ndim > 1:
        pcm = pcm.mean(axis=1)
    # Trim excessive leading/trailing quiet while keeping natural 140ms breath pad
    win = max(1, rate // 100)
    thresh = 10 ** (-44 / 20)
    abs_pcm = np.abs(pcm)
    active_idx = np.flatnonzero(abs_pcm > thresh)
    if len(active_idx) > 0:
        pad = int(0.14 * rate)
        start = max(0, int(active_idx[0]) - pad)
        end = min(len(pcm), int(active_idx[-1]) + pad)
        pcm = pcm[start:end]

    # Active-frame RMS normalization + soft peak ceiling
    frame_len = max(1, rate // 50)
    usable = (len(pcm) // frame_len) * frame_len
    frames = pcm[:usable].reshape(-1, frame_len) if usable > 0 else pcm.reshape(1, -1)
    rms_frames = np.sqrt(np.mean(frames ** 2, axis=1) + 1e-12)
    peak_rms = float(np.max(rms_frames))
    voiced = rms_frames[rms_frames > max(10 ** (-42 / 20), peak_rms * 0.18)]
    cur_rms = float(np.sqrt(np.mean(voiced ** 2))) if len(voiced) else float(np.sqrt(np.mean(pcm ** 2) + 1e-12))
    if cur_rms > 1e-5:
        gain = min(5.5, (10 ** (target_dbfs / 20)) / cur_rms)
        pcm = pcm * gain
    ceiling = 0.88
    peak = float(np.max(np.abs(pcm))) if len(pcm) else 0.0
    if peak > ceiling:
        over = np.maximum(0.0, np.abs(pcm) - ceiling * 0.82)
        comp = ceiling * 0.82 + (ceiling - ceiling * 0.82) * np.tanh(over / (ceiling * 0.18))
        pcm = np.where(np.abs(pcm) > ceiling * 0.82, np.sign(pcm) * comp, pcm)

    tmp = target_wav.with_suffix(".norm.wav")
    sf.write(tmp, np.clip(pcm, -0.97, 0.97), rate, subtype="PCM_16")
    # Clean 75 Hz rumble rolloff + gentle broadcast vocal compressor (ratio 2.5:1) so quiet syllables stay present on phone speakers
    subprocess.run(
        [
            "ffmpeg", "-nostdin", "-y", "-v", "error", "-i", str(tmp),
            "-af", "highpass=f=75,acompressor=threshold=-21dB:ratio=2.5:attack=8:release=110:makeup=2dB,alimiter=limit=0.89:level=disabled",
            "-ar", str(SAMPLE_RATE), "-ac", "1", "-c:a", "pcm_s16le", str(target_wav),
        ],
        check=True,
    )
    tmp.unlink(missing_ok=True)
    # Enforce exact original sample length in case filter added/trimmed 1-2 samples
    comp_pcm, comp_sr = sf.read(target_wav, dtype="int16")
    expected_len = int(round(len(pcm) * SAMPLE_RATE / rate))
    if len(comp_pcm) != expected_len:
        fixed = np.zeros(expected_len, dtype=np.int16)
        copy_n = min(expected_len, len(comp_pcm))
        fixed[:copy_n] = comp_pcm[:copy_n]
        sf.write(target_wav, fixed, SAMPLE_RATE, subtype="PCM_16")


def ensure_stock_assets(manifest_path: Path, cache_dir: Path) -> tuple[dict[str, Path], dict[str, str]]:
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))["assets"]
    cache_dir.mkdir(parents=True, exist_ok=True)
    resolved: dict[str, Path] = {}
    filters: dict[str, str] = {}
    for key, item in manifest.items():
        dest = cache_dir / item["file"]
        if not dest.exists():
            subprocess.run(["curl", "-fsSL", item["download"], "-o", str(dest)], check=True)
        digest = sha256_file(dest)
        if digest != item["sha256"]:
            raise ValueError(f"Stock SFX SHA-256 mismatch for {key}: expected {item['sha256']}, got {digest}")
        resolved[key] = dest
        if item.get("audio_filter"):
            filters[key] = str(item["audio_filter"])
    return resolved, filters


def decode_stereo_float(path: Path, audio_filter: str | None = None) -> np.ndarray:
    filter_tag = hashlib.sha256((audio_filter or "raw").encode("utf-8")).hexdigest()[:8]
    tmp_wav = path.with_suffix(f".{filter_tag}.decode48k.wav")
    if not tmp_wav.exists():
        cmd = ["ffmpeg", "-nostdin", "-y", "-v", "error", "-i", str(path)]
        if audio_filter:
            cmd += ["-af", audio_filter]
        cmd += ["-ar", str(SAMPLE_RATE), "-ac", "2", "-c:a", "pcm_s16le", str(tmp_wav)]
        subprocess.run(cmd, check=True)
    data, rate = sf.read(tmp_wav, dtype="float32", always_2d=True)
    assert rate == SAMPLE_RATE
    return data


def synthesize_and_align(episode_path: Path, build: Path, threads: int = 12) -> None:
    episode = json.loads(episode_path.read_text(encoding="utf-8"))
    fps = int(episode["fps"])
    assert SAMPLE_RATE % fps == 0, "fps must divide 48000"
    samples_per_frame = SAMPLE_RATE // fps

    voice_root = (episode_path.parent / episode["voice_root"]).resolve()
    ref_text_path = voice_root / episode["reference_text_file"]
    if sha256_file(ref_text_path) != episode["reference_text_sha256"]:
        raise ValueError(f"Reference transcript hash mismatch: {ref_text_path}")
    ref_text = ref_text_path.read_text(encoding="utf-8").strip()

    voice_files: dict[str, Path] = {}
    for role, cfg in episode["cast"].items():
        vpath = voice_root / cfg["voice_file"]
        if sha256_file(vpath) != cfg["sha256"]:
            raise ValueError(f"Voice reference hash mismatch for {role}: {vpath}")
        voice_files[role] = vpath

    stock_paths, stock_filters = ensure_stock_assets(HERE / "stock_sfx.json", HERE / "sfx_cache")

    build.mkdir(parents=True, exist_ok=True)
    speech_cache = HERE / "builds" / "_speech_cache"
    speech_cache.mkdir(parents=True, exist_ok=True)
    audio_dir = build / "audio"
    audio_dir.mkdir(parents=True, exist_ok=True)

    # Check which turns need synthesis (also validate any cached WAVs for completeness)
    from faster_whisper import WhisperModel
    from huggingface_hub import snapshot_download

    asr_path = snapshot_download(ASR_MODEL, local_files_only=True)
    whisper = WhisperModel(asr_path, device="cpu", compute_type="int8", cpu_threads=min(8, threads))

    def check_wav_completeness(wav_path: Path, expected_text: str) -> tuple[bool, str]:
        if not wav_path.exists():
            return False, ""
        info = sf.info(wav_path)
        exp_words = len(expected_text.split())
        # Guard against obvious truncation (<0.22s/word) or runaway silence (>1.3s/word + 3s)
        if info.duration < exp_words * 0.20 or info.duration > exp_words * 1.25 + 3.5:
            return False, f"[duration={info.duration:.2f}s]"
        segs, _ = whisper.transcribe(
            str(wav_path),
            language="de",
            beam_size=5,
            vad_filter=False,
            condition_on_previous_text=False,
        )
        rec = " ".join(s.text.strip() for s in segs).strip()
        rec_words = len(rec.split())
        ok = rec_words >= max(2, int(exp_words * 0.72))
        return ok, rec

    pending_turns = []
    turn_cache_paths: dict[str, Path] = {}
    for idx, turn in enumerate(episode["turns"]):
        role = turn["speaker"]
        turn_idx_seed = int(re.match(r"t(\d+)", turn["id"]).group(1)) - 1 if re.match(r"t(\d+)", turn["id"]) else idx
        key_payload = json.dumps(
            {
                "model": QWEN_MODEL,
                "voice_sha256": episode["cast"][role]["sha256"],
                "ref_text_sha256": episode["reference_text_sha256"],
                "text": turn["text"],
                "seed": 20261109 + turn_idx_seed,
            },
            sort_keys=True,
            ensure_ascii=False,
        )
        key = hashlib.sha256(key_payload.encode("utf-8")).hexdigest()[:20]
        raw_cached = speech_cache / f"{turn['id']}-{key}.raw.wav"
        turn_cache_paths[turn["id"]] = raw_cached
        is_ok, rec_preview = check_wav_completeness(raw_cached, turn["text"])
        if not is_ok:
            raw_cached.unlink(missing_ok=True)
            pending_turns.append((idx, turn, raw_cached))
        else:
            print(f"  Reusing verified speech cache for {turn['id']}: {rec_preview}", flush=True)

    if pending_turns:
        from qwen_tts import Qwen3TTSModel

        torch.set_num_threads(threads)
        torch.set_num_interop_threads(min(threads, 4))
        cuda = torch.cuda.is_available()
        print(f"Loading {QWEN_MODEL} ({'cuda' if cuda else f'cpu, {threads} threads, sdpa'}) for {len(pending_turns)} turns...", flush=True)
        tts_model = Qwen3TTSModel.from_pretrained(
            snapshot_download(QWEN_MODEL, local_files_only=True),
            device_map="cuda:0" if cuda else "cpu",
            dtype=torch.bfloat16 if cuda else torch.float32,
            attn_implementation="sdpa",
            local_files_only=True,
        )
        prompts: dict[str, object] = {}
        for idx, turn, raw_cached in pending_turns:
            role = turn["speaker"]
            if role not in prompts:
                ref_samples, ref_sr = sf.read(voice_files[role], dtype="float32", always_2d=False)
                if ref_samples.ndim > 1:
                    ref_samples = ref_samples.mean(axis=1)
                role_ref_text = ref_text
                # Match exact spoken words in gemini_3.8_flash_tts/german reference WAVs
                if voice_files[role].name == "young_female.wav":
                    role_ref_text = ref_text.replace("6:30 Uhr", "halb sechs")
                elif voice_files[role].name in ("middle_male.wav", "elderly_female.wav", "elderly_male.wav"):
                    role_ref_text = ref_text.replace("6:30 Uhr", "halb sieben").replace("7 Uhr", "sieben Uhr")
                prompts[role] = tts_model.create_voice_clone_prompt(
                    ref_audio=(ref_samples, ref_sr),
                    ref_text=role_ref_text,
                    x_vector_only_mode=False,
                )
            max_tokens = max(256, min(1024, math.ceil(len(turn["text"]) * 6)))
            synthesized_ok = False
            for attempt in range(4):
                seed = 20261109 + idx + attempt * 101
                torch.manual_seed(seed)
                print(
                    f"  Synthesizing [{idx + 1}/{len(episode['turns'])}] {turn['id']} ({role}, attempt {attempt + 1}, seed {seed})...",
                    flush=True,
                )
                wavs, rate = tts_model.generate_voice_clone(
                    text=turn["text"],
                    language="German",
                    voice_clone_prompt=prompts[role],
                    non_streaming_mode=True,
                    max_new_tokens=max_tokens,
                    do_sample=True,
                    top_k=50,
                    top_p=1.0,
                    temperature=0.85,
                    repetition_penalty=1.05,
                    subtalker_dosample=True,
                    subtalker_top_k=50,
                    subtalker_top_p=1.0,
                    subtalker_temperature=0.85,
                )
                tmp_raw = raw_cached.with_suffix(".tmp.wav")
                sf.write(tmp_raw, np.asarray(wavs[0]), rate, subtype="PCM_16")
                ok, rec_text = check_wav_completeness(tmp_raw, turn["text"])
                print(f"    -> ASR check ({'OK' if ok else 'RETRY'}): {rec_text}", flush=True)
                if ok:
                    tmp_raw.replace(raw_cached)
                    synthesized_ok = True
                    break
                tmp_raw.unlink(missing_ok=True)
            if not synthesized_ok:
                raise RuntimeError(f"Failed to synthesize complete audio for {turn['id']} after 4 attempts.")
        del tts_model

    # Normalize & assemble frame-exact speech timeline
    intro_frames = math.ceil(float(episode.get("intro_seconds", 0.4)) * fps)
    outro_frames = math.ceil(float(episode.get("outro_seconds", 0.8)) * fps)
    cursor = intro_frames
    dialogue_chunks = [np.zeros(intro_frames * samples_per_frame, dtype=np.int16)]
    turns_out = []

    for turn in episode["turns"]:
        raw_cached = turn_cache_paths[turn["id"]]
        target_wav = audio_dir / f"{turn['id']}.wav"
        trim_and_normalize_speech(raw_cached, target_wav)
        pcm_i16, rate = sf.read(target_wav, dtype="int16")
        assert rate == SAMPLE_RATE and pcm_i16.ndim == 1
        samples = len(pcm_i16)
        speech_frames = (samples + samples_per_frame - 1) // samples_per_frame
        pause_frames = math.ceil(float(turn["pause_after"]) * fps)
        total_turn_samples = (speech_frames + pause_frames) * samples_per_frame
        padded = np.zeros(total_turn_samples, dtype=np.int16)
        padded[:samples] = pcm_i16
        dialogue_chunks.append(padded)

        # Mouth RMS envelope per video frame (lightly smoothed) + smooth gesture envelope (no trembling!)
        float_pcm = pcm_i16.astype(np.float32) / 32768.0
        raw_env = []
        for f_idx in range(speech_frames):
            seg = float_pcm[f_idx * samples_per_frame : (f_idx + 1) * samples_per_frame]
            rms = float(np.sqrt(np.mean(seg ** 2))) if len(seg) else 0.0
            raw_env.append(rms)
        peak_env = max(raw_env) or 1.0
        norm_env = np.array([min(1.0, v / peak_env) for v in raw_env], dtype=np.float32)
        # 3-frame smoothing on mouth so lips articulate cleanly, 11-frame (~0.45s) smoothing on gesture so arms never tremble
        mouth_smooth = np.convolve(norm_env, np.array([0.22, 0.56, 0.22], dtype=np.float32), mode="same") if len(norm_env) >= 3 else norm_env
        gest_kernel = np.hanning(13).astype(np.float32)
        gest_kernel /= np.sum(gest_kernel)
        gest_smooth = np.convolve(norm_env, gest_kernel, mode="same") if len(norm_env) >= 3 else norm_env
        mouth_env = [round(float(min(1.0, v)), 4) for v in mouth_smooth]
        gesture_env = [round(float(min(1.0, v)), 4) for v in gest_smooth]

        turns_out.append(
            {
                **turn,
                "audio": str(target_wav),
                "sha256": sha256_file(target_wav),
                "raw_sha256": sha256_file(raw_cached),
                "start_frame": cursor,
                "end_frame": cursor + speech_frames,
                "start": round(cursor / fps, 6),
                "end": round((cursor + speech_frames) / fps, 6),
                "wav_duration": round(samples / SAMPLE_RATE, 6),
                "mouth_envelope": mouth_env,
                "gesture_envelope": gesture_env,
            }
        )
        cursor += speech_frames + pause_frames

    dialogue_chunks.append(np.zeros(outro_frames * samples_per_frame, dtype=np.int16))
    cursor += outro_frames
    total_frames = cursor
    total_duration = total_frames / fps

    dialogue_pcm = np.concatenate(dialogue_chunks)
    assert len(dialogue_pcm) == total_frames * samples_per_frame
    dialogue_wav = build / "dialogue.wav"
    sf.write(dialogue_wav, dialogue_pcm, SAMPLE_RATE, subtype="PCM_16")

    # Word-level alignment with WhisperX
    import whisperx

    print("Running WhisperX forced alignment (VOXPOPULI_ASR_BASE_10K_DE)...", flush=True)
    torch.set_num_threads(min(8, threads))
    align_model, align_meta = whisperx.load_align_model(
        language_code="de", device="cpu", model_name=ALIGN_MODEL
    )
    vocab_by_id = {v["id"]: v for v in episode["vocabulary"]}

    for turn in turns_out:
        res = whisperx.align(
            [{"start": 0.0, "end": turn["wav_duration"], "text": turn["text"]}],
            align_model,
            align_meta,
            turn["audio"],
            "cpu",
            interpolate_method="nearest",
        )
        expected_tokens = turn["text"].split()
        segments = res["word_segments"]
        if len(segments) != len(expected_tokens):
            raise ValueError(
                f"Alignment token count mismatch in {turn['id']}: expected {len(expected_tokens)}, got {len(segments)}"
            )
        words = []
        prev_end = 0.0
        for tok, seg in zip(expected_tokens, segments):
            st = float(seg.get("start", prev_end))
            en = float(seg.get("end", min(turn["wav_duration"], st + 0.12)))
            st = max(prev_end, min(st, turn["wav_duration"] - 0.01))
            en = max(st + 0.01, min(en, turn["wav_duration"]))
            score = float(seg.get("score", 1.0))
            words.append(
                {
                    "word": tok,
                    "start": round(st, 4),
                    "end": round(en, 4),
                    "score": round(score, 4),
                    "highlight": False,
                }
            )
            prev_end = en

        # Match highlighted vocabulary tokens (single or multiple per turn)
        vocab_ids = list(turn.get("highlight_vocabs", []))
        if turn.get("highlight_vocab") and turn["highlight_vocab"] not in vocab_ids:
            vocab_ids.append(turn["highlight_vocab"])

        vocab_triggers: dict[str, dict[str, object]] = {}
        spoken_clean = [clean_token(w["word"]) for w in words]
        for vocab_id in vocab_ids:
            vocab_entry = vocab_by_id[vocab_id]
            target_clean = [t.lower() for t in vocab_entry["match_tokens"]]
            matched_range = None
            n = len(target_clean)
            for i in range(len(spoken_clean) - n + 1):
                if spoken_clean[i : i + n] == target_clean:
                    matched_range = (i, i + n)
                    break
            if matched_range is None:
                raise ValueError(
                    f"Could not locate highlight_vocab {vocab_id} ({target_clean}) in {turn['id']}: {spoken_clean}"
                )
            for idx_w in range(matched_range[0], matched_range[1]):
                words[idx_w]["highlight"] = True
                words[idx_w]["vocab_id"] = vocab_id
            trig_local = words[matched_range[0]]["start"]
            trig_time = round(turn["start"] + trig_local, 4)
            vocab_triggers[vocab_id] = {
                "id": vocab_id,
                "term": vocab_entry["term"],
                "level": vocab_entry.get("level", "B1+"),
                "meaning_de": vocab_entry["meaning_de"],
                "meaning_en": vocab_entry["meaning_en"],
                "trigger_local": trig_local,
                "trigger_time": trig_time,
            }

        if vocab_triggers:
            ordered_trigs = sorted(vocab_triggers.values(), key=lambda x: float(x["trigger_time"]))
            turn["vocab_events"] = ordered_trigs
            first_trig = ordered_trigs[0]
            turn["vocab_trigger_local"] = first_trig["trigger_local"]
            turn["vocab_trigger_time"] = first_trig["trigger_time"]
            turn["vocab_term"] = first_trig["term"]
            turn["vocab_meaning_de"] = first_trig["meaning_de"]

        # Map spoken tokens (e.g. "neunten November neunzehnhundertneunundachtzig.") to crisp display tokens ("9. Nov. 1989.")
        display_words = [dict(w) for w in words]
        for rep in turn.get("display_replacements", []):
            sp_seq = list(rep["spoken"])
            disp_seq = list(rep["display"])
            m = len(sp_seq)
            replaced = False
            for i in range(len(display_words) - m + 1):
                if [w["word"] for w in display_words[i : i + m]] == sp_seq:
                    seg_start = display_words[i]["start"]
                    seg_end = display_words[i + m - 1]["end"]
                    seg_score = round(min(w["score"] for w in display_words[i : i + m]), 4)
                    seg_hl = any(w.get("highlight") for w in display_words[i : i + m])
                    seg_vid = next((w.get("vocab_id") for w in display_words[i : i + m] if w.get("vocab_id")), None)
                    span = max(0.02, seg_end - seg_start)
                    k_len = len(disp_seq)
                    mapped = []
                    for k_idx, d_tok in enumerate(disp_seq):
                        w_st = round(seg_start + span * (k_idx / k_len), 4)
                        w_en = round(seg_start + span * ((k_idx + 1) / k_len), 4)
                        item = {
                            "word": d_tok,
                            "start": w_st,
                            "end": w_en,
                            "score": seg_score,
                            "highlight": seg_hl,
                        }
                        if seg_vid:
                            item["vocab_id"] = seg_vid
                        mapped.append(item)
                    display_words = display_words[:i] + mapped + display_words[i + m :]
                    replaced = True
                    break
            if not replaced:
                raise ValueError(
                    f"Could not apply display_replacement {sp_seq} -> {disp_seq} in {turn['id']}: {[w['word'] for w in display_words]}"
                )

        turn["spoken_words"] = words
        turn["words"] = display_words
        min_conf = min(w["score"] for w in words)
        print(f"  Aligned {turn['id']}: {len(words)} spoken -> {len(display_words)} display words (min score {min_conf:.3f})", flush=True)
    del align_model

    # Independent unprompted ASR check with faster-whisper
    from faster_whisper import WhisperModel
    from huggingface_hub import snapshot_download

    print("Running independent faster-whisper ASR verification...", flush=True)
    asr_path = snapshot_download(ASR_MODEL, local_files_only=True)
    whisper = WhisperModel(asr_path, device="cpu", compute_type="int8", cpu_threads=min(8, threads))
    asr_checks = []
    for turn in turns_out:
        segs, _ = whisper.transcribe(
            turn["audio"],
            language="de",
            beam_size=5,
            vad_filter=False,
            condition_on_previous_text=False,
        )
        recognized = " ".join(s.text.strip() for s in segs)
        asr_checks.append(
            {
                "id": turn["id"],
                "speaker": turn["speaker"],
                "expected": turn["text"],
                "recognized": recognized,
            }
        )
        print(f"  ASR {turn['id']}: {recognized}", flush=True)
    atomic_json(
        build / "speech_review.json",
        {"model": ASR_MODEL, "turns": asr_checks},
    )

    # Mix dialogue + ducked background score + stock SFX cues into mix.wav
    print("Mixing dialogue, ducked underscore, and stock SFX into mix.wav...", flush=True)
    total_samples = len(dialogue_pcm)
    mix = np.zeros((total_samples, 2), dtype=np.float32)
    voice_f = dialogue_pcm.astype(np.float32) / 32768.0
    mix[:, 0] += voice_f
    mix[:, 1] += voice_f

    # Background music with speech-aware ducking
    music_stereo = decode_stereo_float(stock_paths["music_dramatic"], stock_filters.get("music_dramatic"))
    repeats = (total_samples // len(music_stereo)) + 2
    music_bed = np.tile(music_stereo, (repeats, 1))[:total_samples].copy()

    # Build smooth speech activity envelope for ducking
    base_gain = float(episode.get("music_gain", 0.085))
    duck_env = np.full(total_samples, base_gain * 1.45, dtype=np.float32)
    pad_s = int(0.25 * SAMPLE_RATE)
    for turn in turns_out:
        s0 = max(0, int(turn["start"] * SAMPLE_RATE) - pad_s)
        s1 = min(total_samples, int(turn["end"] * SAMPLE_RATE) + pad_s)
        duck_env[s0:s1] = base_gain * 0.68
    # Smooth envelope with 200ms moving average
    kernel_len = int(0.20 * SAMPLE_RATE)
    kernel = np.ones(kernel_len, dtype=np.float32) / kernel_len
    duck_env = np.convolve(duck_env, kernel, mode="same")
    # Fade music in (0.8s) and out (1.4s)
    fi = min(total_samples, int(0.8 * SAMPLE_RATE))
    fo = min(total_samples, int(1.4 * SAMPLE_RATE))
    duck_env[:fi] *= np.linspace(0.0, 1.0, fi, dtype=np.float32)
    duck_env[-fo:] *= np.linspace(1.0, 0.0, fo, dtype=np.float32)
    mix += music_bed * duck_env[:, None]

    # Place SFX cues
    sfx_events_log = []
    decoded_sfx: dict[str, np.ndarray] = {}
    for turn in turns_out:
        for cue in turn.get("sfx", []):
            asset_key = cue["asset"]
            if asset_key not in decoded_sfx:
                decoded_sfx[asset_key] = decode_stereo_float(stock_paths[asset_key], stock_filters.get(asset_key))
            clip = decoded_sfx[asset_key]
            clip_offset_samples = int(float(cue.get("clip_start", 0.0)) * SAMPLE_RATE)
            if 0 < clip_offset_samples < len(clip):
                clip = clip[clip_offset_samples:]
            if cue.get("on_vocab"):
                target_vid = cue["on_vocab"]
                ev_list = turn.get("vocab_events", [])
                matched_ev = (
                    next((ev for ev in ev_list if ev["id"] == target_vid), None)
                    if isinstance(target_vid, str)
                    else (ev_list[0] if ev_list else None)
                )
                start_sec = float(matched_ev["trigger_time"]) if matched_ev else float(turn.get("vocab_trigger_time", turn["start"]))
            else:
                start_sec = float(turn["start"]) + float(cue.get("offset", 0.0))
            start_sec = max(0.0, start_sec)
            max_dur = float(cue.get("duration", len(clip) / SAMPLE_RATE))
            clip_len = min(len(clip), int(max_dur * SAMPLE_RATE))
            seg = clip[:clip_len].copy() * float(cue.get("gain", 0.2))
            fade_in = min(clip_len // 3, int(0.08 * SAMPLE_RATE))
            fade_out = min(clip_len // 3, int(0.22 * SAMPLE_RATE))
            if fade_in > 1:
                seg[:fade_in] *= np.linspace(0.0, 1.0, fade_in, dtype=np.float32)[:, None]
            if fade_out > 1:
                seg[-fade_out:] *= np.linspace(1.0, 0.0, fade_out, dtype=np.float32)[:, None]
            i0 = int(start_sec * SAMPLE_RATE)
            i1 = min(total_samples, i0 + clip_len)
            if i1 > i0:
                mix[i0:i1] += seg[: i1 - i0]
                sfx_events_log.append(
                    {
                        "turn": turn["id"],
                        "asset": asset_key,
                        "start": round(start_sec, 4),
                        "duration": round((i1 - i0) / SAMPLE_RATE, 4),
                        "gain": cue.get("gain", 0.2),
                    }
                )

    # Two-pass EBU R128 broadcast loudness mastering (-14.0 LUFS, -1.0 dBTP, LRA 7.0) for TikTok / Instagram Reels / Shorts
    pre_master_wav = build / "mix.premaster.wav"
    mix_wav = build / "mix.wav"
    peak_mix = float(np.max(np.abs(mix)))
    if peak_mix > 0.95:
        mix *= 0.95 / peak_mix
    sf.write(pre_master_wav, np.clip(mix, -0.98, 0.98), SAMPLE_RATE, subtype="PCM_16")

    pass1 = subprocess.run(
        [
            "ffmpeg", "-nostdin", "-i", str(pre_master_wav),
            "-af", "loudnorm=I=-14.0:TP=-1.0:LRA=7.0:print_format=json",
            "-f", "null", "-",
        ],
        capture_output=True,
        text=True,
        check=True,
    )
    json_match = re.search(r"\{\s*\"input_i\".*?\}", pass1.stderr, re.S)
    if not json_match:
        raise RuntimeError(f"Failed to parse loudnorm pass-1 stats:\n{pass1.stderr[-600:]}")
    ln_stats = json.loads(json_match.group(0))
    loudnorm_pass2 = (
        f"loudnorm=I=-14.0:TP=-1.0:LRA=7.0:"
        f"measured_I={ln_stats['input_i']}:"
        f"measured_TP={ln_stats['input_tp']}:"
        f"measured_LRA={ln_stats['input_lra']}:"
        f"measured_thresh={ln_stats['input_thresh']}:"
        f"offset={ln_stats['target_offset']}:linear=true,"
        f"alimiter=limit=0.891:level=disabled"
    )
    tmp_master = build / "mix.master.tmp.wav"
    subprocess.run(
        [
            "ffmpeg", "-nostdin", "-y", "-v", "error", "-i", str(pre_master_wav),
            "-af", loudnorm_pass2,
            "-ar", str(SAMPLE_RATE), "-ac", "2", "-c:a", "pcm_s16le", str(tmp_master),
        ],
        check=True,
    )
    pre_master_wav.unlink(missing_ok=True)
    master_pcm, _ = sf.read(tmp_master, dtype="int16", always_2d=True)
    tmp_master.unlink(missing_ok=True)
    if len(master_pcm) != total_samples:
        fixed_master = np.zeros((total_samples, 2), dtype=np.int16)
        n_copy = min(total_samples, len(master_pcm))
        fixed_master[:n_copy] = master_pcm[:n_copy]
        master_pcm = fixed_master
    sf.write(mix_wav, master_pcm, SAMPLE_RATE, subtype="PCM_16")

    if total_duration >= 180.0:
        raise ValueError(f"Episode duration {total_duration:.2f}s exceeds the 180s (3 min) limit!")

    timeline_payload = {
        "id": episode["id"],
        "world": episode.get("world", "berlin_1989"),
        "title": episode["title"],
        "subtitle": episode["subtitle"],
        "cover": episode.get("cover"),
        "language": episode["language"],
        "fps": fps,
        "total_frames": total_frames,
        "duration": round(total_duration, 6),
        "cast": episode["cast"],
        "vocabulary": episode["vocabulary"],
        "vocab_slides": episode.get("vocab_slides", []),
        "cta": episode.get("cta"),
        "book_promo": episode.get("book_promo"),
        "turns": turns_out,
        "sfx_events": sfx_events_log,
        "audio_files": {
            "dialogue_wav": str(dialogue_wav),
            "dialogue_sha256": sha256_file(dialogue_wav),
            "mix_wav": str(mix_wav),
            "mix_sha256": sha256_file(mix_wav),
        },
    }
    atomic_json(build / "timeline.json", timeline_payload)
    print(
        f"Prepared {total_frames} frames ({total_duration:.2f}s) with {len(sfx_events_log)} stock SFX cues -> {build}",
        flush=True,
    )


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--episode",
        type=Path,
        default=HERE / "episodes" / "berlin_1989_mauerfall.json",
    )
    parser.add_argument(
        "--build",
        type=Path,
        default=HERE / "builds" / "berlin_1989_preview_r1",
    )
    parser.add_argument("--threads", type=int, default=12)
    args = parser.parse_args()
    synthesize_and_align(args.episode.resolve(), args.build.resolve(), threads=args.threads)


if __name__ == "__main__":
    main()
