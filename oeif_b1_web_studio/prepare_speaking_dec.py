#!/usr/bin/env python3
"""Prepare FULL December 2026 Live2D Speaking Exam Simulations (3 exams):
  - oeif_b1 (Austrian DE: Prüferin + Lea + Samir; Teil 1 Sich vorstellen, Teil 2 Bildbeschreibung, Teil 3 Gemeinsam planen)
  - fide    (Swiss DE: Prüferin + Samir; official A2 Bild + Telefonat + Gespräch -> explicit B1 choice -> B1 Gespräch)
  - tef     (Quebec FR: Examinatrice/Prüferin + Lea + Samir; Section A Obtenir des informations + Section B Convaincre un ami)

All scenarios are 100% original December 2026 creations inspired by the reference books'
formats and rubrics (zero copied exercises).

Usage:
  /home/ronggong/lang/german/.venvs/qwen-tts-test/bin/python -B -X utf8 \
    oeif_b1_web_studio/prepare_speaking_dec.py --exam=oeif_b1|fide|tef|all
"""

import argparse
import hashlib
import json
import math
import os
import re
import subprocess
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parent
REPO = ROOT.parent
sys.path.insert(0, str(ROOT))

from prepare_december_previews import (
    ALIGN_DE,
    ALIGN_FR,
    FPS,
    QWEN_MODEL,
    SR,
    VOICE_AT,
    VOICE_CH,
    build_french_phoneme_timeline,
    build_phoneme_timeline,
    compute_lip_env,
    load_wav_mono_48k,
    mix_at,
    normalize_rms,
    proportional_words,
    remap_aligned_to_display,
    write_wav_stereo_48k,
)

VOICE_QC_DIR = Path("/home/ronggong/lang/french/french_exam_books/tef_canada/listening/audio/voices/references")
VOICE_QC_JSON = VOICE_QC_DIR.parent / "voices.json"
CACHE_DIR = ROOT / "build" / "dec_spk_tts_cache"
SPEECH_TEMPO = 0.86  # Comfortable A2-B1 / exam-learner speech pace (pitch-preserving FFmpeg atempo)


def load_wav_mono_48k_tempo(path: Path, tempo: float = SPEECH_TEMPO) -> list[float]:
    if abs(tempo - 1.0) < 1e-3:
        return load_wav_mono_48k(path)
    import struct
    cmd = [
        "ffmpeg", "-v", "error", "-i", str(path),
        "-filter:a", f"atempo={tempo:.3f}",
        "-ac", "1", "-ar", str(SR), "-f", "s16le", "pipe:1",
    ]
    raw = subprocess.check_output(cmd)
    count = len(raw) // 2
    return [s / 32768.0 for s in struct.unpack(f"<{count}h", raw)]


def load_voice_specs():
    at_txt = (VOICE_AT / "phrase.txt").read_text(encoding="utf-8").strip()
    qc_meta = {
        v["voice_id"]: v["reference_text"]
        for v in json.loads(VOICE_QC_JSON.read_text(encoding="utf-8"))["voices"]
    }
    return {
        # Austrian German (ÖIF B1)
        "at_prueferin": (VOICE_AT / "female_middle_adult_austrian.wav", at_txt, "German"),
        "at_lea":       (VOICE_AT / "female_young_adult_austrian.wav",  at_txt, "German"),
        "at_samir":     (VOICE_AT / "male_young_adlut_austrian.wav",    at_txt, "German"),
        # Swiss Standard German (fide A2-B1)
        "ch_prueferin": (VOICE_CH / "female_middle_aged.wav", (VOICE_CH / "text_female_middle_aged.txt").read_text(encoding="utf-8").strip(), "German"),
        "ch_samir":     (VOICE_CH / "male_young_adult.wav",   (VOICE_CH / "text_male_young_adult.txt").read_text(encoding="utf-8").strip(),   "German"),
        # Quebec French (TEF Canada)
        "qc_prueferin": (VOICE_QC_DIR / "fr_ca_qc_narrator_f01.wav", qc_meta["fr_ca_qc_narrator_f01"], "French"),
        "qc_lea":       (VOICE_QC_DIR / "fr_ca_qc_service_f01.wav",  qc_meta["fr_ca_qc_service_f01"],  "French"),
        "qc_samir":     (VOICE_QC_DIR / "fr_ca_qc_service_m01.wav",  qc_meta["fr_ca_qc_service_m01"],  "French"),
    }


def synth_gentle_chime(duration=0.65, freqs=(523.25, 659.25, 783.99), gain=0.10):
    n = int(duration * SR)
    out = np.zeros(n, dtype=np.float32)
    t = np.arange(n, dtype=np.float32) / SR
    for idx, f in enumerate(freqs):
        delay = int(idx * 0.06 * SR)
        if delay >= n:
            continue
        ts = t[: n - delay]
        env = np.exp(-ts * 5.8) * np.minimum(1.0, ts / 0.012)
        out[delay:] += (gain / len(freqs)) * env * (
            np.sin(2 * math.pi * f * ts) + 0.22 * np.sin(4 * math.pi * f * ts)
        )
    return out


def tts_clean_german(text: str) -> str:
    """Gentle TTS pronunciation helpers while display text stays crisp (A2/B1/etc.)."""
    s = text
    s = re.sub(r"\bA2\b", "A zwei", s)
    s = re.sub(r"\bB1\b", "B eins", s)
    s = re.sub(r"\bB2\b", "B zwei", s)
    s = re.sub(r"\bÖV\b", "Ö Vau", s)
    return s


def tts_clean_french(text: str) -> str:
    s = text
    s = re.sub(r"\bNCLC 7\b", "N C L C sept", s)
    s = s.replace("514-555-0192", "cinq un quatre, cinq cinq cinq, zéro un neuf deux")
    return s


