---
name: live2d-listening-video-gen
description: Plan, prepare, render, audit, split (< 3 min Reels/TikTok/Shorts with 3-frame editorial cover opener), package, and publish full-length Live2D + Three.js listening & speaking exam videos (ÖIF A2/B1/B2, fide A2-B1, TEF Canada) in 16:9 and 9:16 using oeif_b1_web_studio/, tools/youtube_cli.py, and Buffer MCP.
---

# Live2D Listening & Speaking Video Generation Skill (`oeif_b1_web_studio/`)

End-to-end production and publishing pipeline for Blender-free, anime-editorial **Live2D + Three.js** listening and speaking exam-practice videos across all 5 exams (**ÖIF A2, ÖIF B1, ÖIF B2, fide A2-B1, TEF Canada**), outputting:
1. Full-length **landscape (`1280×720`)** and **TikTok/Reels safe-zone portrait (`720×1280`)** MP4s,
2. **Self-contained `< 3 min` (`< 180s`) Reels/TikTok/YouTube Shorts split clips** with book CTA and a **3-frame (`0.125s`) editorial `cover.jpg` opener** at `t = 0`,
3. **Editorial Live2D thumbnails** (`1920×1080` YouTube, `1080×1920` IG/TikTok/YT Shorts, `proof-sheet.jpg` with YouTube Feed Test),
4. **SEO-packaged platform posts** (`youtube.txt` with `>= 10s` auto-chapters, `instagram.txt`, `tiktok.txt`, `seo_pack.md`, `publication_manifest.json`) consolidated into one folder per exam inside one monthly bundle (`posts/listening_YYYY_MM_epXX/` or `posts/speaking_YYYY_MM_epXX/`).

Pair with `.github/skills/video-thumbnail-design/SKILL.md` and `.github/skills/youtube-seo-packaging/SKILL.md`. Never auto-upload without explicit user instruction and never mutate frozen legacy `listening_2d/builds/` directories.

---

## 1. Environment & Key Paths

| Component | Exact Path / Tool |
|---|---|
| Studio root | `oeif_b1_web_studio/` |
| TTS & WhisperX venv | `/home/ronggong/lang/german/.venvs/qwen-tts-test/bin/python` (`Qwen3-TTS-12Hz-1.7B-Base`, `VOXPOPULI_ASR_BASE_10K_DE`, `VOXPOPULI_ASR_BASE_10K_FR`) |
| Imaging / NB3 SIFT venv | `oeif_b1_web_studio/.venv/bin/python` (`numpy`, `pillow`, `opencv-python-headless`) — pass `--index-url https://pypi.org/simple --no-input` if installing packages |
| Three.js & Puppeteer | Reused from `stories_3d/node_modules/` (`three@0.182.0`, `puppeteer-core@24.37.2`) |
| Headless Chrome | `~/.cache/hyperframes/chrome/chrome-headless-shell/linux-152.0.7977.30/chrome-headless-shell-linux64/chrome-headless-shell` (SwiftShader WebGL2) |
| Live2D rigs (commercial-safe NB3) | `oeif_b1_web_studio/characters/rig/{prueferin,lea,samir}/rig.json` + cutout `assets/prueferin_cutout.png` |
| 3D studio & Live2D engine | `shared/scenes3d.mjs` (`exam_studio` warm plaster + oak acoustic slats) & `shared/live2d_player.mjs` (WebGL2 mesh warp + Physics3 + visemes) |
| Monthly delivery bundle | `posts/listening_<YYYY>_<MM>_ep<NN>/<exam_folder>/` (MP4s + thumbnails + posts + `reels/`) |

---

## 2. Non-Negotiable Content & UX Rules

