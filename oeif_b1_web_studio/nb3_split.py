#!/usr/bin/env python3
"""4-pass Nano Banana 3 Live2D layer splitter with SIFT registration, disk caching & QA sheets."""

import argparse
import base64
import hashlib
import io
import json
import math
import os
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent
URL = "https://generativelanguage.googleapis.com/v1beta/interactions"
MODEL = os.environ.get("NB3_MODEL", "gemini-nano-banana-3")

PROMPTS = {
    "p1_body": (
        "Decompose this anime character illustration into 6 separate full-canvas registered layers for Live2D rigging. "
        "Keep every layer at the exact original position, scale, line art and colors. Preserve all visible artwork. "
        "Each moving piece must already include its hidden surface in this pass.\n\n"
        "Layer 0: the plain background only, with the character completely removed.\n"
        "Layer 1: complete rear hair hanging behind the head and neck. "
        "Paint the INNER hair behind the entire face as one solid, opaque, continuous mass from crown through both temples to the nape, "
        "including behind the jaw. Match the hue and dark shadow value of the nearby underside at the nape, with subdued flowing strands. "
        "No face-shaped opening, face outline, skin, bright outer highlights, or new bangs. With the head hidden, background cannot show through the face.\n"
        "Layer 2: the torso and neck only (inner shirt/blouse, outer jacket/blazer/cardigan torso, trousers/skirt, neck). No arms, no head, no hair. "
        "Extend the neck under the jaw by about 2% of height. Complete the shoulders and chest cleanly behind hair and arms.\n"
        "Layer 3: both arms and hands only (sleeves and hands). Complete rounded shoulder caps underneath hair and torso.\n"
        "Layer 4: the head only: face with eyes, eyebrows, nose, mouth, blush, ears, earrings, front bangs and side locks framing the face. "
        "Do NOT include the rear hair behind the neck.\n"
        "Layer 5: head accessories only (if none, leave fully transparent).\n\n"
        "Layers 1 to 5 must be transparent RGBA PNGs with clean antialiased edges, no white halo, no checkerboard. "
        "Stacked in order 0 to 5 they must reproduce the original image."
    ),
    "p2_face": (
        "Decompose this close-up of an anime character's head into 5 separate full-canvas registered layers for Live2D face rigging. "
        "Keep every layer at the exact original position, scale, line art and colors. Do not redraw or restyle anything visible.\n\n"
        "Layer 0: everything not listed below: background, all hair, neck and clothes.\n"
        "Layer 1: the bare skin-colored face base only (face outline, chin, blush, human ears and tiny stud earrings), "
        "with NO eyes, NO eyebrows, NO nose, NO mouth, NO hair. Complete the forehead, temples, cheeks, and skin behind nose/mouth cleanly.\n"
        "Layer 2: both eyebrows only, painted complete where bangs cover them.\n"
        "Layer 3: both eyes only (eye whites, irises, pupils, highlights, upper and lower lashes, eyelid lines), painted complete under bangs.\n"
        "Layer 4: the nose and mouth only (nose line/shadow and closed smile lip line).\n\n"
        "Layers 1 to 4 must be transparent RGBA PNGs with clean antialiased edges, no white halo, no checkerboard."
    ),
    "p3_hair": (
        "Return exactly 5 separate registered full-canvas PNGs in order. The first four decompose this close-up of an anime head for Live2D. "
        "The fifth is a newly painted hidden interior piece. Preserve exact position, scale, line art and colors.\n\n"
        "Layer 0: everything that is NOT front hair or side hair: background, back hair, face with eyes/brows/mouth, ears, neck and clothes.\n"
        "Layer 1: front bangs only: the top hair crown and all fringe strands falling over the forehead, painted complete up to the hair parting.\n"
        "Layer 2: side hair on viewer's left only: the cheek-framing lock on viewer's left, complete from root under bangs to tip.\n"
        "Layer 3: side hair on viewer's right only: the cheek-framing lock on viewer's right, complete from root under bangs to tip.\n"
        "Layer 4: INNER REAR HAIR ONLY. Draw a solid opaque hair insert covering the entire face area from crown to just below the jaw at the nape, "
        "using only dark matte local shadow tones from under the hair by the neck, subtle low-contrast strands, no opening in the middle, "
        "no face/skin/eyes/bangs, surrounding canvas transparent.\n\n"
        "Layers 1 to 4 must be transparent RGBA PNGs with clean antialiased edges, no white halo, no checkerboard."
    ),
    "p4_eyes": (
        "Decompose this close-up of a pair of anime eyes into 6 separate full-canvas registered layers for Live2D blinking and eye gaze. "
        "Keep every layer at the exact original position, scale, line art and colors.\n\n"
        "Layer 0: bare face skin only with blush, all eyes/lashes/brows/hair removed.\n"
        "Layer 1: both eye whites (sclera) only, with soft upper shadow, painted complete behind iris and lashes.\n"
        "Layer 2: both irises and pupils only, each painted as a complete full round disc including under eyelids, with NO white highlights (paint iris color where highlights were).\n"
        "Layer 3: white eye highlights / reflection spots only.\n"
        "Layer 4: both upper eyelashes and upper eyelid crease lines only, painted complete.\n"
        "Layer 5: both lower eyelid/lash lines and inner eye corner accents only.\n\n"
        "Layers 1 to 5 must be transparent RGBA PNGs with clean antialiased edges, no white halo, no checkerboard."
    ),
}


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


