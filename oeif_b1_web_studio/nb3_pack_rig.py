#!/usr/bin/env python3
"""Generalized Step 2: 1-call NB3 expression pass (1K closed eyes + A/I/U/O mouths),
nose/mouth separation, and tight-cropped Live2D rig.json packing for any character."""

import argparse
import base64
import hashlib
import io
import json
import os
import time
import urllib.error
import urllib.request
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent
URL = "https://generativelanguage.googleapis.com/v1beta/interactions"
MODEL = os.environ.get("NB3_MODEL", "gemini-nano-banana-3")

EXPR_PROMPT = (
    "Using this exact close-up of the anime character's head, return exactly 6 separate full-canvas "
    "registered PNGs in order for Live2D blinking and lip-sync. Keep the exact original position, scale, "
    "line weight, and colors of the character's eyes and mouth. Do NOT shift or rescale the head.\n\n"
    "Layer 0: the complete head with gently closed blinking eyes and a closed smile (reference composite).\n"
    "Layer 1: BOTH CLOSED BLINKING EYES ONLY on a transparent background — clean natural curved "
    "closed eyelashes matching the exact position, width, and dark color of the character's eyes in the input. "
    "No face skin, no eyebrows, no hair, no mouth.\n"
    "Layer 2: OPEN MOUTH 'A' ONLY on a transparent background — natural friendly wide-open speaking anime mouth "
    "at the exact mouth position (dark warm maroon interior, subtle white upper teeth edge, soft pink tongue at bottom, "
    "clean outline matching the character). NO nose, NO skin, NO eyes.\n"
    "Layer 3: OPEN MOUTH 'I' ONLY on a transparent background — wide horizontal smiling speaking mouth showing white upper teeth "
    "with a narrow vertical opening at the exact mouth position. NO nose, NO skin, NO eyes.\n"
    "Layer 4: OPEN MOUTH 'U' ONLY on a transparent background — small rounded pursed open speaking mouth at the exact mouth position. NO nose, NO skin, NO eyes.\n"
    "Layer 5: OPEN MOUTH 'O' ONLY on a transparent background — medium tall rounded oval open speaking mouth at the exact mouth position. NO nose, NO skin, NO eyes.\n\n"
    "Layers 1 to 5 must be transparent RGBA PNGs with clean antialiased edges, no white halo, no checkerboard, and nothing outside the specified feature."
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


def find_images(node, found):
    if isinstance(node, dict):
        if node.get("type") == "image" and isinstance(node.get("data"), str):
            found.append(node)
            return
        for v in node.values():
            find_images(v, found)
    elif isinstance(node, list):
        for v in node:
            find_images(v, found)


def call_nb3_expr(head_crop: Image.Image, raw_root: Path, key: str, image_size: str = "1K") -> list[Image.Image]:
    buf = io.BytesIO()
    head_crop.save(buf, "PNG")
    in_bytes = buf.getvalue()
    n_layers = 6
    h = hashlib.sha256(json.dumps([MODEL, URL, image_size, "1:1", n_layers, EXPR_PROMPT]).encode() + in_bytes).hexdigest()[:16]
    cache_dir = raw_root / "p5_expressions" / h
    cache_dir.mkdir(parents=True, exist_ok=True)
    cache_files = [cache_dir / f"layer_{i}.png" for i in range(n_layers)]
    if all(p.is_file() for p in cache_files):
        print(f"[{raw_root.name}/p5_expressions] cache hit ({cache_dir.name})", flush=True)
        return [Image.open(p).convert("RGBA") for p in cache_files]

    if not key:
        raise RuntimeError("GEMINI_API_KEY not set")
    (cache_dir / "input.png").write_bytes(in_bytes)
    body = {
        "model": MODEL,
        "input": [
            {"type": "image", "mime_type": "image/png", "data": base64.b64encode(in_bytes).decode()},
            {"type": "text", "text": EXPR_PROMPT},
        ],
        "generation_config": {"thinking_level": "high"},
        "response_format": {"type": "image", "aspect_ratio": "1:1", "mime_type": "image/png", "image_size": image_size},
    }
    payload = json.dumps(body).encode("utf-8")
    for attempt in range(1, 4):
        print(f"[{raw_root.name}/p5_expressions] calling {MODEL} ({image_size}, 6 layers, attempt {attempt})...", flush=True)
        t0 = time.time()
        try:
            req = urllib.request.Request(
                URL,
                data=payload,
                headers={"x-goog-api-key": key, "Content-Type": "application/json", "Api-Revision": "2026-05-20"},
            )
            with urllib.request.urlopen(req, timeout=600) as resp:
                data = json.load(resp)
        except urllib.error.HTTPError as e:
            err = e.read().decode("utf-8", "replace")[:400]
            print(f"[{raw_root.name}/p5_expressions] HTTP {e.code}: {err}", flush=True)
            if attempt == 3:
                raise
            time.sleep(10 * attempt)
            continue
        found = []
        find_images(data.get("steps", data), found)
        print(f"[{raw_root.name}/p5_expressions] returned {len(found)} images in {time.time() - t0:.1f}s", flush=True)
        if len(found) != n_layers:
            if attempt == 3:
                raise RuntimeError(f"Expected 6 layers, got {len(found)}")
            time.sleep(5)
            continue
        layers = []
        for i, node in enumerate(found):
            raw = base64.b64decode(node["data"])
            cache_files[i].write_bytes(raw)
            layers.append(Image.open(io.BytesIO(raw)).convert("RGBA"))
        return layers
    raise RuntimeError("p5_expressions failed")


def alpha_bbox(im: Image.Image, thresh: int = 16):
    arr = np.array(im.getchannel("A"))
    ys, xs = np.where(arr >= thresh)
    if len(xs) == 0:
        return None
    return int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1


def place_crop(layer: Image.Image, crop_box: list[int], full_size: tuple[int, int]) -> Image.Image:
    x0, y0, x1, y1 = crop_box
    canvas = Image.new("RGBA", full_size, (0, 0, 0, 0))
    resized = layer.resize((x1 - x0, y1 - y0), Image.Resampling.LANCZOS)
    canvas.paste(resized, (x0, y0), resized)
    return canvas


def isolate_region(im: Image.Image, box: tuple[int, int, int, int]) -> Image.Image:
    arr = np.array(im)
    mask = np.zeros(arr.shape[:2], dtype=bool)
    x0, y0, x1, y1 = box
    mask[max(0, y0):y1, max(0, x0):x1] = True
    arr[~mask] = 0
    return Image.fromarray(arr, "RGBA")


def split_nose_and_mouth(nm_im: Image.Image) -> tuple[Image.Image, Image.Image]:
    arr = np.array(nm_im)
    a = arr[:, :, 3]
    ys = np.where(a.max(axis=1) >= 20)[0]
    y_min, y_max = int(ys.min()), int(ys.max())
    mid0 = y_min + int((y_max - y_min) * 0.25)
    mid1 = y_min + int((y_max - y_min) * 0.75)
    row_sums = a[mid0:mid1].sum(axis=1)
    split_y = mid0 + int(np.argmin(row_sums))
    nose = arr.copy()
    nose[split_y:, :] = 0
    mouth = arr.copy()
    mouth[:split_y, :] = 0
    return Image.fromarray(nose, "RGBA"), Image.fromarray(mouth, "RGBA")


def recenter_mouth(mouth_im: Image.Image, target_cx: float, target_cy: float, max_w: int = 128) -> Image.Image:
    bb = alpha_bbox(mouth_im, 20)
    if not bb:
        return mouth_im
    crop = mouth_im.crop(bb)
    cw, ch = crop.size
    if cw > max_w:
        scale = max_w / cw
        crop = crop.resize((int(round(cw * scale)), int(round(ch * scale))), Image.Resampling.LANCZOS)
        cw, ch = crop.size
    out = Image.new("RGBA", mouth_im.size, (0, 0, 0, 0))
    px = int(round(target_cx - cw / 2))
    py = int(round(target_cy - ch * 0.34))
    out.paste(crop, (px, py), crop)
    return out


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--name", required=True)
    parser.add_argument("--expr-size", default="1K", choices=["1K", "2K"])
    args = parser.parse_args()

    name = args.name
    split_dir = ROOT / "characters" / "split" / name
    parts_src = split_dir / "parts"
    raw_root = ROOT / "characters" / "raw" / name
    rig_dir = ROOT / "characters" / "rig" / name
    rig_parts = rig_dir / "parts"
    rig_parts.mkdir(parents=True, exist_ok=True)

    manifest = json.loads((split_dir / "manifest.json").read_text(encoding="utf-8"))
    mw, mh = manifest["master_size"]
    head_crop_box = manifest["head_crop_box"]
    eye_split_x = manifest["eye_split_x"]

    master = Image.open(ROOT / "characters" / "masters" / f"{name}.png").convert("RGBA")
    head_crop = master.crop(head_crop_box)

    key = load_api_key()
    expr_raw = call_nb3_expr(head_crop, raw_root, key, image_size=args.expr_size)

    def load_p(fn):
        return Image.open(parts_src / f"{fn}.png").convert("RGBA")

    back_hair = load_p("01_back_hair")
    body_inner = load_p("02_body_inner")
    arm_R = load_p("03_arm_R")
    arm_L = load_p("03_arm_L")
    face_base = load_p("04_face_base")
    nose_mouth = load_p("05_nose_mouth")

    nose, mouth_C = split_nose_and_mouth(nose_mouth)
    mc_bb = alpha_bbox(mouth_C, 16)
    mc_cx = (mc_bb[0] + mc_bb[2]) / 2
    mc_cy = (mc_bb[1] + mc_bb[3]) / 2
    nose_bb = alpha_bbox(nose, 16)
    face_bb = manifest["part_boxes"]["04_face_base"]

    eyes_box = manifest["eyes_crop_box"]
    closed_eyes_full = isolate_region(
        place_crop(expr_raw[1], head_crop_box, (mw, mh)),
        (eyes_box[0], eyes_box[1], eyes_box[2], eyes_box[3]),
    )
    ce_arr = np.array(closed_eyes_full)
    ce_R = ce_arr.copy(); ce_R[:, eye_split_x:] = 0
    ce_L = ce_arr.copy(); ce_L[:, :eye_split_x] = 0
    eye_closed_R = Image.fromarray(ce_R, "RGBA")
    eye_closed_L = Image.fromarray(ce_L, "RGBA")

    mouth_roi = (int(mc_cx - 130), int(nose_bb[3] + 2), int(mc_cx + 130), int(face_bb[3] - 8))
    mouth_A = recenter_mouth(isolate_region(place_crop(expr_raw[2], head_crop_box, (mw, mh)), mouth_roi), mc_cx, mc_cy, max_w=125)
    mouth_I = recenter_mouth(isolate_region(place_crop(expr_raw[3], head_crop_box, (mw, mh)), mouth_roi), mc_cx, mc_cy, max_w=128)
    mouth_U = recenter_mouth(isolate_region(place_crop(expr_raw[4], head_crop_box, (mw, mh)), mouth_roi), mc_cx, mc_cy, max_w=90)
    mouth_O = recenter_mouth(isolate_region(place_crop(expr_raw[5], head_crop_box, (mw, mh)), mouth_roi), mc_cx, mc_cy, max_w=112)

    head_pivot = [int((face_bb[0] + face_bb[2]) // 2), int(face_bb[3] - 60)]
    neck_pivot = [head_pivot[0], int(face_bb[3] + 70)]
    body_pivot = [mw // 2, 1950]

    def eye_center(fn):
        bb = manifest["part_boxes"][fn]
        return [(bb[0] + bb[2]) // 2, (bb[1] + bb[3]) // 2]

    eye_R_piv = eye_center("06_eye_sclera_R")
    eye_L_piv = eye_center("06_eye_sclera_L")

    arm_R_bb = manifest["part_boxes"].get("03_arm_R") or [400, 970, 620, 2200]
    arm_L_bb = manifest["part_boxes"].get("03_arm_L") or [1120, 970, 1340, 2200]
    arm_R_piv = [int(arm_R_bb[2] - 60), int(arm_R_bb[1] + 90)]
    arm_L_piv = [int(arm_L_bb[0] + 60), int(arm_L_bb[1] + 90)]

    all_parts = [
        ("back_hair", back_hair, 10, "head_back", head_pivot),
        ("arm_R", arm_R, 18, "arm_R", arm_R_piv),
        ("arm_L", arm_L, 19, "arm_L", arm_L_piv),
        ("body_inner", body_inner, 20, "body", body_pivot),
        ("face_base", face_base, 30, "head", head_pivot),
        ("eye_sclera_R", load_p("06_eye_sclera_R"), 34, "eye_R", eye_R_piv),
        ("eye_sclera_L", load_p("06_eye_sclera_L"), 34, "eye_L", eye_L_piv),
        ("eye_iris_R", load_p("07_eye_iris_R"), 35, "iris_R", eye_R_piv),
        ("eye_iris_L", load_p("07_eye_iris_L"), 35, "iris_L", eye_L_piv),
        ("eye_hl_R", load_p("08_eye_hl_R"), 36, "iris_R", eye_R_piv),
        ("eye_hl_L", load_p("08_eye_hl_L"), 36, "iris_L", eye_L_piv),
        ("eye_lash_l_R", load_p("09_eye_lash_l_R"), 37, "eye_R", eye_R_piv),
        ("eye_lash_l_L", load_p("09_eye_lash_l_L"), 37, "eye_L", eye_L_piv),
        ("eye_lash_u_R", load_p("10_eye_lash_u_R"), 38, "eye_R", eye_R_piv),
        ("eye_lash_u_L", load_p("10_eye_lash_u_L"), 38, "eye_L", eye_L_piv),
        ("eye_closed_R", eye_closed_R, 39, "eye_closed_R", eye_R_piv),
        ("eye_closed_L", eye_closed_L, 39, "eye_closed_L", eye_L_piv),
        ("nose", nose, 40, "face_mid", [int(mc_cx), int((nose_bb[1] + nose_bb[3]) / 2)]),
        ("mouth_C", mouth_C, 42, "mouth", [int(mc_cx), int(mc_cy)]),
        ("mouth_A", mouth_A, 42, "mouth", [int(mc_cx), int(mc_cy)]),
        ("mouth_I", mouth_I, 42, "mouth", [int(mc_cx), int(mc_cy)]),
        ("mouth_U", mouth_U, 42, "mouth", [int(mc_cx), int(mc_cy)]),
        ("mouth_O", mouth_O, 42, "mouth", [int(mc_cx), int(mc_cy)]),
        ("brow_R", load_p("11_brow_R"), 46, "brow_R", eye_R_piv),
        ("brow_L", load_p("11_brow_L"), 46, "brow_L", eye_L_piv),
        ("hair_side_R", load_p("12_hair_side_R"), 50, "hair_side_R", [int(face_bb[0] + 20), int(face_bb[1] + 100)]),
        ("hair_side_L", load_p("13_hair_side_L"), 51, "hair_side_L", [int(face_bb[2] - 20), int(face_bb[1] + 100)]),
        ("hair_bangs", load_p("14_hair_bangs"), 54, "hair_bangs", [mw // 2, int(face_bb[1] - 60)]),
    ]

    rig = {
        "name": name,
        "canvas": [mw, mh],
        "pivots": {
            "body": body_pivot,
            "neck": neck_pivot,
            "head": head_pivot,
            "ponytail": head_pivot,
            "eye_R": eye_R_piv,
            "eye_L": eye_L_piv,
            "mouth": [int(mc_cx), int(mc_cy)],
        },
        "parts": [],
    }

    pad = 6
    for pid, im, z, group, pivot in all_parts:
        bb = alpha_bbox(im, 8)
        if not bb:
            print(f"  [{name}] empty part skipped: {pid}")
            continue
        x0 = max(0, bb[0] - pad)
        y0 = max(0, bb[1] - pad)
        x1 = min(mw, bb[2] + pad)
        y1 = min(mh, bb[3] + pad)
        im.crop((x0, y0, x1, y1)).save(rig_parts / f"{pid}.png")
        rig["parts"].append({
            "id": pid,
            "file": f"parts/{pid}.png",
            "z": z,
            "group": group,
            "box": [x0, y0, x1, y1],
            "pivot": pivot,
        })

    (rig_dir / "rig.json").write_text(json.dumps(rig, indent=2), encoding="utf-8")

    # Build 6-panel Expression QA sheet
    variants = [
        ("Closed Smile", "mouth_C", False),
        ("Viseme A", "mouth_A", False),
        ("Viseme I", "mouth_I", False),
        ("Viseme U", "mouth_U", False),
        ("Viseme O", "mouth_O", False),
        ("Blink (Closed Eyes)", "mouth_C", True),
    ]
    part_map = {pid: im for pid, im, *_ in all_parts}
    tw, th = 420, 460
    sheet = Image.new("RGB", (tw * 3, th * 2), (247, 244, 238))
    draw = ImageDraw.Draw(sheet)
    crop_qa = (460, 170, 1300, 1090)

    for idx, (label, m_id, is_blink) in enumerate(variants):
        comp = Image.new("RGBA", (mw, mh), (247, 244, 238, 255))
        for pid in ("back_hair", "arm_R", "arm_L", "body_inner", "face_base"):
            comp.alpha_composite(part_map[pid])
        if is_blink:
            comp.alpha_composite(part_map["eye_closed_R"])
            comp.alpha_composite(part_map["eye_closed_L"])
        else:
            for pid in ("eye_sclera_R", "eye_sclera_L", "eye_iris_R", "eye_iris_L", "eye_hl_R", "eye_hl_L",
                        "eye_lash_l_R", "eye_lash_l_L", "eye_lash_u_R", "eye_lash_u_L"):
                comp.alpha_composite(part_map[pid])
        comp.alpha_composite(part_map["nose"])
        comp.alpha_composite(part_map[m_id])
        for pid in ("brow_R", "brow_L", "hair_side_R", "hair_side_L", "hair_bangs"):
            comp.alpha_composite(part_map[pid])

        tile = comp.crop(crop_qa).convert("RGB").resize((tw, th), Image.Resampling.LANCZOS)
        r, c = divmod(idx, 3)
        sheet.paste(tile, (c * tw, r * th))
        draw.rectangle((c * tw, r * th + th - 32, (c + 1) * tw, (r + 1) * th), fill=(26, 44, 42))
        draw.text((c * tw + 12, r * th + th - 24), f"{name}: {label}", fill=(255, 255, 255))

    sheet.save(rig_dir / "expr_qa.jpg", quality=92)
    print(f"[{name}] PACKED {len(rig['parts'])} parts -> {rig_dir / 'rig.json'}")


if __name__ == "__main__":
    main()
