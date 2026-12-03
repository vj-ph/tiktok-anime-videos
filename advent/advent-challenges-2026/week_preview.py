"""Stage, render, and write posting drafts for the December 3–7 block."""
import argparse
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import time

from week import ROOT, TRACKS, build_script
from week_speech import sha
from redesign import BOOKS, FLAGS, board, title_subtitles

HERE = Path(__file__).resolve().parent
BUILDS = ROOT / "advent/build"
BACKGROUNDS = {
    (3, "german"): ("r3", "classroom.jpg"),
    (3, "tcf"): ("r3", "drill.jpg"),
    (3, "tef"): ("day1", "tef"),
    (4, "german"): ("day2", "tcf"),
    (4, "tcf"): ("r3", "station.jpg"),
    (4, "tef"): ("r3", "tools.jpg"),
    (5, "german"): ("r3", "clothes.jpg"),
    (5, "tcf"): ("day2", "tef"),
    (5, "tef"): ("day2", "tcf"),
    (6, "german"): ("r3", "entrance.jpg"),
    (6, "tcf"): ("r3", "tools.jpg"),
    (6, "tef"): ("day2", "german"),
    (7, "german"): ("r3", "classroom.jpg"),
    (7, "tcf"): ("day1", "tcf"),
    (7, "tef"): ("r3", "snow_trail.jpg"),
    (8, "german"): ("day1", "tcf"),
    (8, "tcf"): ("day2", "tcf"),
    (8, "tef"): ("r3", "station.jpg"),
    (9, "german"): ("r3", "tools.jpg"),
    (9, "tcf"): ("r3", "classroom.jpg"),
    (9, "tef"): ("day2", "tef"),
    (10, "german"): ("r3", "classroom.jpg"),
    (10, "tcf"): ("r3", "clothes.jpg"),
    (10, "tef"): ("r3", "clothes.jpg"),
    (11, "german"): ("local", "02_arzt.jpg"),
    (11, "tcf"): ("day2", "tcf"),
    (11, "tef"): ("r3", "clothes.jpg"),
    (12, "german"): ("r3", "classroom.jpg"),
    (12, "tcf"): ("day2", "tcf"),
    (12, "tef"): ("r3", "tools.jpg"),
    (13, "german"): ("r3", "entrance.jpg"),
    (13, "tcf"): ("r3", "clothes.jpg"),
    (13, "tef"): ("day1", "tcf"),
    (14, "german"): ("r3", "entrance.jpg"),
    (14, "tcf"): ("r3", "drill.jpg"),
    (14, "tef"): ("r3", "snow_trail.jpg"),
}
LOCAL_PINS = {
    "02_arzt.jpg": "5f241cd65fe7b1741180e83d586fd808169b09babf62dad7f05d24345d165b0a",
}
LABELS = {
    (3, "tcf"): "Accueil|Candidat",
    (4, "tef"): "Ami|Candidat",
    (5, "german"): "Partnerin|Du",
    (5, "tcf"): "Examinateur|Candidat",
    (7, "tcf"): "Examinateur|Candidat",
    (7, "tef"): "Accueil|Candidat",
    (8, "german"): "Partnerin|Du",
    (9, "tcf"): "Accueil|Candidat",
    (10, "tef"): "Ami|Candidat",
    (11, "tcf"): "Examinateur|Candidat",
    (13, "tcf"): "Examinateur|Candidat",
    (13, "tef"): "Ami|Candidat",
    (14, "german"): "Partnerin|Du",
}
SCENE_SPECS = {
    (3, "tcf"): ("drill", "accueil-tools|candidate-ochre"),
    (4, "tef"): ("lamp", "ami-m|candidate-blue"),
    (5, "german"): ("clothes", "partnerin-f|du-f"),
    (5, "tcf"): ("library", "examiner-m|candidate-f"),
    (7, "tcf"): ("bread", "examiner-m|candidate-ochre"),
    (7, "tef"): ("snowshoes", "accueil-chalet|candidate-winter"),
    (8, "german"): ("lamp", "partnerin-f|du-f"),
    (9, "tcf"): ("library", "accueil-tools|candidate-blue"),
    (10, "tef"): ("clothes", "ami-m|candidate-ochre"),
    (11, "tcf"): ("library", "examiner-m|candidate-f"),
    (13, "tcf"): ("clothes", "examiner-m|candidate-winter"),
    (13, "tef"): ("bread", "ami-m|candidate-f"),
    (14, "german"): ("bread", "partnerin-f|du-f"),
}


