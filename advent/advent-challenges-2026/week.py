"""Event composition for the Advent calendar's December 3–7 block."""
import json
import hashlib
from pathlib import Path

from revision_four import GERMAN_CTA
from revision_six import SEARCH
from week_listening import LISTENING
from week_speaking import PICTURE_SPEAKING, SPEAKING

TRACKS = ("german", "tcf", "tef")
NARRATORS = dict(zip(TRACKS, ("dtz-b1", "tcf-irn", "tef-canada")))
ROOT = Path(__file__).resolve().parents[2]
INSTRUCTIONS = ROOT / ".github/skills/tef-canada-video-gen/references/listening_instructions.json"
NUM_DE = ("dritter", "vierter", "fünfter", "sechster", "siebter",
          "achter", "neunter", "zehnter", "elfter", "zwölfter", "dreizehnter", "vierzehnter")
NUM_FR = ("trois", "quatre", "cinq", "six", "sept",
          "huit", "neuf", "dix", "onze", "douze", "treize", "quatorze")


def script_digest(day, track):
    return hashlib.sha256(json.dumps(build_script(day, track), ensure_ascii=False).encode()).hexdigest()


def build_script(day, track):
    from week_writing import WRITING

    key = day, track
    german = track == "german"
    narrator = NARRATORS[track]
    search = SEARCH[track][:2] if not german else None
    speech, events = {}, []
    skill = "write" if key in WRITING else "listen" if key in LISTENING else "speak"

    def cue(name, label, title, *, text="", rows=(), seconds=0, tail=0,
            highlight=False, groups=None, voice=None, hidden=False, speaker=None,
            effect=None, extend=False, **extra):
        if text:
            speech[name] = (voice or narrator, text)
        event = dict(name=name, heading=title, rows=rows, seconds=seconds, tail=tail,
                     timer=bool(seconds and not effect), effect=effect, clips=(name,) if text else (),
                     day=day, phase_label=label, search=search, highlight_heading=highlight,
                     hide_captions=hidden, skill=skill, speaker=speaker, extend=extend, **extra)
        if groups:
            event["word_groups"] = groups
        events.append(event)

    label = ({
        "german": {"write": "SCHREIBEN", "listen": "HÖREN", "speak": "SPRECHEN"},
        "tcf": {"write": "EXPRESSION ÉCRITE", "speak": "EXPRESSION ORALE"},
        "tef": {"write": "EXPRESSION ÉCRITE", "listen": "COMPRÉHENSION ORALE", "speak": "EXPRESSION ORALE"},
    })[track][skill]
    exam, spoken, groups = {
        "german": ("DTZ/ÖIF B1", "D T Z, Ö I F, B eins" + ("" if key == (3, "german") else "."), (6, 2)),
        "tcf": ("TCF IRN", "T C F I R N" + ("" if key == (6, "tcf") else "."), (3, 3)),
        "tef": ("TEF Canada", "T E F Canada.", (3, 1)),
    }[track]
    month = "Dezember" if german else "décembre"
    date = f"{day}." if german else str(day)
    cue("opening", label, f"{exam} Challenge · {date} {month}",
        text=f"{spoken} Challenge, {(NUM_DE if german else NUM_FR)[day-3]} {month}.",
        groups=(*groups, 1, 0, 1, 1), tail=.75)

    hero_ui = None
    if skill == "write":
        part, title, intro, prompt, strategy, model, meta = WRITING[key]
        hero_ui = meta["hero_ui"]
        vocab = meta["vocab"]
        upgrade = meta["upgrade"]
        cue("intro", part, title, text=intro, tail=1)
        cue("read-prompt", "LESEN" if german else "LECTURE", "Deine Aufgabe" if german else "Ton sujet",
            rows=prompt, seconds=12, extend=True)
        cue("strategy", "VOR DEM SCHREIBEN" if german else "AVANT D’ÉCRIRE",
            "Plane deinen Text" if german else "Prépare tes idées", text=strategy, tail=1)
        if vocab:
            cue("vocab", vocab[0], vocab[1], text=vocab[2], tail=1.5)
        cue("pause-write", "JETZT DU" if german else "À TOI", "Schreib deine Antwort" if german else "Écris ta réponse",
            rows=(*prompt, "Pausiere das Video bei Bedarf." if german else "Mets la vidéo en pause si besoin."),
            seconds=20 if key in ((5, "tef"), (11, "tef")) else 18, extend=True)
        for i, paragraph in enumerate(model, 1):
            cue(f"model-{i}", f"{'BEISPIEL' if german else 'MODÈLE'} · {i} / {len(model)}",
                paragraph, text=paragraph, highlight=True, tail=1.8)
        if upgrade:
            cue("upgrade", upgrade[0], upgrade[1], text=upgrade[1], highlight=True, tail=2.0)
        hero = ("SCHREIBAUFGABE" if german else part, title)
    elif skill == "speak" and key in PICTURE_SPEAKING:
        part, title, intro, pic_prompt, pic_rows, model_pic, model_details, exp_prompt, exp_rows, model_exp = PICTURE_SPEAKING[key]
        cue("intro", part, title, text=intro, tail=.75)
        cue("picture", "BILDIMPULS", "Was passiert hier?", text=pic_prompt, tail=.75)
        cue("pause-picture", "JETZT DU · LAUT SPRECHEN", "Beschreibe das Foto",
            rows=pic_rows, seconds=20, extend=True)
        cue("model-picture", "BEISPIEL · BILDBESCHREIBUNG",
            model_pic, text=model_pic, highlight=True, tail=1.8)
        cue("model-picture-details", "BEISPIEL · BILDBESCHREIBUNG",
            model_details, text=model_details, highlight=True, tail=1.8)
        cue("experience", "NACHFRAGE", "Was machst du beim Warten?", text=exp_prompt, tail=.75)
        cue("pause-experience", "JETZT DU · LAUT SPRECHEN", "Erzähl von dir",
            rows=exp_rows, seconds=20, extend=True)
        cue("model-experience", "BEISPIEL · EIGENE ERFAHRUNG",
            model_exp, text=model_exp, highlight=True, tail=1.8)
        hero = None
    elif skill == "speak":
        part, title, intro, stimulus, turns = SPEAKING[key]
        cue("intro", part, title, text=intro, tail=.75)
        cue("read-prompt", "LESEN" if german else "LECTURE",
            stimulus[0], rows=(stimulus[1],), seconds=6, hide_scene=True,
            hero_ui=("ad", f"{part}  ·  {'SITUATION' if german else 'SUJET'}", stimulus[0], (stimulus[1],)))
        partner = {"german": "oeif-b1", "tcf": "fr-examiner", "tef": "qc-service"}[track]
        reminder = f"{'Stichpunkte' if german else 'Rappel'} : {stimulus[1]}"
        for i, (line, task, model, alt) in enumerate(turns, 1):
            cue(f"partner-{i}", f"{'PARTNERIN' if german else 'INTERLOCUTEUR'} · {i} / {len(turns)}",
                line, text=line, highlight=True, voice=partner, speaker="examiner", tail=.5)
            cue(f"pause-{i}", f"{'JETZT DU' if german else 'À TOI'} · {i} / {len(turns)}", task,
                rows=(reminder, "Antworte laut. Pausiere bei Bedarf." if german else
                      "Réponds à voix haute. Mets en pause si besoin."),
                seconds=10, extend=True)
            pages = (model,) if isinstance(model, str) else model
            for j, page in enumerate(pages, 1):
                model_label = ("VERS LE B2 · NUANCER" if key in ((5, "tcf"), (11, "tcf"), (13, "tcf")) and i == 3 else
                               f"{'BEISPIEL' if german else 'MODÈLE'} · {i if len(pages)==1 else j} / {max(len(turns),len(pages))}")
                cue(f"model-{i}-{j}", model_label,
                    page, text=page, rows=(alt,) if alt else (), highlight=True, speaker="candidate", tail=1.4)
        hero = stimulus
    else:
        family, title, items = LISTENING[key]
        if german:
            reading, response = 5, 10
            intro = ("Du hörst zwei kurze Ansagen. Lies zuerst die Frage und die Antworten. "
                     "Dafür hast du fünf Sekunden. Nach jeder Ansage hast du zehn Sekunden zum Antworten."
                     if family == "tram" else
                     "Du hörst zwei kurze Mitteilungen. Lies zuerst die Frage und die Antworten. "
                     "Dafür hast du fünf Sekunden. Nach jeder Mitteilung hast du zehn Sekunden zum Antworten."
                     if family == "school" else
                     "Du hörst zwei kurze Nachrichten. Lies zuerst die Frage und die Antworten. "
                     "Dafür hast du fünf Sekunden. Nach jeder Nachricht hast du zehn Sekunden zum Antworten.")
            cue("intro", "ANLEITUNG", title, text=intro, tail=1)
        else:
            bank = json.loads(INSTRUCTIONS.read_text())
            instruction = next(entry for entry in bank["instructions"] if entry["id"] == family)
            reading, response = instruction["reading_seconds"], instruction["response_seconds"]
            parts = instruction["tts_text"].rsplit(". ", 1)
            cue("intro", "CONSIGNE · 1 / 2", parts[0] + ".", text=parts[0] + ".", highlight=True)
            cue("intro-timing", "CONSIGNE · 2 / 2", parts[1], text=parts[1], highlight=True)
        for i, (question, options, correct, recording, reason, clue) in enumerate(items, 1):
            rows = tuple(f"{chr(65+j)}. {opt}" for j, opt in enumerate(options))
            cue(f"read-{i}", f"{'LESEN' if german else 'LECTURE'} · {i} / {len(items)}",
                question, rows=rows, seconds=reading)
            cue(f"chime-{i}", "GLEICH HÖREN" if german else "ÉCOUTE À VENIR",
                question, rows=rows, effect="start")
            cue(f"recording-{i}", f"{'HÖREN' if german else 'ÉCOUTE'} · {i} / {len(items)}",
                question, rows=rows, text=recording, hidden=True,
                voice=("oeif-b1" if i % 2 else narrator) if german else "qc-service")
            cue(f"respond-{i}", f"{'ANTWORT WÄHLEN' if german else 'CHOISIS TA RÉPONSE'} · {i} / {len(items)}",
                question, rows=rows, seconds=response)
            if german:
                cue(f"reveal-{i}", f"LÖSUNG · {i} / {len(items)}", question, rows=rows,
                    effect="remove", correct_index=correct)
                cue(f"solution-{i}", f"LÖSUNG · {i} / {len(items)}", question, rows=rows,
                    text=reason, tail=1.2, correct_index=correct)
                cue(f"replay-{i}", f"SCHLÜSSELSTELLE · {i} / {len(items)}",
                    "Hör noch einmal auf die entscheidende Stelle",
                    rows=(f"„{clue}“",), excerpt_from=(f"recording-{i}", clue), tail=1.4, extend=True)
        if not german:
            for i, (question, options, correct, _, reason, clue) in enumerate(items, 1):
                rows = tuple(f"{chr(65+j)}. {opt}" for j, opt in enumerate(options))
                cue(f"reveal-{i}", f"CORRECTION · {i} / {len(items)}", question, rows=rows,
                    effect="remove", correct_index=correct)
                cue(f"solution-{i}", f"CORRECTION · {i} / {len(items)}", question, rows=rows,
                    text=reason, tail=1.2, correct_index=correct)
                cue(f"replay-{i}", f"PASSAGE CLÉ · {i} / {len(items)}",
                    "Réécoute l’indice dans l’enregistrement",
                    rows=(f"« {clue} »",), excerpt_from=(f"recording-{i}", clue), tail=1.4, extend=True)
        hero = ("HÖRÜBUNG" if german else "COMPRÉHENSION ORALE", title)
    cta = GERMAN_CTA if german else f"Pour plus d’exercices, recherche «{search[1]}» sur {search[0].capitalize()}."
    cue("promo", "WEITER ÜBEN" if german else "POUR ALLER PLUS LOIN",
        "Unsere Übungsbücher" if german else "Plus d’exercices", text=cta, tail=3)
    for event in events:
        event["hero"] = hero
        if hero_ui and "hero_ui" not in event:
            event["hero_ui"] = hero_ui
    return speech, events