# ============================================================================
# 1. ÖIF B1 SPRECHEN (DEZEMBER 2026) — ORIGINAL 3-PART PAIR EXAM SIMULATION
# ============================================================================
def build_oeif_b1_script():
    book_cover = "assets/speaking_dec/cover_oeif_b1_complete.jpg"
    photo = "assets/speaking_dec/oeif_b1_bild_dec.jpg"
    t1_points = [
        "Name & Wohnort",
        "Arbeit / Deutschkurs",
        "Sprachen & Winter-Freizeit",
        "Plan für nächstes Jahr",
    ]
    t3_points = [
        "Wann & wie lange?",
        "Wo treffen wir uns?",
        "Welche Themen üben?",
        "Essen & Kontakt",
    ]
    return {
        "exam": "oeif_b1",
        "lang": "de",
        "brand": "Deutsch Kompass",
        "logo": "assets/logo.png",
        "flag": "AT",
        "book_cover": book_cover,
        "book_title": "ÖIF B1 · Sprechen+Schreiben+Hören",
        "book_cta": "Amazon · Link in Beschreibung",
        "title": "ÖIF B1 Sprechen Dezember",
        "subtitle": "Komplette Prüfungssimulation · Teil 1, 2 & 3",
        "accent": "#b91c2e",
        "accent_soft": "#2c6e5c",
        "turns": [
            # --- OPENING ---
            {
                "id": "opening",
                "part": "ÖIF B1 Sprechen · Dezember 2026",
                "mode": "card",
                "bg": "exam_studio",
                "speaker": "prueferin",
                "voice": "at_prueferin",
                "role_label": "Prüferin",
                "card_kind": "title",
                "eyebrow": "ÖIF B1 · DEZEMBER 2026",
                "heading": "ÖIF B1 Sprechen",
                "subheading": "Komplette Prüfungssimulation mit Lea und Samir",
                "chips": ["Teil 1 · Sich vorstellen", "Teil 2 · Bildbeschreibung", "Teil 3 · Gemeinsam planen"],
                "text": "Herzlich willkommen zur ÖIF B1 Sprechen Prüfungssimulation für Dezember. Heute begleiten wir Lea und Samir durch alle drei Teile der mündlichen Prüfung.",
                "pause_after": 0.85,
            },
            # --- TEIL 1: SICH VORSTELLEN ---
            {
                "id": "t1_intro",
                "part": "Teil 1 · Sich vorstellen",
                "mode": "card",
                "bg": "exam_studio",
                "speaker": "prueferin",
                "voice": "at_prueferin",
                "role_label": "Prüferin",
                "card_kind": "stichpunkte",
                "eyebrow": "TEIL 1 · ÜBER SICH SPRECHEN",
                "heading": "Stellen Sie sich bitte kurz vor",
                "bullets": t1_points,
                "hint": "Tipp: Pausieren Sie kurz und sprechen Sie zuerst selbst.",
                "text": "Wir beginnen mit Teil 1. Stellen Sie sich bitte kurz vor. Sie können dabei über Ihren Wohnort, Ihre Arbeit, Ihre Sprachen, Ihre Freizeit und einen Plan für das nächste Jahr sprechen. Lea, möchten Sie anfangen?",
                "pause_after": 4.0,
                "pause_chime": True,
            },
            {
                "id": "t1_lea_1",
                "part": "Teil 1 · Sich vorstellen",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "prueferin",
                "right_char": "lea",
                "speaker": "lea",
                "voice": "at_lea",
                "role_label": "Lea",
                "mini_card": {"title": "Teil 1 · Stichpunkte", "items": t1_points},
                "text": "Ja, sehr gerne! Ich heiße Lea und wohne seit drei Jahren in Graz. Ursprünglich komme ich aus Slowenien, aber ich fühle mich in der Steiermark schon richtig zu Hause.",
                "pause_after": 0.45,
            },
            {
                "id": "t1_lea_2",
                "part": "Teil 1 · Sich vorstellen",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "prueferin",
                "right_char": "lea",
                "speaker": "lea",
                "voice": "at_lea",
                "role_label": "Lea",
                "mini_card": {"title": "Teil 1 · Stichpunkte", "items": t1_points},
                "text": "Derzeit arbeite ich zwanzig Stunden pro Woche als Assistentin in einer Apotheke und besuche dreimal wöchentlich am Abend einen Deutschkurs. Neben Slowenisch und Deutsch spreche ich auch gut Englisch.",
                "pause_after": 0.45,
            },
            {
                "id": "t1_lea_3",
                "part": "Teil 1 · Sich vorstellen",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "prueferin",
                "right_char": "lea",
                "speaker": "lea",
                "voice": "at_lea",
                "role_label": "Lea",
                "mini_card": {"title": "Teil 1 · Stichpunkte", "items": t1_points},
                "text": "Im Winter backe ich am Wochenende gerne Kekse oder gehe mit Freundinnen spazieren. Mein Plan für das nächste Jahr ist, die B1-Prüfung gut zu bestehen und eine Vollzeitstelle zu übernehmen.",
                "pause_after": 0.65,
            },
            {
                "id": "t1_pru_q_lea",
                "part": "Teil 1 · Nachfrage",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "prueferin",
                "right_char": "lea",
                "speaker": "prueferin",
                "voice": "at_prueferin",
                "role_label": "Prüferin",
                "text": "Vielen Dank, Lea. Was gefällt Ihnen besonders an Ihrer Arbeit in der Apotheke?",
                "pause_after": 0.60,
            },
            {
                "id": "t1_lea_a",
                "part": "Teil 1 · Nachfrage",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "prueferin",
                "right_char": "lea",
                "speaker": "lea",
                "voice": "at_lea",
                "role_label": "Lea",
                "text": "Mir gefällt vor allem der direkte Kontakt mit den Kundinnen und Kunden. Außerdem kann ich jeden Tag Deutsch sprechen und lerne viele nützliche Wörter aus dem Bereich Gesundheit.",
                "pause_after": 0.75,
            },
            {
                "id": "t1_pru_to_samir",
                "part": "Teil 1 · Sich vorstellen",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "prueferin",
                "right_char": "samir",
                "speaker": "prueferin",
                "voice": "at_prueferin",
                "role_label": "Prüferin",
                "text": "Sehr schön. Samir, stellen Sie sich bitte auch kurz vor.",
                "pause_after": 0.55,
            },
            {
                "id": "t1_samir_1",
                "part": "Teil 1 · Sich vorstellen",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "prueferin",
                "right_char": "samir",
                "speaker": "samir",
                "voice": "at_samir",
                "role_label": "Samir",
                "mini_card": {"title": "Teil 1 · Stichpunkte", "items": t1_points},
                "text": "Guten Tag! Ich bin Samir, achtundzwanzig Jahre alt, und lebe seit zwei Jahren mit meinem Bruder in Linz. In meiner Heimat habe ich als Elektriker gearbeitet, und jetzt mache ich hier eine Weiterbildung in der Technik.",
                "pause_after": 0.45,
            },
            {
                "id": "t1_samir_2",
                "part": "Teil 1 · Sich vorstellen",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "prueferin",
                "right_char": "samir",
                "speaker": "samir",
                "voice": "at_samir",
                "role_label": "Samir",
                "mini_card": {"title": "Teil 1 · Stichpunkte", "items": t1_points},
                "text": "Auf der Baustelle und im Kurs spreche ich Deutsch, zu Hause Arabisch. In meiner Freizeit spiele ich im Winter einmal pro Woche Fußball in der Halle. Nächstes Jahr möchte ich meinen Führerschein umschreiben lassen und meine Ausbildung abschließen.",
                "pause_after": 0.65,
            },
            {
                "id": "t1_pru_q_samir",
                "part": "Teil 1 · Nachfrage",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "prueferin",
                "right_char": "samir",
                "speaker": "prueferin",
                "voice": "at_prueferin",
                "role_label": "Prüferin",
                "text": "Danke, Samir. Wie üben Sie Deutsch neben Ihrem Kurs?",
                "pause_after": 0.60,
            },
            {
                "id": "t1_samir_a",
                "part": "Teil 1 · Nachfrage",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "prueferin",
                "right_char": "samir",
                "speaker": "samir",
                "voice": "at_samir",
                "role_label": "Samir",
                "text": "Ich höre auf dem Weg zur Arbeit österreichische Podcasts und rede in der Pause viel mit meinen Kollegen. Wenn ich ein Wort nicht kenne, frage ich sofort nach.",
                "pause_after": 0.85,
            },
            # --- TEIL 2: BILDBESCHREIBUNG ---
            {
                "id": "t2_intro",
                "part": "Teil 2 · Bildbeschreibung",
                "mode": "photo",
                "bg": "exam_studio",
                "photo": photo,
                "speaker": "prueferin",
                "voice": "at_prueferin",
                "role_label": "Prüferin",
                "text": "Vielen Dank. Kommen wir nun zu Teil 2. Lea, schauen Sie sich bitte dieses Foto an. Beschreiben Sie, was Sie sehen, und erzählen Sie von Ihren eigenen Erfahrungen.",
                "pause_after": 4.5,
                "pause_chime": True,
                "pause_label": "Pause · Beschreiben Sie zuerst selbst das Bild",
            },
            {
                "id": "t2_lea_desc1",
                "part": "Teil 2 · Bildbeschreibung",
                "mode": "photo",
                "bg": "exam_studio",
                "photo": photo,
                "speaker": "lea",
                "voice": "at_lea",
                "role_label": "Lea",
                "text": "Auf dem Foto sehe ich eine große, gemütliche Stadtbibliothek an einem Winternachmittag. Im Vordergrund sitzt eine junge Frau in einem weinroten Pullover an einem Holztisch und liest konzentriert in einem Buch.",
                "pause_after": 0.45,
            },
            {
                "id": "t2_lea_desc2",
                "part": "Teil 2 · Bildbeschreibung",
                "mode": "photo",
                "bg": "exam_studio",
                "photo": photo,
                "speaker": "lea",
                "voice": "at_lea",
                "role_label": "Lea",
                "text": "Neben ihr liegen ein offener Laptop, ein Notizbuch und eine Brille, und ihre dunkle Winterjacke hängt über dem Stuhl. Rechts im Bild steht ein älterer Herr mit Brille und grauer Strickjacke vor einem hohen Bücherregal und sucht ein Buch aus.",
                "pause_after": 0.45,
            },
            {
                "id": "t2_lea_desc3",
                "part": "Teil 2 · Bildbeschreibung",
                "mode": "photo",
                "bg": "exam_studio",
                "photo": photo,
                "speaker": "lea",
                "voice": "at_lea",
                "role_label": "Lea",
                "text": "Durch die hohen Bogenfenster sieht man Schnee auf den Häusern draußen, während drinnen warme Lampen leuchten. Die Atmosphäre wirkt sehr ruhig, freundlich und einladend zum Lernen.",
                "pause_after": 0.50,
            },
            {
                "id": "t2_lea_exp",
                "part": "Teil 2 · Eigene Erfahrung",
                "mode": "photo",
                "bg": "exam_studio",
                "photo": photo,
                "speaker": "lea",
                "voice": "at_lea",
                "role_label": "Lea",
                "text": "Das Thema passt gut zu mir, weil ich selbst fast jede Woche in die Stadtbibliothek in Graz gehe. Dort ist es viel ruhiger als zu Hause, und ich kann mich perfekt auf meine Deutschprüfung vorbereiten.",
                "pause_after": 0.70,
            },
            {
                "id": "t2_q1",
                "part": "Teil 2 · Nachfragen",
                "mode": "photo",
                "bg": "exam_studio",
                "photo": photo,
                "speaker": "prueferin",
                "voice": "at_prueferin",
                "role_label": "Prüferin",
                "is_question": True,
                "text": "Lesen Sie lieber gedruckte Bücher oder elektronische Texte auf dem Handy oder Tablet?",
                "pause_after": 0.60,
            },
            {
                "id": "t2_a1",
                "part": "Teil 2 · Nachfragen",
                "mode": "photo",
                "bg": "exam_studio",
                "photo": photo,
                "speaker": "lea",
                "voice": "at_lea",
                "role_label": "Lea",
                "text": "Eindeutig gedruckte Bücher! Wenn ich den ganzen Tag am Computer arbeite, tun mir abends die Augen weh. Ein echtes Buch kann ich besser markieren und ohne Ablenkung lesen.",
                "pause_after": 0.65,
            },
            {
                "id": "t2_q2",
                "part": "Teil 2 · Nachfragen",
                "mode": "photo",
                "bg": "exam_studio",
                "photo": photo,
                "speaker": "prueferin",
                "voice": "at_prueferin",
                "role_label": "Prüferin",
                "is_question": True,
                "text": "Warum sind öffentliche Bibliotheken Ihrer Meinung nach heute noch wichtig?",
                "pause_after": 0.60,
            },
            {
                "id": "t2_a2",
                "part": "Teil 2 · Nachfragen",
                "mode": "photo",
                "bg": "exam_studio",
                "photo": photo,
                "speaker": "lea",
                "voice": "at_lea",
                "role_label": "Lea",
                "text": "Sie sind ein offener Ort für alle, egal wie alt man ist oder wie viel Geld man hat. Man muss nicht jedes Buch kaufen, hat kostenloses WLAN und findet gerade im Winter einen warmen Platz zum Lernen.",
                "pause_after": 0.85,
            },
            # --- TEIL 3: GEMEINSAM ETWAS PLANEN ---
            {
                "id": "t3_intro",
                "part": "Teil 3 · Gemeinsam planen",
                "mode": "card",
                "bg": "exam_studio",
                "speaker": "prueferin",
                "voice": "at_prueferin",
                "role_label": "Prüferin",
                "card_kind": "stichpunkte",
                "eyebrow": "TEIL 3 · GEMEINSAM ETWAS PLANEN",
                "heading": "Einen Lern- und Kochnachmittag vor der Prüfung planen",
                "bullets": t3_points,
                "hint": "Tipp: Machen Sie Vorschläge, reagieren Sie höflich und finden Sie einen Kompromiss.",
                "text": "Sehr gut! Kommen wir zum letzten Teil, Teil 3. Sie möchten gemeinsam einen Lern- und Kochnachmittag vor der Deutschprüfung organisieren. Planen Sie bitte zusammen alle Details. Sie können jetzt anfangen.",
                "pause_after": 4.0,
                "pause_chime": True,
            },
            {
                "id": "t3_d01",
                "part": "Teil 3 · Gemeinsam planen",
                "mode": "dialogue",
                "bg": "cafe",
                "left_char": "lea",
                "right_char": "samir",
                "speaker": "lea",
                "voice": "at_lea",
                "role_label": "Lea",
                "mini_card": {"title": "Planung · Stichpunkte", "items": t3_points},
                "text": "Hallo Samir! Super, dass wir vor der Prüfung noch einmal gemeinsam üben. Wann hättest du diese Woche Zeit? Ich schlage Samstagnachmittag ab vierzehn Uhr vor.",
                "pause_after": 0.55,
            },
            {
                "id": "t3_d02",
                "part": "Teil 3 · Gemeinsam planen",
                "mode": "dialogue",
                "bg": "cafe",
                "left_char": "lea",
                "right_char": "samir",
                "speaker": "samir",
                "voice": "at_samir",
                "role_label": "Samir",
                "mini_card": {"title": "Planung · Stichpunkte", "items": t3_points},
                "text": "Samstag klingt gut, aber um vierzehn Uhr habe ich noch Fußballtraining in der Halle. Wie wäre es, wenn wir um fünfzehn Uhr dreißig starten und etwa drei Stunden einplanen?",
                "pause_after": 0.55,
            },
            {
                "id": "t3_d03",
                "part": "Teil 3 · Gemeinsam planen",
                "mode": "dialogue",
                "bg": "cafe",
                "left_char": "lea",
                "right_char": "samir",
                "speaker": "lea",
                "voice": "at_lea",
                "role_label": "Lea",
                "mini_card": {"title": "Planung · Stichpunkte", "items": t3_points},
                "text": "Kein Problem, fünfzehn Uhr dreißig bis achtzehn Uhr dreißig passt mir sehr gut! Wo sollen wir uns treffen? Meine Wohnung hat eine kleine Küche, vielleicht ist es bei dir praktischer?",
                "pause_after": 0.55,
            },
            {
                "id": "t3_d04",
                "part": "Teil 3 · Gemeinsam planen",
                "mode": "dialogue",
                "bg": "cafe",
                "left_char": "lea",
                "right_char": "samir",
                "speaker": "samir",
                "voice": "at_samir",
                "role_label": "Samir",
                "mini_card": {"title": "Planung · Stichpunkte", "items": t3_points},
                "text": "Gerne bei mir! Mein Bruder ist am Samstag bei Freunden, also haben wir viel Ruhe und einen großen Esstisch zum Lernen und Kochen.",
                "pause_after": 0.55,
            },
            {
                "id": "t3_d05",
                "part": "Teil 3 · Gemeinsam planen",
                "mode": "dialogue",
                "bg": "cafe",
                "left_char": "lea",
                "right_char": "samir",
                "speaker": "lea",
                "voice": "at_lea",
                "role_label": "Lea",
                "mini_card": {"title": "Planung · Stichpunkte", "items": t3_points},
                "text": "Perfekt! Und welche Themen wollen wir genau üben? Einerseits finde ich Hörverstehen schwierig, andererseits sollten wir unbedingt auch zwei Bildbeschreibungen mit Stoppuhr trainieren.",
                "pause_after": 0.55,
            },
            {
                "id": "t3_d06",
                "part": "Teil 3 · Gemeinsam planen",
                "mode": "dialogue",
                "bg": "cafe",
                "left_char": "lea",
                "right_char": "samir",
                "speaker": "samir",
                "voice": "at_samir",
                "role_label": "Samir",
                "mini_card": {"title": "Planung · Stichpunkte", "items": t3_points},
                "text": "Gute Idee! Dann machen wir zuerst eine Stunde Sprechen, also Bildbeschreibung und Planungsdialoge, und danach eine kurze Hörübung. Ich drucke zwei Übungstests aus unserem Buch aus.",
                "pause_after": 0.55,
            },
            {
                "id": "t3_d07",
                "part": "Teil 3 · Gemeinsam planen",
                "mode": "dialogue",
                "bg": "cafe",
                "left_char": "lea",
                "right_char": "samir",
                "speaker": "lea",
                "voice": "at_lea",
                "role_label": "Lea",
                "mini_card": {"title": "Planung · Stichpunkte", "items": t3_points},
                "text": "Klasse, dann bringe ich meine Karteikarten mit Redemitteln mit. Und was kochen wir danach? Bei der Kälte wäre eine warme Gemüsesuppe wunderbar!",
                "pause_after": 0.55,
            },
            {
                "id": "t3_d08",
                "part": "Teil 3 · Gemeinsam planen",
                "mode": "dialogue",
                "bg": "cafe",
                "left_char": "lea",
                "right_char": "samir",
                "speaker": "samir",
                "voice": "at_samir",
                "role_label": "Samir",
                "mini_card": {"title": "Planung · Stichpunkte", "items": t3_points},
                "text": "Ja, unbedingt! Ich kaufe frisches Gemüse, Linsen und Gewürze ein. Könntest du vielleicht frisches Brot und etwas Tee oder Obst für den Nachtisch mitbringen?",
                "pause_after": 0.55,
            },
            {
                "id": "t3_d09",
                "part": "Teil 3 · Gemeinsam planen",
                "mode": "dialogue",
                "bg": "cafe",
                "left_char": "lea",
                "right_char": "samir",
                "speaker": "lea",
                "voice": "at_lea",
                "role_label": "Lea",
                "mini_card": {"title": "Planung · Stichpunkte", "items": t3_points},
                "text": "Sehr gerne, ich hole frisches Bauernbrot vom Bäcker und bringe Wintertee und Mandarinen mit. Schickst du mir morgen Abend noch kurz deine genaue Adresse per Nachricht?",
                "pause_after": 0.55,
            },
            {
                "id": "t3_d10",
                "part": "Teil 3 · Gemeinsam planen",
                "mode": "dialogue",
                "bg": "cafe",
                "left_char": "lea",
                "right_char": "samir",
                "speaker": "samir",
                "voice": "at_samir",
                "role_label": "Samir",
                "mini_card": {"title": "Planung · Stichpunkte", "items": t3_points},
                "text": "Klar, mache ich sofort! Also abgemacht: Samstag um fünfzehn Uhr dreißig bei mir, zuerst zwei Stunden lernen und dann kochen. Ich freue mich schon!",
                "pause_after": 0.75,
            },
            # --- CLOSING & CTA ---
            {
                "id": "cta",
                "part": "Übungsbuch · Deutsch Kompass",
                "mode": "cta",
                "bg": "exam_studio",
                "speaker": "prueferin",
                "voice": "at_prueferin",
                "role_label": "Prüferin",
                "heading": "ÖIF B1 Komplettband",
                "subheading": "Sprechen + Schreiben + Hören · Alle Prüfungsteile mit Modellantworten, Redemitteln und Audio",
                "cta_badge": "Auf Amazon erhältlich · Link in der Beschreibung",
                "text": "Herzlichen Dank, Lea und Samir — das war eine hervorragende Prüfungssimulation! Weitere komplette Modelltests, Bildbeschreibungen und Redemittel finden Sie in unserem ÖIF B1 Übungsbuch auf Amazon. Der Link steht in der Beschreibung.",
                "pause_after": 1.2,
            },
        ],
    }