def stage(day, track, build):
    sources = {"day1": BUILDS / "advent-day-01-preview-r5",
               "day2": BUILDS / "advent-day-02-preview-r3"}
    r3_bgs = BUILDS / "advent-days-03-07-preview-r3" / "backgrounds"
    build.mkdir(parents=True, exist_ok=True)
    (build.parent / "assets").mkdir(exist_ok=True)
    assets = {}

    def copy(source, name, dest):
        root = sources[source]
        pin = json.loads((root / "asset-provenance.json").read_text())[name]
        assert sha(root / name) == pin["sha256"]
        shutil.copyfile(root / name, dest)
        assets[str(dest.relative_to(build.parent))] = pin

    for code in FLAGS[track]:
        name = f"assets/{code}.png"
        copy("day2", name, build.parent / name)
    for code in BOOKS[track]:
        copy("day2", f"{track}/{code}.jpg", build / f"{code}.jpg")
    source, photo_key = BACKGROUNDS[day, track]
    if source == "local":
        src_path = HERE / photo_key
        digest = sha(src_path)
        assert digest == LOCAL_PINS[photo_key]
        shutil.copyfile(src_path, build / "background.jpg")
        assets[f"{track}/background.jpg"] = {"source": str(src_path), "sha256": digest}
    elif source == "r3":
        prov = json.loads((r3_bgs / "provenance.json").read_text())[photo_key]
        src_path = r3_bgs / photo_key
        assert sha(src_path) == prov["sha256"]
        shutil.copyfile(src_path, build / "background.jpg")
        assets[f"{track}/background.jpg"] = prov
    else:
        copy(source, f"{photo_key}/background.jpg", build / "background.jpg")
    (build / "visual-assets.json").write_text(json.dumps(assets, ensure_ascii=False, indent=2) + "\n")
    speech, events = build_script(day, track)
    for event in events:
        body_text = speech[event["name"]][1] if event["clips"] else ""
        board(track, event, build, body_text=body_text)
        if event["highlight_heading"] or event["name"] == "opening":
            words = speech[event["name"]][1].split()
            list(title_subtitles(0, 100, event, [{"word": word} for word in words]))


def poses(day, track, build):
    if (day, track) not in LABELS:
        return
    if not (build / "vendor").exists():
        (build / "vendor").symlink_to((BUILDS / "advent-day-01-preview-r9/vendor").resolve(), target_is_directory=True)
    for name in ("scene.html", "dialogue-cast.js"):
        shutil.copyfile(HERE / name, build / name)
    browser = os.environ.get("CHROME_PATH")
    if not browser:
        browser = str(next(Path.home().glob(".cache/hyperframes/chrome/chrome-headless-shell/*/*/chrome-headless-shell")))
    scene_id, cast_spec = SCENE_SPECS[day, track]
    subprocess.run(["node", str(HERE / "capture.cjs"), str(build), "--dialogue", "--larger-cast",
                    "--refined-cast", "--scene=" + scene_id, "--cast=" + cast_spec,
                    "--labels=" + LABELS[day, track]],
                   env={**os.environ, "CHROME_PATH": browser}, check=True)
    assert len(list((build / "scene").glob("pose-*.jpg"))) == 176
    (build / "pose-inputs.json").write_text(json.dumps({
        "labels": LABELS[day, track],
        "scene": scene_id,
        "cast": cast_spec,
        "source": {name: sha(build / name) for name in ("scene.html", "dialogue-cast.js", "background.jpg")},
        "poses": {p.name: sha(p) for p in sorted((build / "scene").glob("pose-*.jpg"))},
    }, ensure_ascii=False, indent=2) + "\n")


def render(day, track, build):
    from dialogue_scene import render as render_dialogue
    from expanded import export, prepare

    prepare(track, build, day=day)
    if (day, track) in LABELS:
        assert len(list((build / "scene").glob("pose-*.jpg"))) == 176
        if not (build / "scene.mp4").exists():
            render_dialogue(build)
    export(track, build, day=day)


def render_queue(root, jobs, timeout):
    remaining = list(jobs)
    failures = []
    deadline = time.monotonic() + timeout
    while remaining and time.monotonic() < deadline:
        for day, track in remaining[:]:
            build = root / f"day-{day:02}" / track
            if (build / "verification.json").is_file():
                remaining.remove((day, track))
                continue
            speech, _ = build_script(day, track)
            if not all((build / "speech" / f"{i:02}.wav").is_file() for i in range(len(speech))):
                continue
            if (day, track) in LABELS and not (build / "pose-inputs.json").is_file():
                continue
            with (build / "render.log").open("a") as log:
                status = subprocess.run(
                    [sys.executable, str(HERE / "week_preview.py"), "render", str(root),
                     "--day", str(day), "--track", track],
                    stdout=log, stderr=subprocess.STDOUT,
                    env={**os.environ, "HF_HUB_OFFLINE": "1"}, check=False,
                )
            print(day, track, "verified" if not status.returncode else "failed; see render.log", flush=True)
            remaining.remove((day, track))
            if status.returncode:
                failures.append((day, track))
        if remaining:
            time.sleep(8)
    if remaining or failures:
        raise SystemExit(f"Unfinished: {remaining}; failed: {failures}")


