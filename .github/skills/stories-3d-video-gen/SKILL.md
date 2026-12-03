---
name: stories-3d-video-gen
description: Plan, script, synthesize, animate, verify, and render cel-shaded 3D historical and cultural German-learning shorts in stories_3d/ using Three.js, Qwen3-TTS, WhisperX, and stock SFX.
---

# Stories 3D · German History & Culture Video Generator

Use `stories_3d/` to build short, cel-shaded, ink-outlined 9:16 3D storytelling videos (`< 3 min`) that help immigrants and German learners (A2–B2) understand modern DACH history, society, and culture while acquiring high-value `> B1` vocabulary.

A planning or topic-brainstorming request does not authorize running TTS or full video renders unless explicitly requested.

## 1. Episode Structure & Pedagogical Contract

Every episode JSON lives in `stories_3d/episodes/<episode_id>.json` (see `stories_3d/episodes/berlin_1989_mauerfall_r3.json` as the reference template) and follows a 4-stage arc strictly under **180 seconds (`< 3 min`)**:

1. **Multi-Angle 3D Story (`section: "story"`)**:
   - Dramatic, human-scale scene(s) with 2–4 characters speaking natural German dialogue.
   - Choose the best camera angles for the story (establishing wide, over-the-shoulder/two-shot dialogue, close-up reaction, tracking shot)—do not force 1st-person POV unless it suits the scene.
2. **Spoken-to-Display Normalization (`display_replacements`)**:
   - Always write full spoken German words in `text` (`"neunten November neunzehnhundertneunundachtzig"`, `"halb zwölf"`, `"achtundzwanzig"`) so Qwen3-TTS pronounces numbers/times naturally and WhisperX aligns phonemes cleanly.
   - Map spoken spans via `display_replacements` onto concise visual subtitle tokens (`"9. Nov. 1989"`, `"23:30 Uhr"`, `"28"`). Never estimate word timestamps—always derive display intervals from WhisperX's measured spoken word spans.
3. **In-Story `> B1` Vocabulary Highlighting & Sticky `★ MERKWORT` Callout**:
   - Highlight every key B1+/B2 noun, verb, adverb, or historical expression in `vocabulary` (`highlight_vocabs` on the turn).
   - Keep the `★ MERKWORT` callout positioned **directly above the lower-third subtitle/context card** (never up at the top edge) and hold it for at least **`MIN_VOCAB_HOLD_SECONDS = 4.6s`** (with `0.9s–1.2s` `pause_after` when a target word lands at the end of a sentence) so learners have ample time to read it.
4. **Historical / Cultural Background (`section: "history"`)**:
   - Immediately after the story and before the vocabulary summary, include 1–2 concise `Historischer Hintergrund` (or `Kultureller Hintergrund`) turns with bulleted key dates/facts and highlighted civic terms.