# ============================================================================
# 2. fide A2-B1 SPRECHEN (DEZEMBER 2026) — ORIGINAL OFFICIAL A2->B1 FLOW
# ============================================================================
def build_fide_script():
    book_cover = "assets/dec/cover_fide.png"
    photo = "assets/speaking_dec/fide_a2_bild_dec.jpg"
    tel_points = [
        "Neu nach Winterthur gezogen",
        "Termin Einwohnerkontrolle",
        "Welche Dokumente mitbringen?",
        "Tag & Uhrzeit bestätigen",
    ]
    return {
        "exam": "fide",
        "lang": "de",
        "brand": "Deutsch Kompass",
        "logo": "assets/logo.png",
        "flag": "CH",
        "book_cover": book_cover,
        "book_title": "fide A2-B1 Komplettband",
        "book_cta": "Amazon · Link in Beschreibung",
        "title": "fide A2-B1 Sprechen Dezember",
        "subtitle": "Offizieller Ablauf · A2-Teil & B1-Gespräch",
        "accent": "#d52b1e",
        "accent_soft": "#245c4e",
        "turns": [
            # --- WELCOME ---
            {
                "id": "opening",
                "part": "fide A2-B1 Sprechen · Dezember 2026",
                "mode": "card",
                "bg": "exam_studio",
                "speaker": "prueferin",
                "voice": "ch_prueferin",
                "role_label": "Prüferin",
                "card_kind": "title",
                "eyebrow": "fide SCHWEIZ · DEZEMBER 2026",
                "heading": "fide A2-B1 Sprechen",
                "subheading": "Komplette Prüfungssimulation mit Prüferin und Samir",
                "chips": ["A2 · Bild & Telefonat", "A2 · Persönliches Gespräch", "B1 · Themenwahl & Gespräch"],
                "text": "Grüezi und herzlich willkommen zur fide A2-B1 Sprechen Prüfungssimulation für Dezember. Ich bin Ihre Prüfungsleiterin. Wie heißen Sie bitte?",
                "pause_after": 0.65,
            },
            {
                "id": "welcome_samir",
                "part": "Begrüßung",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "prueferin",
                "right_char": "samir",
                "speaker": "samir",
                "voice": "ch_samir",
                "role_label": "Samir",
                "text": "Grüezi! Ich heiße Samir Haddad und wohne im Kanton Zürich. Ich freue mich auf das Gespräch.",
                "pause_after": 0.70,
            },
            # --- A2 AUFGABE 1: SITUATIONSBESCHREIBUNG ---
            {
                "id": "a2_bild_intro",
                "part": "A2 · Aufgabe 1 · Situationsbeschreibung",
                "mode": "photo",
                "bg": "exam_studio",
                "photo": photo,
                "speaker": "prueferin",
                "voice": "ch_prueferin",
                "role_label": "Prüferin",
                "text": "Gut, Samir. Wir starten auf Niveau A2 mit dem Thema Behörden und Gemeinde. Schauen Sie bitte dieses Bild an. Was sehen Sie hier, und was passiert wohl in dieser Situation?",
                "pause_after": 4.5,
                "pause_chime": True,
                "pause_label": "Pause · Beschreiben Sie zuerst selbst das Bild",
            },
            {
                "id": "a2_bild_s1",
                "part": "A2 · Aufgabe 1 · Situationsbeschreibung",
                "mode": "photo",
                "bg": "exam_studio",
                "photo": photo,
                "speaker": "samir",
                "voice": "ch_samir",
                "role_label": "Samir",
                "text": "Auf dem Bild sehe ich ein helles Büro, wahrscheinlich auf der Gemeindeverwaltung oder der Einwohnerkontrolle. Links hinter dem Holztisch sitzt eine freundliche Mitarbeiterin mit Brille und blauem Pullover.",
                "pause_after": 0.45,
            },
            {
                "id": "a2_bild_s2",
                "part": "A2 · Aufgabe 1 · Situationsbeschreibung",
                "mode": "photo",
                "bg": "exam_studio",
                "photo": photo,
                "speaker": "samir",
                "voice": "ch_samir",
                "role_label": "Samir",
                "text": "Sie schaut einen roten Pass und ein Formular an. Auf dem Tisch stehen ein Computer, ein Telefon und mehrere Ordner. Gegenüber sitzt ein junger Mann in einer grünen Winterjacke und hält Papiere in der Hand.",
                "pause_after": 0.45,
            },
            {
                "id": "a2_bild_s3",
                "part": "A2 · Aufgabe 1 · Situationsbeschreibung",
                "mode": "photo",
                "bg": "exam_studio",
                "photo": photo,
                "speaker": "samir",
                "voice": "ch_samir",
                "role_label": "Samir",
                "text": "Ich glaube, der Mann ist neu in die Gemeinde gezogen und möchte sich anmelden. Beide lächeln, die Stimmung sieht sehr freundlich und hilfsbereit aus.",
                "pause_after": 0.70,
            },
            # --- A2 AUFGABE 2: TELEFONAT ---
            {
                "id": "a2_tel_intro",
                "part": "A2 · Aufgabe 2 · Telefonat",
                "mode": "card",
                "bg": "exam_studio",
                "speaker": "prueferin",
                "voice": "ch_prueferin",
                "role_label": "Prüferin",
                "card_kind": "stichpunkte",
                "eyebrow": "A2 · AUFGABE 2 · ROLLENSPIEL TELEFONAT",
                "heading": "Termin bei der Einwohnerkontrolle",
                "bullets": tel_points,
                "hint": "Pause · Überlegen Sie kurz, wie Sie das Gespräch eröffnen.",
                "text": "Vielen Dank. Jetzt machen wir ein kurzes Telefongespräch. Stellen Sie sich vor, Sie sind gerade nach Winterthur umgezogen und möchten einen Termin bei der Einwohnerkontrolle vereinbaren. Ich spiele die Mitarbeiterin. Das Telefon klingelt — ich nehme ab.",
                "pause_after": 3.5,
                "pause_chime": True,
            },
            {
                "id": "a2_tel_01",
                "part": "A2 · Aufgabe 2 · Telefonat",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "prueferin",
                "right_char": "samir",
                "speaker": "prueferin",
                "voice": "ch_prueferin",
                "role_label": "Einwohnerkontrolle",
                "mini_card": {"title": "Rollenspiel · Telefonat", "items": tel_points},
                "text": "Einwohnerkontrolle Winterthur, guten Tag. Was kann ich für Sie tun?",
                "pause_after": 0.50,
            },
            {
                "id": "a2_tel_02",
                "part": "A2 · Aufgabe 2 · Telefonat",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "prueferin",
                "right_char": "samir",
                "speaker": "samir",
                "voice": "ch_samir",
                "role_label": "Samir",
                "mini_card": {"title": "Rollenspiel · Telefonat", "items": tel_points},
                "text": "Guten Tag, hier spricht Samir Haddad. Ich bin am ersten Dezember nach Winterthur umgezogen und möchte mich gerne anmelden. Kann ich dafür einen Termin bekommen?",
                "pause_after": 0.50,
            },
            {
                "id": "a2_tel_03",
                "part": "A2 · Aufgabe 2 · Telefonat",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "prueferin",
                "right_char": "samir",
                "speaker": "prueferin",
                "voice": "ch_prueferin",
                "role_label": "Einwohnerkontrolle",
                "mini_card": {"title": "Rollenspiel · Telefonat", "items": tel_points},
                "text": "Sehr gerne, Herr Haddad. Geht es Ihnen am Donnerstagmorgen um neun Uhr dreißig?",
                "pause_after": 0.50,
            },
            {
                "id": "a2_tel_04",
                "part": "A2 · Aufgabe 2 · Telefonat",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "prueferin",
                "right_char": "samir",
                "speaker": "samir",
                "voice": "ch_samir",
                "role_label": "Samir",
                "mini_card": {"title": "Rollenspiel · Telefonat", "items": tel_points},
                "text": "Am Donnerstagmorgen muss ich leider arbeiten. Haben Sie vielleicht am Donnerstagnachmittag nach sechzehn Uhr noch etwas frei?",
                "pause_after": 0.50,
            },
            {
                "id": "a2_tel_05",
                "part": "A2 · Aufgabe 2 · Telefonat",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "prueferin",
                "right_char": "samir",
                "speaker": "prueferin",
                "voice": "ch_prueferin",
                "role_label": "Einwohnerkontrolle",
                "mini_card": {"title": "Rollenspiel · Telefonat", "items": tel_points},
                "text": "Ja, am Donnerstag haben wir abends länger geöffnet. Ich kann Ihnen sechzehn Uhr dreißig anbieten.",
                "pause_after": 0.50,
            },
            {
                "id": "a2_tel_06",
                "part": "A2 · Aufgabe 2 · Telefonat",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "prueferin",
                "right_char": "samir",
                "speaker": "samir",
                "voice": "ch_samir",
                "role_label": "Samir",
                "mini_card": {"title": "Rollenspiel · Telefonat", "items": tel_points},
                "text": "Super, Donnerstag um sechzehn Uhr dreißig passt perfekt! Welche Dokumente muss ich mitbringen?",
                "pause_after": 0.50,
            },
            {
                "id": "a2_tel_07",
                "part": "A2 · Aufgabe 2 · Telefonat",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "prueferin",
                "right_char": "samir",
                "speaker": "prueferin",
                "voice": "ch_prueferin",
                "role_label": "Einwohnerkontrolle",
                "mini_card": {"title": "Rollenspiel · Telefonat", "items": tel_points},
                "text": "Bringen Sie bitte Ihren Pass, den Ausländerausweis und eine Kopie vom Mietvertrag mit.",
                "pause_after": 0.50,
            },
            {
                "id": "a2_tel_08",
                "part": "A2 · Aufgabe 2 · Telefonat",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "prueferin",
                "right_char": "samir",
                "speaker": "samir",
                "voice": "ch_samir",
                "role_label": "Samir",
                "mini_card": {"title": "Rollenspiel · Telefonat", "items": tel_points},
                "text": "Alles klar: Pass, Ausländerausweis und Mietvertrag. Vielen Dank für Ihre Hilfe und auf Wiederhören!",
                "pause_after": 0.80,
            },
            # --- A2 AUFGABE 3: PERSÖNLICHES GESPRÄCH ---
            {
                "id": "a2_g_q1",
                "part": "A2 · Aufgabe 3 · Gespräch",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "prueferin",
                "right_char": "samir",
                "speaker": "prueferin",
                "voice": "ch_prueferin",
                "role_label": "Prüferin",
                "is_question": True,
                "text": "Danke, das Rollenspiel ist vorbei. Jetzt spreche ich wieder direkt mit Ihnen. Erledigen Sie Behördengänge in der Schweiz lieber online oder persönlich am Schalter?",
                "pause_after": 0.55,
            },
            {
                "id": "a2_g_a1",
                "part": "A2 · Aufgabe 3 · Gespräch",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "prueferin",
                "right_char": "samir",
                "speaker": "samir",
                "voice": "ch_samir",
                "role_label": "Samir",
                "text": "Einfache Sachen wie eine Adressänderung mache ich gerne online, weil das schnell geht. Aber bei wichtigen Fragen gehe ich lieber an den Schalter, denn dort kann man mir direkt helfen.",
                "pause_after": 0.60,
            },
            {
                "id": "a2_g_q2",
                "part": "A2 · Aufgabe 3 · Gespräch",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "prueferin",
                "right_char": "samir",
                "speaker": "prueferin",
                "voice": "ch_prueferin",
                "role_label": "Prüferin",
                "is_question": True,
                "text": "Wie bereiten Sie sich vor, wenn Sie einen wichtigen Termin auf einer Gemeinde haben?",
                "pause_after": 0.55,
            },
            {
                "id": "a2_g_a2",
                "part": "A2 · Aufgabe 3 · Gespräch",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "prueferin",
                "right_char": "samir",
                "speaker": "samir",
                "voice": "ch_samir",
                "role_label": "Samir",
                "text": "Ich lege alle Dokumente schon am Abend vorher in eine Mappe und schaue auf der Website nach, ob ich Kopien brauche. Außerdem fahre ich immer zehn Minuten früher los, damit ich pünktlich bin.",
                "pause_after": 0.60,
            },
            {
                "id": "a2_g_q3",
                "part": "A2 · Aufgabe 3 · Gespräch",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "prueferin",
                "right_char": "samir",
                "speaker": "prueferin",
                "voice": "ch_prueferin",
                "role_label": "Prüferin",
                "is_question": True,
                "text": "Was finden Sie manchmal schwierig bei Formularen oder Briefen von Ämtern?",
                "pause_after": 0.55,
            },
            {
                "id": "a2_g_a3",
                "part": "A2 · Aufgabe 3 · Gespräch",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "prueferin",
                "right_char": "samir",
                "speaker": "samir",
                "voice": "ch_samir",
                "role_label": "Samir",
                "text": "Manchmal sind die Wörter sehr offiziell und lang. Dann lese ich den Brief zweimal langsam durch, schlage schwierige Wörter nach oder frage eine Kollegin um Rat.",
                "pause_after": 0.85,
            },
            # --- OFFICIAL EXPLICIT B1 ROUTING & TOPIC CHOICE ---
            {
                "id": "b1_route_q",
                "part": "Übergang · Niveauberatung",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "prueferin",
                "right_char": "samir",
                "speaker": "prueferin",
                "voice": "ch_prueferin",
                "role_label": "Prüferin",
                "text": "Vielen Dank, Samir. Sie haben die A2-Aufgaben sehr klar gelöst. Wir empfehlen Ihnen nun, mit dem Niveau B1 weiterzumachen — dann können Sie maximal das Niveau B1 erreichen. Möchten Sie B1 versuchen?",
                "pause_after": 0.55,
            },
            {
                "id": "b1_route_a",
                "part": "Übergang · Niveauberatung",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "prueferin",
                "right_char": "samir",
                "speaker": "samir",
                "voice": "ch_samir",
                "role_label": "Samir",
                "text": "Ja, sehr gerne! Ich möchte das Niveau B1 versuchen.",
                "pause_after": 0.65,
            },
            {
                "id": "b1_choice_card",
                "part": "B1 · Themenwahl",
                "mode": "card",
                "bg": "exam_studio",
                "speaker": "prueferin",
                "voice": "ch_prueferin",
                "role_label": "Prüferin",
                "card_kind": "topic_choice",
                "eyebrow": "B1 · WÄHLEN SIE EIN THEMA",
                "heading": "Über welches Thema möchten Sie sprechen?",
                "choices": [
                    {"tag": "THEMA A · GEWÄHLT", "title": "Weiterbildung und Lernen", "desc": "Kurse, Ablauf in der Schweiz, Online vs. Präsenz", "selected": True},
                    {"tag": "THEMA B", "title": "Verkehr und Mobilität im Alltag", "desc": "ÖV, Zug, Velo und Arbeitsweg in der Schweiz", "selected": False},
                ],
                "text": "Gut. Sie können zwischen zwei Themen wählen: Weiterbildung und Lernen oder Verkehr und Mobilität im Alltag. Welches Thema möchten Sie besprechen?",
                "pause_after": 0.60,
            },
            {
                "id": "b1_choice_samir",
                "part": "B1 · Themenwahl",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "prueferin",
                "right_char": "samir",
                "speaker": "samir",
                "voice": "ch_samir",
                "role_label": "Samir",
                "text": "Ich wähle gerne das Thema Weiterbildung und Lernen, weil das gerade sehr wichtig für meinen Beruf ist.",
                "pause_after": 0.70,
            },
            # --- B1 GESPRÄCH (4 OFFICIAL FUNCTIONS: ERFAHRUNG, ABLAUF, VOR-/NACHTEILE, HYPOTHETISCH) ---
            {
                "id": "b1_q1",
                "part": "B1 · Erfahrung",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "prueferin",
                "right_char": "samir",
                "speaker": "prueferin",
                "voice": "ch_prueferin",
                "role_label": "Prüferin",
                "is_question": True,
                "text": "Erzählen Sie bitte von einem Kurs oder einer Weiterbildung, die Ihnen besonders geholfen hat.",
                "pause_after": 0.55,
            },
            {
                "id": "b1_a1",
                "part": "B1 · Erfahrung",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "prueferin",
                "right_char": "samir",
                "speaker": "samir",
                "voice": "ch_samir",
                "role_label": "Samir",
                "text": "Letzten Winter habe ich neben der Arbeit einen dreimonatigen Sicherheits- und Fachkurs für Elektroinstallationen besucht. Am Anfang war es anstrengend, weil ich nach der Arbeit oft müde war und viele Fachbegriffe neu waren. Aber die Kursleiterin hat alles sehr praktisch erklärt, und seitdem kann ich im Betrieb viel selbstständiger arbeiten.",
                "pause_after": 0.65,
            },
            {
                "id": "b1_q2",
                "part": "B1 · Ablauf",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "prueferin",
                "right_char": "samir",
                "speaker": "prueferin",
                "voice": "ch_prueferin",
                "role_label": "Prüferin",
                "is_question": True,
                "text": "Wie geht man in der Schweiz Schritt für Schritt vor, wenn man eine passende Weiterbildung finden und anmelden möchte?",
                "pause_after": 0.55,
            },
            {
                "id": "b1_a2",
                "part": "B1 · Ablauf",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "prueferin",
                "right_char": "samir",
                "speaker": "samir",
                "voice": "ch_samir",
                "role_label": "Samir",
                "text": "Zuerst überlegt man sich genau, welches Ziel man hat und wie viel Zeit neben dem Job bleibt. Danach vergleicht man Angebote von Berufsschulen oder der Klubschule und klärt mit dem Arbeitgeber ab, ob er sich an den Kosten beteiligt. Zum Schluss meldet man sich schriftlich oder online an und plant feste Lernzeiten in der Woche ein.",
                "pause_after": 0.65,
            },
            {
                "id": "b1_q3",
                "part": "B1 · Vor- und Nachteile",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "prueferin",
                "right_char": "samir",
                "speaker": "prueferin",
                "voice": "ch_prueferin",
                "role_label": "Prüferin",
                "is_question": True,
                "text": "Welche Vor- und Nachteile haben Online-Kurse im Vergleich zu einem Kurs vor Ort im Klassenzimmer?",
                "pause_after": 0.55,
            },
            {
                "id": "b1_a3",
                "part": "B1 · Vor- und Nachteile",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "prueferin",
                "right_char": "samir",
                "speaker": "samir",
                "voice": "ch_samir",
                "role_label": "Samir",
                "text": "Ein großer Vorteil von Online-Kursen ist die Flexibilität: Man spart den Arbeitsweg und kann abends bequem von zu Hause aus lernen. Andererseits lenkt man sich am Bildschirm schneller ab und der persönliche Austausch fehlt. Deshalb finde ich Präsenzkurse besser, wenn man sprechen oder praktisch üben muss.",
                "pause_after": 0.65,
            },
            {
                "id": "b1_q4",
                "part": "B1 · Hypothetische Situation",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "prueferin",
                "right_char": "samir",
                "speaker": "prueferin",
                "voice": "ch_prueferin",
                "role_label": "Prüferin",
                "is_question": True,
                "text": "Stellen Sie sich vor, Sie hätten einen ganzen Monat bezahlten Bildungsurlaub. Was würden Sie in diesem Monat lernen?",
                "pause_after": 0.55,
            },
            {
                "id": "b1_a4",
                "part": "B1 · Hypothetische Situation",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "prueferin",
                "right_char": "samir",
                "speaker": "samir",
                "voice": "ch_samir",
                "role_label": "Samir",
                "text": "Wenn ich einen freien bezahlten Monat hätte, würde ich zuerst zwei Wochen lang einen Intensivkurs für Solartechnik besuchen, weil erneuerbare Energien in der Schweiz stark wachsen. In den anderen zwei Wochen würde ich mein geschriebenes Deutsch verbessern, damit ich später eigene Projekte leiten kann.",
                "pause_after": 0.85,
            },
            # --- CLOSING & CTA ---
            {
                "id": "cta",
                "part": "Komplettband · Deutsch Kompass",
                "mode": "cta",
                "bg": "exam_studio",
                "speaker": "prueferin",
                "voice": "ch_prueferin",
                "role_label": "Prüferin",
                "heading": "fide A2-B1 Komplettband",
                "subheading": "Sprechen + Schreiben + Hören · 473 Übungen mit Modellantworten und Online-Audio",
                "cta_badge": "Auf Amazon erhältlich · Link in der Beschreibung",
                "text": "Herzlichen Dank, Samir, damit ist das Gespräch abgeschlossen! Wenn Sie alle fide A2-B1 Aufgaben für Sprechen, Schreiben und Hören systematisch trainieren möchten, finden Sie unseren Komplettband auf Amazon. Der Link steht in der Beschreibung.",
                "pause_after": 1.2,
            },
        ],
    }