def call_nb3(img: Image.Image, tag: str, aspect: str, n_layers: int, raw_root: Path, key: str, image_size: str = "2K") -> list[Image.Image]:
    buf = io.BytesIO()
    img.save(buf, "PNG")
    in_bytes = buf.getvalue()
    prompt = PROMPTS[tag]
    h = hashlib.sha256(json.dumps([MODEL, URL, image_size, aspect, n_layers, prompt]).encode() + in_bytes).hexdigest()[:16]
    cache_dir = raw_root / tag / h
    cache_dir.mkdir(parents=True, exist_ok=True)
    cache_files = [cache_dir / f"layer_{i}.png" for i in range(n_layers)]
    if all(p.is_file() for p in cache_files):
        print(f"[{tag}] cache hit ({cache_dir.name})", flush=True)
        return [Image.open(p).convert("RGBA") for p in cache_files]

    if not key:
        raise RuntimeError(f"[{tag}] cache miss and GEMINI_API_KEY not set")

    (cache_dir / "input.png").write_bytes(in_bytes)
    body = {
        "model": MODEL,
        "input": [
            {"type": "image", "mime_type": "image/png", "data": base64.b64encode(in_bytes).decode()},
            {"type": "text", "text": prompt},
        ],
        "generation_config": {"thinking_level": "high"},
        "response_format": {"type": "image", "aspect_ratio": aspect, "mime_type": "image/png", "image_size": image_size},
    }
    payload = json.dumps(body).encode("utf-8")
    for attempt in range(1, 4):
        print(f"[{tag}] calling {MODEL} ({image_size}, expecting {n_layers} layers, attempt {attempt})...", flush=True)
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
            print(f"[{tag}] HTTP {e.code}: {err}", flush=True)
            if attempt == 3:
                raise
            time.sleep(10 * attempt)
            continue

        found = []
        find_images(data.get("steps", data), found)
        print(f"[{tag}] returned {len(found)} images in {time.time() - t0:.1f}s", flush=True)
        if len(found) != n_layers:
            if attempt == 3:
                raise RuntimeError(f"[{tag}] expected {n_layers} layers, got {len(found)}")
            time.sleep(5)
            continue
        layers = []
        for i, node in enumerate(found):
            raw = base64.b64decode(node["data"])
            cache_files[i].write_bytes(raw)
            layers.append(Image.open(io.BytesIO(raw)).convert("RGBA"))
        return layers
    raise RuntimeError(f"[{tag}] failed")


