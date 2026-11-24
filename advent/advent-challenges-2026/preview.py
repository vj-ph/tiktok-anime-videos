import argparse
import hashlib
import json
import math
from pathlib import Path
import re
import subprocess

import numpy as np
from PIL import Image, ImageDraw, ImageFont
import soundfile as sf

HERE = Path(__file__).resolve().parent
FPS = 24
RATE = 48000
FRAME = RATE // FPS
SIZE = (1080, 1920)
COLORS = {
    "german": ("#132625", "#22413b", "#f7ca84"),
    "tcf": ("#171d36", "#28385c", "#b9d1ff"),
    "tef": ("#2c1929", "#502b42", "#ffc9a9"),
}
FONT_DIR = Path("/usr/share/fonts/truetype/dejavu")


def command(*args):
    return subprocess.check_output(args)


def font(size, bold=False):
    return ImageFont.truetype(str(FONT_DIR / f"DejaVuSans{'-Bold' if bold else ''}.ttf"), size)


def card(track, episode, kicker, headline, rows, highlight=None):
    dark, panel, accent = COLORS[track]
    wood, cream = "#111926", "#fff4e3"
    image = Image.new("RGB", SIZE, dark)
    d = ImageDraw.Draw(image)
    for i in range(65):
        x, y = (73 * i * i + 89) % 1080, (i * 131 + 45) % 1920
        d.ellipse((x, y, x + 3 + i % 4, y + 3 + i % 4), fill=panel)
    for x, y in ((-40, 1400), (870, 1470), (1000, 1380), (45, 1540)):
        d.polygon([(x, y), (x - 130, y + 290), (x + 130, y + 290)], fill=panel)
    d.rounded_rectangle((94, 363, 858, 1360), 40, fill=wood, outline=panel, width=5)

    def line(text, x, y, size, color, bold=False, max_width=642):
        face = font(size, bold)
        words = re.findall(r"\S+(?:\s+[:;!?»])?", text)
        lines, current = [], ""
        for word in words:
            trial = f"{current} {word}".strip()
            if current and d.textlength(trial, font=face) > max_width:
                lines.append(current)
                current = word
            else:
                current = trial
        if current:
            lines.append(current)
        for i, part in enumerate(lines):
            assert d.textlength(part, font=face) <= max_width, part
            d.text((x, y + i * (size + 8)), part, font=face, fill=color, anchor="lt")
        return y + len(lines) * (size + 8)

    line(episode["label"], 122, 270, 46, cream, True)
    line("01 / 14  ·  1 DÉCEMBRE" if track != "german" else "01 / 14  ·  1. DEZEMBER",
         122, 332, 26, accent, True)
    title_y = max(478, line(kicker.upper(), 134, 412, 29, accent, True) + 18)
    if highlight is None:
        y = line(headline, 134, title_y, 56, cream, True) + 32
    else:
        face = font(58, True)
        words = headline.split()
        x, y = 134, title_y + 4
        for i, word in enumerate(words):
            width = d.textlength(word, font=face)
            if x + width > 808:
                x, y = 134, y + 78
            if i == highlight:
                d.rounded_rectangle((x - 6, y - 6, x + width + 6, y + 59), 9, fill=accent)
            d.text((x, y), word, font=face, fill=wood if i == highlight else cream, anchor="lt")
            x += width + 17
        y += 92
    for text, active in rows:
        y0 = y
        face = font(38, active)
        # Size from the actual wrapping, not from an assumed character width.
        height = 0
        current = ""
        for word in re.findall(r"\S+(?:\s+[:;!?»])?", text):
            trial = f"{current} {word}".strip()
            if current and d.textlength(trial, font=face) > 603:
                height += 46
                current = word
            else:
                current = trial
        height += 46
        assert text
        d.rounded_rectangle((130, y0, 820, y0 + height + 34), 19, fill=accent if active else panel)
        y = line(text, 155, y0 + 17, 38, wood if active else cream, active, 603) + 32
    assert y <= 1325, (headline, y)
    footer = "Eigenständige Übung · Advent 2026" if track == "german" else "Entraînement indépendant · Avent 2026"
    line(footer, 130, 1393, 26, accent)
    return image