# ============================================================================
# 3. TEF CANADA EXPRESSION ORALE (DÉCEMBRE 2026) — ORIGINAL SECTIONS A & B
# ============================================================================
def build_tef_script():
    book_cover = "assets/speaking_dec/cover_tef_speaking.jpg"
    img_a = "assets/speaking_dec/tef_sec_a_dec.jpg"
    img_b = "assets/speaking_dec/tef_sec_b_dec.jpg"
    sec_a_bullets = [
        "Patinoire extérieure · Cours débutants",
        "Location patins & casque sur place",
        "Semaine & fin de semaine",
        "Tél. : 514-555-0192",
    ]
    sec_b_bullets = [
        "Dimanche 10 h – 14 h · Rosemont",
        "Repas chauds pour le quartier",
        "Aucune expérience requise",
        "Café & collation offerts",
    ]
    return {
        "exam": "tef",
        "lang": "fr",
        "brand": "French Compass",
        "logo": "assets/dec/logo_fr.png",
        "flag": "CA",
        "book_cover": book_cover,
        "book_title": "TEF Canada · Expression orale & écrite",
        "book_cta": "Amazon · Lien en description",
        "title": "TEF Canada. Expression orale. Décembre.",
        "subtitle": "Simulation complète · Sections A et B (NCLC 7+)",
        "accent": "#c8102e",
        "accent_soft": "#1d4e6b",
        "turns": [
            # --- OPENING ---
            {
                "id": "opening",
                "part": "TEF Canada · Expression orale · Décembre 2026",
                "mode": "card",
                "bg": "exam_studio",
                "speaker": "prueferin",
                "voice": "qc_prueferin",
                "role_label": "Examinatrice",
                "card_kind": "title",
                "eyebrow": "TEF CANADA · DÉCEMBRE 2026",
                "heading": "TEF Canada · Expression orale",
                "subheading": "Simulation complète des sections A et B en français québécois",
                "chips": ["Section A · Obtenir des infos", "Section B · Convaincre un ami", "Objectif NCLC 7+"],
                "text": "Bonjour et bienvenue dans cette simulation complète du TEF Canada, expression orale, édition de décembre. Aujourd'hui, Léa et Samir réalisent devant vous la section A et la section B.",
                "pause_after": 0.80,
            },
            # --- SECTION A: OBTENIR DES INFORMATIONS ---
            {
                "id": "sec_a_intro",
                "part": "Section A · Obtenir des informations",
                "mode": "card",
                "bg": "exam_studio",
                "speaker": "prueferin",
                "voice": "qc_prueferin",
                "role_label": "Examinatrice",
                "card_kind": "annonce",
                "eyebrow": "SECTION A · ANNONCE",
                "heading": "Club de patinage · Parc Saint-Laurent",
                "banner": img_a,
                "bullets": sec_a_bullets,
                "hint": "Pause · Préparez 8 à 10 questions précises avant d'écouter le modèle.",
                "text": "Commençons par la section A. Vous avez vu cette annonce pour un club de patinage au parc Saint-Laurent à Montréal. Vous téléphonez pour obtenir tous les renseignements utiles. Samir joue le rôle de l'agent d'accueil. À vous !",
                "pause_after": 4.5,
                "pause_chime": True,
            },
            {
                "id": "a01",
                "part": "Section A · Obtenir des informations",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "lea",
                "right_char": "samir",
                "speaker": "samir",
                "voice": "qc_samir",
                "role_label": "Agent d'accueil",
                "mini_card": {"title": "Section A · Patinage", "items": sec_a_bullets[:3]},
                "text": "Club de patinage du parc Saint-Laurent, bonjour ! Comment puis-je vous aider ?",
                "pause_after": 0.45,
            },
            {
                "id": "a02",
                "part": "Section A · Obtenir des informations",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "lea",
                "right_char": "samir",
                "speaker": "lea",
                "voice": "qc_lea",
                "role_label": "Léa (Candidate)",
                "mini_card": {"title": "Section A · Patinage", "items": sec_a_bullets[:3]},
                "text": "Bonjour ! Je vous appelle au sujet de votre annonce pour les cours de patinage pour adultes débutants. Est-ce que vous proposez des séances en soirée pendant la semaine ?",
                "pause_after": 0.45,
            },
            {
                "id": "a03",
                "part": "Section A · Obtenir des informations",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "lea",
                "right_char": "samir",
                "speaker": "samir",
                "voice": "qc_samir",
                "role_label": "Agent d'accueil",
                "mini_card": {"title": "Section A · Patinage", "items": sec_a_bullets[:3]},
                "text": "Oui, tout à fait ! Nous avons un groupe débutant les mardis et jeudis de dix-huit heures trente à vingt heures, ainsi que le samedi matin à dix heures.",
                "pause_after": 0.45,
            },
            {
                "id": "a04",
                "part": "Section A · Obtenir des informations",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "lea",
                "right_char": "samir",
                "speaker": "lea",
                "voice": "qc_lea",
                "role_label": "Léa (Candidate)",
                "mini_card": {"title": "Section A · Patinage", "items": sec_a_bullets[:3]},
                "text": "Le mardi soir me conviendrait vraiment bien ! Combien coûte la session, et est-ce que la location des patins est comprise dans le tarif ?",
                "pause_after": 0.45,
            },
            {
                "id": "a05",
                "part": "Section A · Obtenir des informations",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "lea",
                "right_char": "samir",
                "speaker": "samir",
                "voice": "qc_samir",
                "role_label": "Agent d'accueil",
                "mini_card": {"title": "Section A · Patinage", "items": sec_a_bullets[:3]},
                "text": "La session de huit semaines coûte quatre-vingt-cinq dollars. Si vous n'avez pas vos propres patins, la location revient à huit dollars par séance, ou quarante dollars pour toute la session.",
                "pause_after": 0.45,
            },
            {
                "id": "a06",
                "part": "Section A · Obtenir des informations",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "lea",
                "right_char": "samir",
                "speaker": "lea",
                "voice": "qc_lea",
                "role_label": "Léa (Candidate)",
                "mini_card": {"title": "Section A · Patinage", "items": sec_a_bullets[:3]},
                "text": "Quarante dollars pour toute la session, c'est avantageux. Et pour la sécurité, faut-il apporter son propre casque ou est-il prêté gratuitement ?",
                "pause_after": 0.45,
            },
            {
                "id": "a07",
                "part": "Section A · Obtenir des informations",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "lea",
                "right_char": "samir",
                "speaker": "samir",
                "voice": "qc_samir",
                "role_label": "Agent d'accueil",
                "mini_card": {"title": "Section A · Patinage", "items": sec_a_bullets[:3]},
                "text": "Le casque est prêté gratuitement au chalet, et nous avons aussi des casiers chauffés pour ranger vos bottes. Pensez simplement à porter des gants chauds.",
                "pause_after": 0.45,
            },
            {
                "id": "a08",
                "part": "Section A · Obtenir des informations",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "lea",
                "right_char": "samir",
                "speaker": "lea",
                "voice": "qc_lea",
                "role_label": "Léa (Candidate)",
                "mini_card": {"title": "Section A · Patinage", "items": sec_a_bullets[:3]},
                "text": "Je n'ai jamais patiné de ma vie — combien de personnes y a-t-il par groupe ? J'aimerais savoir si l'instructeur a le temps d'aider chacun.",
                "pause_after": 0.45,
            },
            {
                "id": "a09",
                "part": "Section A · Obtenir des informations",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "lea",
                "right_char": "samir",
                "speaker": "samir",
                "voice": "qc_samir",
                "role_label": "Agent d'accueil",
                "mini_card": {"title": "Section A · Patinage", "items": sec_a_bullets[:3]},
                "text": "Ne vous inquiétez pas ! Les groupes débutants comptent au maximum dix participants avec deux moniteurs. On apprend d'abord l'équilibre et comment freiner en douceur.",
                "pause_after": 0.45,
            },
            {
                "id": "a10",
                "part": "Section A · Obtenir des informations",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "lea",
                "right_char": "samir",
                "speaker": "lea",
                "voice": "qc_lea",
                "role_label": "Léa (Candidate)",
                "mini_card": {"title": "Section A · Patinage", "items": sec_a_bullets[:3]},
                "text": "C'est rassurant ! Et comme la patinoire est extérieure, que se passe-t-il en cas de verglas ou de grand froid ?",
                "pause_after": 0.45,
            },
            {
                "id": "a11",
                "part": "Section A · Obtenir des informations",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "lea",
                "right_char": "samir",
                "speaker": "samir",
                "voice": "qc_samir",
                "role_label": "Agent d'accueil",
                "mini_card": {"title": "Section A · Patinage", "items": sec_a_bullets[:3]},
                "text": "S'il fait moins de moins vingt degrés ou s'il y a de la pluie verglaçante, nous envoyons un courriel deux heures avant et la séance est reportée gratuitement à la fin de la session.",
                "pause_after": 0.45,
            },
            {
                "id": "a12",
                "part": "Section A · Obtenir des informations",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "lea",
                "right_char": "samir",
                "speaker": "lea",
                "voice": "qc_lea",
                "role_label": "Léa (Candidate)",
                "mini_card": {"title": "Section A · Patinage", "items": sec_a_bullets[:3]},
                "text": "Parfait. Est-ce que le parc est facilement accessible en métro, et peut-on faire une séance d'essai avant de s'inscrire ?",
                "pause_after": 0.45,
            },
            {
                "id": "a13",
                "part": "Section A · Obtenir des informations",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "lea",
                "right_char": "samir",
                "speaker": "samir",
                "voice": "qc_samir",
                "role_label": "Agent d'accueil",
                "mini_card": {"title": "Section A · Patinage", "items": sec_a_bullets[:3]},
                "text": "Oui, nous sommes à cinq minutes à pied de la station Saint-Laurent. Vous pouvez réserver une séance d'essai gratuite en ligne avant vendredi, il suffit d'indiquer votre pointure.",
                "pause_after": 0.45,
            },
            {
                "id": "a14",
                "part": "Section A · Obtenir des informations",
                "mode": "dialogue",
                "bg": "exam_studio",
                "left_char": "lea",
                "right_char": "samir",
                "speaker": "lea",
                "voice": "qc_lea",
                "role_label": "Léa (Candidate)",
                "mini_card": {"title": "Section A · Patinage", "items": sec_a_bullets[:3]},
                "text": "Magnifique, je vais réserver mon essai pour mardi prochain sur votre site dès ce soir. Merci beaucoup pour toutes ces précisions et bonne journée !",
                "pause_after": 0.85,
            },
            # --- SECTION B: CONVAINCRE UN AMI ---
            {
                "id": "sec_b_intro",
                "part": "Section B · Convaincre un ami",
                "mode": "card",
                "bg": "exam_studio",
                "speaker": "prueferin",
                "voice": "qc_prueferin",
                "role_label": "Examinatrice",
                "card_kind": "annonce",
                "eyebrow": "SECTION B · ANNONCE",
                "heading": "Cuisine collective bénévole · Rosemont",
                "banner": img_b,
                "bullets": sec_b_bullets,
                "hint": "Pause · Préparez vos arguments et réponses aux objections de votre ami.",
                "text": "Très bien ! Passons maintenant à la section B. Vous avez découvert cette initiative bénévole de cuisine collective dans le quartier Rosemont. Présentez cette activité à votre ami Samir et essayez de le convaincre d'y participer avec vous dimanche.",
                "pause_after": 4.5,
                "pause_chime": True,
            },
            {
                "id": "b01",
                "part": "Section B · Convaincre un ami",
                "mode": "dialogue",
                "bg": "cafe",
                "left_char": "lea",
                "right_char": "samir",
                "speaker": "lea",
                "voice": "qc_lea",
                "role_label": "Léa (Candidate)",
                "mini_card": {"title": "Section B · Cuisine collective", "items": sec_b_bullets[:3]},
                "text": "Salut Samir ! Dis-moi, j'ai vu une super affiche dans le quartier : dimanche de dix heures à quatorze heures, il y a une cuisine collective bénévole à Rosemont pour préparer des repas chauds pour les familles en hiver. Tu viens avec moi ?",
                "pause_after": 0.50,
            },
            {
                "id": "b02",
                "part": "Section B · Convaincre un ami",
                "mode": "dialogue",
                "bg": "cafe",
                "left_char": "lea",
                "right_char": "samir",
                "speaker": "samir",
                "voice": "qc_samir",
                "role_label": "Samir (Ami)",
                "mini_card": {"title": "Section B · Cuisine collective", "items": sec_b_bullets[:3]},
                "text": "C'est une belle cause, Léa, mais honnêtement je suis nul en cuisine ! Je vais surtout gêner les autres plutôt que les aider.",
                "pause_after": 0.50,
            },
            {
                "id": "b03",
                "part": "Section B · Convaincre un ami",
                "mode": "dialogue",
                "bg": "cafe",
                "left_char": "lea",
                "right_char": "samir",
                "speaker": "lea",
                "voice": "qc_lea",
                "role_label": "Léa (Candidate)",
                "mini_card": {"title": "Section B · Cuisine collective", "items": sec_b_bullets[:3]},
                "text": "Justement, l'annonce précise qu'aucune expérience n'est nécessaire ! Il y a un chef qui coordonne tout, et on a surtout besoin de gens pour couper des légumes, emballer les portions et discuter. En plus, tu vas apprendre deux ou trois recettes d'hiver super simples.",
                "pause_after": 0.50,
            },
            {
                "id": "b04",
                "part": "Section B · Convaincre un ami",
                "mode": "dialogue",
                "bg": "cafe",
                "left_char": "lea",
                "right_char": "samir",
                "speaker": "samir",
                "voice": "qc_samir",
                "role_label": "Samir (Ami)",
                "mini_card": {"title": "Section B · Cuisine collective", "items": sec_b_bullets[:3]},
                "text": "Peut-être, mais j'ai eu une semaine très chargée au bureau. Le dimanche matin, j'aime vraiment faire la grasse matinée et me reposer chez moi.",
                "pause_after": 0.50,
            },
            {
                "id": "b05",
                "part": "Section B · Convaincre un ami",
                "mode": "dialogue",
                "bg": "cafe",
                "left_char": "lea",
                "right_char": "samir",
                "speaker": "lea",
                "voice": "qc_lea",
                "role_label": "Léa (Candidate)",
                "mini_card": {"title": "Section B · Cuisine collective", "items": sec_b_bullets[:3]},
                "text": "Je comprends totalement que tu aies besoin de souffler ! Mais contrairement au bureau, là tu bouges, tu ris et tu ne regardes aucun écran. Et si dix heures c'est un peu tôt pour toi, on peut demander à arriver à dix heures trente et repartir vers treize heures.",
                "pause_after": 0.50,
            },
            {
                "id": "b06",
                "part": "Section B · Convaincre un ami",
                "mode": "dialogue",
                "bg": "cafe",
                "left_char": "lea",
                "right_char": "samir",
                "speaker": "samir",
                "voice": "qc_samir",
                "role_label": "Samir (Ami)",
                "mini_card": {"title": "Section B · Cuisine collective", "items": sec_b_bullets[:3]},
                "text": "Deux heures et demie, c'est déjà plus raisonnable… Mais ils annoncent de la neige dimanche, et traverser la ville jusqu'à Rosemont dans le froid, ça ne me motive pas vraiment.",
                "pause_after": 0.50,
            },
            {
                "id": "b07",
                "part": "Section B · Convaincre un ami",
                "mode": "dialogue",
                "bg": "cafe",
                "left_char": "lea",
                "right_char": "samir",
                "speaker": "lea",
                "voice": "qc_lea",
                "role_label": "Léa (Candidate)",
                "mini_card": {"title": "Section B · Cuisine collective", "items": sec_b_bullets[:3]},
                "text": "Bonne nouvelle : le centre communautaire est à deux minutes à pied du métro Rosemont, donc on reste au chaud presque tout le trajet ! Et à l'intérieur, le café et une collation sont offerts autour des grandes marmites qui chauffent.",
                "pause_after": 0.50,
            },
            {
                "id": "b08",
                "part": "Section B · Convaincre un ami",
                "mode": "dialogue",
                "bg": "cafe",
                "left_char": "lea",
                "right_char": "samir",
                "speaker": "samir",
                "voice": "qc_samir",
                "role_label": "Samir (Ami)",
                "mini_card": {"title": "Section B · Cuisine collective", "items": sec_b_bullets[:3]},
                "text": "Hmm, vu comme ça… Mais est-ce qu'on ne va pas se sentir un peu gênés si tous les autres bénévoles se connaissent déjà ?",
                "pause_after": 0.50,
            },
            {
                "id": "b09",
                "part": "Section B · Convaincre un ami",
                "mode": "dialogue",
                "bg": "cafe",
                "left_char": "lea",
                "right_char": "samir",
                "speaker": "lea",
                "voice": "qc_lea",
                "role_label": "Léa (Candidate)",
                "mini_card": {"title": "Section B · Cuisine collective", "items": sec_b_bullets[:3]},
                "text": "Pas du tout, on sera en équipe tous les deux, et c'est justement une occasion idéale de rencontrer des voisins sympas dans le quartier ! Tu te rappelles, tu me disais le mois dernier que tu voulais élargir ton cercle à Montréal.",
                "pause_after": 0.50,
            },
            {
                "id": "b10",
                "part": "Section B · Convaincre un ami",
                "mode": "dialogue",
                "bg": "cafe",
                "left_char": "lea",
                "right_char": "samir",
                "speaker": "samir",
                "voice": "qc_samir",
                "role_label": "Samir (Ami)",
                "mini_card": {"title": "Section B · Cuisine collective", "items": sec_b_bullets[:3]},
                "text": "C'est vrai, tu marques un point ! Et puis ça me ferait du bien de faire quelque chose d'utile avant les Fêtes.",
                "pause_after": 0.50,
            },
            {
                "id": "b11",
                "part": "Section B · Convaincre un ami",
                "mode": "dialogue",
                "bg": "cafe",
                "left_char": "lea",
                "right_char": "samir",
                "speaker": "lea",
                "voice": "qc_lea",
                "role_label": "Léa (Candidate)",
                "mini_card": {"title": "Section B · Cuisine collective", "items": sec_b_bullets[:3]},
                "text": "Génial ! Je nous inscris tous les deux pour le créneau de dix heures trente à treize heures, et après la cuisine collective, je t'offre un bon chocolat chaud au café du coin. Marché conclu ?",
                "pause_after": 0.50,
            },
            {
                "id": "b12",
                "part": "Section B · Convaincre un ami",
                "mode": "dialogue",
                "bg": "cafe",
                "left_char": "lea",
                "right_char": "samir",
                "speaker": "samir",
                "voice": "qc_samir",
                "role_label": "Samir (Ami)",
                "mini_card": {"title": "Section B · Cuisine collective", "items": sec_b_bullets[:3]},
                "text": "Avec un chocolat chaud en prime, impossible de refuser ! Marché conclu, on se retrouve au métro à dix heures quinze dimanche.",
                "pause_after": 0.85,
            },
            # --- CLOSING & CTA ---
            {
                "id": "cta",
                "part": "Livre complet · French Compass",
                "mode": "cta",
                "bg": "exam_studio",
                "speaker": "prueferin",
                "voice": "qc_prueferin",
                "role_label": "Examinatrice",
                "heading": "TEF Canada · Expression orale et écrite",
                "subheading": "Dialogues modèles complets, exercices guidés Section A & B et stratégie NCLC 7+",
                "cta_badge": "Disponible sur Amazon · Lien dans la description",
                "text": "Bravo Léa et Samir ! Pour réussir le TEF Canada et viser le NCLC 7 et plus, retrouvez des dizaines d'exercices guidés et de dialogues modèles complets dans notre livre TEF Canada, expression orale et écrite, disponible sur Amazon. Le lien est dans la description.",
                "pause_after": 1.2,
            },
        ],
    }