def posts(day, track, build):
    from week_listening import LISTENING
    from week_speaking import PICTURE_SPEAKING, SPEAKING
    from week_writing import WRITING
    from revision_six import SEARCH

    key = day, track
    title = (WRITING[key][1] if key in WRITING else
             PICTURE_SPEAKING[key][1] if key in PICTURE_SPEAKING else
             SPEAKING[key][1] if key in SPEAKING else LISTENING[key][1])
    if key in WRITING:
        hook = WRITING[key][2]
        skill_tag = "#DeutschSchreiben" if track == "german" else "#ExpressionÉcrite"
    elif key in PICTURE_SPEAKING:
        hook = PICTURE_SPEAKING[key][2]
        skill_tag = "#DeutschSprechen"
    elif key in SPEAKING:
        hook = SPEAKING[key][2]
        skill_tag = "#DeutschSprechen" if track == "german" else "#ExpressionOrale"
    else:
        q0 = LISTENING[key][2][0][0]
        hook = (f"Hör genau hin: {q0}" if track == "german" else f"Écoute bien l’enregistrement : {q0}")
        skill_tag = "#Hörverstehen" if track == "german" else "#CompréhensionOrale"
    flag_prefix = {"german": "🇩🇪🇦🇹", "tcf": "🇫🇷", "tef": "🇨🇦"}[track]
    name = {"german": "DTZ/ÖIF B1", "tcf": "TCF IRN", "tef": "TEF Canada"}[track]
    tags = {
        "german": f"#DTZ #ÖIFB1 #DeutschB1 #Prüfungsvorbereitung {skill_tag}",
        "tcf": f"#TCFIRN #TCF #FrançaisB1 #FrançaisB2 {skill_tag}",
        "tef": f"#TEFCanada #TEF #FrançaisCanada #PréparationTEF {skill_tag}",
    }[track]
    assets = json.loads((build / "visual-assets.json").read_text())
    credit = assets[f"{track}/background.jpg"].get("credit")
    if track == "german":
        date = f"{day}. Dezember"
        promo = "Eigenwerbung – Amazon: Die Links zu unseren Übungsbüchern findest du in der Bio oder in der Beschreibung."
        notice = "Eigenständige Übung mit KI-Stimmen (keine offizielle Prüfungsaufgabe). Flaggen: Flagpedia."
        if key in LISTENING:
            notice += " Hinweistöne: Mixkit."
        if credit:
            notice += f" Foto: {credit} / Pexels."
    else:
        date = f"{day} décembre"
        domain, keywords = SEARCH[track][:2]
        promo = f"Autopromotion : pour plus d’exercices, recherche « {keywords} » sur {domain.capitalize()}."
        notice = "Entraînement indépendant (non affilié aux organismes officiels). Voix générées par IA. Drapeau : Flagpedia."
        if key in LISTENING:
            notice += " Effets sonores : Mixkit."
        notice += f" Photo : {credit} / Pexels." if credit else " Photo fournie pour la série."
    rev_tag = build.parent.parent.name.rsplit("-", 1)[-1]
    rev = rev_tag if rev_tag.startswith("r") and rev_tag[1:].isdigit() else "r3"
    directory = ROOT / "posts" / f"advent_2026_day_{day:02}_{track}_{rev}"
    directory.mkdir(parents=True, exist_ok=True)
    tiktok_text = f"{flag_prefix} {name} Challenge · {date}\n{title} — {hook}\n\n{promo}\n\n{notice}\n\n{tags}\n"
    insta_text = f"{flag_prefix} {name} Challenge · {date}\n{title}\n\n{hook}\n\n{promo}\n\n{notice}\n\n{tags}\n"
    (directory / "tiktok.txt").write_text(tiktok_text, encoding="utf-8")
    (directory / "instagram.txt").write_text(insta_text, encoding="utf-8")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("stage", choices=("stage", "poses", "render", "posts", "queue"))
    parser.add_argument("root", type=Path)
    parser.add_argument("--day", type=int, choices=range(3, 15))
    parser.add_argument("--start-day", type=int, default=3)
    parser.add_argument("--end-day", type=int, default=7)
    parser.add_argument("--track", choices=TRACKS)
    parser.add_argument("--timeout", type=int, default=10800)
    args = parser.parse_args()
    jobs = [(day, track) for day in ([args.day] if args.day else range(args.start_day, args.end_day + 1))
            for track in ([args.track] if args.track else TRACKS)]
    if args.stage == "queue":
        render_queue(args.root.resolve(), jobs, args.timeout)
        return
    action = dict(stage=stage, poses=poses, render=render, posts=posts)[args.stage]
    for day, track in jobs:
        build = args.root.resolve() / f"day-{day:02}" / track
        action(day, track, build)
        print(args.stage, day, track, flush=True)


if __name__ == "__main__":
    main()