5. **Compact Vocabulary Summary (`section: "vocab"`) + Subscribe CTA (`section: "cta"`) + Book Promotion (`section: "book_promo"`)**:
   - Group vocabulary into compact 3-item summary slides (`vocab_slides`, showing term, CEFR badge, German explanation, and English gloss) so total runtime stays brisk (`~100–150s`).
   - Display a persistent compact **Book CTA Strip** (`#book-cta-strip`, modeled after `listening_2d/`'s persistent book/Amazon card) throughout the video below the lower-third panel (`BOOK_STRIP_ZONE`), featuring the Amazon book cover (`stories_3d/assets/book_b1_cover.jpg`), *Learn German with Modern History Stories – B1*, and `Amazon: Link in Bio / Beschreibung`. Hide it during the full book-promo turn and `?cover=1`.
   - End with a voiced **Deutsch Kompass** Follow/Subscribe CTA (`section: "cta"`, `＋ Folgen` / SVG bell `Abonnieren`), followed immediately by a voiced **Book Promotion Hero Card** (`section: "book_promo"`, `#book-promo-panel`) promoting *Learn German with Modern History Stories – B1* on Amazon with the full cover, B1 highlights, and word-synced narration.

## 2. Voice, SFX & Broadcast Loudness Rules (`stories_3d/prepare.py`)

- **Approved Reference Voices**: Always clone from **`../shared-voices/gemini_3.8_flash_tts/`** (`german/`, `austrain/`, or `swiss/`) with SHA-256 pins in `cast`—**never** use `../shared-voices/qwen3-tts-german/`.
- **Local Synthesis & Verification**:
  - Synthesize with `Qwen/Qwen3-TTS-12Hz-1.7B-Base` (`attn_implementation="sdpa"`, `do_sample=True`, `temperature=0.85`, `repetition_penalty=1.05`) using `/home/ronggong/lang/german/.venvs/qwen-tts-test/bin/python`.
  - Verify every synthesized turn with unprompted `Systran/faster-whisper-small` (`speech_review.json`) to catch truncations before forced alignment.
  - Force-align every word with `whisperx` (`VOXPOPULI_ASR_BASE_10K_DE`).
- **Contextual Stock SFX (`stories_3d/stock_sfx.json`)**:
  - Use only CC0 (Freesound CC0) or Mixkit Free License audio with SHA-256 hashes recorded in `stock_sfx.json`.
  - **Audit SFX mood & content**: Never use restaurant/party walla with laughter or clinking cutlery for serious historical scenes; verify crowd/ambience clips with RMS burst checks + Whisper ASR (`asr == ""`) and apply `lowpass`/`highpass` filters so background walla never competes with German speech.
- **Competitive Social Loudness (`-14.0 LUFS`)**:
  - `prepare.py` applies per-turn `75 Hz` high-pass + `2.5:1` vocal compression (`acompressor`) and two-pass linear EBU R128 mastering (`loudnorm=I=-14.0:TP=-1.0:LRA=7.0` + `alimiter`).
  - Verify the encoded MP4 with `ffmpeg -i <video.mp4> -af ebur128=peak=true -f null -` (`I` around `-14.0 LUFS`, True Peak `<= -0.8 dBFS`).

## 3. Three.js Toon + Outline & Safe-Zone Rules (`world.mjs`, `style.css`, `render.mjs`)

- **OutlineEffect Material Contract**: Three.js `OutlineEffect` reads `material.userData.outlineParameters`, **not** `mesh.userData.outlineParameters`. Always set `outline = false` on face decals (eyes, sclera, catchlights, eyebrows, nose, mouth) via `material.userData` and never place 3D blush spheres on cheeks.
- **Articulated Humanoids & Smooth Gestures**:
  - Use single smooth `RoundedBoxGeometry` torsos (no mid-chest seams), 2-segment arms (`shoulder -> upperArm -> elbow -> foreArm + cuff`) with sculpted `palm + thumb + fingers` hands, and 2-segment legs (`hip -> thigh -> knee -> shin -> boot`).
  - Drive speaking arm gestures from the **13-frame Hanning-smoothed `gesture_envelope`** (`gestureAt()`), never raw 24 Hz `mouth_envelope`, so arms never tremble.
  - Ensure falling particles/confetti use decreasing Y (`((seedY - time * speed) % span + span) % span`).
  - Avoid raw emoji glyphs in HTML buttons (headless Linux Chrome may lack color emoji fonts); use inline SVGs instead.
- **TikTok + Instagram Reels Safe Zone (`SAFE_ZONE` in `scene_logic.mjs`)**:
  - On the `576×1024` CSS stage (scaled `1.875×` to `1080×1920` in production):
    - `y >= 144px` (`>= 14.1%` top clear)
    - `y + height <= 724px` (`~30%` bottom clear)
    - `x >= 38px` (`6.6%` left clear) and `x + width <= 468px` below `y = 440px` (`>= 18.7%` right clear for the Like/Comment/Share/Bookmark rail).
  - `render.mjs` asserts zero overflow, zero card overlap, backward-seek pixel determinism, and safe-zone compliance at every aligned word midpoint.

## 4. Preview vs. Publication Production Workflow

- **Preview (`576×1024`, fast iteration)**:
  - Output: `builds/<build>/preview_social.mp4` (`576×1024`, 24 fps). Use for human visual, timing, and listening review—**not** as the final upload master.
- **Production (`1080×1920` Full HD native render)**:
  - Pass `--profile=production` to `render.mjs`. Chrome renders at `deviceScaleFactor: 1.875` (`1080×1920` native WebGL + crisp vector HUD/text, `-preset medium -crf 18`) using the exact approved `mix.wav` (`builds/<build>/production_social_1080p.mp4` -> `stories_3d/<episode_id>_1080p.mp4`).
- **Publishing Assets & Instagram-Safe Thumbnail Covers (`stories_3d/thumbnail.mjs`)**:
  - Run `node stories_3d/thumbnail.mjs --build=<build>` to generate `1080×1920` (`subsampling=0`) cover JPEGs in `posts/<episode_id>/`: `instagram-cover.jpg`, `tiktok-cover.jpg`, `youtube-shorts-cover.jpg`, `cover-crop-proof.jpg`, and `publication_manifest.json` (plus `tiktok.txt`, `instagram.txt`, `youtube-shorts.txt`).
  - **Cover Safe-Zone & Crop Rules**:
    - Render the 3D hero background via `/?cover=1` (`sceneKey === 'cover_hero'`), hiding all video HUD/subtitle overlays.
    - Frame the 3D characters' full heads inside `y = [480..758]` on `1080×1920` so faces are never decapitated in `1:1` (`[0, 420, 1080, 1500]`) or `zoomed_square` (`[54, 474, 1026, 1446]`) profile grids.
    - Center the graphic-novel title card horizontally at exact **`cx = 540`** (`[210, 758, 870, 1218]`), asserting containment inside `shared_cover_safe`, `square`, `zoomed_square`, `4:5` (`[0, 285, 1080, 1635]`), `3:4` (`[0, 240, 1080, 1680]`), and `reels_safe` (`[65, 269, 1015, 1248]`).
    - Visually inspect `posts/<episode_id>/cover-crop-proof.jpg` before sign-off. A covers-only run never modifies the video or audio build. Do not upload automatically.

## Commands (run from repository root)

```bash
# 1. Unit tests
npm test --prefix stories_3d

# 2. Synthesize speech, align words, verify ASR, and master -14 LUFS mix.wav
/home/ronggong/lang/german/.venvs/qwen-tts-test/bin/python -B -X utf8 stories_3d/prepare.py \
  --episode stories_3d/episodes/berlin_1989_mauerfall_r3.json \
  --build stories_3d/builds/berlin_1989_preview_r4

# 3. Pre-render safe-zone & determinism check (preview or production)
node stories_3d/render.mjs --build=berlin_1989_preview_r4 --check-only
node stories_3d/render.mjs --build=berlin_1989_preview_r4 --profile=production --check-only

# 4. Render 576x1024 preview MP4
node stories_3d/render.mjs --build=berlin_1989_preview_r4

# 5. Render 1080x1920 Full HD publication master MP4 (after preview approval)
node stories_3d/render.mjs --build=berlin_1989_preview_r4 --profile=production

# 6. Generate 1080x1920 Instagram/TikTok/Shorts covers + crop proof sheet
node stories_3d/thumbnail.mjs --build=berlin_1989_preview_r4
```