def synthesize_missing(all_jobs, voice_specs):
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    todo = []
    for key, text, voice_key in all_jobs:
        wav_path = CACHE_DIR / f"{key}.wav"
        if not wav_path.is_file() or wav_path.stat().st_size < 4000:
            todo.append((key, text, voice_key, wav_path))
    if not todo:
        print("All TTS segments cached!", flush=True)
        return

    print(f"Loading Qwen3-TTS ({QWEN_MODEL}) for {len(todo)} speaking turns...", flush=True)
    import torch
    from qwen_tts import Qwen3TTSModel

    model = Qwen3TTSModel.from_pretrained(QWEN_MODEL, device_map="cpu", dtype=torch.float32)
    prompts = {}
    for idx, (key, text, voice_key, wav_path) in enumerate(todo, 1):
        ref_wav, ref_txt, lang = voice_specs[voice_key]
        if voice_key not in prompts:
            prompts[voice_key] = model.create_voice_clone_prompt(
                ref_audio=str(ref_wav), ref_text=ref_txt, x_vector_only_mode=False
            )
        wavs, sr_out = model.generate_voice_clone(
            text=text, language=lang, voice_clone_prompt=prompts[voice_key]
        )
        sf.write(str(wav_path), wavs[0], sr_out)
        dur = len(wavs[0]) / sr_out
        print(f"  [{idx}/{len(todo)}] {voice_key}: {dur:.2f}s | {text[:58]}", flush=True)
    del model


