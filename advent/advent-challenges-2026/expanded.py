import argparse
import hashlib
import json
import math
from pathlib import Path
import re
import subprocess

import numpy as np
from PIL import Image, ImageDraw
import soundfile as sf

from preview import COLORS, FPS, FRAME, RATE, SIZE, command, font
from revision import build_script

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def board(track, event, cover=None):
    bg, panel, accent = COLORS[track]
    im = Image.new("RGB", SIZE, bg)
    d = ImageDraw.Draw(im)
    for i in range(90):
        x, y = (73 * i * i + 89) % 1080, (i * 131 + 45) % 1920
        d.ellipse((x, y, x + 3 + i % 4, y + 3 + i % 4), fill=panel)

    def wrapped(text, y, px, fill, bold=False):
        face = font(px, bold)
        line = ""
        for token in re.findall(r"\S+(?:\s+[:;!?»])?", text):
            trial = f"{line} {token}".strip()
            if line and d.textlength(trial, font=face) > 678:
                d.text((132, y), line, font=face, fill=fill, anchor="lt")
                y += px + 9
                line = token
            else:
                line = trial
        if line:
            assert d.textlength(line, font=face) <= 678, line
            d.text((132, y), line, font=face, fill=fill, anchor="lt")
        return y + px + 9

    label = {"german": "DTZ / ÖIF B1 · HÖREN", "tcf": "TCF IRN · EXPRESSION ORALE",
             "tef": "TEF CANADA · EXPRESSION ORALE A"}[track]
    wrapped(label, 233, 32, accent, True)
    wrapped("01 / 14  ·  1. DEZEMBER" if track == "german" else "01 / 14  ·  1 DÉCEMBRE",
            288, 25, "#ffeee3")
    name = event["name"]
    y = 410 if track == "german" else 827
    d.rounded_rectangle((94, y-28, 850, 1330), 34, fill="#131b2b", outline=panel, width=4)
    if track == "german" and name[-1:].isdigit() and not name.startswith("book"):
        phase = next((title for prefix, title in (
            ("read", "LESEN"), ("start", "HÖREN"), ("msg", "HÖREN"), ("clue", "HÖREN"),
            ("end", "HÖREN"), ("think", "ANTWORT WÄHLEN"), ("replay", "SCHLÜSSELSTELLE"))
                      if name.startswith(prefix)), "AUFLÖSUNG")
        y = wrapped(f"{phase}  ·  {name[-1]} / 3", y, 29, accent, True) + 35
    y = wrapped(event["heading"], y, 49 if track == "german" else 43, "#fff5e8", True) + 24
    for row in event["rows"]:
        y = wrapped(row, y, 34, "#e1e9fa") + 17
    if cover:
        with Image.open(cover) as image:
            image = image.convert("RGB")
            image.thumbnail((260, min(330, 1300-y)))
            im.paste(image, (132, y))
    assert y <= (1135 if event["timer"] else 1320), (track, event["name"], y)
    return im


def ass_time(frame):
    centis = frame * 100 // FPS
    minutes, s = divmod(centis, 6000)
    seconds, fraction = divmod(s, 100)
    return f"0:{minutes:02}:{seconds:02}.{fraction:02}"


def lines_for(text, max_width=None):
    line = []
    for i, word in enumerate(text.split()):
        trial = " ".join([*(w for _, w in line), word])
        too_wide = font(43, True).getlength(trial) > max_width if max_width else len(trial) > 35
        if line and too_wide and any(c.isalnum() for c in word):
            yield line
            line = []
        line.append((i, word))
    if line:
        yield line


def subtitle_events(start, count, text, words, position=None):
    for line in lines_for(text, 650 if position else None):
        actual = [(i, words[i]) for i, word in line if any(c.isalnum() for c in word)]
        if not actual:
            continue
        ranges = [(min(count-1, math.ceil(w["start"]*FPS)),
                   min(count, max(math.ceil(w["start"]*FPS)+1, math.ceil(w["end"]*FPS))), i)
                  for i, w in actual]
        boundaries = sorted({t for a,z,_ in ranges for t in (a,z)})
        for a,z in zip(boundaries,boundaries[1:]):
            active = next((i for p,q,i in ranges if p <= a < q), None)
            shown = " ".join((r"{\c&H77E8FF&}" + w + r"{\c}" if i == active else w) for i,w in line)
            if position:
                shown = rf"{{\an7\pos({position[0]},{position[1]})\fs43}}" + shown
            yield (start+a, start+z, "Speech", shown)


