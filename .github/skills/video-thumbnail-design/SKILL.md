---
name: video-thumbnail-design
description: Design and render editorial, zero-AI-feel thumbnails and social covers for YouTube (16:9), Instagram Reels (9:16 + 1:1/4:5 grid safe), and TikTok (9:16), plus platform post descriptions and visual proof sheets.
---

# Editorial Video Thumbnail & Cover Design Skill

Design studio-grade, high-CTR thumbnails and covers for **YouTube (16:9)**, **Instagram Reels (9:16 with 1:1/4:5 grid crops)**, and **TikTok (9:16)** that look human-designed — **never "AI-generated"**.

Combines the **CLICK framework** (`social-media-skills/thumbnail-design`), **format-aware safe zones** (`aabrole/claude-video-thumbnail-skill`), and **deterministic editorial HTML/CSS + headless Chrome rendering** for crisp typography and exact product/book fidelity.

## 1. Anti-AI-Slop Design Principles

Never produce generic AI-looking thumbnails. Follow these rules on every cover:

1. **Deterministic Editorial Typography (HTML/CSS, never AI-rendered text)**:
   - Use clean geometric/humanist sans-serif fonts (`Ubuntu Sans`, `Liberation Sans`, `Nimbus Sans`, `DejaVu Sans`) with tight display tracking (`-0.02em`), crisp weight contrast (`900` headline vs. `600` kicker), and zero muddy AI artifacts.
   - **Max 2–4 bold headline words** per thumbnail. The thumbnail **shows** (level, format, visual proof, edition); the video title **tells** — never duplicate the full title inside the image.
2. **60-30-10 Editorial Palette & Subtle Tactile Texture**:
   - Use a maximum of 3 deliberate brand colors (60% clean matte background, 30% structural ink/card contrast, 10% national/exam accent).
   - Add a subtle editorial paper-grain SVG noise overlay (`opacity: 0.03–0.04`) and crisp hairline grid rules — **no** glossy plastic gradients, **no** neon outer glows, **no** over-saturated AI skin, **no** raw Unicode emojis (always inline SVG icons so headless Linux Chrome never renders `▯` tofu boxes).
3. **One Hero Focal Point**:
   - Pair the bold typographic block on the left (16:9) or upper-middle (9:16) with one real, crisp physical hero asset: the actual pinned book cover (presented with a realistic subtle tilt and soft studio drop shadow) or an approved clean portrait cutout.
   - Use clean inline SVG national flags (Austria, Switzerland, Canada) and brand logos (`deutschkompass-logo.png`, `frenchcompass-logo.png`).

## 2. Platform Dimensions & Safe-Zone Contracts

### YouTube (`youtube-thumbnail.jpg` — `1920×1080`, 16:9, `< 2 MB`)
- **Bottom-right timestamp guard**: Keep `x = 1600..1920, y = 920..1080` completely clear of text and critical visuals.
- **Bottom-left chapter guard**: Keep `x = 0..260, y = 960..1080` clear of text.
- **Mobile squint test**: Headline and book/badge must remain immediately readable when scaled down to **`168×94 px`**.
- **B&W luminance test**: Convert to grayscale in the proof sheet and verify strong figure-ground separation.

### Instagram Reels & TikTok (`instagram-cover.jpg`, `tiktok-cover.jpg` — `1080×1920`, 9:16, `< 2 MB`)
- **Exact horizontal centering** around `cx = 540`.
- All essential foreground elements (brand pill, flag, headline, edition badge, book cover) must stay inside:
  - **1:1 Profile Grid Square**: `[0, 420, 1080, 1500]`
  - **10% Zoomed Square Stress Crop**: `[54, 474, 1026, 1446]`
  - **4:5 Feed Crop**: `[0, 285, 1080, 1635]`
  - **3:4 Grid Crop**: `[0, 240, 1080, 1680]`
  - **Conservative Reels/TikTok UI-Safe Core**: keep critical headline & badges inside `[90, 480, 910, 1260]` (leaving right action rail and bottom caption area clear).

## 3. Verification & Proof Sheet Gate

Every generated cover set must output a `proof-sheet.jpg` containing:
1. Full `16:9` YouTube thumbnail with timestamp/chapter safe-zone indicators,
2. `168×94 px` mobile squint-test thumbnail + grayscale B&W contrast check,
3. **YouTube Feed Test** (adapted from MIT-licensed `beyondtahir/beyondartist`): our thumbnail paired with its exact duration badge and mobile-truncated primary title next to neighboring YouTube feed cards so stopping power and title–thumbnail complementarity are verified in context,
4. `9:16` portrait cover with `1:1` square, `zoomed_square`, `4:5`, and Reels right-rail overlay guides.

Pair thumbnail generation with `.github/skills/youtube-seo-packaging/SKILL.md` so titles, first-150-character search snippets, chapters, tags, and A/B variants never duplicate the on-image headline.

Visually inspect `proof-sheet.jpg` before sign-off. Generating covers and post descriptions never modifies frozen video/audio builds and never uploads automatically.

## 4. Commands (run from repository root)

```bash
# Legacy 2D listening pipeline
node listening_2d/publishing/editorial_thumbnails.mjs

# Live2D December listening studio packages
node oeif_b1_web_studio/generate_december_posts_thumbnails.mjs
```