def align_turns(exam_cfg, turn_samples):
    import torch
    import torchaudio
    import whisperx

    lang = exam_cfg["lang"]
    align_name = ALIGN_FR if lang == "fr" else ALIGN_DE
    print(f"[{exam_cfg['exam']}] Loading WhisperX aligner {align_name}...", flush=True)
    align_model, metadata = whisperx.load_align_model(language_code=lang, device="cpu", model_name=align_name)

    aligned_map = {}
    for turn in exam_cfg["turns"]:
        tid = turn["id"]
        s48 = turn_samples[tid]
        dur = len(s48) / SR
        display_text = turn["text"]
        t_tensor = torch.from_numpy(np.asarray(s48, dtype=np.float32)).unsqueeze(0)
        s16 = torchaudio.functional.resample(t_tensor, SR, 16000).squeeze(0).numpy()
        raw_words = []
        try:
            res = whisperx.align(
                [{"text": display_text, "start": 0.0, "end": dur}],
                align_model, metadata, s16, "cpu", return_char_alignments=False,
            )
            for seg in res.get("segments", []):
                for w in seg.get("words", []):
                    if w.get("word") and "start" in w and "end" in w:
                        raw_words.append({
                            "w": w["word"],
                            "s": round(float(w["start"]), 3),
                            "e": round(float(w["end"]), 3),
                        })
        except Exception as exc:
            print(f"  WARN align {tid}: {exc}", flush=True)
        words = remap_aligned_to_display(raw_words, display_text, dur)
        aligned_map[tid] = words
    del align_model
    return aligned_map