def prepare(track, build, episode):
    import torch
    import whisperx
    from faster_whisper import WhisperModel
    from huggingface_hub import snapshot_download

    torch.set_num_threads(2)
    model_id = "Systran/faster-whisper-small"
    asr = WhisperModel(snapshot_download(model_id, local_files_only=True), device="cpu",
                       compute_type="int8", cpu_threads=2)
    takes, recognition = {}, {}
    source = HERE / "day-01.json"
    binding = json.loads((build / "speech-inputs.json").read_text())
    assert binding["script_sha256"] == hashlib.sha256(source.read_bytes()).hexdigest()
    for index, (name, (_, text)) in enumerate(episode["speech"].items()):
        file = build / "speech" / f"{index:02}.wav"
        pcm, rate = sf.read(file, dtype="int16")
        assert rate == RATE and pcm.ndim == 1
        peak = int(np.abs(pcm.astype(np.int32)).max())
        assert peak > 1800 and .17 * len(text.split()) <= len(pcm)/RATE <= .9 * len(text.split()) + 1.8, name
        segments, _ = asr.transcribe(str(file), language=episode["language"], beam_size=5,
                                     condition_on_previous_text=False, vad_filter=False)
        recognition[name] = dict(expected=text, heard=" ".join(s.text.strip() for s in segments),
                                 peak=peak, seconds=len(pcm)/RATE,
                                 sha256=hashlib.sha256(file.read_bytes()).hexdigest())
        takes[name] = pcm
    (build / "asr.json").write_text(json.dumps(recognition, ensure_ascii=False, indent=2) + "\n")
    title = episode["speech"]["title"][1]
    wav = whisperx.load_audio(str(build / "speech/00.wav"))
    model, meta = whisperx.load_align_model(language_code=episode["language"], device="cpu")
    words = whisperx.align([dict(start=0, end=len(wav)/16000, text=title)],
                           model, meta, wav, "cpu")["word_segments"]
    assert [w["word"] for w in words] == title.split()
    assert len(words) == len(episode["title"].split())
    assert all(0 <= w.get("start", -1) < w.get("end", -1) <= len(wav)/16000 + .02
               for w in words if any(ch.isalnum() for ch in w["word"]))
    scenes, audio, events = [], [], []

    def stage(name, kicker, headline, rows=(), clips=(), tail=0, seconds=None):
        raw = np.concatenate([takes[k] for k in clips]) if clips else np.array([], dtype="int16")
        frames = math.ceil(len(raw) / FRAME) + round(tail * FPS) if seconds is None else round(seconds * FPS)
        assert frames > 0 and len(raw) <= frames * FRAME
        events.append(dict(name=name, start=sum(e["frames"] for e in events), frames=frames,
                           speech_samples=len(raw), takes=clips))
        audio.append(np.pad(raw, (0, frames * FRAME - len(raw))))
        if name == "opening":
            boundaries = {0, frames}
            aligned = []
            for i, w in enumerate(words):
                if not any(ch.isalnum() for ch in w["word"]):
                    continue
                start, end = math.ceil(w["start"]*FPS), math.ceil(w["end"]*FPS)
                assert 0 <= start < end <= frames
                aligned.append((start, end, i))
                boundaries.update((start, end))
            edges = sorted(boundaries)
            for start, end in zip(edges, edges[1:]):
                mark = next((i for a, b, i in aligned if a <= start < b), -1)
                scenes.append((end-start, card(track, episode, kicker, headline, rows, mark)))
        else:
            scenes.append((frames, card(track, episode, kicker, headline, rows)))

    def plain(*lines):
        return [(line, False) for line in lines]

    skill = {"german": "Hören", "tcf": "Expression orale · Tâche 1",
             "tef": "Expression orale · Section A"}[track]
    stage("opening", skill, episode["title"], clips=("title",), tail=.5)
    if track == "german":
        rows = [(f"{'ABC'[i]}   {v}", False) for i, v in enumerate(episode["options"])]
        stage("reading", "Lesen · 5 Sekunden", episode["question"], rows, seconds=5)
        stage("message", "Jetzt hören", episode["question"], rows, ("message", "clue", "end"))
        stage("response", "Wähle deine Antwort", episode["question"], rows, seconds=10)
        i = episode["answer"]
        rows[i] = (rows[i][0], True)
        stage("reveal", "Auflösung · C", episode["options"][i], plain("„Viertel vor zwölf“ = 11:45 Uhr"),
              seconds=1)
        stage("replay", "Hör noch einmal hin", episode["options"][i],
              plain("„Viertel vor zwölf“ = 11:45 Uhr"), ("clue",), tail=2)
    elif track == "tcf":
        stage("question", skill, episode["question"], clips=("question",), tail=.5)
        stage("pause", "À toi de parler", episode["question"],
              plain("Mets la vidéo en pause et réponds à voix haute."), seconds=4)
        stage("model", "Exemple · B1", "Une habitude + une raison",
              plain(episode["speech"]["model"][1]), ("model",), tail=1)
        stage("upgrade", "Pour aller vers le B2", "Ajoute une nuance et une conséquence",
              plain(episode["speech"]["upgrade"][1]), ("upgrade",), tail=1)
    else:
        stage("ad", "Annonce fictive", episode["ad"][0], plain(*episode["ad"][1:]), seconds=4)
        for i, (prompt, sample, alternative) in enumerate(episode["turns"], 1):
            partner = f"partner{i}"
            stage(partner, f"{i}/3 · La personne au comptoir", episode["speech"][partner][1],
                  plain("Location de patins"), (partner,), tail=.3)
            stage(f"pause{i}", f"{i}/3 · À toi", prompt,
                  plain("Mets la vidéo en pause et réponds à voix haute."), seconds=4)
            stage(f"sample{i}", f"{i}/3 · On continue avec la 1re question", "Deux façons de demander",
                  [(sample, True), (alternative, False)], (f"sample{i}",), tail=1.5)
        stage("finish", "La personne au comptoir", episode["speech"]["finish"][1], clips=("finish",), tail=.7)
    stage("closing", "Advent 2026 · 01/14" if track == "german" else "Avent 2026 · 01/14",
          "Morgen geht’s weiter!" if track == "german" else "À demain pour le prochain défi !",
          plain("1.–14. Dezember" if track == "german" else "Du 1er au 14 décembre"), seconds=3)
    frames = sum(count for count, _ in scenes)
    assert frames == sum(e["frames"] for e in events) and frames < 90 * FPS
    mixed = np.concatenate(audio)
    sf.write(build / "mix.wav", mixed, RATE, subtype="PCM_16")
    timeline = dict(frames=frames, fps=FPS, events=events, title_words=words)
    paths = []
    for i, (count, image) in enumerate(scenes):
        path = f"stage-{i:02}.png"
        image.save(build / path)
        paths.append(f"file {path}\noption framerate {FPS}\nduration {count/FPS:.9f}\n")
    (build / "stages.ffconcat").write_text("ffconcat version 1.0\n" + "".join(paths)
                                         + f"file {path}\noption framerate {FPS}\n")
    timeline["stages"] = [count for count, _ in scenes]
    (build / "timeline.json").write_text(json.dumps(timeline, ensure_ascii=False, indent=2) + "\n")
    print(f"{track}: {frames/FPS:.3f}s prepared", flush=True)