def promotions(track, events):
    if track == "german":
        events = [e for e in events if e["name"] != "book3"]
        next(e for e in events if e["name"] == "book2")["heading"] = "DTZ B1 · Sprechen + Schreiben"
    elif track == "tcf":
        promo = events[-1]
        promo["heading"] = "Notre guide TCF IRN B1"
        events.append(dict(name="book-b2", heading="Notre guide TCF IRN B2",
                           rows=("Amazon · amzn.eu/d/06vVUKkE",), seconds=6, tail=0,
                           timer=False, effect=None, clips=()))
    else:
        events[-1]["rows"] = ("Amazon · amzn.eu/d/0ikIifHf",)
    return events


def _slice_excerpt(pcm, words, clue_text):
    tokens = [w["word"] for w in words]
    target = clue_text.split()
    start_idx = next((k for k in range(len(tokens) - len(target) + 1)
                      if tokens[k:k + len(target)] == target), None)
    assert start_idx is not None, (clue_text, tokens)
    start_sec = max(0.0, words[start_idx]["start"] - 0.08)
    end_sec = min(len(pcm) / RATE, words[start_idx + len(target) - 1]["end"] + 0.14)
    a = int(round(start_sec * RATE))
    b = max(a + int(0.25 * RATE), int(round(end_sec * RATE)))
    sub = pcm[a:b].astype(np.float32).copy()
    fade = min(len(sub) // 4, int(0.03 * RATE))
    if fade > 0:
        ramp = np.linspace(0.0, 1.0, fade, dtype=np.float32)
        sub[:fade] *= ramp
        sub[-fade:] *= ramp[::-1]
    return np.clip(np.round(sub), -32768, 32767).astype(np.int16)


def prepare(track, build, redesign=False, direct_titles=False, dialogue=False, natural_cta=False,
            exercise_lead_in=False, reading_countdown=False, day_two=False, day=None):
    import torch
    import whisperx
    from faster_whisper import WhisperModel
    from huggingface_hub import snapshot_download

    torch.set_num_threads(2)
    lang = "de" if track == "german" else "fr"
    if day:
        import redesign as layout
        from week import build_script as calendar
        speech, events = calendar(day, track)
        redesign = True
    elif day_two:
        import redesign as layout
        from day_two import build_script as second_day
        speech, events = second_day(track)
        redesign = True
    elif dialogue:
        import redesign as layout
        from revision_six import build_script as revised_script
        speech, events = revised_script(track, natural_cta, exercise_lead_in, reading_countdown)
        redesign = True
    elif redesign:
        import redesign as layout
        from revision_four import build_script as revised_script
        speech, events = revised_script(track, direct_titles)
    else:
        speech, events = build_script(track)
        events = promotions(track, events)
    cached_review = build / "cached-speech-review.json"
    prior = HERE.parent / "build" / ("advent-day-01-preview-r8" if reading_countdown else
            "advent-day-01-preview-r7" if exercise_lead_in else
            "advent-day-01-preview-r6" if natural_cta else
            "advent-day-01-preview-r5" if dialogue else
            "advent-day-01-preview-r4" if direct_titles else "advent-day-01-preview-r3") / track
    old_evidence = (json.loads(cached_review.read_text()) if cached_review.is_file() else
                    json.loads((prior / "speech-review.json").read_text())
                    if redesign and not day_two and not day and (prior / "speech-review.json").is_file() else {})
    asr = None
    model, meta = None, None
    takes, evidence = {}, {}
    source = HERE / ("day_two.py" if day_two else "revision_six.py" if dialogue else
                     "revision_four.py" if redesign else "revision.py")
    binding = json.loads((build / "speech-inputs.json").read_text())
    if day:
        from week import script_digest
        assert binding["script_sha256"] == script_digest(day, track)
    else:
        assert binding["script_sha256"] == sha(source)
    for i, (name, (_, text)) in enumerate(speech.items()):
        path = build / "speech" / f"{i:02}.wav"
        pcm, rate = sf.read(path, dtype="int16")
        peak = int(np.abs(pcm.astype(np.int32)).max())
        assert rate == RATE and pcm.ndim == 1 and peak > 1800, name
        assert .16 * len(text.split()) <= len(pcm)/RATE <= 1.0 * len(text.split()) + 2, name
        old = old_evidence.get(name)
        if old and old["text"] == text and old["sha256"] == sha(path):
            takes[name], evidence[name] = pcm, old
            continue
        if asr is None:
            asr = WhisperModel(snapshot_download("Systran/faster-whisper-small", local_files_only=True),
                               device="cpu", compute_type="int8", cpu_threads=2)
            model, meta = whisperx.load_align_model(language_code=lang, device="cpu")
        segments, _ = asr.transcribe(str(path), language=lang, condition_on_previous_text=False, beam_size=5)
        recognized = " ".join(s.text.strip() for s in segments)
        recording = whisperx.load_audio(str(path))
        alignment_text = " ".join(text.split())
        aligned = whisperx.align([dict(start=0,end=len(recording)/16000,text=alignment_text)], model,meta,recording,"cpu")
        words = aligned["word_segments"]
        missing = [w["word"] for w in words if any(c.isalnum() for c in w["word"]) and "start" not in w]
        assert [w["word"] for w in words] == text.split() and not missing, (name, missing, words)
        takes[name] = pcm
        evidence[name] = dict(text=text, recognized=recognized, sha256=sha(path), words=words)
        print(track, name, recognized, flush=True)
    (build / "speech-review.json").write_text(json.dumps(evidence, ensure_ascii=False, indent=2)+"\n")
    cues = {}
    if any(e.get("effect") in ("start", "remove") for e in events):
        sfx = ROOT / "listening_2d/assets/sfx"
        registry = json.loads((sfx / "sources.json").read_text())
        for key, name in (("start", registry["selected_cues"]["start"]), ("remove", registry["selected_cues"]["reveal"])):
            path = sfx / name
            assert sha(path) == next(a["sha256"] for a in registry["assets"] if a["file"] == name)
            cues[key] = np.frombuffer(command("ffmpeg","-v","error","-i",str(path),"-af",
                "atempo=0.8,aecho=0.8:0.88:31|53:0.13|0.08,volume=1.65","-ac","1","-ar",str(RATE),
                "-f","s16le","-"), dtype="<i2")
    excerpts = {}
    for e in events:
        if e.get("excerpt_from"):
            rec_name, clue_text = e["excerpt_from"]
            excerpts[e["name"]] = _slice_excerpt(takes[rec_name], evidence[rec_name]["words"], clue_text)

    def raw_for(e):
        if e["clips"]:
            return takes[e["clips"][0]]
        if e["name"] in excerpts:
            return excerpts[e["name"]]
        return cues.get(e["effect"], np.zeros(0, dtype="int16"))

    def total_frames():
        return sum(round(e["seconds"] * FPS) + round(e["tail"] * FPS) + math.ceil(len(raw_for(e)) / FRAME)
                   for e in events)

    ffconcat, audio, timeline, subs = [], [], [], []
    estimated = total_frames()
    if estimated <= 122 * FPS:
        needed = (124 * FPS - estimated) / FPS
        timer_targets = [e for e in events if e["timer"] and (e.get("extend") if day else e["name"].startswith(("think", "pause", "challenge")))]
        for e in timer_targets:
            room = max(0.0, 20.0 - e["seconds"])
            add = min(room, needed / max(1, len(timer_targets)))
            e["seconds"] += add
        estimated = total_frames()
        if estimated <= 122 * FPS:
            needed = (124 * FPS - estimated) / FPS
            tail_targets = [e for e in events if not e["timer"] and (e["clips"] or e["name"] in excerpts)
                            and not e["name"].startswith(("opening", "recording", "msg", "clue", "end"))]
            if not tail_targets:
                tail_targets = [events[-1]]
            share = needed / len(tail_targets)
            for e in tail_targets:
                e["tail"] += share
    for e in events:
        if e["timer"]:
            assert e["seconds"] <= 20.5, (track, day, e["name"], e["seconds"])
    clock = 0
    for i, event in enumerate(events):
        name = event["name"]
        clips = event["clips"]
        raw = raw_for(event)
        count = round(event["seconds"]*FPS) + math.ceil(len(raw)/FRAME) + round(event["tail"]*FPS)
        assert count > 0
        audio.append(np.pad(raw, (0,count*FRAME-len(raw))))
        path = f"card-{i:02}.png"
        cover = build/"covers"/f"{name}.jpg"
        body_text = evidence[clips[0]]["text"] if clips else ""
        card = (layout.board(track, event, build, body_text=body_text)
                if redesign else board(track,event,cover if cover.is_file() else None))
        card.save(build/path)
        ffconcat.append(f"file {path}\noption framerate 24\nduration {count/FPS:.9f}\n")
        timeline.append(dict(name=name,start=clock,frames=count,samples=len(raw),
                             effect=event["effect"],timer=event["timer"],
                             hide_scene=bool(event.get("hide_scene"))))
        if dialogue or day:
            timeline[-1]["speaker"] = event["speaker"]
        if (clips and not event.get("hide_captions")
                and not name.startswith("replay")
                and not (track == "german" and re.match(r"(msg|clue|end)\d", name))):
            entry = evidence[clips[0]]
            if redesign and (layout.title_only(track, name) or event.get("highlight_heading")):
                subs.extend(layout.title_subtitles(clock, count, event, entry["words"]))
            elif redesign:
                subs.extend(layout.body_subtitles(clock, count, track, event, entry["text"], entry["words"]))
            else:
                subs.extend(subtitle_events(clock,count,entry["text"],entry["words"],None))
        if event["timer"]:
            for f in range(count):
                whole = math.ceil((count-f)/FPS)
                subs.append((clock+f,clock+f+1,"Timer",rf"{{\an7\pos(132,{1190 if day else 1152})\fs{38 if day else 48}}}{whole:02}"))
                for width,color in ((682,"293A51"),(max(1,round(682*(count-f)/count)),"77E8FF")):
                    subs.append((clock+f,clock+f+1,"Timer",rf"{{\an7\pos(132,1233)\1c&H{color}&\p1}}m 0 0 l {width} 0 l {width} 15 l 0 15"))
        clock += count
    assert 120*FPS < clock < 180*FPS, (track, clock/FPS)
    (build/"cards.ffconcat").write_text("ffconcat version 1.0\n"+"".join(ffconcat)+f"file {path}\noption framerate 24\n")
    sf.write(build/"mix.wav",np.concatenate(audio),RATE,subtype="PCM_16")
    header = """[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 2
[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Speech,DejaVu Sans,47,&H00FFF6EA,&H0077E8FF,&H00192435,&H00201718,-1,0,0,0,100,100,0,0,3,11,0,2,106,223,450,1
Style: Timer,DejaVu Sans,48,&H00FFF6EA,&H0077E8FF,&H00192435,&H00000000,-1,0,0,0,100,100,0,0,1,0,0,7,0,0,0,1
[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    if redesign:
        header = header.replace(",3,11,0,2,106,223,450,1", ",1,0,0,2,106,223,450,1")
    subs.sort(key=lambda row: row[0])
    (build/"captions.ass").write_text(header+"".join(
        f"Dialogue: 0,{ass_time(a)},{ass_time(z)},{style},,0,0,0,,{text}\n" for a,z,style,text in subs))
    (build/"timeline.json").write_text(json.dumps(dict(frames=clock,seconds=clock/FPS,events=timeline),indent=2)+"\n")
    print(track,clock/FPS,flush=True)


def export(track, build, day_two=False, day=None):
    timeline = json.loads((build/"timeline.json").read_text())
    inputs = ["-f","concat","-safe","0","-i","cards.ffconcat"]
    scene = (build/"scene.mp4").is_file() if day else track != "german" and not day_two
    if scene:
        inputs += ["-stream_loop","-1","-i","scene.mp4"]
    hide_expr = "+".join(f"between(n,{e['start']},{e['start']+e['frames']-1})"
                         for e in timeline["events"] if e.get("hide_scene"))
    enable = f":enable='not({hide_expr})'" if hide_expr else ""
    graph = (f"[0:v]fps=24[base];[base][1:v]overlay=94:345{enable},ass=captions.ass[v]"
             if scene else "[0:v]fps=24,ass=captions.ass[v]")
    subprocess.run(["ffmpeg","-v","error","-n",*inputs,"-i","mix.wav","-filter_complex_threads","2",
                    "-filter_complex",graph,"-map","[v]","-map",f"{2 if scene else 1}:a",
                    "-t",f"{timeline['seconds']:.9f}","-c:v","libx264","-threads","3","-preset","veryfast",
                    "-crf","20","-pix_fmt","yuv420p","-c:a","aac","-b:a","192k","-movflags","+faststart",
                    "preview.mp4"],cwd=build,check=True)
    video = build/"preview.mp4"
    command("ffmpeg","-v","error","-xerror","-threads","2","-i",str(video),"-f","null","-")
    streams = json.loads(command("ffprobe","-v","error","-show_streams","-of","json",str(video)))["streams"]
    v,a=streams
    assert (v["width"],v["height"],v["r_frame_rate"],int(v["nb_frames"])) == (1080,1920,"24/1",timeline["frames"])
    assert all(120<float(s["duration"])<180 for s in streams)
    mixed,_=sf.read(build/"mix.wav",dtype="float32")
    decoded=np.frombuffer(command("ffmpeg","-v","error","-i",str(video),"-map","0:a:0","-f","f32le","-"),dtype="<f4")
    n=min(len(decoded),len(mixed))
    corr=float(np.corrcoef(decoded[:n],mixed[:n])[0,1])
    assert corr>.995 and abs(len(decoded)-len(mixed))<2048
    boundaries = {0}
    for event in timeline["events"]:
        start=event["start"]
        boundaries.update((max(0,start-1),start))
        if event["samples"] == 0:
            a,z=start*FRAME+2048,(start+event["frames"])*FRAME-2048
            assert np.abs(decoded[a:z]).max()<.0005,event
    timer_events = [e for e in timeline["events"] if e["timer"]]
    timer_points = [(e["start"]+1, e["start"]+e["frames"]-2) for e in timer_events]
    timer_select = "+".join(f"eq(n\\,{f})" for pair in timer_points for f in pair)
    if timer_points:
        strip = np.frombuffer(command("ffmpeg","-v","error","-threads","2","-i",str(video),"-an","-vf",
            f"select={timer_select},crop=680:4:132:1238,format=rgb24","-fps_mode","vfr",
            "-f","rawvideo","-"), dtype=np.uint8).reshape(len(timer_points),2,4,680,3)
        bright = (strip[...,0] > 170) & (strip[...,1] > 140)
        assert np.all(bright[:,0].sum(axis=(1,2)) > 2400), "Countdown bar missing at start"
        assert np.all(bright[:,1].sum(axis=(1,2)) < 250), "Countdown bar did not empty"
    select="+".join(f"eq(n\\,{f})" for f in sorted(boundaries))
    command("ffmpeg","-v","error","-y","-threads","2","-i",str(video),"-an","-vf",
            f"select={select},scale=135:240,tile=8x{math.ceil(len(boundaries)/8)}",
            "-frames:v","1",str(build/"review.jpg"))
    (build/"verification.json").write_text(json.dumps(dict(seconds=timeline["seconds"],frames=timeline["frames"],
        sha256=sha(video),full_decode=True,audio_correlation=corr,review_frames=sorted(boundaries),
        timer_frames=timer_points),indent=2)+"\n")


if __name__ == "__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("stage",choices=("prepare","export"))
    parser.add_argument("track",choices=tuple(COLORS))
    parser.add_argument("build",type=Path)
    parser.add_argument("--redesign", action="store_true")
    parser.add_argument("--direct-titles", action="store_true")
    parser.add_argument("--dialogue", action="store_true")
    parser.add_argument("--natural-cta", action="store_true")
    parser.add_argument("--exercise-lead-in", action="store_true")
    parser.add_argument("--reading-countdown", action="store_true")
    parser.add_argument("--day-two", action="store_true")
    parser.add_argument("--day", type=int, choices=range(3, 15))
    args=parser.parse_args()
    if args.stage == "prepare":
        prepare(args.track, args.build.resolve(), args.redesign, args.direct_titles, args.dialogue,
                args.natural_cta,                 args.exercise_lead_in, args.reading_countdown, args.day_two, args.day)
    else:
        export(args.track, args.build.resolve(), args.day_two, args.day)
