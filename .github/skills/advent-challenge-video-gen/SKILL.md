---
name: advent-challenge-video-gen
description: Plan, script, generate, revise, and verify daily Advent exam-practice challenges for DTZ/ÖIF B1, TCF IRN, and TEF Canada, including listening countdowns, picture speaking, Three.js dialogues, writing practice, and social drafts.
---

# Advent challenge videos

Use this skill for the daily practice series in `advent/advent-challenges-2026/`, not the short explainers and promos covered by `advent-video-gen` or the full simulations in `listening_2d/` and `pilot_3d/`. Run commands from the repository root. Planning, script review, covers, and documentation requests do not authorize synthesis or rendering. Preview generation, production, and publication are separate; do not upload or schedule without explicit approval.

## Plan and script

- Start with `advent/advent-challenges-2026/PLAN.md` and `IMAGE_PROMPTS.md`. The December 1–14, 2026 lineup has three daily videos: shared DTZ/ÖIF B1 (listening, speaking, writing), TCF IRN (speaking or writing, with B1 core work and an optional B2 upgrade), and TEF Canada (listening, speaking, writing). Practise one skill per video. The TCF restriction is series scope, not exam scope.
- Use the books and official samples to understand the task, then author original scenarios, scripts, questions, distractors, model answers, and exercise images. Check the named part against the organizer before explaining it. Shared German exercises target overlapping skills, not identical exam formats, official scoring, or ÖIF's values section.
- For the daily challenge previews, enforce **120 < duration < 180 seconds**, including intro, all pauses and transitions, and CTA. This does not change `pilot_3d`'s under-90-second simulation route. Budget by adjusting scope or giving viewers more practice time, not by rushing narration or cutting agreed pauses.
- Open with a direct exam-and-date title, e.g. `DTZ/ÖIF B1 Challenge · 1. Dezember` or `TCF IRN Challenge · 1er décembre`. Use the same convention for TEF Canada; avoid `Défi de l’Avent` as the opening title. Speak the title in full, then briefly explain the exam part and what the viewer will do.

## Exercise formats

| Skill | Sequence |
|---|---|
| Listening | Show unmarked choices during timed reading, play a start chime (`GLEICH HÖREN` / `ÉCOUTE À VENIR`, `effect="start"`), play the complete recording, give a separate timed answer window, then play the reveal chime (`effect="remove"`) and explain. Both German and TEF Canada listening challenges include the Mixkit start and reveal chimes (`volume=1.65`) strictly outside the silent reading and answer windows. On each correction slide, repeat the original question and highlight the winning option (`correct_index`) with a `✓` pill so viewers do not have to recall letter codes from memory; follow immediately with an exact WhisperX-sliced key-line audio replay (`Schlüsselstelle` / `Passage clé`) instead of silent recall filler. Follow `oeif-b1-listening-video-gen` for independent German script review and `tef-canada-video-gen` for TEF listening-specific timing and voice rules. |
| Speaking | Partner or examiner speaks → viewer pauses and answers aloud (keep prompt keywords visible during the pause) → highlight and speak the model turn that carries the dialogue forward, while displaying an unvoiced `Autre formulation` / `Autre piste` / `Andere Formulierung` callout box below the spoken text → next partner turn. Use meaningful examiner follow-ups (*relances* on TCF Task 3) or a brief B2 nuance tip instead of padding with silent timers. For picture tasks, keep the supplied or newly licensed image visible while the viewer responds. |
| Writing | Render a task-specific Hero UI stimulus (`email`, `forum`, or `newspaper`) in the top window so viewers never see recycled unrelated photos. Give a brief pre-writing toolkit (`Redemittel` / `Vocabulaire utile` / `Plan du texte`), keep all silent reading and writing-start timers capped at **≤ 20 seconds** (`Pausiere das Video bei Bedarf.` / `Mets la vidéo en pause si besoin.`), reveal the complete model with full-paragraph cyan word highlights, and add a short `Vers le B2` / connector upgrade before the CTA when budget permits. Verify the model against the task's word limit. |

TEF speaking Section A and TCF Task 2: show the fictional ad/prompt card (`hero_ui=("ad", ...)`) cleanly during the 6-second reading window (`hide_scene=True` hides the Three.js overlay during `ad`/`read-prompt`), then bring in the 3D scene for the dialogue turns.

## Layout, voices, and promotion

- Compose portrait at **1080 × 1920, 24 fps** (`redesign.py`). Preserve explicit `\n` line breaks in multi-option cards (`lines()` splits on `\n` first) and wrap inset Hero UI / callout text to inner-card pixel bounds. Render spoken body text with unified full-paragraph in-place cyan word highlights (`body_subtitles`) rather than mixing partial bottom captions with unhighlighted text. Use French ordinal `1er DÉCEMBRE` on Day 1 and cardinal dates (`2 DÉCEMBRE`, etc.) thereafter.
- Keep day number, exam, skill, flags (Germany **and** Austria, France, or Canada), and the relevant book covers visible throughout. Use the actual supplied covers, including both DTZ and ÖIF on the shared German track. Use topic-matched stock backgrounds (pinned with source URLs, licenses, and SHA-256 in `provenance.json`).
- Use the standalone Three.js scene (`scene.html`, `dialogue-cast.js`, `capture.cjs`) for interactive speaking dialogues (including Day 5 German `Gemeinsam etwas planen`, where two female characters `partnerin-f|du-f` match `Partnerin`). Vary character presets (`--cast=left|right`) and table props (`--scene=drill`, `lamp`, `clothes`, `library`, `bread`, `snowshoes`) across days so consecutive episodes look distinct. Drive only the active speaker's mouth from measured audio RMS; neither character talks during viewer pauses.
- Normalize every synthesized or reused speech WAV to **-18.5 dBFS** gated active RMS with soft ceiling limiting at `0.86` (`winter_speech.normalize_speech_wav`) while preserving exact sample counts so multi-voice dialogues never jump in loudness. Set `QWEN_THREADS` to match available CPU cores when running Qwen TTS.
- For German, direct viewers to the book links in the bio or description in the Amazon panel, spoken CTA, and post drafts. For French, **do not** promise a link in the bio or description. Use the same search instruction on the panel, in the spoken CTA, and in the post drafts. Keep the exercise lead-in and feed domains/acronyms to synthesis as written, without inserting `point F R`, `point C A`, or spaced-out initials:
  - German: `Mehr Prüfungstraining findest du in unseren Büchern. Die Links findest du in der Bio oder in der Beschreibung.`
  - TCF: `Pour plus d’exercices, recherche « TCF IRN French Compass » sur Amazon.fr.`
  - TEF: `Pour plus d’exercices, recherche « TEF Canada French Compass » sur Amazon.ca.`