def alpha_bbox(im: Image.Image, thresh: int = 16):
    arr = np.array(im.getchannel("A"))
    ys, xs = np.where(arr >= thresh)
    if len(xs) == 0:
        return None
    return int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1


def sift_align_layer(layer: Image.Image, ref_rgb: Image.Image) -> tuple[Image.Image, dict]:
    """Align a generated layer back onto ref_rgb dimensions using SIFT similarity transform."""
    rw, rh = ref_rgb.size
    resized = layer.resize((rw, rh), Image.Resampling.LANCZOS)
    l_arr = np.array(resized)
    alpha = l_arr[:, :, 3]
    if (alpha >= 20).sum() < 400:
        return resized, {"method": "resize_only_sparse"}

    r_gray = cv2.cvtColor(np.array(ref_rgb.convert("RGB")), cv2.COLOR_RGB2GRAY)
    # Composite layer onto ref mean background for clean keypoint matching
    l_rgb = l_arr[:, :, :3].copy()
    l_gray = cv2.cvtColor(l_rgb, cv2.COLOR_RGB2GRAY)
    mask = (alpha >= 32).astype(np.uint8) * 255

    sift = cv2.SIFT_create(nfeatures=2500)
    kp1, des1 = sift.detectAndCompute(l_gray, mask)
    kp2, des2 = sift.detectAndCompute(r_gray, None)
    if des1 is None or des2 is None or len(kp1) < 12 or len(kp2) < 12:
        return resized, {"method": "resize_only_few_kp"}

    bf = cv2.BFMatcher(cv2.NORM_L2)
    matches = bf.knnMatch(des1, des2, k=2)
    good = [m for pair in matches if len(pair) == 2 for m, n in [pair] if m.distance < 0.72 * n.distance]
    if len(good) < 10:
        return resized, {"method": "resize_only_few_matches", "good": len(good)}

    pts1 = np.float32([kp1[m.queryIdx].pt for m in good]).reshape(-1, 1, 2)
    pts2 = np.float32([kp2[m.trainIdx].pt for m in good]).reshape(-1, 1, 2)
    M, inliers = cv2.estimateAffinePartial2D(pts1, pts2, method=cv2.RANSAC, ransacReprojThreshold=4.0)
    if M is None or inliers is None or int(inliers.sum()) < 8:
        return resized, {"method": "resize_only_ransac_fail"}

    scale = math.hypot(M[0, 0], M[0, 1])
    rot_deg = math.degrees(math.atan2(M[1, 0], M[0, 0]))
    tx, ty = float(M[0, 2]), float(M[1, 2])
    # Reject wild transforms
    if not (0.75 <= scale <= 1.35 and abs(rot_deg) <= 6.0 and abs(tx) < rw * 0.25 and abs(ty) < rh * 0.25):
        return resized, {"method": "resize_only_outlier", "scale": round(scale, 3), "rot": round(rot_deg, 2)}

    warped = cv2.warpAffine(l_arr, M, (rw, rh), flags=cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0, 0))
    return Image.fromarray(warped, "RGBA"), {
        "method": "sift",
        "inliers": int(inliers.sum()),
        "scale": round(scale, 4),
        "rot_deg": round(rot_deg, 3),
        "tx": round(tx, 2),
        "ty": round(ty, 2),
    }


def square_crop_box(bbox, img_w: int, img_h: int, pad_ratio: float = 0.28):
    x0, y0, x1, y1 = bbox
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    side = max(x1 - x0, y1 - y0) * (1.0 + 2 * pad_ratio)
    side = min(side, min(img_w, img_h))
    sx0 = int(round(max(0, min(img_w - side, cx - side / 2))))
    sy0 = int(round(max(0, min(img_h - side, cy - side / 2))))
    s = int(round(side))
    return sx0, sy0, sx0 + s, sy0 + s