### Titles, Copy & Flow
- **Display normalization:** Always render CEFR levels as `A2`, `B1`, `B2` on screen — never spelled-out TTS forms like `A zwei` or `B eins` (`normalize_display_text()` + `remap_aligned_to_display()`).
- **Skip filler slides:** No `"Unabhängige"`, no `"Bereit zum Hören"`, no `"Entraînement corrigé"` slide on TEF Canada, and **no `"Alle Lösungen im Überblick"`** — go directly to the final book CTA after the last task.
- **Exact exam titles & pinned books:**
  - `oeif_b1`: Always promote the combined **ÖIF B1 Komplettband (`Sprechen + Schreiben + Hören`)** (`https://amzn.eu/d/04TAwoKL`, cover `german_exam_books/b1/complete_oeif/oeif_b1_complete.jpeg`) in all ÖIF B1 CTAs, Book Docks, thumbnails, and posts.
  - `fide`: `fide A2-B1 Hören <Monat>` / `fide A2-B1 Sprechen <Monat>` (`https://amzn.eu/d/0cFUP7BV`).
  - `tef`: `TEF Canada. Compréhension orale. <Mois>.` / `TEF Canada. Expression orale. <Mois>.`.
  - Always include **"Link in der Beschreibung"** / **"Lien en description"** inside the compact `#book-dock` CTA on every video.
- **No raw Unicode emojis in Chromium HTML:** Linux headless Chrome renders emojis (`👇`, `⏸`) as `▯` tofu boxes — use inline SVGs or plain arrows/typography.

### Audio, Voices, Pauses & Lip-Sync
- **Locale-matched female host (`Prüferin` / `Animatrice`):**
  - ÖIF A2/B1/B2 → Austrian German female (`female_middle_adult_austrian.wav`)
  - fide A2-B1 → Swiss Standard German female narrator (`female_middle_aged.wav`), **recasting exercise situations across distinct Swiss speakers** (`female_young_adult`, `male_middle_aged`, `female_elderly`) so narrator and exercise characters never share one voice.
  - TEF Canada → Quebec French female (`fr_ca_qc_narrator_f01`).
- **Natural breathing pauses:** Never slam `"Jetzt hören"` directly into `"Frage hören"` or back-to-back dialogue/news turns. Enforce `1.05s` after `fide` recordings before question repeat, `0.75s` after cues, and `0.45–0.90s` between turns. Preserve official exam reading/answer silences in full videos.
- **True language-matched lip-sync:**
  - German exams: `VOXPOPULI_ASR_BASE_10K_DE` + `german_word_to_visemes()`
  - French exams (TEF Canada): `VOXPOPULI_ASR_BASE_10K_FR` + `french_word_to_visemes()` (accents, `eau/au→O`, `ou→U`, `oi→U+A`, nasals, silent final `-e/-es/-ent`).
- **Live2D motion rules (`shared/live2d_player.mjs`):** Decouple slow `0.2–0.5 Hz` phrase head/body/brow curves from syllable-rate `mouthOpen`; lock vestibulo-ocular eye gaze (`≤ 8.5px` travel); pre-simulate 60Hz Physics3 `MultiPendulumChain` deterministically so multi-worker chunks match seamlessly; crossfade visemes over `84ms`.

### Typography, Safe Zones & Zero-Overflow Contract
- **Readability first:** Use generous mobile-first typography that fills available card space, paired with deterministic `fitCardTypography()` auto-scaling.
- **Mandatory `fitCardTypography()` invariant:** Check **both** `mainCard` **and** `.card-body` for **both** `scrollHeight` and `scrollWidth` (flex children with `min-height: 0` can overflow internally). In portrait, stack multi-option rows (`.fide-choices`) vertically so long German words (`Betreibungsauszug`) never clip horizontally.
- **Portrait (`720×1280`) TikTok / Instagram Reels safe zone:**
  - `#topbar`: `top: 120px`
  - `#card-area`: `top: 178px; left: 42px; right: 112px; bottom: 322px`
  - `#book-dock`: `bottom: 218px; z-index: 25` floating cleanly over the Live2D host's lower torso (the host's upper body may extend naturally below the UI safe zone).
- **Mandatory DOM overflow gate:** Before rendering production MP4s, run the exhaustive headless Chromium DOM audit across every event in both `landscape` and `portrait` and require **0 overflow issues** (see `references/pipeline-and-qa.md`).

---

## 3. End-to-End Monthly Production Workflow

Check whether another heavy render (e.g., `stories_3d`) is running before launching parallel Chromium/FFmpeg jobs; if so, defer via `manage_schedule`.

