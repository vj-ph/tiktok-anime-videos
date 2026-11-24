"""Build frame-clock dialogue shots from measured voice activity and Three.js poses."""
import json
from pathlib import Path
import subprocess
import sys

import numpy as np
import soundfile as sf

from preview import FPS, FRAME, RATE


def render(build):
    timeline = json.loads((build / "timeline.json").read_text())
    pcm, rate = sf.read(build / "mix.wav", dtype="float32")
    assert rate == RATE and pcm.shape == (timeline["frames"] * FRAME,)
    rows = ["ffconcat version 1.0"]
    audit = {}
    for event in timeline["events"]:
        speaker = {None: 0, "examiner": 1, "candidate": 2}[event["speaker"]]
        start, length = event["start"], event["frames"]
        counts = [0, 0, 0]
        mouth_frames = 0
        peak_shapes = set()
        for i in range(0, length, 2):
            step = min(2, length - i)
            samples = pcm[(start+i)*FRAME:(start+i+step)*FRAME]
            rms = float(np.sqrt(np.mean(samples ** 2)))
            who = speaker if i * FRAME < event["samples"] else 0
            mouth = min(4, round(rms**.55 * 11)) if who and rms > .009 else 0
            phase = ((start+i)//6)%16
            path = f"scene/pose-{phase}-{who}-{mouth}.jpg"
            assert (build / path).is_file()
            rows.extend((f"file {path}", "option framerate 24", f"duration {step/FPS:.9f}"))
            counts[who] += step
            if mouth:
                mouth_frames += step
                peak_shapes.add(mouth)
        if speaker:
            assert mouth_frames > 0 and len(peak_shapes) >= 2, event
        assert counts[3-speaker] == 0 if speaker else sum(counts[1:]) == 0
        audit[event["name"]] = dict(frames_by_pose=counts, mouth_frames=mouth_frames)
    rows.extend((f"file {path}", "option framerate 24"))
    (build / "scene.ffconcat").write_text("\n".join(rows) + "\n")
    subprocess.run(["ffmpeg", "-v", "error", "-n", "-f", "concat", "-safe", "0", "-i", "scene.ffconcat",
                    "-vf", "fps=24,format=yuv420p", "-frames:v", str(timeline["frames"]),
                    "-c:v", "libx264", "-threads", "2", "-preset", "veryfast", "-crf", "18",
                    "scene.mp4"], cwd=build, check=True)
    total = subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "v:0",
             "-show_entries", "stream=nb_frames", "-of", "csv=p=0", str(build / "scene.mp4")])
    assert int(total) == timeline["frames"]
    (build / "character-timing.json").write_text(json.dumps(audit, indent=2) + "\n")


if __name__ == "__main__":
    render(Path(sys.argv[1]).resolve())