def place_crop_on_canvas(crop_layer: Image.Image, crop_box: tuple[int, int, int, int], full_size: tuple[int, int]) -> Image.Image:
    x0, y0, x1, y1 = crop_box
    canvas = Image.new("RGBA", full_size, (0, 0, 0, 0))
    resized = crop_layer.resize((x1 - x0, y1 - y0), Image.Resampling.LANCZOS)
    canvas.paste(resized, (x0, y0), resized)
    return canvas


def split_left_right(layer: Image.Image, split_x: int) -> tuple[Image.Image, Image.Image]:
    """Return (character_R = viewer_left, character_L = viewer_right)."""
    arr = np.array(layer)
    right_part = arr.copy()
    right_part[:, split_x:] = 0
    left_part = arr.copy()
    left_part[:, :split_x] = 0
    return Image.fromarray(right_part, "RGBA"), Image.fromarray(left_part, "RGBA")


def build_contact_sheet(parts_dict: dict[str, Image.Image], out_path: Path):
    items = list(parts_dict.items())
    cols = 6
    rows = math.ceil(len(items) / cols)
    tw, th = 260, 346
    sheet = Image.new("RGB", (cols * tw, rows * th), (220, 40, 170))
    draw = ImageDraw.Draw(sheet)
    for idx, (name, im) in enumerate(items):
        r, c = divmod(idx, cols)
        x, y = c * tw, r * th
        # Magenta backdrop makes transparency & halos obvious
        tile = Image.new("RGBA", (tw, th), (215, 55, 165, 255))
        scaled = im.copy()
        scaled.thumbnail((tw - 12, th - 36), Image.Resampling.LANCZOS)
        tile.paste(scaled, ((tw - scaled.width) // 2, (th - 28 - scaled.height) // 2), scaled)
        sheet.paste(tile.convert("RGB"), (x, y))
        draw.rectangle((x, y + th - 28, x + tw, y + th), fill=(25, 25, 30))
        draw.text((x + 8, y + th - 21), name, fill=(255, 255, 255))
    sheet.save(out_path, quality=92)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--master", default=str(ROOT / "characters" / "masters" / "lea.png"))
    parser.add_argument("--name", default="lea")
    parser.add_argument("--crop-size", default="1K", choices=["1K", "2K"])
    args = parser.parse_args()

    key = load_api_key()
    master_path = Path(args.master)
    master = Image.open(master_path).convert("RGBA")
    mw, mh = master.size
    raw_root = ROOT / "characters" / "raw" / args.name
    out_dir = ROOT / "characters" / "split" / args.name
    parts_dir = out_dir / "parts"
    parts_dir.mkdir(parents=True, exist_ok=True)

    manifest = {"name": args.name, "master_size": [mw, mh], "crop_size": args.crop_size, "passes": {}}

    # --- PASS 1: Body (2K full canvas) ---
    p1_raw = call_nb3(master, "p1_body", "3:4", 6, raw_root, key, image_size="2K")
    p1_aligned = [p1_raw[0].resize((mw, mh), Image.Resampling.LANCZOS)]
    p1_meta = [{"layer": 0, "method": "bg_resize"}]
    for idx in range(1, 6):
        al, info = sift_align_layer(p1_raw[idx], master)
        p1_aligned.append(al)
        p1_meta.append({"layer": idx, **info})
    manifest["passes"]["p1_body"] = p1_meta

    head_layer = p1_aligned[4]
    head_bbox = alpha_bbox(head_layer)
    if not head_bbox:
        raise RuntimeError("P1 head layer is empty!")
    head_crop_box = square_crop_box(head_bbox, mw, mh, pad_ratio=0.26)
    head_crop = master.crop(head_crop_box)
    manifest["head_crop_box"] = list(head_crop_box)

    # --- PASS 2 (Face) & PASS 3 (Hair) in parallel ---
    with ThreadPoolExecutor(max_workers=2) as pool:
        f_p2 = pool.submit(call_nb3, head_crop, "p2_face", "1:1", 5, raw_root, key, args.crop_size)
        f_p3 = pool.submit(call_nb3, head_crop, "p3_hair", "1:1", 5, raw_root, key, args.crop_size)
        p2_raw = f_p2.result()
        p3_raw = f_p3.result()

    p2_full = [place_crop_on_canvas(p2_raw[0], head_crop_box, (mw, mh))]
    p2_meta = []
    for idx in range(1, 5):
        al, info = sift_align_layer(p2_raw[idx], head_crop)
        p2_full.append(place_crop_on_canvas(al, head_crop_box, (mw, mh)))
        p2_meta.append({"layer": idx, **info})
    manifest["passes"]["p2_face"] = p2_meta

    p3_full = [place_crop_on_canvas(p3_raw[0], head_crop_box, (mw, mh))]
    p3_meta = []
    for idx in range(1, 5):
        if idx == 4:
            # Layer 4 is newly painted inner rear hair insert — resize directly to crop box
            al, info = p3_raw[idx].resize(head_crop.size, Image.Resampling.LANCZOS), {"method": "insert_resize"}
        else:
            al, info = sift_align_layer(p3_raw[idx], head_crop)
        p3_full.append(place_crop_on_canvas(al, head_crop_box, (mw, mh)))
        p3_meta.append({"layer": idx, **info})
    manifest["passes"]["p3_hair"] = p3_meta

    # Composite inner rear-hair fill (p3 layer 4) BEHIND p1 back_hair so head turns never expose gaps!
    back_hair = Image.new("RGBA", (mw, mh), (0, 0, 0, 0))
    back_hair.alpha_composite(p3_full[4])
    back_hair.alpha_composite(p1_aligned[1])

    # Check rear-hair coverage inside face_base
    face_a = np.array(p2_full[1].getchannel("A")) >= 128
    rear_a = np.array(back_hair.getchannel("A")) >= 128
    # Inner face (erode slightly)
    face_inner = cv2.erode(face_a.astype(np.uint8), np.ones((25, 25), np.uint8)) > 0
    coverage = float((rear_a & face_inner).sum() / max(1, face_inner.sum()))
    manifest["rear_hair_face_coverage"] = round(coverage, 4)
    print(f"[QA] rear_hair coverage behind inner face: {coverage * 100:.1f}%", flush=True)

    # --- PASS 4 (Eyes) ---
    eyes_bbox = alpha_bbox(p2_full[3])
    if not eyes_bbox:
        raise RuntimeError("P2 eyes layer is empty!")
    eyes_crop_box = square_crop_box(eyes_bbox, mw, mh, pad_ratio=0.35)
    eyes_crop = master.crop(eyes_crop_box)
    manifest["eyes_crop_box"] = list(eyes_crop_box)

    p4_raw = call_nb3(eyes_crop, "p4_eyes", "1:1", 6, raw_root, key, image_size=args.crop_size)
    p4_full = [place_crop_on_canvas(p4_raw[0], eyes_crop_box, (mw, mh))]
    p4_meta = []
    for idx in range(1, 6):
        al, info = sift_align_layer(p4_raw[idx], eyes_crop)
        p4_full.append(place_crop_on_canvas(al, eyes_crop_box, (mw, mh)))
        p4_meta.append({"layer": idx, **info})
    manifest["passes"]["p4_eyes"] = p4_meta

    # Find horizontal split x between left and right eye
    ex0, _, ex1, _ = eyes_bbox
    split_x = (ex0 + ex1) // 2
    manifest["eye_split_x"] = split_x

    # Split bilateral eye/brow layers (_R = viewer left, _L = viewer right)
    sclera_R, sclera_L = split_left_right(p4_full[1], split_x)
    iris_R, iris_L = split_left_right(p4_full[2], split_x)
    hl_R, hl_L = split_left_right(p4_full[3], split_x)
    lash_u_R, lash_u_L = split_left_right(p4_full[4], split_x)
    lash_l_R, lash_l_L = split_left_right(p4_full[5], split_x)
    brow_R, brow_L = split_left_right(p2_full[2], split_x)
    arm_R, arm_L = split_left_right(p1_aligned[3], mw // 2)

    parts = {
        "00_background": p1_aligned[0],
        "01_back_hair": back_hair,
        "02_body_inner": p1_aligned[2],
        "03_arm_R": arm_R,
        "03_arm_L": arm_L,
        "04_face_base": p2_full[1],
        "05_nose_mouth": p2_full[4],
        "06_eye_sclera_R": sclera_R,
        "06_eye_sclera_L": sclera_L,
        "07_eye_iris_R": iris_R,
        "07_eye_iris_L": iris_L,
        "08_eye_hl_R": hl_R,
        "08_eye_hl_L": hl_L,
        "09_eye_lash_l_R": lash_l_R,
        "09_eye_lash_l_L": lash_l_L,
        "10_eye_lash_u_R": lash_u_R,
        "10_eye_lash_u_L": lash_u_L,
        "11_brow_R": brow_R,
        "11_brow_L": brow_L,
        "12_hair_side_R": p3_full[2],
        "13_hair_side_L": p3_full[3],
        "14_hair_bangs": p3_full[1],
    }

    # Save all parts + compute bounding boxes
    part_boxes = {}
    for pname, pim in parts.items():
        pim.save(parts_dir / f"{pname}.png")
        part_boxes[pname] = alpha_bbox(pim)
    manifest["part_boxes"] = part_boxes

    # Build restacked composite vs original compare.jpg
    restacked = Image.new("RGBA", (mw, mh), (247, 244, 238, 255))
    for pname, pim in parts.items():
        restacked.alpha_composite(pim)
    diff = float(np.mean(np.abs(np.array(master.convert("RGB"), dtype=np.float32) - np.array(restacked.convert("RGB"), dtype=np.float32))))
    manifest["restack_mean_abs_diff"] = round(diff, 2)
    print(f"[QA] restack mean abs RGB diff: {diff:.2f}", flush=True)

    cmp_im = Image.new("RGB", (mw, mh // 2), (240, 240, 240))
    left_s = master.convert("RGB").resize((mw // 2, mh // 2), Image.Resampling.LANCZOS)
    right_s = restacked.convert("RGB").resize((mw // 2, mh // 2), Image.Resampling.LANCZOS)
    cmp_im.paste(left_s, (0, 0))
    cmp_im.paste(right_s, (mw // 2, 0))
    cmp_im.save(out_dir / "compare.jpg", quality=92)

    # Rear-hair QA image (rear hair alone + shifted face left/right)
    rh_qa = Image.new("RGB", (mw // 2 * 3, mh // 2), (215, 55, 165))
    rh_only = Image.new("RGBA", (mw, mh), (215, 55, 165, 255))
    rh_only.alpha_composite(back_hair)
    rh_qa.paste(rh_only.convert("RGB").resize((mw // 2, mh // 2), Image.Resampling.LANCZOS), (0, 0))
    for idx, dx in enumerate((-42, 42), 1):
        sh = Image.new("RGBA", (mw, mh), (215, 55, 165, 255))
        sh.alpha_composite(back_hair)
        sh.alpha_composite(p2_full[1], (dx, 0))
        rh_qa.paste(sh.convert("RGB").resize((mw // 2, mh // 2), Image.Resampling.LANCZOS), (idx * (mw // 2), 0))
    rh_qa.save(out_dir / "rear_hair_check.jpg", quality=90)

    build_contact_sheet(parts, out_dir / "contact.jpg")
    (out_dir / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(f"DONE: {out_dir}")


if __name__ == "__main__":
    main()