### Step 1 — Prepare Audio, Timelines & Visemes
```bash
/home/ronggong/lang/german/.venvs/qwen-tts-test/bin/python -B -X utf8 \
  oeif_b1_web_studio/prepare_december_full.py --exam=all
```
*(For a new month/episode, create a versioned `prepare_<month>_full.py` or parameterize episode paths so prior builds stay intact.)*

### Step 2 — Short Preview + Exhaustive DOM Overflow Audit
1. Render short landscape + portrait previews (`--mode=preview`) or inspect key slides first when changing layout/cast.
2. Run the automated DOM overflow audit across **every event** in `december_listening.html` for both `landscape` and `portrait` (exact script in `references/pipeline-and-qa.md`). Fix any `scrollWidth`/`scrollHeight` issue before full render.

### Step 3 — Render Full-Length Landscape & Portrait Production MP4s
```bash
node oeif_b1_web_studio/render_december.mjs --exam=all --layout=both --mode=full --workers=8
```
- `stateKey(t)` caches static question/reveal frames, samples countdowns at `4Hz`, and animates Live2D on anime twos (`12fps` inside `24fps` stream) — ~2.5–3.5 min per full video on 8 workers.
- Consolidate each exam's `*_landscape.mp4` and `*_portrait.mp4` directly into `posts/listening_<YYYY>_<MM>_ep<NN>/<exam_folder>/`.

### Step 4 — Generate Editorial Live2D Thumbnails, Proof Sheets & SEO Posts
```bash
node oeif_b1_web_studio/generate_december_posts_thumbnails.mjs
```
- Renders `youtube-thumbnail.jpg` (`1920×1080`), `instagram-cover.jpg` & `tiktok-cover.jpg` (`1080×1920`), `proof-sheet.jpg` (squint `168×94`, B&W luminance, **YouTube Feed Test**, IG/TikTok safe-zone overlays), `youtube.txt`, `instagram.txt`, `tiktok.txt`, `seo_pack.md`, and `publication_manifest.json`.
- **Thumbnail copy rules:** Keep covers ultra-clean (`Exam + HÖREN/COMPRÉHENSION ORALE + Prüfungssimulation/Simulation d’examen`), give generous top padding inside the colored badge box so `Ö` dots and `É` accents never touch borders, and use matte warm-ivory editorial paper palettes (never dark glossy "AI blue").
- **YouTube auto-chapter gate:** Every chapter in `youtube.txt` MUST be **`>= 10s`** (first at `00:00`, `>= 3` chapters; drop short 3–5s intros / <11s outros via `buildYouTubeChapters()`).
- **Visually inspect every `proof-sheet.jpg`** before sign-off (check Feed Test 2-line title truncation!).

### Step 5 — Generate `< 3 min` Instagram Reels / TikTok Split Packages
```bash
node oeif_b1_web_studio/generate_december_reels.mjs
```
- Uses **fast input-side `-ss ... -t ... -i`** per segment + `concat` filter (never single-input full-file `trim` filter, which OOMs on 18-minute videos), appends the book CTA to each clip, prepends a **3-frame (`0.125s`) silent `cover.jpg` opener** at `t = 0` so Buffer/Instagram/TikTok `thumbnailOffset: 0` automatically shows the editorial cover without manual uploads, verifies every clip via `ffprobe` (`720×1280`, H.264 + AAC, strictly `< 180s`), and generates per-part `cover.jpg`, `instagram.txt`, `tiktok.txt`, `reels_contact_sheet.jpg`, and `reels_manifest.json` inside `<exam_folder>/reels/`.
- Visually inspect `reels_contact_sheet.jpg`.

---

## 4. Live2D Speaking Exam Simulations (`december_speaking.html`)

For monthly full speaking simulations (**ÖIF B1**, **fide A2-B1**, **TEF Canada**), reuse our 3 Live2D rigs (`prueferin`, `lea`, `samir`) with original book-inspired scenarios (never copy book exercises verbatim; cap any new Gemini NB3 `1K` scene images to `<= 4–10` total via `generate_speaking_dec_images.py`):

