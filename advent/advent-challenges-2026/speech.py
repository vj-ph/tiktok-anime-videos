import argparse
import hashlib
import json
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent
ADVENT = HERE.parent
sys.path.insert(0, str(ADVENT))

from advent_pipeline import pinned_file
from winter_speech import synthesize


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("track", choices=("german", "tcf", "tef"))
    parser.add_argument("build", type=Path)
    parser.add_argument("takes", nargs="*")
    parser.add_argument("--expanded", action="store_true")
    parser.add_argument("--redesign", action="store_true")
    parser.add_argument("--direct-titles", action="store_true")
    parser.add_argument("--dialogue", action="store_true")
    parser.add_argument("--natural-cta", action="store_true")
    parser.add_argument("--exercise-lead-in", action="store_true")
    parser.add_argument("--day-two", action="store_true")
    args = parser.parse_args()
    source = HERE / "day-01.json"
    original = json.loads(source.read_text())[args.track]
    episode = original
    if args.day_two:
        from day_two import build_script
        source = HERE / "day_two.py"
        episode = {"speech": build_script(args.track)[0]}
    elif args.dialogue:
        from revision_six import build_script
        source = HERE / "revision_six.py"
        episode = {"speech": build_script(args.track, args.natural_cta, args.exercise_lead_in)[0]}
    elif args.redesign:
        from revision_four import build_script
        source = HERE / "revision_four.py"
        episode = {"speech": build_script(args.track, args.direct_titles)[0]}
    elif args.expanded:
        from revision import build_script
        source = HERE / "revision.py"
        episode = {"speech": build_script(args.track)[0]}
    voices = {}
    for role, _ in episode["speech"].values():
        if role in ("qc-service", "fr-examiner"):
            book = ADVENT.parent.parent.parent / "french/french_exam_books/tef_canada/listening"
            registry = book / "audio/voices/voices.json"
            data = json.loads(registry.read_text())
            voice_id, locale = ("fr_ca_qc_service_m01", "fr-CA") if role == "qc-service" else ("fr_fr_service_m01", "fr-FR")
            voice = next(v for v in data["voices"] if v["voice_id"] == voice_id)
            assert voice["availability"] and voice["locale"] == locale
            audio = book / voice["reference_audio"]
            ref = args.build / f"{role}-reference.txt"
            ref.parent.mkdir(parents=True, exist_ok=True)
            if not ref.exists():
                ref.write_text(voice["reference_text"], encoding="utf-8")
            assert ref.read_text() == voice["reference_text"]
            model, tempo = "Qwen/Qwen3-TTS-12Hz-1.7B-Base", .85
        else:
            voice = json.loads((ADVENT / f"{role}.json").read_text())["voice"]
            audio, ref = (pinned_file(ADVENT, voice[key]) for key in ("audio", "transcript"))
            model, tempo = voice["model"], voice["tempo"]
        voices[role] = (audio, ref, model, tempo)
    manifest = {
        "script_sha256": hashlib.sha256(source.read_bytes()).hexdigest(),
        "voices": {
            role: {str(p.resolve()): hashlib.sha256(p.read_bytes()).hexdigest() for p in paths[:2]}
            for role, paths in voices.items()
        },
    }
    clips = args.build / "speech"
    clips.mkdir(parents=True, exist_ok=True)
    binding = args.build / "speech-inputs.json"
    if binding.exists() and json.loads(binding.read_text()) != manifest:
        raise ValueError("Speech inputs changed; use a fresh build.")
    binding.write_text(json.dumps(manifest, indent=2) + "\n")
    lines = list(episode["speech"].items())
    if args.redesign or args.dialogue:
        import shutil
        if args.natural_cta:
            from revision_six import build_script as previous
        elif args.direct_titles or args.dialogue:
            from revision_four import build_script as previous
        else:
            from revision import build_script as previous
        prior = ADVENT / "build" / ("advent-day-01-preview-r7" if args.exercise_lead_in else
                 "advent-day-01-preview-r6" if args.natural_cta else
                 "advent-day-01-preview-r5" if args.dialogue else
                 "advent-day-01-preview-r4" if args.direct_titles else "advent-day-01-preview-r3") / args.track
        accepted = json.loads((prior / "speech-review.json").read_text())
        old_inputs = json.loads((prior / "speech-inputs.json").read_text())
        if not (args.direct_titles or args.dialogue):
            assert old_inputs["script_sha256"] == hashlib.sha256((HERE / "revision.py").read_bytes()).hexdigest()
        old_lines = list((previous(args.track, True) if args.exercise_lead_in or (args.dialogue and not args.natural_cta)
                          else previous(args.track))[0].items())
        for i, (name, spec) in enumerate(lines):
            output = clips / f"{i:02}.wav"
            for j, (old_name, old_spec) in enumerate(old_lines):
                if name == old_name and spec == old_spec and not output.exists():
                    role = spec[0]
                    old_wav = prior / "speech" / f"{j:02}.wav"
                    assert sorted(old_inputs["voices"][role].values()) == sorted(manifest["voices"][role].values())
                    assert hashlib.sha256(old_wav.read_bytes()).hexdigest() == accepted[name]["sha256"]
                    shutil.copyfile(old_wav, output)
    elif args.expanded:
        import shutil
        prior = ADVENT / "build/advent-day-01-preview-r2" / args.track
        accepted = json.loads((prior / "asr.json").read_text())
        old_inputs = json.loads((prior / "speech-inputs.json").read_text())["voices"]
        for i, (_, (role, text)) in enumerate(lines):
            output = clips / f"{i:02}.wav"
            for j, (old_name, spec) in enumerate(original["speech"].items()):
                old_wav = prior / "speech" / f"{j:02}.wav"
                old_hashes = sorted(old_inputs.get(role, {}).values())
                new_hashes = sorted(manifest["voices"][role].values())
                if (not output.exists() and list(spec) == [role, text] and old_hashes == new_hashes
                        and hashlib.sha256(old_wav.read_bytes()).hexdigest() == accepted[old_name]["sha256"]):
                    shutil.copyfile(old_wav, output)
    if set(args.takes) - set(episode["speech"]):
        parser.error("Unknown take")
    for role, (audio, ref, model, tempo) in voices.items():
        pending = [
            (i, text) for i, (name, (cast, text)) in enumerate(lines)
            if role == cast and (name in args.takes if args.takes else not (clips / f"{i:02}.wav").exists())
        ]
        if pending:
            print(f"{args.track}: {role}, takes {[i for i, _ in pending]}", flush=True)
            synthesize(clips, pending, model, audio, ref, "German" if args.track == "german" else "French",
                       tempo, sampling=not args.day_two or bool(args.takes))


if __name__ == "__main__":
    main()
