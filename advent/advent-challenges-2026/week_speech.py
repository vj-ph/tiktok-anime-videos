"""Generate missing December 3–7 speech in voice batches on a local model."""
import argparse
import hashlib
import json
import shutil
from pathlib import Path

from week import ROOT, TRACKS, build_script, script_digest


def voice(role, root):
    advent = ROOT / "advent"
    if role in ("fr-examiner", "qc-service"):
        book = ROOT.parents[1] / "french/french_exam_books/tef_canada/listening"
        registry = json.loads((book / "audio/voices/voices.json").read_text())
        voice_id = {"fr-examiner": "fr_fr_service_m01", "qc-service": "fr_ca_qc_service_m01"}[role]
        entry = next(v for v in registry["voices"] if v["voice_id"] == voice_id)
        assert entry["availability"] and entry["locale"] == {"fr-examiner": "fr-FR", "qc-service": "fr-CA"}[role]
        transcript = root / f"{voice_id}.txt"
        if not transcript.exists():
            transcript.write_text(entry["reference_text"], encoding="utf-8")
        assert transcript.read_text(encoding="utf-8") == entry["reference_text"]
        return book / entry["reference_audio"], transcript, "Qwen/Qwen3-TTS-12Hz-1.7B-Base", .85
    from advent_pipeline import pinned_file
    config = json.loads((advent / f"{role}.json").read_text())["voice"]
    return (*(pinned_file(advent, config[k]) for k in ("audio", "transcript")), config["model"], config["tempo"])


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def main():
    p = argparse.ArgumentParser()
    p.add_argument("root", type=Path)
    p.add_argument("--lang", choices=("German", "French"), required=True)
    p.add_argument("--day", type=int, choices=range(3, 15))
    p.add_argument("--start-day", type=int, default=3)
    p.add_argument("--end-day", type=int, default=7)
    p.add_argument("--track", choices=TRACKS)
    p.add_argument("--take", action="append", default=[])
    args = p.parse_args()
    if args.take and not (args.day and args.track):
        p.error("--take requires --day and --track")
    root = args.root.resolve()
    from winter_speech import synthesize

    pending = {}
    cta_source = {
        "german": ("advent-day-02-preview-r4", 7),
        "tcf": ("advent-day-02-preview-r3", 5),
        "tef": ("advent-day-02-preview-r3", 6),
    }
    for day in ([args.day] if args.day else range(args.start_day, args.end_day + 1)):
        for track in ([args.track] if args.track else TRACKS):
            if (track == "german") != (args.lang == "German"):
                continue
            speech, _ = build_script(day, track)
            if set(args.take) - set(speech):
                p.error("unknown take")
            build = root / f"day-{day:02}" / track
            clips = build / "speech"
            clips.mkdir(parents=True, exist_ok=True)
            roles = {role: voice(role, root) for role, _ in speech.values()}
            bound = {role: {str(f): sha(f) for f in ref[:2]} for role, ref in roles.items()}
            manifest = dict(script_sha256=script_digest(day, track), voices=bound)
            pin = build / "speech-inputs.json"
            if pin.exists() and json.loads(pin.read_text()) != manifest:
                raise ValueError(f"{build}: speech inputs changed")
            pin.write_text(json.dumps(manifest, indent=2) + "\n")
            for idx, (name, (role, text)) in enumerate(speech.items()):
                target = clips / f"{idx:02}.wav"
                if args.take and name not in args.take or not args.take and target.exists():
                    continue
                if name == "promo" and not args.take:
                    old = ROOT / "advent/build" / cta_source[track][0] / track
                    rec = json.loads((old / "speech-review.json").read_text())[name]
                    old_roles = json.loads((old / "speech-inputs.json").read_text())["voices"]
                    paths = [w for w in (old / "speech").glob("*.wav") if sha(w) == rec["sha256"]]
                    if paths and rec["text"] == text and sorted(old_roles[role].values()) == sorted(bound[role].values()):
                        shutil.copyfile(paths[0], target)
                        continue
                pending.setdefault(roles[role], []).append((target, text))

    # Synthesize into one scratch directory per voice and publish each completed take.
    for (audio, ref, model, tempo), jobs in pending.items():
        synthesize(root, [(target, text) for target, text in jobs], model, audio, ref,
                   args.lang, tempo, sampling=True)


if __name__ == "__main__":
    main()