- **Learner speech tempo (`0.86×`):** Apply pitch-preserving FFmpeg `atempo=0.86` to synthesized Qwen3-TTS turns before WhisperX DE/FR forced alignment (`prepare_speaking_dec.py`).
- **Opaque idle listeners:** Keep non-speaking Live2D characters at `opacity: 1` (use subtle `filter: brightness(0.93) saturate(0.90)` only — never reduce opacity, or the 3D background bleeds through).
- **1–2 line paged subtitles:** Use sentence/clause paging (`getSubtitlePages()`) at `32px` (landscape) / `27px` (portrait) so long B1/TEF answers never collapse into tiny multi-line blocks.
- **Readable `#mini-card` & persistent TEF photos:** Spread dialogue characters (`centerX = 220 / 1060` in landscape) so `#mini-card` fits `20px` landscape / `18px` portrait bullets cleanly without overlapping faces; keep TEF Section A/B scene photos visible inside `#mini-card` throughout dialogue turns.
- **Commands:**
  ```bash
  /home/ronggong/lang/german/.venvs/qwen-tts-test/bin/python -B -X utf8 oeif_b1_web_studio/prepare_speaking_dec.py --exam=all
  node oeif_b1_web_studio/render_speaking.mjs --exam=all --layout=both --audit-only
  node oeif_b1_web_studio/render_speaking.mjs --exam=all --layout=both --workers=8
  node oeif_b1_web_studio/generate_speaking_dec_posts_thumbnails.mjs
  node oeif_b1_web_studio/generate_speaking_dec_reels.mjs
  ```

---

## 5. Multi-Platform Publishing & Scheduling (`tools/youtube_cli.py` + Buffer MCP)

### YouTube — Always Use `tools/youtube_cli.py` (Never Buffer Free)
- **Why:** Buffer Free caps YouTube at **1 Short/24h**, whereas our local YouTube Data API v3 CLI (`tools/youtube_cli.py`, 1 shared gitignored `.youtube_auth/client_secret.json` across `german` / `french` / `third`) gets **100 free uploads/day** with zero compliance-audit lock.
- **Shorts thumbnails:** YouTube does **not** use frame 0 as a Short thumbnail — always call `thumbnails.set()` with the clip's `1080×1920` `cover.jpg` (YouTube stores it natively as `shortsAspectRatio` `1080×1920`).
- **Playlists:** Add **only full long-form videos** to playlists (`PLWbUrmXptiE0` ÖIF, `PLfGz78M8qrAc` fide, `PLZLv8-LWqNsE` TEF CO, `PLVBqj1nBoUGI` TEF EO) — do **not** add Shorts to exam playlists.
- **Short copy hygiene:** Swap `"Link in der Bio"` → `"Link in der Beschreibung"`, `"dieses Reel"` → `"dieses Short"` (FR: `"lien dans la description"`, `"ce Short"`), and append `#Shorts`.
- **Viewer comments:** Run `tools/youtube_cli.py comments --account <alias> --unanswered`, draft replies for user review before calling `reply`, and skip bare quiz-answer comments (e.g., `"A"`, `"1c 2b"`).

### Instagram Reels & TikTok — Buffer MCP (`buffer-german` & `buffer-french`)
- **Covers:** Every Short/Reel MP4 must have a **3-frame (`0.125s`) silent `cover.jpg` opener** at `t = 0` and pass `thumbnailOffset: 0` (plus `type: "reel"`, `shouldShareToFeed: true` on IG) so Buffer/IG/TikTok automatically show the editorial cover.
- **Proven posting slots:**
  - `buffer-german` (`Deutsch Kompass`, `Europe/Vienna`): **`13:00 CET`** + **`18:30 CET`** (avoid `08:00 CET`, which underperforms on IG). Free queue cap = 10 scheduled posts/channel.
  - `buffer-french` (`French Compass`, `America/Toronto`): **`08:30 EST` (`14:30 CET`)** daily.

---

## 6. Creating New Commercial-Safe Live2D Characters (Optional)

Only needed when adding a new host/character beyond `prueferin`, `lea`, and `samir`. Requires `GEMINI_API_KEY` in gitignored `oeif_b1_web_studio/.env.local`. See `references/pipeline-and-qa.md` for the Smart Hybrid NB3 workflow (`2K` Master + `P1`, `1K` `P2–P5` crops → ~€1.15–€1.25/character with zero crop resolution loss).
