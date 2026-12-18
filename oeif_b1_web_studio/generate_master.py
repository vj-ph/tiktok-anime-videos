#!/usr/bin/env python3
"""Generate a 3:4 symmetrical front-facing Live2D master portrait using Nano Banana 3."""

import argparse
import base64
import json
import os
import sys
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent
URL = "https://generativelanguage.googleapis.com/v1beta/interactions"
MODEL = os.environ.get("NB3_MODEL", "gemini-nano-banana-3")

LEA_PROMPT = (
    "Modern warm anime-editorial character design portrait of 'Lea', a friendly 26-year-old "
    "Austrian woman wearing a cozy terracotta knit cardigan over a soft cream blouse. "
    "Warm chestnut-brown hair with soft side-swept bangs and a low side ponytail, expressive warm hazel eyes, "
    "small gold stud earrings. Strictly symmetrical front-facing upper-body portrait from head to waist "
    "in a neutral relaxed A-pose, shoulders level, looking directly straight ahead at the camera, "
    "both eyes open and clear, gentle closed-mouth smile. Clean crisp cel-shaded anime illustration lineart "
    "suitable for Live2D rigging, soft warm lighting, completely plain flat solid off-white background (#f7f4ee), "
    "no drop shadows on the background, no props, no text, no watermark, centered with generous headroom."
)


def load_api_key() -> str:
    key = os.environ.get("GEMINI_API_KEY", "").strip()
    if key:
        return key
    for env_path in (ROOT / ".env.local", ROOT.parent / ".env.local", ROOT.parent / ".env"):
        if env_path.is_file():
            for line in env_path.read_text(encoding="utf-8").splitlines():
                line = line.strip()
                if not line or line.startswith("#"):
                    continue
                if line.startswith("export "):
                    line = line[len("export "):].strip()
                if line.startswith("GEMINI_API_KEY="):
                    val = line.split("=", 1)[1].strip().strip('"').strip("'")
                    if val:
                        return val
    return ""


def find_images(node, out):
    if isinstance(node, dict):
        if node.get("type") == "image" and isinstance(node.get("data"), str):
            out.append(node)
            return
        for v in node.values():
            find_images(v, out)
    elif isinstance(node, list):
        for v in node:
            find_images(v, out)


PRESETS = {
    "lea": LEA_PROMPT,
    "samir": (
        "Using the attached image ONLY as an art-style, line-weight, cel-shading, framing, and scale reference "
        "(matching the exact head-to-waist framing, headroom, shoulder height, clean crisp anime-editorial lineart, "
        "warm soft cel shading, and plain flat off-white background #f7f4ee), create a completely new character:\n"
        "'Samir', a friendly 28-year-old man living in Austria, warm olive-tan skin, neat dark wavy short hair "
        "with soft layered strands, expressive warm dark brown eyes, very light clean jawline contour (clean-shaven "
        "around the mouth for easy Live2D lip-sync). He wears a casual deep-teal unbuttoned overshirt/jacket over "
        "a crisp off-white crewneck t-shirt. Strictly symmetrical front-facing upper-body portrait from head to waist "
        "in a neutral relaxed A-pose, arms slightly away from torso, shoulders level, looking directly straight ahead "
        "at the camera, both eyes open and clear, gentle closed-mouth smile. Completely plain flat solid off-white "
        "background (#f7f4ee), no drop shadows on background, no props, no text, no watermark."
    ),
    "prueferin": (
        "Using the attached image ONLY as an art-style, line-weight, cel-shading, framing, and scale reference "
        "(matching the exact head-to-waist framing, headroom, shoulder height, clean crisp anime-editorial lineart, "
        "warm soft cel shading, and plain flat off-white background #f7f4ee), create a completely new character:\n"
        "'Prüferin', a warm, approachable 44-year-old Austrian female German-exam examiner with light warm skin, "
        "neat shoulder-length rich dark-auburn layered bob hair with soft side-swept bangs, warm calm grey-green eyes, "
        "NO glasses (clear unobstructed eyes for Live2D rigging), small pearl stud earrings. She wears a tailored "
        "dark slate-navy blazer open over a soft ivory blouse. Strictly symmetrical front-facing upper-body portrait "
        "from head to waist in a neutral relaxed A-pose, arms slightly away from torso, shoulders level, looking directly "
        "straight ahead at the camera, both eyes open and clear, warm encouraging closed-mouth smile. Completely plain "
        "flat solid off-white background (#f7f4ee), no drop shadows on background, no props, no text, no watermark."
    ),
}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--name", default="lea")
    parser.add_argument("--prompt", default=None)
    parser.add_argument("--style-ref", default=None)
    parser.add_argument("--out", default=None)
    args = parser.parse_args()

    prompt = args.prompt or PRESETS.get(args.name, LEA_PROMPT)
    out_path = Path(args.out or str(ROOT / "characters" / "masters" / f"{args.name}.png"))

    key = load_api_key()
    if not key:
        print("ERROR: GEMINI_API_KEY not found in env or oeif_b1_web_studio/.env.local", file=sys.stderr)
        sys.exit(2)

    out_path.parent.mkdir(parents=True, exist_ok=True)

    inputs = []
    if args.style_ref:
        ref_bytes = Path(args.style_ref).read_bytes()
        inputs.append({"type": "image", "mime_type": "image/png", "data": base64.b64encode(ref_bytes).decode()})
    inputs.append({"type": "text", "text": prompt})

    body = {
        "model": MODEL,
        "input": inputs,
        "generation_config": {"thinking_level": "high"},
        "response_format": {
            "type": "image",
            "aspect_ratio": "3:4",
            "mime_type": "image/png",
            "image_size": "2K",
        },
    }
    req = urllib.request.Request(
        URL,
        data=json.dumps(body).encode("utf-8"),
        headers={
            "x-goog-api-key": key,
            "Content-Type": "application/json",
            "Api-Revision": "2026-05-20",
        },
    )
    print(f"Calling {MODEL} for {args.name} master portrait (3:4, 2K)...", flush=True)
    try:
        with urllib.request.urlopen(req, timeout=300) as resp:
            data = json.load(resp)
    except urllib.error.HTTPError as e:
        err = e.read().decode("utf-8", "replace")
        print(f"HTTP {e.code}: {err[:500]}", file=sys.stderr)
        sys.exit(1)

    images = []
    find_images(data.get("steps", data), images)
    if not images:
        print("ERROR: No image returned in response.", file=sys.stderr)
        sys.exit(1)

    raw_bytes = base64.b64decode(images[-1]["data"])
    out_path.write_bytes(raw_bytes)
    print(f"SAVED {out_path} ({len(raw_bytes)} bytes)")


if __name__ == "__main__":
    main()