def build_exam(exam_cfg, voice_specs):
    exam = exam_cfg["exam"]
    lang = exam_cfg["lang"]
    out_dir = ROOT / "build" / f"dec_spk_{exam}"
    out_dir.mkdir(parents=True, exist_ok=True)

    # Always attach the scene photo banner to TEF Section A & B dialogue mini-cards
    if exam == "tef":
        for turn in exam_cfg["turns"]:
            mc = turn.get("mini_card")
            if mc:
                if turn["id"].startswith("a"):
                    mc["banner"] = "assets/speaking_dec/tef_sec_a_dec.jpg"
                elif turn["id"].startswith("b"):
                    mc["banner"] = "assets/speaking_dec/tef_sec_b_dec.jpg"

    # Load all cached WAVs at comfortable A2-B1 learner tempo (0.86x) & normalize
    turn_samples = {}
    for turn in exam_cfg["turns"]:
        clean_tts = tts_clean_french(turn["text"]) if lang == "fr" else tts_clean_german(turn["text"])
        key = hashlib.sha256(f"{turn['voice']}|{clean_tts}".encode("utf-8")).hexdigest()[:20]
        wav_path = CACHE_DIR / f"{key}.wav"
        s = normalize_rms(load_wav_mono_48k_tempo(wav_path, SPEECH_TEMPO), target_rms=0.145)
        turn_samples[turn["id"]] = s

    # Forced word alignment
    aligned_map = align_turns(exam_cfg, turn_samples)

    # Assemble master 48kHz audio track + frame-accurate events
    chime = synth_gentle_chime().tolist()
    events = []
    cur = 0.0
    for turn in exam_cfg["turns"]:
        tid = turn["id"]
        s = turn_samples[tid]
        speech_dur = len(s) / SR
        pause = float(turn.get("pause_after", 0.55))
        start = cur
        speech_end = start + speech_dur
        end = speech_end + pause

        words_abs = [
            {"w": w["w"], "s": round(start + w["s"], 3), "e": round(start + w["e"], 3)}
            for w in aligned_map[tid]
        ]
        ev = {k: v for k, v in turn.items() if k not in ("voice",)}
        ev["start"] = round(start, 3)
        ev["speech_end"] = round(speech_end, 3)
        ev["end"] = round(end, 3)
        ev["words"] = words_abs
        events.append(ev)
        cur = end

    total_dur = cur
    total_samples = int(math.ceil(total_dur * SR)) + SR // 4
    mix = [0.0] * total_samples

    for ev in events:
        mix_at(mix, turn_samples[ev["id"]], ev["start"])
        if ev.get("pause_chime"):
            mix_at(mix, chime, ev["speech_end"] + 0.12)

    wav_out = out_dir / "audio.wav"
    write_wav_stereo_48k(wav_out, mix)

    # Compute per-character lip loudness & phoneme visemes across the full timeline
    n_frames = int(math.ceil(total_dur * FPS))
    chars = ["prueferin", "lea", "samir"]
    lip_by_char = {c: [0.0] * n_frames for c in chars}
    vis_by_char = {c: [] for c in chars}

    for ev in events:
        spk = ev["speaker"]
        s_mono = turn_samples[ev["id"]]
        env = compute_lip_env(s_mono)
        f0 = int(round(ev["start"] * FPS))
        for i, val in enumerate(env):
            if 0 <= f0 + i < n_frames:
                lip_by_char[spk][f0 + i] = val
        # Phoneme visemes
        if lang == "fr":
            segs = build_french_phoneme_timeline(ev["words"])
        else:
            segs = build_phoneme_timeline([{"words": ev["words"]}])
        vis_by_char[spk].extend(segs)

    payload = {
        "exam": exam,
        "lang": lang,
        "fps": FPS,
        "duration": round(total_dur, 3),
        "brand": exam_cfg["brand"],
        "logo": exam_cfg["logo"],
        "flag": exam_cfg["flag"],
        "book_cover": exam_cfg["book_cover"],
        "book_title": exam_cfg["book_title"],
        "book_cta": exam_cfg["book_cta"],
        "title": exam_cfg["title"],
        "subtitle": exam_cfg["subtitle"],
        "accent": exam_cfg["accent"],
        "accent_soft": exam_cfg["accent_soft"],
        "events": events,
        "lip": lip_by_char,
        "visemes": vis_by_char,
    }
    (out_dir / "data.json").write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")
    print(f"BUILT {exam}: {len(events)} turns | duration = {total_dur:.1f}s ({total_dur/60:.2f}m) -> {out_dir}", flush=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--exam", default="all", choices=["oeif_b1", "fide", "tef", "all"])
    args = ap.parse_args()

    builders = {
        "oeif_b1": build_oeif_b1_script,
        "fide": build_fide_script,
        "tef": build_tef_script,
    }
    chosen = list(builders.keys()) if args.exam == "all" else [args.exam]
    configs = [builders[k]() for k in chosen]
    voice_specs = load_voice_specs()

    # Batch-synthesize all missing turns across selected exams in one Qwen3-TTS model load
    all_jobs = []
    seen = set()
    for cfg in configs:
        lang = cfg["lang"]
        for turn in cfg["turns"]:
            clean_tts = tts_clean_french(turn["text"]) if lang == "fr" else tts_clean_german(turn["text"])
            key = hashlib.sha256(f"{turn['voice']}|{clean_tts}".encode("utf-8")).hexdigest()[:20]
            if key not in seen:
                seen.add(key)
                all_jobs.append((key, clean_tts, turn["voice"]))

    synthesize_missing(all_jobs, voice_specs)
    for cfg in configs:
        build_exam(cfg, voice_specs)


if __name__ == "__main__":
    main()
