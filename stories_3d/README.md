# Stories 3D · German History & Culture Preview (`berlin_1989_mauerfall`)

Cel-shaded, ink-outlined Three.js 3D storytelling pipeline for A2–B1+ German learners, rendered in TikTok & Instagram Reels safe-zone compliant 9:16 portrait (`576×1024`, 24 fps).

## Pilot Episode (`r3`): *9. November 1989 · Die Nacht, als die Mauer fiel* (`113.92s` / `< 3 min`)

1. **Multi-Angle 3D Story with Articulated Humanoids & Smooth Choreography (`turns 1–7`)**:
   - **Articulated 3D Characters**: Rounded chest/coat silhouettes (`RoundedBoxGeometry`), 2-segment arms (`shoulder -> upperArm -> elbow -> foreArm + cuff`), sculpted hands (`palm + thumb + fingers`), 2-segment legs (`hip -> thigh -> knee -> shin -> laced boot`), sclera+iris+catchlight eyes, and a 13-frame Hanning-smoothed `gesture_envelope` so speaking arms gesture smoothly with zero trembling.
   - **Serious Historical Night SFX**: Replaced the Mixkit restaurant crowd clip with CC0 outdoor gravel/street crowd footsteps (`Freesound #455773`) + warm low-passed exterior crowd murmur (`Freesound #634880`, zero laughter or clinking).
   - **Downward-Falling Confetti**: Confetti ribbons flutter downward (`y: 4.1 -> 0.3`) with gentle horizontal sway during celebration, history, vocabulary, and CTA scenes.
2. **Spoken-to-Display Normalization & Sticky `★ MERKWORT` Banner**:
   - TTS speaks natural full German words (`neunten November neunzehnhundertneunundachtzig`, `halb zwölf`, `achtundzwanzig`), while WhisperX word intervals map cleanly to readable subtitle tokens (`9. Nov. 1989`, `23:30 Uhr`, `28`).
   - All 9 B1+/B2 terms (`die Pressekonferenz`, `unverzüglich`, `der Grenzübergang`, `der Befehl`, `friedlich`, `der Schlagbaum`, `die Mauer fiel`, `die Friedliche Revolution`, `die Wiedervereinigung`) highlight in gold and trigger a sticky `★ MERKWORT` banner directly above the subtitle block, held for at least `4.6s`.
3. **Post-Story Historical Background (`turns 8–9`)**:
   - Two `Historischer Hintergrund` cards explain the division of Germany (`1961–1989`), the `Friedliche Revolution`, and the path to `Wiedervereinigung` (`3. Okt. 1990`) over a panoramic 3D orbit of the opened Berlin Wall.
4. **Compact End-of-Video Vocabulary Summary (`turns 10–12`) + Subscribe CTA (`turn 13`)**:
   - Three `Wortschatz` summary slides (`3 words × 3 slides = 9 terms` with CEFR level badges, German definitions, and English glosses) followed by a voiced **Deutsch Kompass** Follow/Subscribe CTA card (`＋ Folgen` / `Abonnieren`), keeping the entire episode at **`113.92s` (`1 min 54 s`)**.

## TikTok & Instagram Reels Safe-Zone Compliance

`render.mjs` enforces safe-zone bounds on every word check across `576×1024` (equivalent to `1080×1920`):
- **Top**: `y >= 144px` (`>= 14.1%`, clearing Instagram Reels 14% & TikTok 12.5% top headers)
- **Bottom**: `y + height <= 724px` (`~30%` bottom margin clear of platform captions & scrubbers)
- **Sides & Right Action Rail**: `x >= 38px` (`6.6%`) and `x + width <= 468px` below `y = 440px` (`>= 18.7%` right margin clearing Like/Comment/Share/Bookmark buttons)

## Commands

```bash
# 1. Run unit tests
npm test --prefix stories_3d

# 2. Synthesize Qwen3-TTS speech, force-align words, map display tokens, and mix stock SFX
/home/ronggong/lang/german/.venvs/qwen-tts-test/bin/python -B -X utf8 stories_3d/prepare.py \
  --episode stories_3d/episodes/berlin_1989_mauerfall_r3.json \
  --build stories_3d/builds/berlin_1989_preview_r3

# 3. Run safe-zone, layout, word-boundary, and backward-seek determinism checks only
node stories_3d/render.mjs --build=berlin_1989_preview_r3 --check-only

# 4. Render 576x1024 preview MP4 + contact sheet
node stories_3d/render.mjs --build=berlin_1989_preview_r4

# 5. Render 1080x1920 Full HD publication master MP4 (after preview approval)
node stories_3d/render.mjs --build=berlin_1989_preview_r4 --profile=production
```