- Use pinned local voice references with exact transcripts and appropriate locales. Keep source and voice bindings, forced-alignment evidence, and an independent Whisper ASR receipt (`speech-review.json`). Check pronunciation by ear and ASR before release; reword tongue-twisters or hyphen-spell acronyms when Qwen elides a syllable.

## Build and verify

Read the corresponding event script before making a revision (`revision.py` / `revision_four.py` / `revision_six.py` for Day 1, `day_two.py` for Day 2, and `week.py` + `week_{writing,speaking,listening,preview}.py` for Days 3–7), and use a fresh build directory (`advent-day-01-preview-rN`, `advent-day-02-preview-rN`, or `advent-days-03-07-preview-rN`). Preserve all prior builds untouched and reuse cached audio only when speaker binding and text match (re-normalizing loudness consistently).

For Days 3–7 (`week_preview.py`), run stages per track or across the batch:
1. Stage/synthesize speech and WhisperX + independent Whisper ASR (`speech-review.json`).
2. Capture 176-pose Three.js banks for speaking tracks (`week_preview.py poses BUILD_ROOT --day D --track T`).
3. Render and verify (`week_preview.py render BUILD_ROOT --day D --track T`), which invokes `expanded.py prepare`, `dialogue_scene.py`, and `expanded.py export`.
4. Generate synchronized TikTok and Instagram drafts (`week_preview.py posts BUILD_ROOT`).

### Current verified previews (Days 1–7)

Paths are relative to `advent/build/`, with canonical SHA-256 manifests at `advent/build/advent-days-03-07-preview-r4/preview-index.json` and `posts/advent_2026_days_01_07_index.json`.

| Day | German (DTZ/ÖIF B1) | TCF IRN | TEF Canada |
|---:|---|---|---|
| 1 | `advent-day-01-preview-r12/german/preview.mp4` (listening, 175.5s) | `advent-day-01-preview-r12/tcf/preview.mp4` (speaking, 153.0s) | `advent-day-01-preview-r12/tef/preview.mp4` (speaking, 143.0s) |
| 2 | `advent-day-02-preview-r5/german/preview.mp4` (picture speaking, 127.8s) | `advent-day-02-preview-r5/tcf/preview.mp4` (writing, 123.9s) | `advent-day-02-preview-r5/tef/preview.mp4` (writing, 123.5s) |
| 3 | `advent-days-03-07-preview-r4/day-03/german/preview.mp4` (writing, 125.1s) | `advent-days-03-07-preview-r4/day-03/tcf/preview.mp4` (speaking, 140.9s) | `advent-days-03-07-preview-r4/day-03/tef/preview.mp4` (listening, 136.3s) |
| 4 | `advent-days-03-07-preview-r4/day-04/german/preview.mp4` (listening, 123.9s) | `advent-days-03-07-preview-r4/day-04/tcf/preview.mp4` (writing, 123.9s) | `advent-days-03-07-preview-r4/day-04/tef/preview.mp4` (speaking, 126.9s) |
| 5 | `advent-days-03-07-preview-r4/day-05/german/preview.mp4` (speaking, 133.3s) | `advent-days-03-07-preview-r4/day-05/tcf/preview.mp4` (speaking, 124.0s) | `advent-days-03-07-preview-r4/day-05/tef/preview.mp4` (writing, 158.6s) |
| 6 | `advent-days-03-07-preview-r4/day-06/german/preview.mp4` (writing, 123.3s) | `advent-days-03-07-preview-r4/day-06/tcf/preview.mp4` (writing, 122.6s) | `advent-days-03-07-preview-r4/day-06/tef/preview.mp4` (listening, 138.5s) |
| 7 | `advent-days-03-07-preview-r4/day-07/german/preview.mp4` (listening, 124.3s) | `advent-days-03-07-preview-r4/day-07/tcf/preview.mp4` (speaking, 127.5s) | `advent-days-03-07-preview-r4/day-07/tef/preview.mp4` (speaking, 139.1s) |

Require full decode, exact frame count, valid audio/video/container durations, matching output hash, and correct audio and silence placement. Inspect decoded titles, answer boundaries, start/middle/end countdown frames, active versus idle speaker poses, captions inside their box, and the persistent flag and book/CTA panel. Keep `verification.json` and the encoded review sheets. Leave unchanged approved builds intact.

Prepare separate localized TikTok and Instagram drafts in `posts/<episode>/tiktok.txt` and `instagram.txt`, with the platform-appropriate book CTA, independent-practice and AI disclosures, and actual asset credits. Reuse unchanged drafts after a visuals-only revision; update them when content or CTA changes. Keep any requested platform covers separate from the preview and do not publish automatically.
