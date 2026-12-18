#!/usr/bin/env python3
"""Generate 4 original 1K scene images for December 2026 Live2D speaking simulations via Gemini NB3.
Strictly <= 10 images (4 total):
  1. oeif_b1_bild_dec.jpg   (4:3, 1K) — Viennese public library winter afternoon (ÖIF B1 Teil 2)
  2. fide_a2_bild_dec.jpg   (4:3, 1K) — Swiss municipal registration desk (fide A2 Aufgabe 1)
  3. tef_sec_a_dec.jpg      (16:9, 1K) — Montreal Parc Saint-Laurent illuminated outdoor skating rink
  4. tef_sec_b_dec.jpg      (16:9, 1K) — Warm Montreal community winter kitchen volunteers
"""

import base64
import json
import os
import sys
import urllib.error
import urllib.request
from io import BytesIO
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent
OUT_DIR = ROOT / "assets" / "speaking_dec"
URL = "https://generativelanguage.googleapis.com/v1beta/interactions"
MODEL = os.environ.get("NB3_MODEL", "gemini-nano-banana-3")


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


IMAGES = [
    (
        "oeif_b1_bild_dec.jpg",
        "4:3",
        "Naturalistic warm editorial photograph of a cozy Austrian public city library in Vienna on a winter afternoon. "
        "In the foreground at a bright oak reading table, a young woman in a burgundy knit sweater is reading a hardcover book "
        "next to a notebook and a laptop, while an older gentleman in glasses and a grey wool cardigan browses tall wooden bookshelves "
        "in the mid-ground. Warm pendant lamps glow above, winter coats hang on the chair backs, and tall arched windows reveal soft "
        "snow-dusted trees outside. Clear foreground, midground, and background details suitable for a German B1 exam picture description. "
        "Photorealistic documentary photography, natural daylight, NO text, NO signs with readable letters, NO watermark.",
    ),
    (
        "fide_a2_bild_dec.jpg",
        "4:3",
        "Naturalistic bright editorial photograph of a clean modern Swiss municipal administration office reception counter "
        "(Einwohnerkontrolle) in daylight. Behind a neat light-oak desk with a computer monitor and tidy folders, a friendly middle-aged "
        "female clerk is reviewing a passport and a printed registration form. Across the desk sits a smiling young man in a neat winter "
        "jacket holding a folder with documents. Clean Swiss architectural interior with white walls, light wood slats, a round wall clock, "
        "and a small potted plant. Clear everyday details suitable for a Swiss fide A2 picture description exam. "
        "Photorealistic documentary photography, NO readable text, NO logos, NO watermark.",
    ),
    (
        "tef_sec_a_dec.jpg",
        "16:9",
        "Warm inviting editorial photograph of an illuminated outdoor winter ice skating rink in a Montreal neighbourhood park at dusk. "
        "Adults and beginners in cozy winter coats, toques, and scarves are gliding happily on fresh ice under warm string lights, "
        "with a small wooden skate-rental chalet glowing softly beside snow-covered evergreen trees. "
        "Crisp documentary winter photography, warm golden twilight atmosphere, NO text, NO signage letters, NO watermark.",
    ),
    (
        "tef_sec_b_dec.jpg",
        "16:9",
        "Warm inviting editorial photograph of friendly diverse adult volunteers cooking together in a bright Montreal neighbourhood "
        "community kitchen in winter. Three smiling friends wearing aprons are chopping colourful root vegetables and stirring a big pot "
        "of hearty soup at a clean stainless-steel and wood counter, with warm coffee mugs nearby and snowy windows in the background. "
        "Authentic documentary photography, warm welcoming light, NO text, NO logos, NO watermark.",
    ),
]


def main():
    key = load_api_key()
    if not key:
        print("ERROR: GEMINI_API_KEY not found", file=sys.stderr)
        sys.exit(2)
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    for fname, ratio, prompt in IMAGES:
        out_path = OUT_DIR / fname
        if out_path.is_file() and out_path.stat().st_size > 20_000:
            print(f"SKIP existing {out_path}")
            continue
        body = {
            "model": MODEL,
            "input": [{"type": "text", "text": prompt}],
            "generation_config": {"thinking_level": "high"},
            "response_format": {
                "type": "image",
                "aspect_ratio": ratio,
                "mime_type": "image/png",
                "image_size": "1K",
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
        print(f"Generating {fname} ({ratio}, 1K)...", flush=True)
        try:
            with urllib.request.urlopen(req, timeout=300) as resp:
                data = json.load(resp)
        except urllib.error.HTTPError as e:
            err = e.read().decode("utf-8", "replace")
            print(f"HTTP {e.code} for {fname}: {err[:500]}", file=sys.stderr)
            sys.exit(1)

        imgs = []
        find_images(data.get("steps", data), imgs)
        if not imgs:
            print(f"ERROR: No image returned for {fname}", file=sys.stderr)
            sys.exit(1)
        raw = base64.b64decode(imgs[-1]["data"])
        im = Image.open(BytesIO(raw)).convert("RGB")
        im.save(out_path, "JPEG", quality=92, optimize=True)
        print(f"SAVED {out_path} ({im.size[0]}x{im.size[1]}, {out_path.stat().st_size // 1024} KB)", flush=True)


if __name__ == "__main__":
    main()
