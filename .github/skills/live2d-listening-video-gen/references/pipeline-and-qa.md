# Live2D Listening Studio — Pipeline, Rigging & QA Reference

Detailed technical reference for `.github/skills/live2d-listening-video-gen/SKILL.md`.

---

## 1. Consolidated Monthly Delivery Folder Layout

Keep every asset for a monthly release inside one bundle folder (`posts/listening_YYYY_MM_epXX/`), with one self-contained subfolder per exam:

```text
posts/listening_2026_12_ep02/
├── oeif_a2_listening_2026_12_ep02/
│   ├── oeif_a2_landscape.mp4          # 1280x720 YouTube full video
│   ├── oeif_a2_portrait.mp4           # 720x1280 full portrait video
│   ├── youtube-thumbnail.jpg          # 1920x1080 (< 2 MB)
│   ├── instagram-cover.jpg            # 1080x1920 (1:1 / 4:5 / rail safe)
│   ├── tiktok-cover.jpg               # 1080x1920
│   ├── proof-sheet.jpg                # Guards + 168x94 squint + B&W + YouTube Feed Test
│   ├── youtube.txt                    # Line 1 = <=60-char Title; 3-layer SEO + >=10s chapters
│   ├── instagram.txt
│   ├── tiktok.txt
│   ├── seo_pack.md                    # 3 A/B Test & Compare titles + <=500-char YT tags
│   ├── publication_manifest.json      # Verified local video paths + asset SHA256s
│   └── reels/
│       ├── reels_manifest.json
│       ├── reels_contact_sheet.jpg
│       └── 01_<slug>/
│           ├── 01_<slug>.mp4          # 720x1280, strictly < 180s with CTA
│           ├── cover.jpg              # 1080x1920 per-part cover
│           ├── instagram.txt
│           └── tiktok.txt
├── oeif_b1_listening_2026_12_ep02/
├── oeif_b2_listening_2026_12_ep02/
├── fide_a2_b1_listening_2026_12_ep02/
└── tef_canada_listening_2026_12_ep02/
```

---

## 2. Exhaustive DOM Overflow Audit (Run Before Full Render)

Before spending CPU time rendering full MP4s, run a headless Chromium check over **every event** in `build/dec_full_<exam>/data.json` for both `landscape` (`1280×720`) and `portrait` (`720×1280`). Require **0 failures**:

- Start the local static server (serving `oeif_b1_web_studio/` and `/three/` from `stories_3d/node_modules/three/build`).
- Load `december_listening.html?exam=<exam>&layout=<layout>&mode=full`.
- For each event `ev` in `data.events`, call `window.renderAt((ev.start + ev.end) / 2)` and assert:
  1. `mainCard.scrollHeight <= mainCard.clientHeight + 2`
  2. `mainCard.scrollWidth <= mainCard.clientWidth + 2`
  3. For `.card-body` (if present): `body.scrollHeight <= body.clientHeight + 2` and `body.scrollWidth <= body.clientWidth + 2`
  4. No visible option/choice element (`[class*="opt"], .fide-choice, .tf-row`) extends beyond `mainCard.getBoundingClientRect().right + 1` or `bottom + 1`.

**Why both `mainCard` and `.card-body`?** Flex children with `min-height: 0` shrink inside `mainCard` while overflowing internally (`body.scrollHeight > body.clientHeight` or `body.scrollWidth > body.clientWidth`).

---

## 3. Commercial-Safe NB3 Live2D Character Pipeline

Bundled rigs (`prueferin`, `lea`, `samir`) live in `oeif_b1_web_studio/characters/rig/<name>/rig.json` (28–29 tight-cropped RGBA parts) and are generated with **Gemini Nano Banana 3 (`gemini-nano-banana-3`)** so all artwork is 100% commercial-safe.

To add a new character:
1. Ensure `GEMINI_API_KEY` is in gitignored `oeif_b1_web_studio/.env.local`.
2. **Generate 3:4 `2K` Master (`1752×2336`):**
   ```bash
   oeif_b1_web_studio/.venv/bin/python oeif_b1_web_studio/generate_master.py \
     --char <name> --style-ref oeif_b1_web_studio/characters/raw/lea/master.png
   ```
3. **4-Pass Smart Hybrid Split (`2K` P1 + `1K` P2–P5 crops → ~€1.15–€1.25 total, zero crop resolution loss):**
   ```bash
   oeif_b1_web_studio/.venv/bin/python oeif_b1_web_studio/nb3_split.py --char <name>
   ```
   Inspect the generated QA sheet to confirm clean rear-hair fill and low RGB registration diff (`< 5`).
4. **1-Call Expression Pass (closed eyes + `A/I/U/O` mouths) & Tight-Cropped Rig Packing:**
   ```bash
   oeif_b1_web_studio/.venv/bin/python oeif_b1_web_studio/nb3_pack_rig.py --char <name>
   ```
5. **Thumbnail Cutout:** Composite `characters/rig/<name>/parts/*.png` into a clean transparent RGBA `assets/<name>_cutout.png` for `video-thumbnail-design`.

---

## 4. Known Gotchas & Fast Fixes

| Symptom | Root Cause | Proven Fix |
|---|---|---|
| FFmpeg `SIGKILL` (OOM) while cutting `< 3 min` Reels | Single `-i full.mp4` + `filter_complex trim=...` buffers up to 18 min of decoded frames | Use input-side `-ss <start> -t <dur> -i full.mp4` per segment + `concat=n=K:v=1:a=1` with `-threads 2` and pool concurrency `<= 4`. |
| YouTube does not create automatic timeline chapters | One or more chapters in `youtube.txt` is `< 10s` (e.g., 3–5s title or 8s outro) | Merge title into Chapter 1 at `00:00`, drop trailing CTA chapters `< 11s`, and assert every chapter length `>= 10s` (`buildYouTubeChapters()`). |
| German/French word clipped on right edge in portrait | Long word (e.g. `Betreibungsauszug`) in horizontal multi-column `.fide-choices` row | Stack `.fide-choices` vertically in portrait (`flex-direction: column`) and check `scrollWidth` inside `fitCardTypography()`. |
| `Ö` dots or `É` accent touch colored box border on thumbnails | Tight vertical padding (`10px`) + `line-height: 0.94` on `.line2` / `.h2` | Use `padding: 30px 44px 24px` + `line-height: 1.10` (16:9) and `padding: 18px 36px 14px` + `line-height: 1.16` (9:16). |
| Jittery Live2D head/brows or drifting eyes | Coupling head/brow pose to syllable-rate `mouthOpen`, or wide gaze amplitude | Keep pose on slow `0.2–0.5 Hz` phrase curves, bound gaze to `≤ 8.5px` vestibulo-ocular lock, pre-simulate 60Hz Physics3 pendulums deterministically. |
| `▯` tofu boxes in rendered video or thumbnails | Raw Unicode emojis inside headless Linux Chrome | Replace all emojis in HTML with inline SVGs or crisp typographic labels. |
| Two voices collide in `fide` or `speaking` tracks | Multiple roles mapped to narrator WAV | Cast distinct voice WAVs per speaker role (never reuse narrator WAV for exercise roles). |