def export(build):
    timeline = json.loads((build / "timeline.json").read_text())
    frames = timeline["frames"]
    video = build / "preview.mp4"
    command("ffmpeg", "-v", "error", "-n", "-threads", "2", "-f", "concat", "-safe", "0", "-i",
            str(build / "stages.ffconcat"), "-i", str(build / "mix.wav"), "-vf", "fps=24,format=yuv420p",
            "-t", f"{frames/FPS:.9f}", "-c:v", "libx264", "-threads", "3", "-preset", "fast", "-crf", "18",
            "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", str(video))
    command("ffmpeg", "-v", "error", "-xerror", "-threads", "2", "-i", str(video), "-f", "null", "-")
    probe = json.loads(command("ffprobe", "-v", "error", "-show_streams", "-of", "json", str(video)))
    stream = probe["streams"][0]
    assert (stream["width"], stream["height"], stream["r_frame_rate"], int(stream["nb_frames"])) == (*SIZE, "24/1", frames)
    mixed, _ = sf.read(build / "mix.wav", dtype="float32")
    decoded = np.frombuffer(command("ffmpeg", "-v", "error", "-i", str(video), "-map", "0:a:0",
                                    "-f", "f32le", "-"), dtype="<f4")
    assert abs(len(decoded)-len(mixed)) < 2048
    n = min(len(decoded), len(mixed))
    correlation = float(np.corrcoef(decoded[:n], mixed[:n])[0, 1])
    assert correlation > .995, correlation
    for event in timeline["events"]:
        if not event["speech_samples"] and event["frames"] >= 24:
            a, z = event["start"] * FRAME + 2048, (event["start"] + event["frames"]) * FRAME - 2048
            assert float(np.abs(decoded[a:z]).max()) < .0005, event["name"]
    boundaries = np.cumsum([0] + timeline["stages"]).tolist()
    indexes = sorted({f for b in boundaries for f in (b-1, b) if 0 <= f < frames})
    expr = "+".join(f"eq(n\\,{f})" for f in indexes)
    w, h = 162, 288
    rgb = np.frombuffer(command("ffmpeg", "-v", "error", "-threads", "2", "-i", str(video), "-an",
                                "-vf", f"select={expr},scale={w}:{h},format=rgb24", "-fps_mode", "vfr",
                                "-f", "rawvideo", "-"), dtype=np.uint8).reshape(len(indexes), h, w, 3)
    errors = []
    for f, actual in zip(indexes, rgb):
        i = int(np.searchsorted(boundaries, f, side="right") - 1)
        expected = np.array(Image.open(build / f"stage-{i:02}.png").resize((w, h), Image.Resampling.BICUBIC))
        errors.append(float(np.abs(actual.astype(np.int16)-expected).mean()))
    assert max(errors) < 4, (max(errors), indexes[errors.index(max(errors))])
    (build / "verification.json").write_text(json.dumps(
        dict(frames=frames, seconds=frames/FPS, full_decode=True, audio_correlation=correlation,
             max_frame_error=max(errors), boundary_frames=indexes,
             sha256=hashlib.sha256(video.read_bytes()).hexdigest()), indent=2) + "\n")
    selected = [e["start"] for e in timeline["events"]]
    sheet = Image.new("RGB", (w*5, h*math.ceil(len(selected)/5)), "#111926")
    for i, f in enumerate(selected):
        sheet.paste(Image.fromarray(rgb[indexes.index(f)]), (i%5*w, i//5*h))
    sheet.save(build / "review.jpg", quality=92)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("stage", choices=("prepare", "export"))
    parser.add_argument("track", choices=tuple(COLORS))
    parser.add_argument("build", type=Path)
    args = parser.parse_args()
    if args.stage == "prepare":
        prepare(args.track, args.build, json.loads((HERE / "day-01.json").read_text())[args.track])
    else:
        export(args.build)


if __name__ == "__main__":
    main()
