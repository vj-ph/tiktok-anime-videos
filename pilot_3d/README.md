# Reusable 3D exam-practice generator

For a new video, start with [episode-driven production](#episode-driven-production):
put video-specific content in `episodes/` and run `pipeline.py`. The
episode-specific commands below document existing workflows and deliveries;
they are not templates for new Python scripts.

## TEF Canada speaking: complete YouTube preview

`episodes\tef_canada_mock1_full_preview.json` selects all 20 Section A and
28 Section B model turns from the speaking book's Mock Test 1. It is a
separate long-form **preview**, not a production profile or a condensed
short. `tef_speaking_full.py` preserves every model utterance verbatim,
pins the manuscript/configuration and adds the spoken title, guided
instructions, two explicitly adapted eight-second notice holds and book CTA.
The source includes the user's explicit long-form duration exception; short
TEF episodes retain their strict under-90-second limits.

The supplied combined speaking/writing cover is copied byte-for-byte into
the delivery. The revised persistent panel reads “Livre disponible sur Amazon”,
“Lien dans la description” and `a.co/d/01FdtRDW`, including the final CTA.
A spoken and visual two-section overview precedes Section A. Both complete
eight-second notice-reading silences have a countdown and shrinking progress
bar, starting only after the instruction speech ends. Separate publishing
drafts use the same book and link in `posts\tef_canada_mock1_full_preview_r2`. No portrait
derivative or upload is authorized by this command.

From `pilot_3d`:

```powershell
.\.venv\Scripts\python.exe -B -X utf8 pipeline.py build `
  --episode episodes\tef_canada_mock1_full_preview.json `
  --build builds\tef_canada_mock1_full_preview_r2 `
  --speech-cache-from builds\tef_canada_mock1_full_preview_r1 --jobs 4
```

`--until audio` performs synthesis, French alignment and actual landscape
caption checks; `--until scene` additionally bakes the full native animation.
Resume with the same inputs/build to retain verified checkpoints. The
compiled episode is stored beside the build, and changed inputs require a
new directory. Export is `preview_youtube.mp4` at 960x540/24 fps, with
two-sample native preview images on threes. Do not treat those images as a
full-quality production bake.

The complete book models run at natural measured speech speed. Their
pedagogical duration is **not** claimed as exact official 5/10-minute section
timing; this distinction is spoken and retained in the preview/footer/posts.
Independent ASR, encoded audio/frame checks and contact sheets remain
separate from human listening and publication approval.

The completed r1 export is `builds\tef_canada_mock1_full_preview_r1\preview_youtube.mp4`:
16,005 frames / 666.875 seconds (11:06.875), 960x540 at 24 fps and natural
1.0x speech. All 48 book-model turns and 53 speech placements are preserved.
The full decode, 166 encoded composition samples and .999971 audio correlation
pass; all 14 encoded contact sheets and full-size opening/notices/CTA have been
visually inspected. Primary ASR matches 33/53 turns; secondary ASR matches
11/20 flagged turns. The nine remaining disagreements and 18 low-confidence
aligned tokens are retained in `auditory_review_flags.json`, not certified by
human listening. The earlier short preview remains unchanged.
This historical r1 stays frozen. The November 18 revision is
`builds\tef_canada_mock1_full_preview_r2\preview_youtube.mp4`: 16,291 frames /
678.791667 seconds (11:18.792). Only its expanded setup uses new speech;
the other 52 raw/prepared clips are byte-identical to r1. All 198 encoded
composition samples and .999970 audio correlation pass. Both reading holds
retain exactly eight seconds; guarded encoded PCM is digital zero. All 17
decoded sheets and full-size overview/countdown/CTA frames have been inspected.
Ten remaining primary/secondary ASR disagreements, including the setup's
model-text spelling/plural and secondary extra-tail transcription, plus 18
low-confidence aligned tokens remain in `auditory_review_flags.json`.
These are listening-review flags, not confirmed speech errors. Earlier
deliveries and posts are unchanged; revised drafts and measured chapters
are in `posts\tef_canada_mock1_full_preview_r2`.

## TEF Canada speaking: approved full YouTube production

The separate `tef_speaking_full_production` route uses the user-approved r2
preview above. It verifies the pinned preview manifest, every frozen delivery,
source snapshot and original input before accepting exact speech reuse.
It preserves all 53 recordings, measured word alignment, eight-second reading
holds and the 16,291-frame / 11:18.792 runtime at **1.0x**. No TTS or
realignment runs, and preview-quality images cannot be reused.

From `pilot_3d`, run:

```powershell
.\.venv\Scripts\python.exe -B -X utf8 pipeline.py build `
  --episode episodes\tef_canada_mock1_full_production.json `
  --profile production `
  --reuse-audio builds\tef_canada_mock1_full_preview_r2 `
  --build builds\tef_canada_mock1_production_r1 --jobs 4
```

Output: `builds\tef_canada_mock1_production_r1\production_youtube.mp4`.
The 1920x1080/24 fps composition uses newly baked 1280x640 native scene
images inside its room panel, eight Cycles samples and motion on twos.
Text, book artwork, notice images, countdowns and word highlights are
composited at full resolution on every output frame. Caption pagination
uses the actual 44-pixel production font; measured speech/word timestamps
are unchanged. Production removes
the preview badge/footer wording, not the independent guided-practice label.
CPU rendering is the default; accelerator selection remains explicit.

Append `--until audio` to prepare and verify exact audio, captions and input
receipts without baking/rendering; `--until scene` additionally bakes and
checks the complete native production animation. Resume with the identical
command/build; changed code, assets or settings require a fresh directory.
The source preview is never overwritten. `production_approval.json` records
the approved manifest, inherited speech evidence and exact-reuse receipt.
The export rechecks source hashes, full decoding, frame count, audio
correlation, notice silences and encoded composition samples before freezing.
Existing ASR/alignment flags remain review evidence, not human listening.

Verification passes 56 focused tests, including a real 1080p encoded
countdown fixture. A fresh 46-pose opening bake and three native production
frames pass camera/hair, resolution and render-setting checks; the layout
contact sheet and full-size overview/countdown/CTA/corrected B23 captions
have been inspected. Real r2 audio-only preparation and verified-checkpoint
resume pass: dialogue, timeline, alignment, SRT and both ASR reports are
byte-identical. All 86 caption pages fit (minimum 3.875 seconds, maximum
19.231 characters/second), and earlier frozen previews remain unchanged.
Those implementation checks did not start the full render. The user
subsequently completed `tef_canada_mock1_production_r1` on November 20:
its 1920x1080 master, 16,291-frame timeline and 198 encoded composition
checks are frozen in the production manifest. Exercise-specific publishing drafts
are in `posts\tef_canada_mock1_full_production`; they are not publication approval.
No portrait version is generated by this command.

## TEF Canada speaking: five portrait parts below three minutes

`episodes\tef_canada_mock1_social_five.json` partitions the complete production
into A notice/A01-A10, A11-A20, B notice/B01-B09, B10-B19 and B20-B28.
The user explicitly authorized a strict 180-second limit for these derivatives
on November 20, 2026, including each numbered part's new spoken opening,
brief context and unchanged final book CTA/hold. Ordinary short routes retain
their separate under-90-second limits.

From `pilot_3d`:

```powershell
.\.venv\Scripts\python.exe -B -X utf8 pipeline.py build `
  --episode episodes\tef_canada_mock1_social_five.json --profile production `
  --build builds\tef_canada_mock1_social_five_r1
```

`--until audio` synthesizes only the five titles and context sentences with
the existing Québec female reference, then force-aligns them and saves
independent ASR. `--until scene` prepares the five exact PCM edits, caption
pages, native-frame mappings and layout sheets without Blender rendering.
The default exports and checks every `tef_canada_mock1_reel_N\production_social.mp4`
at 1080x1920/24 fps. Identical commands resume matching source/code/speech
checkpoints and verified completed exports.

The portrait compositor contains each complete native room image rather
than cropping faces or the finished landscape video. It draws new titles,
part labels and readable highlighted captions separately, with a persistent
book cover, Amazon cue, bio/description cue and direct speaking-book URL.
All 48 dialogue turns are preserved exactly once at 1.0x; both notice
countdowns keep their complete eight-second reading silence. No full
two-section setup is repeated. The YouTube master and frozen snapshots stay
unchanged.

Each export verifies full decoding, strict duration, exact frame count,
encoded audio correlation, silent countdowns and decoded title/caption/book
samples; native-frame hashes and source PCM edit spans are recorded.
Inspect the `contact_native_*.jpg` and `contact_encoded_*.jpg` sheets before
release. Layout clearance is a conservative project design, not an in-app
Instagram placement certification. ASR/alignment flags and publication
approval remain separate. Exercise-specific drafts are under
`posts\tef_canada_mock1_reel_1` through `posts\tef_canada_mock1_reel_5`.

Completed outputs are under `builds\tef_canada_mock1_social_five_r1`,
in each `tef_canada_mock1_reel_N\production_social.mp4`:

| Part | Complete duration | Frames | Content |
| --- | --- | --- | --- |
| 1 | 2:35.417 | 3,730 | Section A notice and A01-A10 |
| 2 | 2:29.542 | 3,589 | Section A A11-A20 |
| 3 | 2:37.250 | 3,774 | Section B notice and B01-B09 |
| 4 | 2:28.542 | 3,565 | Section B B10-B19 |
| 5 | 2:22.625 | 3,423 | Section B B20-B28 |

All five full exports decode and pass 664 encoded composition checks.
Audio correlation is at least .999967; both eight-second countdowns have
digital-zero guarded encoded PCM. Independent checks verify every model
turn exactly once, byte-identical dialogue/CTA cuts, all 124 caption pages
and 7,799 source-native image hashes. Selected decoded sheets, the five-part
overview and full-size countdown/dialogue/CTA samples have been inspected.
The regression selection passes, including a real ten-second portrait
encode/decode/countdown fixture. The full YouTube master and frozen source
snapshots are unchanged. Six new primary-ASR spelling/infinitive/homophone
disagreements and two low-confidence aligned words remain in the speech
reports and external final audit; this is not human listening certification
or publication approval.

## TEF Canada Mock Test 1 publishing thumbnails

The completed six-image set is in
`posts\tef_canada_mock1_speaking_thumbnails_r1`:
`youtube.jpg` (1920x1080, “TEF Canada - Prêt pour l'oral ?”, Sections A + B)
and `instagram_1.jpg` through `instagram_5.jpg` (1080x1920, numbered 1/5-5/5
with exercise-specific titles). Matching copies are alongside the full-video
and five-part descriptions as `thumbnail_youtube.jpg` and
`thumbnail_instagram.jpg`. Use those JPEGs for uploads, not the proof sheets.

These reuse hash-verified, uniformly contained native character stills,
the original French Compass logo, complete Canadian flag and supplied
speaking/writing cover. All six final JPEGs have been visually inspected;
their sizes are 184-374 KB. All social foreground, including the entire
panel, logos, flag, book and text, fits the conservative project region
`(100,480,850,1130)`. Actual-JPEG square, 4:5, 3:4 and 10%-zoomed-square
checks preserve every foreground pixel; all 25 crop/UI proofs were inspected
on the combined sheet. This is project clearance, not an in-app upload or
official Instagram specification. The manifest, masks and proofs are in
`builds\tef_canada_mock1_speaking_thumbnails_r1`. The frozen videos, source
receipts and all post-description bytes are unchanged; nothing was published.

## TEF Canada speaking: short YouTube rehearsal

The separate `tef_speaking_youtube_preview` template combines two adapted
Mock Test 1 excerpts: library membership (Section A) and beginner pottery
(Section B). It is a short 960x540 landscape preview, not a full timed exam.
It reuses the French interview animation, distinct Québec reference voices,
Canadian decor and measured word highlights, with a persistent book panel
and spoken closing. Earlier portrait episodes and production profiles remain
unchanged.

From `pilot_3d`:

```powershell
.\.venv\Scripts\python.exe -B -X utf8 pipeline.py build `
  --episode episodes\tef_canada_mock1_youtube_preview.json `
  --build builds\tef_canada_mock1_youtube_preview_r4 `
  --reuse-audio builds\tef_canada_mock1_youtube_preview_r3 --jobs 2
```

`--until audio` prepares speech, French alignment and caption checks;
`--until scene` also bakes and checks the native landscape performance.
The complete export must remain strictly below 90 seconds, including the
opening and CTA. Native motion uses the reduced preview setting, not the
full-resolution production preset. The separate compositor verifies full
decoding, the frame clock, encoded audio correlation and decoded
title/subtitle/promotion/transition samples, and creates contact sheets.
Independent ASR flags remain visible and do not establish human listening.
Drafts for the YouTube preview and potential social derivatives are under
`posts\tef_canada_mock1_youtube_preview`; no portrait derivative is generated.
The speaking-book purchase URL is still unconfirmed and is not substituted
with the listening-book URL.

The completed r4 preview is 1,410 frames / 58.75 seconds, with 34 decoded
composition samples, 18 encoded title-boundary checks and .999963 audio
correlation. All three decoded sheets have been visually inspected. The
composition-only revision preserves exact dialogue/alignment and all 470
independently hash-verified native PNGs from r3. Sub-frame words use their
measured overlap with a video frame, without extending alignment timestamps.
`--reuse-audio` on this template requires the identical episode, frozen source
delivery and independent native-frame audit; it reuses the scene images too.
For a fresh speech/render build, omit that option and choose a new directory.
The supplied existing cover has an apparent “Writing Exercises” subtitle
mismatch; it is retained unedited for this preview. Cover correction,
purchase URL, human listening and approval remain publication concerns.

## fide thumbnails

The full-video YouTube thumbnail is
`posts\fide_a2_b1_single_book\thumbnail_youtube.jpg` (1920x1080), with the
complete title “fide A2-B1 Sprechen Prüfungssimulation” and Swiss flag.
Each of the three folders under `posts\fide_a2_b1_social_three` contains
`thumbnail_instagram.jpg` and its byte-identical `thumbnail_tiktok.jpg`
(1080x1920). Social titles match the clips and use Video 1/3 through 3/3.
The revised social badges use 50-pixel text instead of 27 pixels, with larger
gold backgrounds and adjusted title/photo spacing. All three crop checks still
pass. The previous social covers are archived in
`builds\fide_thumbnails_original_badges_r1`; the YouTube cover is unchanged.

`fide_thumbnails.py` reuses four hash-verified source renders and the existing
public-domain Swiss flag, preserving the video builds and post descriptions.
Three focused tests verify exact YouTube title/flag, visible head/hair bounds
and social crop safety. All JPEGs decode and stay below 2 MB. Social essential
content stays in the conservative rectangle x=90..900, y=460..1240, verified
against central square, 4:5 and 3:4 crops; this is not a universal Instagram
interface guarantee. Primary Meta help pages could not be retrieved.
Visually inspected overview/crop sheets and provenance are in
`posts\fide_a2_b1_social_three\thumbnail_contact_sheet.jpg`,
`thumbnail_crop_preview.jpg` and `thumbnail_manifest.json`.
The compositor refuses to overwrite thumbnails; use `--posts` with a fresh
output root for a separate revision. No new Blender render or publication.

## Three fide social excerpts, each under three minutes

From `pilot_3d`, generate three 1080x1920 videos from the verified single-book
production, without new TTS, alignment or Blender rendering:

```powershell
.\.venv\Scripts\python.exe -B -X utf8 derive_fide_social.py `
  --config .\episodes\fide_a2_b1_social_three.json `
  --build .\builds\fide_a2_b1_social_three_r1
```

Each clip folder contains `production_social.mp4`, suitable for both TikTok
and Instagram. Rerun the same command to reuse completed, hash-verified exports.
Use a fresh build directory after changing inputs.

| Folder | Content | Exact frame-clock duration |
| --- | --- | --- |
| `video_1_a2` | Picture, complete telephone task, three personal question/answer pairs | 3999/24 = 2:46.625 |
| `video_2_b1_erfahrung_ablauf` | Examiner recommendation, consent, topic choice, experience and procedure | 4250/24 = 2:57.083 |
| `video_3_b1_meinung` | Opinions, neighbours, ideal living and farewell | 2872/24 = 1:59.667 |

These are labelled Video 1/3 through 3/3, not three exam Teile. Preserve the
0.8x speech and measured highlights, complete opening, complete main answers
and a brief final CTA sentence with the combined cover/link. Remove the long
welcome and three redundant transitions, not speech inside model answers.
The source full video remains unchanged.

The command is validated through `--until prepare` in
`builds\fide_a2_b1_social_three_validation_r1`: exact source PCM, all 4,684
reused image mappings/hashes, strict durations and 110 caption pages without
reading warnings pass. Sixteen focused tests pass. An 11.58-second
opening/CTA-only diagnostic in `fide_a2_b1_social_three_encode_fixture_r1`
passes full decoding, 24 encoded checks and .997021 audio correlation; its
contact sheet was visually inspected. This diagnostic is not a full social
video. The three full exports have not been started. Original ASR/listening
flags remain inherited; no new ASR or human listening is claimed.
Exercise-specific post drafts are in `posts\fide_a2_b1_social_three`.

## fide single-book revision (November 16)

The user replaced the two advertised level books with the supplied **fide A2-B1
Komplettband: Sprechen + Schreiben + Hören** and `https://amzn.eu/d/0cFUP7BV`.
The original full-resolution production finished after the user resumed it;
preserve it, its source snapshots and all 5,285 shared native images.

`revise_fide_book.py` is a separate derivative compositor, outside the frozen
production source set. It verifies the complete source delivery, snapshots,
speech chain and native PNG receipts. It reopens only the picture, emoji and
voice assets that the derivative actually uses, not mutable book manuscripts
or Blender construction assets. Show the new single cover throughout both
levels and once on the final CTA. Only the spoken final CTA is changed to
singular, retaining the Swiss examiner and 0.8x pitch-preserving tempo with fresh
alignment/independent ASR. The first 47 turns, their timestamps, pre-CTA PCM and
native plan stay unchanged. No Blender rendering is needed.

```powershell
.\.venv\Scripts\python.exe -B -X utf8 revise_fide_book.py `
  --config .\episodes\fide_a2_b1_single_book.json `
  --build .\builds\fide_a2_b1_single_book_r1
```

`--until contacts` stops after speech, caption preflight and both contact sheets;
the same command without it resumes composition into `production_youtube.mp4`
and `production_social.mp4` in the new directory. No old episode, source guard,
preview manifest or production output is rewritten. Revision-specific posts
are in `posts\fide_a2_b1_single_book`. The link and cover are user-supplied;
Amazon product metadata could not be independently retrieved.
Both revised full-size MP4s are complete in `builds\fide_a2_b1_single_book_r1`:
1920x1080 YouTube and 1080x1920 social, each 12,284 frames at 24 fps (8:31.83).
Twenty-six focused tests, full decodes and 130 encoded highlight/cover checks
per layout pass. Independent verification confirms all 5,285 reused PNGs,
372 derivative file hashes and 340 unchanged original-production file hashes;
the first 23,680,000 PCM samples and first 47 turns/timings are unchanged.
Encoded/reference audio correlation is .999696. Both contact sheets and
encoded openings/final CTAs have been visually inspected. All 122 caption pages
fit without reading warnings. Fourteen ASR disagreements and two low-confidence
words remain flagged; no human listening or publication approval is claimed.
The independent audit is in `builds\fide_a2_b1_single_book_review_r1`.

## fide exact-audio production command

The user approved the revised 8:30 preview and requested the production command.
The new production episode pins that preview manifest and all selected content,
voice/flag/book assets and source snapshots; it rejects changed speech or
unapproved sources. Reuse the exact dialogue, word/lip timeline and ASR flags,
without synthesis or retiming. Bake a fresh full-resolution scene, never the
reduced-quality preview scene. The preset uses 24 fps, motion on twos, eight
Cycles samples and shared YouTube native images for separately composed
1920x1080 and 1080x1920 exports. Production omits the preview watermark.

From `pilot_3d`, run:

```powershell
.\.venv\Scripts\python.exe -B -X utf8 pipeline.py build `
  --episode .\episodes\fide_a2_b1_trimmed_08_production.json `
  --profile production `
  --reuse-audio .\builds\fide_a2_b1_trimmed_08_preview_r1 `
  --build .\builds\fide_a2_b1_trimmed_08_production_r1 `
  --render-device CPU --jobs 2
```

Outputs will be `production_youtube.mp4` and `production_social.mp4` in the
specified fresh build. The full command has not been started. Validation passes
102 focused tests and a real audio-only invocation in
`builds\fide_a2_b1_production_audio_validation_r1`: six reused files are
byte-identical, duration remains 12,241/24 seconds, all 182 preview hashes are
unchanged, and the full plan contains 5,285 shared 1216x580 native frames.
Only the audio-reuse stage ran; no Blender bake/render or production export is
claimed. The 14 inherited ASR disagreements remain flagged, not certified.
Use the existing revision-specific post drafts; publication remains separate.

## fide revision: Swiss flags, targeted trim and 0.8x speech

The user approved the targeted trim on November 14: A2 Aufgabe 3 now has three
core question/answer pairs on doctor visits, preserving preferences, experience
and procedure. Remove the repeated picture follow-up and three extra long B1
follow-ups; keep the complete telephone model, all four main B1 answers and
three short book follow-ups. Shorten the A2/B1 explanation without losing the
level choice, Verstehen context or Lea's explicit B1 consent.

`episodes\fide_a2_b1_trimmed_08_preview.json` and its separate script contain
48 turns with 24 explicitly selected, unchanged book segments. Original
episodes/scripts/deliveries remain intact. Explicit source selections still
reject omissions and duplicates; legacy scripts retain the full-source guard.
Speech uses the existing pitch-preserving `atempo=0.8` stage before lip cues
and measured word alignment, without stretching authored pauses.

Swiss props use the downloaded assets/provenance in `assets\flags`: the CC0
Quaternius pole with a square Swiss-artwork panel and small stand, plus a wall
print. The wall flag uses the visible side wall rather than the logo wall so
both props fit the shared portrait-safe wide crop. These props are opt-in;
other episodes do not import them. Actual native visibility/ray and head/hair
checks pass; inspect `builds\fide_a2_b1_swiss_contacts_r3\contact_youtube.jpg`
and `contact_social.jpg`. All 58 targeted tests and revised episode validation
pass. Both failed placement diagnostics are preserved rather than overwritten.

Both full previews are complete in `builds\fide_a2_b1_trimmed_08_preview_r1`:
`preview_youtube.mp4` (960x540) and `preview_social.mp4` (540x960). Each has
12,241 frames at 24 fps: **8:30.04**, including pauses and CTA. Reuse 44 verified
raw clips and synthesize four changed utterances; all 48 clips are measured at
pitch-preserving 0.8x. Full decodes and 57 encoded checks per format pass, with
audio correlation above .99999. Independently verify 3,529 native hashes,
182 export hashes, 288 speech-chain hashes and unchanged generation inputs;
all 217 original-delivery hashes remain unchanged. Visually inspect both
decoded sheets and full-size final CTAs.

New post drafts, credits and measured YouTube chapters are in
`posts\fide_a2_b1_speaking_trimmed_08`. Separate verification and unmodified
speech-review flags are in `builds\fide_a2_b1_trimmed_08_review_r1`: 34/48 exact
ASR matches, 14 disagreements, two low-confidence word alignments, and no
reading-speed warnings across 122 caption pages. No human listening or accent
certification is claimed. Production/publication and social cuts remain separate.

```powershell
.\.venv\Scripts\python.exe -B -X utf8 pipeline.py build --episode episodes\fide_a2_b1_trimmed_08_preview.json --build builds\fide_a2_b1_trimmed_08_preview_r1 --speech-cache-from builds\fide_a2_b1_trimmed_speech_cache_r1 --jobs 2
```

## fide A2-B1 speaking: full Blender preview

November 14: the user requested the full video first and deferred social cuts.
`episodes\fide_a2_b1_combined_full_preview.json` selects a distinct fide route through
`pipeline.py`, not an ÖIF episode relabelled as fide. The 66-turn script retains
all 34 selected book segments, Swiss reference voices, explicit B1 consent,
two-topic choice, A2 doctor picture/telephone/personal conversation and four
B1 housing functions. Combined A2/B1 Sprechen + Schreiben covers and the user-supplied Amazon links
change with the level; both covers appear on the final CTA.

```powershell
.\.venv\Scripts\python.exe -B -X utf8 pipeline.py validate --episode episodes\fide_a2_b1_combined_full_preview.json
.\.venv\Scripts\python.exe -B -X utf8 pipeline.py contacts --episode episodes\fide_a2_b1_combined_full_preview.json --build builds\fide_a2_b1_contacts_r4
.\.venv\Scripts\python.exe -B -X utf8 pipeline.py build --episode episodes\fide_a2_b1_combined_full_preview.json --build builds\fide_a2_b1_combined_full_preview_r1 --speech-cache-from builds\fide_a2_b1_speech_cache_r1 --jobs 2
```

The last command imports only hash-compatible raw speech from the separately
prepared local cache. Omit `--speech-cache-from` to synthesize directly. Use
fresh build names when inputs change; matching commands resume verified stages.
`--until audio` and `--until scene` provide bounded checkpoints. Preview quality
is 960x540/540x960, two CPU Cycles samples and native motion every three frames,
sharing portrait-safe Blender scene images between layouts. The complete
measured frame clock must remain strictly below 900 seconds; ordinary short
routes retain their own duration limits. No production profile is enabled.

`full_script.txt`, `source_segments.json`, actual speech/alignment/ASR,
native receipts, decoded contact sheets and `delivery_checks.json` document the
result. Text/render automation does not establish human listening, accent,
production or publication approval. Full build status remains in `plan\TODO.md`.

Current still-only review: `builds\fide_a2_b1_contacts_r3\contact_youtube.jpg`
and `contact_social.jpg`. Its 26 panels reuse three verified native Blender
stills, show combined-book covers throughout, retain B1 promotion during the
farewell and preserve all 67 r1/r2 files. The original speaking-only episode
remains unchanged to preserve its raw-speech provenance; the new
combined-cover episode preserves all 66 turns, voices and speech tempo.
Completed full previews are in `builds\fide_a2_b1_combined_full_preview_r1`:
`preview_youtube.mp4` (960x540) and `preview_social.mp4` (540x960).
Both contain 13,729 frames / 24 fps = 572.041667 seconds (9:32.04), including
pauses and the final CTA. Full decodes, 75 encoded frame/highlight checks per
format, audio correlation above .99999, all 3,989 native receipts and unchanged
217-file export/264-file speech-chain hashes pass. Both decoded contact sheets
and full-size final CTAs were visually inspected.

Separate audit and compact decoded-section sheets:
`builds\fide_a2_b1_combined_full_review_r1`. Its `auditory_review_flags.json`
retains 13 independent ASR disagreements (53/66 exact matches), five
low-confidence aligned words and 16 caption reading-speed warnings across 171
pages. These are review flags, not confirmed speech errors. Human listening
and user preview approval are pending; no production/publication or short cuts.
All 56 focused fide/individual-exam/audio tests and episode validation pass.

## ÖIF A2 speaking: still-only contact review

`a2_speaking_contacts.py` reads the 55-turn transcript in
`plan\oeif_a2_speaking_transcript_review.md`. Lea is the sole candidate,
with the older male examiner directly opposite her and the older female examiner
observing; Samir is hidden. It uses the first contact/doctor-dialogue models
and the matching third book picture, with neutral choices before topic
identification. Social choices are vertically stacked without numbers, each
490x267 pixels inside the taller board; YouTube retains horizontal numbered
choices. S1/S2A/S2B labels, the user-selected combined A2 cover, platform
Amazon cues and final CTA appear in both layouts.

Verified revised contact delivery: `builds\oeif_a2_speaking_contacts_r11\`.
Open `contact_sheet_youtube.jpg` or `contact_sheet_social.jpg`; the `panels`
directory contains 19 full-size PNGs per format. Three shared native stills
use CPU Cycles/eight samples and the existing room/rig assets. The still-only
scene clears source camera markers, excludes non-camera rig helpers from
head/hair bounds, and adjusts examiner seating and static conversation gaze.
It does not modify the base scene or frozen B1/B2 generators.

From `pilot_3d`, generate another contact review into a fresh directory:

```powershell
.\.venv\Scripts\python.exe -X utf8 a2_speaking_contacts.py `
  --build builds\oeif_a2_speaking_contacts_r12
```

Sixteen focused A2/long-speaking tests pass. `contact_verification.json`
records 50 verified export hashes, 19 unchanged source inputs, all projected
visible head/hair bounds, three pixel-exact fully contained choice images and
13 pixel-exact portrait scene crops. All 50 original r9 export hashes are
preserved. Both sheets
and representative full-size panels were visually inspected. No TTS, audio,
video or simulated word highlights were generated; `atempo=0.8` is recorded
for future speech only. The new promotion uses `oeif_a2_combined.jpg` and
`https://amzn.eu/d/0eC3q7T3`; the final CTA and all post links now name the
Sprechen + Schreiben book. Animation/timing, Amazon product-title verification
and user contact/preview approval remain separate. The episode-driven A2
long-video route is not implemented by this still-only entry point.

### Authorized full A2 YouTube preview

On November 8 the user authorized the complete voiced preview after the r11
contact revision. `episodes\oeif_a2_speaking_full_preview.json` uses a separate
individual-exam route, all 55 reviewed turns, established Austrian examiner/Lea
references and `atempo=0.8` for every voice. It pins the reviewed transcript and
contact exports. Titles, subtitles and CTA use actual forced-alignment word
groups, including ÖIF/A2, appointment times and E-Card.

```powershell
.\.venv\Scripts\python.exe -X utf8 pipeline.py build `
  --episode episodes\oeif_a2_speaking_full_preview.json `
  --build builds\oeif_a2_speaking_full_preview_r1 --jobs 2
```

This preview exports 960x540 at 24 fps, two CPU Cycles samples and quarter-scale
native scene images every three frames. It is not the full-resolution production
preset. All measured speech/pauses must fit strictly below 900 seconds.
`--until audio` or `--until scene` pauses at verified checkpoints; repeating the
same build command resumes matching inputs. Interrupted render workers retain
per-frame receipts and reuse only verified PNGs from the same saved scene.
Changed speech/assets/generation code require a fresh build.

Forty-nine focused content, timing, dispatch, pair-preview, checkpoint and
interview tests pass. A four-second native diagnostic using previously measured
B2 mouth cues verified A2 opposite seating, silent observer, moving speaking
jaws, downward hair and portrait-safe heads; four rendered poses were visually
inspected. That diagnostic does not validate new A2 speech. Actual alignment,
full encoded review, user listening and preview approval remain separate;
production, social delivery and publication are not authorized by this preview.

Completed preview: `builds\oeif_a2_speaking_full_preview_r1\preview_youtube.mp4`,
**294.458 seconds** (7067 frames), all 55 processed speech turns, 1789 native
images and final CTA. Full decode, exact frame clock, caption/head/hair bounds,
encoded audio correlation (0.99964) and 65 initial word-highlight samples pass.
The separate `builds\oeif_a2_speaking_full_preview_review_r1` bundle verifies
95 additional encoded transition/number/E-Card/abbreviation boundary frames
covering 13 mapped words, with its own manifest and contact sheet.
Both encoded sheets and representative full-size frames were visually reviewed.
All 115 delivery exports, 1789 native PNGs, 30 generator sources, 19 source
assets and 50 r11 contact exports retain their recorded hashes.

Independent ASR flags remain unchanged on ten turns (01, 02, 25, 34, 35, 37,
41, 47, 48 and 55); several involve spelling/numerals/abbreviations, while
possible speech differences still require listening. See the original
`speech_asr_check.json` and the separate `auditory_review_flags.json`.
Human listening was not performed. The user subsequently approved this exact
preview/audio as the production source on November 8; all ten flags remain
recorded. Platform drafts contain measured preview chapter times.

### A2 production command

Run from `pilot_3d`:

```powershell
.\.venv\Scripts\python.exe -X utf8 pipeline.py build `
  --episode episodes\oeif_a2_speaking_production.json `
  --build builds\oeif_a2_speaking_production_r1 `
  --profile production `
  --reuse-audio builds\oeif_a2_speaking_full_preview_r1 `
  --render-device HIP --jobs 2
```

The result is `builds\oeif_a2_speaking_production_r1\production_youtube.mp4`,
1920x1080 at 24 fps. The shared-frame preset renders 2673 lossless 1216x580
scene images on twos at eight Cycles samples/full native scale. Measured
0.8-tempo speech, pauses, lip cues, word intervals and the 294.458-second
clock are copied exactly: no synthesis, realignment, time stretching or
preview-resolution scene/frame reuse. Production removes the VORSCHAU label.
The approved manifest, source snapshots, reference caches, processed clips,
transcript, pictures, cover and other source assets are verified.

HIP discovery was verified on the AMD Radeon 860M. Use `--render-device CPU`
in a fresh build to select CPU explicitly. `--until audio` checks exact audio
reuse/caption fit without baking; `--until scene` stops after the new complete
bake. Repeat the same command to resume verified stages and completed PNGs.
Changed inputs/device/code require a fresh build.

The episode currently selects YouTube only. A fresh production episode can
select `output_formats: ["youtube", "social"]`; the 1080x1920 social layout
uses the same native YouTube PNGs, with separately composed captions/cards,
vertical picture choices, promotion and CTA rather than a crop of the finished
YouTube video.

Validation: 83 focused A2/B1/B2/checkpoint/interview tests; actual production
configuration/HIP discovery; six byte-identical copied speech/timing files;
full-dialogue caption preflight for both layouts. An isolated 3.416-second
opening diagnostic rendered 41 full-resolution/eight-sample HIP poses,
verified native bounds/hair and 26 encoded word-boundary frames per layout,
full decode/audio correlation, and unchanged PNG timestamps/hashes on resume.
Representative encoded YouTube/social frames were visually inspected.
This is command validation, not a completed full production render or
publication approval. The existing 115 preview and 50 contact exports remain
unchanged.

## ÖIF B2 speaking: YouTube-first long simulation

`episodes/oeif_b2_speaking_long.json` selects the first actual exercise from
each speaking chapter of the combined v2 book: a book presentation, discussion
of daylight-saving time, and planning a company outing. The 21 source-model
segments remain unchanged; book partner questions, original contact dialogue
and tracked continuations complete the script. Lea presents and Samir asks
questions; a silent card explicitly omits his own presentation. Both candidates
participate in contact, discussion and planning. Before contact, the examiner
voices the Teil 1 and Teil 3 task cards and one labelled reading summary.
The full reading remains in the book; its location is visible and spoken.
Measured highlights follow the words directly across each card's heading,
main text and footer, without duplicate scrolling subtitles.

The user selected the existing combined-book cover dated October 6, 2026,
despite the newer third-edition source, and supplied the B2 Amazon short link.
Its GET redirect reaches product `B0GX37V8F5`; the destination returned 503,
so product metadata is not independently certified. Do not substitute B1 or
standalone-speaking promotion.

From `pilot_3d`, validate and generate the requested YouTube preview only:

```powershell
.\.venv\Scripts\python.exe -X utf8 pipeline.py validate --episode episodes\oeif_b2_speaking_full_preview.json
.\.venv\Scripts\python.exe -X utf8 pipeline.py build `
  --episode episodes\oeif_b2_speaking_full_preview.json `
  --build builds\oeif_b2_speaking_full_preview_r6 `
  --reuse-preview-audio builds\oeif_b2_speaking_full_preview_r5 `
  --reuse-preview-frames builds\oeif_b2_speaking_full_preview_r3
```

Use fresh directories; matching checkpoints can resume. Add `--until audio`
to stop before scene baking. November 6 title/label revision: the displayed
and spoken title is "ÖIF B2 Sprechen mit Lea und Samir"; preparation headings
and their TTS explicitly identify Teil 1, Teil 2 and Teil 3. Use a fresh
build, reusing compatible speech; do not resume r3 against revised inputs.
Only the opening and three preparation-card recordings change from r3.
`--reuse-preview-frames` is restricted to this B2 YouTube title/card revision:
verify the source audio/alignment/scene/frame checkpoints, unchanged scene code
and assets, identical other turn instructions, PCM, mouth cues and local frame
clocks. Copy compatible measured alignment caches, preserving original measured
lip cues after exact text/PCM verification, and rebase unchanged native
PNGs by turn-local frame offset, preserving hashes and crop-bound receipts.
Bake and render only the new opening; cards are static overlays. The original
measured lip cues remain tied to the reused dialogue images. Recompose/re-encode the complete preview
and run the normal encoded audio/highlight/duration checks. The old build
remains unchanged. Evidence: `preview_frame_reuse.json` and
`reused_native_checks.json`. This does not confer production/publication approval.
R4 synthesized the four revised clips, then its strict reuse guard exposed
small nondeterministic Rhubarb differences on unchanged speech. It was stopped
before native rendering and preserved. R5 reads all speech from r4, retains
the r3 lip cues for identical unchanged PCM and uses r3's verified scene PNGs.
The original full-scene bake took about 85 minutes. R5 was stopped during
that unnecessary bake, preserving its completed audio/alignment/ASR stages.
R6 uses `--reuse-preview-audio` for the exact matching r5 checkpoint, including
unchanged ASR flags, and bakes only the opening's short timeline. Verify the
saved episode, stage outputs, ASR episode/timeline hashes and all checked WAV
hashes before copying. The final timeline stays full length; only the internal
Blender bake timeline is shortened. `scene_checks.json` records its scope.
This option requires B2 preview frame reuse and cannot generate speech or
approve a production delivery.

Verified r6 delivery: `builds\oeif_b2_speaking_full_preview_r6\preview_youtube.mp4`,
960x540 at 24 fps, 17,429 frames / 726.208 seconds. Exactly 5,273 native
images were reused and 28 opening images rendered from an 83-frame bake.
All 94 targeted tests, full decode, encoded audio correlation, 466 encoded
review samples and 518 manifest hashes passed. The encoded title, numbered
preparation cards and final CTA were visually inspected. See
`delivery_checks.json`, `preview_frame_reuse.json`, `preview_audio_reuse.json`
and `preview_contact_youtube.jpg`. Independent ASR disagreements remain
flagged; generator human listening was not performed. On November 6 the user
explicitly approved this r6 preview, including its audio, as the production source.
Historical r2 contact sheets retain the earlier
seven-page full reading; do not present them as the revised preview. Its
interrupted audio build retains 24 complete raw recordings for verified,
compatible cache reuse. Only the preparation introduction changes among the
original 64 turns; three new card narrations are added. The audio configuration uses
the actual original Austrian WAVs/`phrase.txt`, 0.90× tempo, the complete
spoken/highlighted title and a separate strict 900-second ceiling. Only the
YouTube review is selected; full portrait and under-three-minute edits follow
the approved master. No unrelated short-episode guard is changed.

`b2_timing_checks.json` verifies the measured presentation/reaction limits and
budgets a complete-turn social selection plus nine seconds for cards under
180 seconds before scene baking. It is not proof of an encoded social export.
Voiced preparation cards remain visible for their measured speech and a brief
pause; they require no native room frames. Their encoded word boundaries and
highlights are checked. The omission hold still occupies verified reserved
silence on the on-threes review/on-twos master grids. Production requires
explicit user preview approval, pinned preview artifacts and unchanged source
inputs/code, then exact audio/alignment reuse. Native-frame production uses
the existing shared YouTube strategy; derivative layouts must not crop the
finished video's captions/promotion.

The validated production configuration is
`episodes\oeif_b2_speaking_production.json`: full-resolution shared YouTube
scene frames, animation on twos, eight samples, exact approved audio and
1920x1080 output. From `pilot_3d`, run:

```powershell
.\.venv\Scripts\python.exe -X utf8 pipeline.py build `
  --episode episodes\oeif_b2_speaking_production.json `
  --profile production `
  --build builds\oeif_b2_speaking_production_r1 `
  --reuse-audio builds\oeif_b2_speaking_approved_r6 `
  --render-device HIP `
  --jobs 1
```

Production validation, exact audio reuse and 276 input-file checks pass;
local Blender device discovery confirms HIP on the AMD Radeon 860M.
All 43 focused B2/production regressions and the final diff check pass.
This is not a GPU render benchmark. The command has not been started.
Do not pass preview-reuse flags or reuse r6's opening-only `preview.blend`:
production requires a fresh full performance bake and production-resolution
scene images. Portrait and short derivatives remain later work.

The pinned `builds\oeif_b2_speaking_approved_r6` approval-source bundle
contains byte-identical r6 media, with all 518 original export hashes verified.
R5's mutable checkpoint subsequently gained scene/frame completion entries.
Removing only those two entries reproduces its exact historical checkpoint
SHA256. The bundle freezes those exact original bytes locally and changes
only its derived delivery's metadata dependency to that snapshot; original
r5/r6 files and generator source hashes are untouched. Its provenance receipt,
original reports/manifests and 522 verified file hashes preserve the audit trail.
Keep this bundle and original referenced audio/asset files for production and
resume. Approval does not authorize publication.

### A2 social derivatives

`derive_a2_speaking.py` verifies the completed A2 production, original source
snapshots/assets and native PNG hashes/portrait bounds, then recomposes both
portrait videos without TTS, alignment or Blender:

```powershell
.\.venv\Scripts\python.exe -X utf8 derive_a2_speaking.py `
  --source builds\oeif_a2_speaking_production_r1 `
  --build builds\oeif_a2_speaking_social_delivery_r1
```

The full social export preserves all 55 turns and the exact 294.458-second WAV.
The visibly labelled Kurzfassung preserves 32 complete turns and their pauses,
including contact questions, all picture-choice/doctor-role-play turns, one
personal-experience model and CTA: 178 seconds at unchanged 0.8 speech tempo.
The social overlays are recomposed at 1080x1920 from the same lossless scene
PNGs, not a crop of the completed YouTube captions. Both outputs retain source
ASR/listening flags, mapped original frame offsets, credits and export manifests.
This entry point requires a fresh delivery directory and does not publish.

Verified delivery: `builds\oeif_a2_speaking_social_delivery_r1`.
`full_social\production_social.mp4` is 7067 frames/294.458 seconds;
`social_under3\production_social.mp4` is 4272 frames/178 seconds. Both are
1080x1920 at 24 fps and preserve the combined cover/Amazon bio cue and CTA.
The full version copies the exact WAV and reuses 2673 PNGs; the short uses
byte-exact complete-turn PCM spans and 1270 reused PNGs with unchanged local
word/lip cues. Twenty focused tests pass. Full decode, frame clocks,
audio correlations 0.99964/0.99951, 100/77 encoded review samples and
119/97 export hashes pass. An additional 95 short cut-boundary frames are
verified in `cut_boundary_review`, with their own manifest/contact sheet.
Representative encoded opening/choice/dialogue/CTA frames and the boundary
sheet were visually inspected. All 153 original production exports and the
master manifest remain unchanged. Original ASR flags remain recorded; no new
human listening or publication approval is claimed.

### A2 platform thumbnails and descriptions

`builds\oeif_a2_speaking_publication_2026_11_ep01_r1` contains
`thumbnail_full_youtube.png`, `thumbnail_full_tiktok.png`,
`thumbnail_full_instagram.png`, `thumbnail_short_tiktok.png` and
`thumbnail_short_instagram.png`. All show the actual three-person room,
Austrian flag, Deutsch Kompass logo, Lea and November 2026/Episode 1.
Full covers say Komplette Prüfungssimulation; short covers say Kurzfassung.
All portrait title/episode/flag/logo/head regions survive the included centered
square, 4:5 and 3:4 crop checks. Crop previews/comparison sheets and exact
text-glyph/native-image/source-preservation checks are recorded. Representative
covers/crop comparisons were visually inspected; no app upload test is claimed.

Full descriptions: `posts\oeif_a2_speaking_long_01\{youtube,tiktok,instagram}.txt`.
Short descriptions: `posts\oeif_a2_speaking_social_under3\{tiktok,instagram}.txt`.
These are ready-to-copy drafts with the combined-book link, practice/advertising/
AI disclosures and asset credits; no internal ASR status is copied into the
public caption. Original ASR flags stay in delivery reports. Exact post copies
and the cover generator are frozen in the asset bundle. Publication remains
unapproved; videos/source manifests are unchanged.

### B2 social derivatives from the finished master

`derive_long_speaking.py` verifies the completed B2 production export manifest,
all lossless native PNG hashes and portrait crop bounds, then composes the
requested full portrait delivery and the measured under-three-minute selection.
It does not call Blender, TTS or alignment. This separate composition entry
point preserves the frozen production generation sources and checkpoints.

From `pilot_3d`, use a fresh derivative directory:

```powershell
.\.venv\Scripts\python.exe -X utf8 derive_long_speaking.py `
  --source builds\oeif_b2_speaking_production_r1 `
  --build builds\oeif_b2_speaking_social_derivatives_new
```

The full portrait version has the original 17,429-frame clock and exact WAV.
The short edit uses `b2_timing_checks.json`'s complete-turn selection:
spoken opening, book presentation and partner question/answer, both text
reactions plus concluding discussion positions, both planning conclusions
and the original final CTA. Three silent three-second numbered preparation
cards add context, including the reading abstract and full-text book reference.
The planned clock is 3,497 frames / 145.708 seconds; the short branding
explicitly says `Kurzfassung`. Only absolute turn starts are rebased; local
word intervals and speech PCM remain unchanged, with exact cut/silence checks.
Portrait overlays are composed at 1080x1920 on the full 24-fps clock;
only the scene panel is cropped from native YouTube images.

Each subdirectory (`full_social`, `social_under3`) contains
`production_social.mp4`, encoded contact/review images, timeline, WAV, SRT,
native reuse receipts, checks and export manifest. Source speech/ASR reports
are retained explicitly at original source times; short turns record
`source_start_frame` for lookup. Full post drafts remain in
`posts/oeif_b2_speaking_long_01/`; short drafts are in
`posts/oeif_b2_speaking_social_under3/`. Generation and encoded delivery
verification are tracked in `plan/TODO.md`; no publication is implied.

Verified November 7 deliveries are packaged together in
`builds\oeif_b2_speaking_social_delivery_r1`:

- `full_social.mp4`: 1080x1920, 17,429 frames / 726.208 seconds.
- `social_under3.mp4`: 1080x1920, 3,497 frames / 145.708 seconds.

Both are 24-fps exports from the existing native scene images and speech,
with full-resolution portrait overlays, the correct book promotion, measured
word highlights and the original final CTA. No new 3D rendering, TTS,
realignment or speech acceleration. Full decode and audio correlation
(0.999840 full / 0.999851 short) pass. Verify 557 full and 85 short export
hashes, 544 full and 71 short standard encoded review samples, plus 363
additional short word/edit samples covering 335 highlighted words (minimum
fraction 0.918, unchanged 0.6 threshold). Visually inspect the encoded key
sections and short edit boundaries; original master exports remain unchanged.
`additional_delivery_verification.json`, `verification_manifest.json`,
`source_preservation.json` and both per-format evidence/post folders accompany
the byte-identical final MP4 copies. Generator human listening and publication
are not claimed.

The full composition source is `oeif_b2_speaking_social_derivatives_r2`;
the final short source is `oeif_b2_speaking_social_derivatives_r3`, generated
with `--short-only` after replacing generic task panels with the master's
numbered preparation layouts. R2's earlier short version and r1's partial
attempt are preserved, not the current short delivery. Three focused edit/PCM
tests pass after that layout change; the preceding combined B2/production
regression run passed 46 tests.

November 7 publication assets:
`builds\oeif_b2_speaking_publication_2026_11_ep01_r1` contains
`thumbnail_full_youtube.png`, `thumbnail_full_social.png`,
`thumbnail_short_social.png`, `thumbnail_full_instagram.png` and
`thumbnail_short_instagram.png`, plus five platform post drafts in
`posts\full` and `posts\short`. The user confirmed B2. Covers show the
requested full title or `Prüfungssimulation · Kurzfassung`, Lea/Samir,
`November 2026 · Episode 1`, the Austrian flag and Deutsch Kompass logo.
Use the separate Instagram cover files for crop-safe full/short posting:
all title/date/flag/logo regions and four faces survive tested centered
square, 4:5 and 3:4 crops. Both crop-comparison sheets are included.
All five covers were visually inspected, glyph bounds and 20 bundle hashes
verified, and 1,053 source/video files preserved. No new scene rendering,
video/audio changes, Instagram app test or publication. Post drafts retain
the shortened Teil 1 disclosure despite the requested full cover title;
YouTube includes the measured chapter times.

The initial r1 stills exposed a conservative head/hair-bound failure in the
planned portrait crop for two YouTube cameras. Both r1 runs are retained with
retirement notes, not resumed against changed code. R2 reads compatible raw
speech from r1. The B2 camera fitter now reserves five-percent head/hair
clearance inside the shared portrait crop, both before baking and during every
native render. B2 portrait review scene panels derive from the same YouTube
stills rather than separate portrait renders; group thumbnails are separate
posed stills. `CREDITS.txt` accompanies the contact review.

Plan/status: `..\plan\oeif_b2_speaking_simulation.md` and `..\plan\TODO.md`.
Drafts: `..\posts\oeif_b2_speaking_long_01\`. Generation, human review and
publication approval are separate stages.

## Long ÖIF B1 speaking contact sheets

`episodes/oeif_b1_speaking_long.json` is a separate **long-form storyboard**
covering all three speaking Teile. It does not change the short-video duration
limit or existing deliveries. Use the existing pipeline for its still-only review:

```powershell
.\.venv\Scripts\python.exe -X utf8 pipeline.py validate --episode episodes\oeif_b1_speaking_long.json
.\.venv\Scripts\python.exe -X utf8 pipeline.py contacts `
  --episode episodes\oeif_b1_speaking_long.json `
  --build builds\oeif_b1_speaking_long_contact_r7
```

Choose a fresh build directory. This command renders ten native, seated 3D
room/candidate/examiner stills and two newly posed four-person group images,
then composes twelve 1920x1080 YouTube images and twelve 1080x1920
TikTok/Instagram images. It also creates `thumbnail_youtube.png` and
`thumbnail_social.png`, with the original DeutschKompass logo, the title
"ÖIF B1 Sprechen – Komplette Prüfungssimulation", "Mit Lea und Samir",
and all four smiling characters seated on the same table side
facing the camera. Thumbnail posing is local to this diagnostic process;
the original scene is never saved or overwritten. The two
`contact_sheet_{youtube,social}.jpg` files are visual storyboards, not samples
from an encoded video. The portrait layout reserves the top, right and bottom
for platform UI; these are design margins, not a guarantee about every device.
The persistent social book panel ends at y=1550, leaving 370 px below it;
captions and navigation stay above the panel.

The November 2026 Episode 1 thumbnail delivery is in
`builds/oeif_b1_speaking_thumbnails_2026_11_ep01_r1/`:
`thumbnail_youtube.png` (1920x1080) and `thumbnail_social.png` (1080x1920).
These reuse the approved r7 images, adding only an Austrian flag and
"November 2026 · Episode 1" to the header. All group, logo and other pixels
outside those additions are unchanged; the completed production videos are
not modified. `verification.json` and `export_manifest.json` record pixel/hash
checks and visual inspection. Matching dated post drafts remain in
`posts/oeif_b1_speaking_production_shared/`.

For Instagram, use the separate
`builds/oeif_b1_speaking_instagram_cover_2026_11_ep01_r1/thumbnail_instagram.png`.
It is a 1080x1920 cover with the title, November 2026 Episode 1 label, flag,
logo and four-person group contained inside the centered square, avoiding the
earlier high-positioned header. `preview_grid_3x4.png`,
`preview_feed_4x5.png`, `preview_square.png` and `crop_comparison.jpg` show the
tested centered, unzoomed crops. These are local layout checks, not a guarantee
about arbitrary upload zoom/pan settings or an Instagram-app test. The video
files and all previous thumbnails remain unchanged.

The separate under-three-minute Instagram edit is
`builds/oeif_b1_speaking_instagram_under3_2026_11_ep01_r1/instagram_under3.mp4`
(1080x1920, 4,292 frames at 24 fps, 178.833 seconds). It retains the spoken
opening, Samir's complete introduction, Lea's core picture description, the
complete planning dialogue and final CTA. Follow-up question/answer sections
and Lea's introduction are omitted. A three-second silent Lea-skip notice is
overlaid on an existing notice frame; the six-second Samir picture-description
notice is retained. No Blender rendering, new TTS, acceleration or changes to
the original deliveries are involved. `edit_decision_list.json`, `timeline.json`
and `delivery_checks.json` record source/output frame mapping, unchanged
measured word timing, exact retained PCM, silence, encoded frames and source
preservation. The same directory contains contact sheets and a centered-crop
tested `thumbnail_instagram.png` labelled "Kurzfassung / Alle drei Teile".
Matching Instagram/TikTok drafts are in
`posts/oeif_b1_speaking_instagram_under3/`. App upload and human listening are
not certified; publication approval remains separate.

After the approved November 5, 2026 cleanup, the active post folders are
`posts/oeif_b1_speaking_production_shared/` (full video) and
`posts/oeif_b1_speaking_instagram_under3/` (short cut). Eight superseded post
folders are preserved in `posts/archive_oeif_b1_speaking_20261105.zip`.
Historical diagnostic-build paths below describe earlier validation runs;
some were removed during cleanup. Current deliveries and their live
audio/script/approval/scene dependencies remain in place.

The source is the supplied `../german/books/b1/speaking_oeif_gpt_v1/` book:
first full self-introduction model (not the preliminary drill), first family
picture exercise with all six follow-ups, and first meeting-planning dialogue
with its follow-ups and agreed result. `script.json` preserves every selected
manifest segment, original/TTS wording, source track, line and original voice
ID. Scene roles are consistently recast as the examiner, Lea and Samir.
The linked Teil 1 follow-up is newly authored and labelled separately.

The user-selected promotion is the **combined Sprechen + Schreiben edition**,
using its own cover and the supplied short Amazon link. Its cover and the
platform-specific Amazon CTA remain visible on every review frame. YouTube
uses a smaller, vertically centered group headed "Mehr üben mit dem Buch".
The final CTA instead shows one larger cover, the book message and its own
Amazon link cue, without a duplicate right-hand group or lower caption.
Only YouTube Amazon cues include a licensed pointing-down emoji, immediately
to the left of the text with a 10 px gap; social Amazon cues have no emoji. Advertising and
independent-practice disclosures remain in post drafts, not on the screen.
The task photograph is shown in full without cropping. Native camera checks
record projected head and hair bounds, including the complete topknot and
ponytail; caption wrapping fails rather than overflowing.
Source, scene, native-still and composite hashes are written into the review.
The old base scene's level Rain ponytails are replaced with the existing
generator's downward seated pose; `hair_checks.json` records root-to-tip
drop before and after. `thumbnail_native_checks.json` records all four
group positions, camera-facing checks, smile controls, framing and actual
camera-to-face ray visibility. For the group camera only, the front wall is
render-hidden so the camera can see into the existing room. The original
wall/scene remains untouched. A blocked-camera native regression verifies
that head projection alone cannot accept an occluded thumbnail.

**No TTS, alignment, animation bake, preview or production video is generated.**
The room poses are evaluated from the existing base scene, not animated to the
new dialogue. There is deliberately no estimated timeline or fake word timing.
`build` refuses this storyboard directly. The separate full-preview path below
uses the approved text review; production-quality long-form export remains a
separate implementation/approval.
The complete title is included as spoken opening text. **Word-level subtitle
highlighting is required for all speech in the later video**, including the
opening title, using measured forced alignment. The contact sheets show an
illustrative active word in speech captions and the opening heading only;
these style samples are explicitly unmeasured, not audio-timing evidence.

The broad three-part structure can also be used for DTZ. Create a separate
episode with `exam.family: "dtz"`, its own title, prompts, manifest, picture,
cover and purchase link; do not relabel this ÖIF book as an official DTZ task.
Exercise-specific drafts for all three platforms are in
`../posts/oeif_b1_speaking_long_01/`; no timestamps or publication approval
are claimed.

### Full text and resource review

`builds/oeif_b1_speaking_long_text_review_r2/` contains the current proposed
speech: 50 turns and 915 displayed words. Teil 1 now has both Samir's and Lea's
self-introductions plus a linked examiner question/answer each. They cover
name, birthplace/origin, residence, work, family, languages and optional hobbies.
The fictional biographies are authored for this video in
`episodes/oeif_b1_speaking_long_teil1_revision.json`, not quoted from the book.
The original Samir-only r1 package remains unchanged.
Open `full_script.html` in a browser, read `full_script.txt`, or use
`script.tsv` for spreadsheet review. `script.json` is the proposed spoken-text
authority, including the opening's separate TTS reading and explicit
abbreviation-to-display word groups; no timestamps have been invented.

The review retains the softer examiner introductions, thanks both candidates
before Teil 2 and keeps the earlier A/B-to-Lea/ich adaptation in one Samir
answer. The 38 active book segments in Teil 2/3 are unchanged from r1.
All 39 originally selected segments remain archived in `source_script.json`;
`previous_review_script.json` preserves the previous 46-turn proposal.
The original episode and verified short previews are unchanged.
`manifest.json` records those edits, the two layouts, promotion, all resources
and source hashes. `export_manifest.json` hashes every other exported file.
The package copies the three Austrian reference WAVs and shared transcript,
cover, task picture, logo, YouTube emoji/license/provenance, approved thumbnails
and posting drafts. The 345 MB native scene is referenced and hashed, not copied.

This is **text/resource review only**, not a synthesized full review video.
Audio/video duration and word timings in this text-only package remain
unmeasured. The user subsequently approved r2 for full-preview generation;
production and publication remain separate approvals.

## Short voiced review of the long speaking layout

`episodes/oeif_b1_speaking_long_preview.json` is a separate, deliberately
abridged preview, not the complete exam simulation. It keeps all three Teile,
the approved dual-format book promotion and the final CTA. The full storyboard
and its earlier review images remain unchanged.

```powershell
.\.venv\Scripts\python.exe -X utf8 pipeline.py build `
  --episode episodes\oeif_b1_speaking_long_preview.json `
  --build builds\oeif_b1_speaking_long_preview_new
```

Only the CPU preview profile is supported here. Native scene images use two
Cycles samples at quarter layout resolution and eight speech-led poses per
second; the encoded outputs are 24 fps, 960x540 YouTube and 540x960 social.
This intentionally low-resolution rehearsal is not a production master.
The supplied synthetic Austrian WAVs cast the young woman as Lea, the young
man as Samir and the **middle-aged man** as the examiner. Actual filenames
and `phrase.txt` are used; the copied voice registry has stale filenames and
is not treated as authoritative model provenance. Reference files are read-only.

The pipeline uses existing Qwen cloning, prepared-audio/Rhubarb processing
and WhisperX forced alignment. The displayed opening abbreviations map to
actual aligned spoken letters/words; no timing is interpolated. Captions
highlight only the currently aligned word, including the opening title and
final CTA speech. The original source excerpts and any shortened adaptation
are recorded in the preview episode. The measured encoded frame clock must
be strictly below 90 seconds before scene baking and after export; speech
is never sped up or truncated to fit.

`--until audio` and `--until scene` provide bounded checkpoints;
`--speech-cache-from` accepts a previous raw-speech cache with exact matching
text/reference/settings hashes. Resume requires matching code and source
hashes. Outputs are `preview_youtube.mp4`, `preview_social.mp4`, encoded
review sheets, word-alignment/scene/native-frame receipts and
`delivery_checks.json`. Independent ASR, full decode, audio correlation and
sampled encoded highlight checks do not replace human listening or certify
the accent. Review and publication remain separate approvals. Preview-specific
posting drafts are in `posts/oeif_b1_speaking_long_preview/` at repository root.

Verified delivery: `builds/oeif_b1_speaking_long_preview_verified_r2/`, with both
MP4s and `preview_contact_{youtube,social}.jpg`. Each export is 37.25 seconds
(894 frames at 24 fps). All 450 native frame hashes, motion/head/hair checks,
both full decodes, audio correlation above .999 and 23 encoded review frames
per format pass, including every displayed opening-title word.

These are byte-identical copies of the r1 exports, independently reviewed after
correcting a small-text YUV420 color-check false positive. Original r1 state and
generation-source hashes remain frozen; the derived delivery records separate
generation/review snapshots and copied-file hashes. It is not a resumed r1 build.
Codec-level gold-versus-white controls are regression-tested. Primary ASR matches
7/11 turns strictly; secondary ASR resolves the CTA and the Teil 3 wording
(with digit-versus-word differences). Opening abbreviation/name readings and
two low-confidence alignments remain for human listening, not silently corrected
or certified. Neither production nor publication is approved.

## Full-length voiced preview

`episodes/oeif_b1_speaking_full_preview.json` selects the separate
`long_speaking_full_preview` template. It consumes all 50 approved r2 turns,
hash-pins the review script/manifest and reuses the established CPU
audio/alignment/native-animation and dual-format encoding path:

```powershell
.\.venv\Scripts\python.exe -X utf8 pipeline.py build `
  --episode episodes\oeif_b1_speaking_full_preview.json `
  --build builds\oeif_b1_speaking_full_preview_new `
  --speech-cache-from builds\oeif_b1_speaking_full_preview_r2 `
  --jobs 4
```

Choose a fresh build directory. This is the explicitly requested long-form
exception, with a 900-second safety ceiling, not a change to the strict
90-second shortened-preview or ordinary episode contracts. The earlier
7-9 minute estimate is not a measured runtime. `--until audio` includes full
speech preparation, forced alignment, caption preflight and independent ASR;
resume requires identical source/code hashes.

Both self-introductions use the correct candidate camera and heading. Source
numbers, times and abbreviations retain readable display tokens while mapping
only to the actual aligned spoken words, such as `18:15` to `achtzehn Uhr
fünfzehn`; a standalone dash is normalized to caption punctuation. No word
timing is estimated. Generation source snapshots are captured before speech,
not reconstructed from later-edited files. Quality remains preview-only:
960x540/540x960, two Cycles samples and eight native poses per second.
Full-preview post drafts are in `posts/oeif_b1_speaking_full_preview/`.

The full episode sets `speech_tempo: 0.85`, as requested. After normal edge-quiet
preparation, FFmpeg `atempo=0.85` slows each clip without changing its sample
rate/pitch. Rhubarb, forced alignment, captions and animation then use the
measured slowed WAVs; pauses and CTA holds are not stretched. Raw Qwen speech
and reference WAVs stay unchanged. Tempo caches hash the input PCM file,
factor, preprocessing key and FFmpeg executable; repeat slowing is rejected.
Episodes omitting this field retain their original audio path.
Exact audio reuse also checks tempo in both directions, so old fast audio
cannot silently satisfy a slowed episode or vice versa.

The initial `oeif_b1_speaking_full_preview_r1` run was stopped for this request;
21 complete raw clips are preserved with retirement/source receipts.
The intermediate r2 cache retains 23 clips and was retired before the final
shared tempo/alignment compatibility guard. Both are read-only raw caches,
not resumable deliveries. The 0.85x generation uses fresh
`builds/oeif_b1_speaking_full_preview_r3/`. A real Samir-voice check in
`builds/oeif_b1_speaking_full_tempo_check_r1/` measures 23.040 to 27.081 seconds,
with the raw source unchanged; separate sine-tone tests verify pitch preservation.

Verified full-preview delivery:
`builds/oeif_b1_speaking_full_preview_verified_r4/`. Both MP4s are **347.5 seconds
(5:47.5), 8,340 frames at 24 fps**, with decoded contact sheets, key-section
sheets, delivery checks and a 349-file export manifest. All 5,322 native
frame/head/hair receipts and 50 slowed-audio provenance chains pass; each format
passes full decode, audio correlation above .9998, 62 section/opening samples
and 72 additional title/number boundary samples, including `18:15`.

The r4 videos are byte-identical copies of r3, not rerenders or bypassed
checkpoints. Separate generation/review source snapshots preserve the original
hashes. The corrected review-only YUV420 detector accepts narrow yellow strokes
even when compression makes G >= R; gold/white controls and all 22 affected
preview/layout tests pass. Both decoded key-section sheets were visually
inspected. Original text/still/short-preview exports remain unchanged.

Human listening is still required: ten caption pages exceed 20 characters/sec
(maximum 23.70), and three spoken tokens have low alignment confidence. Primary
ASR strictly matches 28/50 turns; a cached, unprompted medium recognizer checks
all 22 disagreements without editing audio or pass flags. The title/CTA
abbreviations and `Gläser/Leser`, `ihr/er`, `Günstig/Künstig` readings remain
flagged in `auditory_review_flags.json`. These are diagnostics, not confirmed
speech errors or accent certification. Production/publication remain unapproved.

Silent-notice edit: `builds/oeif_b1_speaking_full_preview_notice_r6/` contains
the updated YouTube/social MP4s and `notice_youtube.png` / `notice_social.png`.
The six-second, unvoiced card says **"Samirs Bildbeschreibung wird in diesem
Video übersprungen."** It occupies frames 5407-5550, immediately before the
existing Teil 3 introduction, which resumes at frame 5551. Total duration is
**353.5 seconds (5:53.5), 8,484 frames at 24 fps**.

Only the card was generated; existing r4 footage was reused, with no new TTS,
alignment or Blender rendering. Original lossless speech PCM is preserved
exactly on both sides of 288,000 inserted zero-valued samples. Each complete
decode passes, AAC correlation exceeds .9998, the encoded card audio is
digital silence, and 135 decoded-frame checks per ratio verify retained
footage/highlights and exact transition boundaries. Both boundary sheets were
visually inspected; promotion pixels match the approved template. CRF 10 and
explicit YUV420 inputs retain the tiny social "+" highlight without changing
the detector. The failed CRF-18 r5 attempt is retained, not a delivery.

The 303-file export manifest preserves source/editor provenance. Use
`playback_timeline.json` and the shifted `auditory_review_flags.json` for this
edit; the r4 source timeline remains unchanged. Existing speech/reading
limitations still apply. New posting drafts are in
`posts/oeif_b1_speaking_full_preview_notice/`; older drafts/deliveries remain
unchanged. This is still a preview, not production/publication.

### Shared-frame long speaking production

The approved 2026-11-04 configuration renders **YouTube scene images only**,
at full scene-panel resolution with **8 Cycles samples and motion on twos**.
Both workers divide that one image sequence; social needs no additional
Blender frames. Its scene panel is a fixed geometric center crop of those
same images, with no tracking, per-speaker repositioning or second centering
guard. Captions, book promotion and the silent notice are composed separately
at 24 fps in each format.

From the repository root:

```powershell
Set-Location pilot_3d
.\.venv\Scripts\python.exe -X utf8 pipeline.py build `
  --episode episodes\oeif_b1_speaking_production_shared.json `
  --profile production `
  --build builds\oeif_b1_speaking_production_shared_r1 `
  --reuse-audio builds\oeif_b1_speaking_full_preview_verified_r4 `
  --reuse-scene builds\oeif_b1_speaking_production_gpu_r2 `
  --render-device HIP `
  --jobs 2
```

Use this fresh output directory, not the older GPU-r2 checkpoint.
`--reuse-scene` verifies GPU-r2's completed scene/audio checkpoints, frozen
scene code and assets, exact approved PCM/timeline, and camera/frame coverage.
It copies the saved scene byte-for-byte into the new build and records
inherited checks in `scene_reuse.json`; **no scene preparation or baking is
repeated**, and the original build is never modified. Workers explicitly
apply 8 samples with denoising instead of inheriting the saved 16 samples.
The new build renders **3,984 YouTube native images** for both masters:
`production_youtube.mp4` (1920x1080) and
`production_social.mp4` (1080x1920). Speech, measured word timing, the
six-second silent card and the final CTA remain unchanged:
8,484 encoded frames / 353.5 seconds per format. No TTS or realignment.
Rerun the same command with unchanged code and inputs to reuse verified
completed stages; an incomplete native-frame stage reruns its planned frames.
After a HIP crash, changing only `--jobs 2` to `--jobs 1` retains completed
audio/scene stages without changing backend or quality.
Scene reuse is supported only for this shared-frame route and a compatible
full-quality production bake. Incompatible or changed inputs are rejected;
omitting `--reuse-scene` retains the ordinary fresh-bake behavior.

Validation: 84 focused tests pass and one optional Blender smoke test is
skipped. Actual scene-stage reuse and identical-command resume pass in
`builds/oeif_b1_speaking_production_scene_reuse_validation_r1/`, without baking,
TTS or frame rendering. A separate read-only Blender inspection uses the actual
worker settings expression: saved 16 samples become 8 with HIP/denoising;
all five required cameras, the full frame clock and 15 representative native
head/hair poses pass. The copied scene is byte-identical and all 38 source
files and 233 recorded assets remain unchanged. Evidence:
`scene_reuse_validation.json` and `native_reuse_inspection.json`.
The short shared exporter
fixture renders no new 3D images and reproduces all 236 decoded frames of
both approved clips exactly, including the fixed-center social version.
Evidence is in `builds/oeif_b1_speaking_shared_export_check_r1/` and
`builds/oeif_b1_speaking_production_shared_audio_validation_r1/`.
Production drafts: `posts/oeif_b1_speaking_production_shared/`.
Inherited speech warnings and separate publication approval remain unchanged.

#### Recover an interrupted shared-frame render

The ordinary build command checkpoints the native-frame stage only after all
workers finish; it does not skip partial PNGs. Use the standalone maintenance
runner below instead of restarting that incomplete stage. It deliberately lives
outside the frozen generation-source list, so the existing spec, original logs,
saved scene and source snapshots are not rewritten to bypass resume guards.
Stop any processes using this build before running recovery.

From `pilot_3d`, inspect first (read-only; no Blender, rendering or file writes):

```powershell
.\.venv\Scripts\python.exe -X utf8 recover_long_speaking.py `
  --build builds\oeif_b1_speaking_production_shared_r1
```

Recover missing frames with two workers, then encode/review both videos:

```powershell
.\.venv\Scripts\python.exe -X utf8 recover_long_speaking.py `
  --build builds\oeif_b1_speaking_production_shared_r1 `
  --jobs 2 --execute
```

Use `--until frames` to stop after the frame checkpoint, without encoding.
The runner verifies unchanged code/assets, completed audio/scene stages and
the exact native plan. Existing PNGs must fully decode at the expected size
and have completed-save log evidence or a valid recovery receipt. Their hashes
are pinned before work begins; corrupt, altered or unexplained files are
rejected and left untouched rather than silently overwritten.

Blender rechecks head/hair bounds for existing frames to reconstruct the lost
worker receipts **without rendering those images again**. Missing images use
the saved scene, original backend, 8 samples and denoising; no baking, TTS or
realignment. `frame_recovery/` stores separate logs, frozen recovery-runner
provenance and an atomic receipt per frame. Rerunning the recovery command after
another interruption preserves verified receipts, skips their scene evaluation,
and renders only remaining missing images. Worker count may change.

After all frame receipts pass, the runner adds the ordinary completed `frames`
checkpoint without changing the generation spec. With the default
`--until export`, it then uses the existing production exporter and checks for
both layouts. `frame_recovery.json` records preservation counts and recovery
hashes; all original save logs and generation snapshots are retained.

Validation: 125 focused recovery/production/runtime/checkpoint tests pass
(one optional Blender test skipped). The read-only audit of the stopped
`oeif_b1_speaking_production_shared_r1` verifies 2,696 saved PNGs with unchanged
inputs and 1,288 missing images. The isolated native fixture
`builds/oeif_b1_speaking_frame_recovery_native_smoke_r2/verification.json`
verifies two actual HIP workers at 8 samples: one existing image is preserved,
two missing images are rendered, and a repeated run renders zero images.
All fixture receipts/head bounds pass and the original production scene,
checkpoint, audio timeline and copied source PNG remain unchanged.
The full recovery was not launched during implementation.

### Long speaking production (original full-quality configuration)

`episodes/oeif_b1_speaking_production.json` selects the separate
`long_speaking_production` route. From the repository root:

```powershell
Set-Location pilot_3d
.\.venv\Scripts\python.exe -X utf8 pipeline.py build `
  --episode episodes\oeif_b1_speaking_production.json `
  --profile production `
  --build builds\oeif_b1_speaking_production_r1 `
  --reuse-audio builds\oeif_b1_speaking_full_preview_verified_r4 `
  --render-device CPU `
  --jobs 4
```

Use a fresh dedicated output directory. Resume with the identical command,
code and inputs. Production renders the native scene panels at full pixel
size, with 16 Cycles samples and per-frame animation at 24 fps, and composites
**1920x1080 YouTube** and **1080x1920 social** masters. The production branding
does not contain `VORSCHAU`. Outputs are `production_youtube.mp4`,
`production_social.mp4`, both `production_contact_*.jpg` sheets,
`delivery_checks.json` and `export_manifest.json`.

Exact `--reuse-audio` is mandatory; raw-cache reuse, TTS, realignment and
standalone promo generation are not part of this route. The configuration
pins the approved r6 notice manifest and its r4 base delivery. It checks all
50 speech/reference caches, original visual assets, local word intervals and
the exact PCM splice. The final production WAV is byte-identical to the
approved r6 `dialogue_with_notice.wav`, including its six silent seconds.
The first-class card occupies frames 5407-5550, with no native rendering or
narration during the hold; all later speech/captions/animation shift by 144
frames. The frame clock remains **8,484 / 24 = 353.5 seconds (5:53.5)**.

`validate` with the same episode/profile/reuse flags checks the actual
approval and source files without rendering. `build ... --until audio`
materializes the copied audio, shifted measured alignment, subtitle/preflight
reports and native plan without model inference or Blender. A production
build snapshots its inputs/code and records `production_state.json`; output
inside either frozen source build, changed resume settings or corrupt
approval/audio assets are rejected. The ordinary short-preview limit remains
strictly below 90 seconds; only this explicit long-form contract uses the
900-second ceiling, including the silent card.

CPU is the default. Explicit GPU selections use the existing device checks
and never silently fall back; sustained GPU production for this template is
not certified by the CPU fixture. Production posting drafts are in
`posts/oeif_b1_speaking_production/`. Inherited auditory/reading warnings
remain attached; implementation does not start the full render, certify
speech or authorize publication.

Implementation checks: 52 focused production/preview/audio/checkpoint tests
pass. `build ... --until audio` and an identical-command resume pass in
`builds/oeif_b1_speaking_production_audio_validation_r2/`, with byte-identical
approved PCM. The bounded CPU fixture in
`builds/oeif_b1_speaking_production_native_smoke_r1/` renders six actual
full-resolution, 16-sample poses and checks both nine-second native-size
exports, measured highlight boundaries and zero encoded PCM across the
silent card. Both contact sheets were visually inspected. This fixture uses
repeated poses and synthetic codec-test audio, not the complete exam or a
speech/listening review. **The full production render has not been run.**

### Reduced-quality long-speaking motion diagnostic

`builds/oeif_b1_speaking_reduced_motion_r1/` contains
`reduced_motion_youtube.mp4` (1920x1080) and `reduced_motion_social.mp4`
(1080x1920), each 236 frames / 9.833 seconds at 24 fps. The diagnostic uses
8 Cycles samples with denoising and renders the 3D panel on every second
frame (12-fps character updates); captions and word highlights retain the
24-fps clock. Two HIP processes render 118 native images each.

The existing GPU-r2 baked scene is loaded read-only, with exact approved
speech excerpts for the complete opening title and each candidate's first
introduction sentence. No TTS, realignment or rebaking is performed.
Full decode, 47 encoded frame/highlight checks per format, audio correlation
above .9995, exact source PCM cuts, actual GPU settings, native receipts
and encoded two-frame holds pass. Both contact sheets, a motion strip and
the 8/16-sample opening still comparison were visually inspected.

The native stage took 1,120.422 seconds (18:40), including worker startup
and receipt checks, without a crash in this short test. This is not a
sustained HIP-stability benchmark, human listening review or full-production
delivery. The original 16-sample/per-frame production contract remains
unchanged. Scripts, source snapshots, input hashes, measurements and an
export manifest accompany the clip; post drafts are in
`posts/oeif_b1_speaking_reduced_motion/`.

### Social diagnostic from the YouTube scene images

`builds/oeif_b1_speaking_social_from_youtube_r1/social_from_youtube.mp4`
reuses the reduced-motion diagnostic's 118 YouTube native scene images,
not the already-composited landscape video. A fixed horizontal crop per
camera retains approximately 79% of the 1216x580 source width and resizes
to the existing 836x505 social scene panel. Wide/Lea shots are centered;
Samir's crop is offset slightly left to preserve the conservative recorded
head/hair bounds. All checked heads/hair retain more than 5% clearance.
Social captions, book promotion and the exact WAV/timeline remain unchanged.

The 1080x1920, 236-frame / 9.833-second export passes full decode, 47 encoded
frame/highlight checks and audio correlation above .9995. Cropping,
encoding and automatic checks took 24.265 seconds, without Blender, new
speech or realignment. `social_comparison.jpg` shows the separately rendered
social version on the left and reused YouTube scene images on the right;
the comparison and decoded close-ups were visually inspected.

This is a three-shot diagnostic, not a change to the full-production
renderer or proof that every full-video camera can use the same crop.
Source files are preserved, with transformation script, per-frame crop/hash/
head-bounds receipts and export manifest in the new build. New drafts are
in `posts/oeif_b1_speaking_social_from_youtube/`.

The subsequent fixed-center revision is
`builds/oeif_b1_speaking_social_center_crop_r2/social_center_crop.mp4`.
It removes Samir's conservative offset and uses the same geometric center
crop for all 118 images, without an additional speaker-centering guard,
tracking or repositioning. The 9.833-second export passes pixel checks for
every crop, full decode, 47 encoded frame/highlight checks and exact source
audio/timeline checks. Its comparison sheet and Samir close-up were visually
inspected; processing took 27.313 seconds without Blender/GPU/TTS work.
Both previous deliveries remain unchanged. Auxiliary helper-geometry
containment is not asserted for this crop. Matching post drafts are in
`posts/oeif_b1_speaking_social_center_crop/`.

## Checked Nationalfeiertag preview

**Neutral? Nicht bei Feiertagen!** is the requested playful history introduction
and shortened, book-based ÖIF B2 holiday discussion. The complete preview is
**100.833333 seconds / 2420 frames**:

- Captioned: `builds/oeif_b2_nationalfeiertag_v7_preview_r3/pilot.mp4`
- Clean: `builds/oeif_b2_nationalfeiertag_v7_preview_r3/pilot_clean.mp4`
- Posting drafts: `../posts/oeif_b2_nationalfeiertag/{tiktok,instagram}.txt`

Both movies decode completely: H.264/yuv420p, 720x1280, 24 fps, AAC 48 kHz mono.
All 13 real speech turns match independent German ASR; 24 caption pages meet
the reading limits (minimum 1.916667 encoded seconds; maximum 19.948052 CPS).
Actual encoded checks cover 27 header/card/ending samples, the 29-frame
examiner hold, 192-frame reading card and 144-frame CTA with the correct cover.
Native checks pass 1210 head/hair poses, five doorway crossings and 249
caption-clear portraits, with minimum hair/crown clearance of 1.505 mm.
All 51 prior masters, the source book and original shared voices are unchanged.

See `episode_qa.json`, `delivery_checks.json`, `scene_checks.json`,
`contact_sheet.jpg` and `episode_review/` in that build. The reusable extra
check is `verify_preview.py`. Final decoded stills and review sheets have been
inspected. Seven forced-alignment warnings remain; ASR is not a pronunciation
or accent guarantee, and manual listening remains pending. This is a
**preview for approval**, not production or publication. Posting copy is draft
only; current platform upload constraints and mobile placement are not certified.

The authored episode and posting drafts now use the user-requested main title
**ÖIF B2: Neutral? Nicht bei Feiertagen!**, including the visible opening hook.
The compact header retains its exam-labelled brand row and shorter topic row.
The frozen r3 preview is unchanged; no replacement preview was requested.
To render production with this title and the exact checked preview audio:

```bash
../../.venvs/qwen-tts-test/bin/python pipeline.py build \
  --episode episodes/oeif_b2_nationalfeiertag.json \
  --build builds/oeif_b2_nationalfeiertag_v7_production_r1 \
  --reuse-audio builds/oeif_b2_nationalfeiertag_v7_preview_r3 \
  --profile production --jobs 4
```

Run from `pilot_3d/` with a fresh output directory. This example uses the local
Linux Qwen environment; on another machine use its configured Python executable.
Providing this command does not start a render. Speech, voices and timing remain
unchanged.

## Optional room and character dressing

Episodes may opt into `scene.dressing` for Austrian or Canadian flags, a coffee set,
backpack and an Alpine-style head-attached hat. Copy the object in
`assets/props/austria.json` into that field, or select individual items.
Existing episodes without the field retain their original props and voices.
See [the prop catalogue](assets/props/README.md) for options, asset source
provenance, asset checks and limits. No purchase or online import is required.

The TEF Canada Section A/B configurations explicitly select the wall and desk
flags from `assets/props/canada.json`. These are lightweight original 2:1 meshes
with downloaded maple-leaf artwork, a packed PNG texture and separately pinned
PNG/SVG provenance in `canada.provenance.json`; they do not import a complete
third-party scene or change speech, timing, Austrian props or undressed episodes.
Existing frozen videos remain unchanged; changed dressing requires a fresh
build directory.

Checked Canadian reference:
`builds/tef_canada_b1_canada_decor_review_r2/review/contact_sheet.jpg`.
It compares three actual episode-camera views with the unchanged previous
preview, using the real caption overlays. Both flags appear in the wide shot;
the complete wall flag clears the candidate header, while the friend's tight
shot retains its existing composition. A separate wall-flag detail view is
inspection-only. Native placement checks, three one-pose regressions rejecting
distorted geometry/UVs/disconnected texture, 51 focused Python tests and the
real B1 asset validation pass. These are 720x1280, 16-sample HIP stills, not a
new movie. `canada_dressing_review.json` records image hashes, camera/frame
IDs, checks and preservation of seven prior movies and 116 frozen files.
The 72.833333-second dialogue, timeline and alignment are byte-identical;
the earlier complete B1 preview still has its original undecorated scene.

Run the small **silent, synthetic prop fixture** from this directory with
the configured Blender (replace the executable path on Windows):

```bash
.tools/blender/blender -b --disable-autoexec builds/v2/studio.blend -t 4 \
  --python-exit-code 1 --python checks/test_dressing_scene.py -- \
  builds/austrian_props_review_new --render
```

Use a new build directory. `--render` adds six 720x1280, 16-sample PNG review
stills, including close-up inspection cameras that are **not episode shots**.
It also creates `_captioned.png` versions using the actual ASS overlays and a
labelled `review/contact_sheet.jpg`; raw/captioned image hashes and dimensions
are recorded in `dressing_review.json`. It also marks whether each view is the
camera actually selected on the episode timeline, and annotates the backpack
in `review/backpack_in_entrance.png`.
Without it, only the native scene is baked/checked. Captions are prepared using
the configured Python runtime, not extra packages in Blender's Python.
This does not synthesize Austrian voices, validate a new exam format or create
a movie; a voiced episode and its normal delivery checks remain separate.

Checked reference: `builds/austrian_props_review_r10/review/contact_sheet.jpg`.
Its native checks cover 326 hat-tracking poses, five hat/doorway crossings,
upper-hair containment inside the crown, 30 caption-clear portrait poses,
support/contact, fingertips and backpack
routes. See `scene_checks.json`, `dressing_review.json` and the
[episode design/review notes](../plan/oeif_b2_nationalfeiertag.md).

Hat sizing uses an unposed head coordinate frame, so a longer introduction
or a tilted head at fitting time cannot bake that tilt into its placement.
For a deliberately tilted native regression, run the fixture in a fresh
directory with `--tilted-fit` (add `--render` only when review stills are needed):

```bash
.tools/blender/blender -b --disable-autoexec builds/v2/studio.blend -t 4 \
  --python-exit-code 1 --python checks/test_dressing_scene.py -- \
  builds/austrian_props_tilted_fit_new --tilted-fit
```

The checked `builds/austrian_props_tilted_fit_r11/` fixture passes 326
head/hair samples, doorway crossings and caption-clear portraits. This is
still silent regression evidence, not the voiced Nationalfeiertag movie.

## Windows and Linux/WSL2

The same Python entry points now resolve native Windows and Linux tools, fonts
and interpreters. Run `python setup_runtime.py` from this directory to install
checksum-pinned Blender 4.5.9, Rhubarb 1.14.0, DejaVu fonts and character rigs.
FFmpeg/ffprobe must be on PATH. Recreate the Python environment using
`requirements.txt` with `-c constraints-preview.txt`; this is a bootstrap
manifest, not the original production
environment's lockfile.

See [MIGRATION.md](MIGRATION.md) for PowerShell/WSL setup, the TEF resource
checklist, GPU checks and the exact limits of destination validation.
For the tested Windows JPEG-overlay workflow, the optional
`python setup_runtime.py --only ffmpeg` installs checksum-pinned FFmpeg 6.1.1;
prepend `.tools\windows\ffmpeg` to the session's PATH as documented there.
Use separate virtual environments and build directories on each OS.
Tool downloads are separated into `.tools/windows/` and `.tools/linux/`;
the old Linux `.tools/blender/` and `.tools/rhubarb/` layout still works.

Rendering defaults to CPU. Explicitly select `--render-device HIP` for a
compatible AMD GPU, `OPTIX`/`CUDA` for NVIDIA, or `ONEAPI` for Intel.
Supported render-worker counts are `--jobs 1`, `2`, `3`, `4` and `8`.
These are concurrent Blender processes sharing the selected GPU, not GPU
cores. Three workers are supported but have not been GPU-benchmarked.
Use a fresh build directory after generation-source changes.
Start with `--jobs 1` on one GPU. Speech defaults to CPU independently;
`--speech-device cuda:0` requires a compatible PyTorch runtime and separate
speech review. A requested but unavailable Blender GPU fails rather than
silently switching to CPU.

### Generation runtime controls

`pipeline.py build`, the `render.py` and `produce_v4.py` entry points, and
`benchmark_workers.py` share scoped runtime controls. Native Windows runs
prevent automatic compute sleep **only while on AC power**, without keeping
the display on or changing the power plan. AC/battery transitions are checked
once per second; requests are released on completion, failure and graceful
cancellation. Linux/WSL2 do not acquire Windows power requests.
Cancellation cleans up only the run's owned subprocess trees; completed
checkpoints and frames remain available for compatible resumes.

Notifications are disabled unless both `VIDEO_NTFY_SERVER` and
`VIDEO_NTFY_TOPIC` are configured externally. For example, in PowerShell:

```powershell
$env:VIDEO_NTFY_SERVER = "https://ntfy.example.org"
$env:VIDEO_NTFY_TOPIC = "video-generation"
# Optional: set VIDEO_NTFY_TOKEN through your environment/secret manager.
```

In Linux/WSL2, export the same variables before invoking Python. Topics use
1-64 letters, digits, underscores or hyphens. Only fixed generic run/stage
statuses and 25/50/75/100% render milestones are sent: never episode text,
file paths, media, exception details or machine identifiers. Milestones are
deduplicated per process/run and throttled to 30 seconds, except 100%.
Verified reused stages are identified as checkpoints. A single top-level
run owns start and terminal notifications; child renderers report milestones.

Delivery is best-effort: a bounded 32-message queue, no retries or HTTP
redirects, a two-second network-I/O timeout, and at most one second of sender
shutdown waiting. Slow DNS/network operations run on a daemon thread and
cannot stall generation. Terminal status takes priority when the queue fills.
Network/configuration failures produce generic local warnings, not failed
videos. Hard process termination, OS shutdown and power loss cannot guarantee
a terminal notification; Windows closes the process's power requests.

### Recovering a HIP production crash

The long four-worker Windows production run failed after 291 saved frames:
one worker reported a Cycles `integrator_init_from_camera` assertion and other
workers reported access violations in `amdhip64_6.dll`. All 291 PNGs decode,
and the episode remains 86.583333 seconds. The short production benchmark
established throughput, **not long-run driver stability**; the exact trigger
of this failure is not established.

Use the recovery entry point in the same PowerShell window as your ntfy
environment settings, from `pilot_3d`:

```powershell
$env:PATH = "$PWD\.tools\windows\ffmpeg;$env:PATH"
.\.venv\Scripts\python.exe -X utf8 -u resume_pipeline.py `
  --build builds\tef_canada_a1_short_windows_production_r1
```

It reads the existing episode/profile/devices from the build and invokes the
unchanged pipeline through export/review, initially with **two HIP workers**.
On a newly recorded, recognized HIP crash during the frame stage, it retries
at lower concurrency after 10 seconds: the default sequence is 2/1/1 workers,
at most three attempts. `--jobs`, `--max-retries` (0-3) and `--retry-delay`
(0-60 seconds) bound this behavior. There is no CPU fallback, quality change
or unlimited retry. Other failures, cancellation, stale error logs and
exhausted retries stop rather than being treated as success.

Source hashes, prepared-stage outputs and the matching HIP frame checkpoint
are verified before each attempt. Compatible saved frames and completed
audio/alignment/scene stages are reused by the pipeline. Prior and new worker
logs and an attempt receipt are archived under the build's `recovery/`
directory. This recovery wrapper is deliberately outside `pipeline.py`'s
frozen sources so adding it does not invalidate an existing build; it never
changes historical receipts or relaxes pipeline hash checks.

The recovery logic is covered by mocked process/checkpoint tests. No video
generation was rerun to validate this change at the user's request. This is
bounded crash recovery, **not a demonstrated fix to the AMD driver**; a
complete long-running HIP render still needs verification.

### Render-worker benchmarking

Benchmark an existing baked scene in a **new sibling directory**:

```powershell
.\.venv\Scripts\python.exe benchmark_workers.py `
  --build builds\tef_canada_a1_windows_preview_r1 `
  --output builds\tef_canada_a1_worker_benchmark_r1 `
  --render-device HIP --frame-count 48 --repeats 2
```

The command compares 1, 2 and 4 workers, each with four CPU threads, on the
same evenly spaced native frames. Repeat order reverses to reduce order bias.
It does not change scene quality or rendering defaults. `benchmark.json`
records source/code hashes, exact frames/settings, startup and aggregate warm
throughput, sampled CPU/GPU/memory and the fastest fully verified worker count
by median warm throughput. Every PNG is decoded and checked for size. Failed
or cancelled trials retain their isolated logs/outputs and never alter the
source delivery. Windows GPU counters cover the owned worker PIDs, but their
engine activity can overlap: `gpu_owned_engine_activity_index` is a raw sum,
not physical GPU utilization, and may exceed 100. Physical utilization stays
null on Windows rather than inventing a capacity percentage. Linux AMD sysfs
counters are device-wide. Other unavailable metrics, including unsupported
WSL counters, remain null.

Use `--jobs 2 4 8` to test the larger configuration. Benchmarks reserve at
least 4 GiB of free system RAM and limit each trial to 600 seconds by default
(`--min-free-memory-gib`, `--trial-timeout`). A guard failure stops only that
trial's owned workers; remaining trials continue, failed trials cannot win,
and the final command reports partial failure rather than inventing a rate.
Use `--expect-profile production` to reject accidentally selected preview
scenes. Native scene dimensions, sample count and fixed CPU threads are
checked against the actual rendered worker settings.

The October 24, 2026 AMD Radeon 860M **preview-only** run used 48 frames per
trial, two trials per configuration, 360x640, two samples and four CPU threads
per worker:

| Workers | Median warm frames/min | Peak worker resident RAM |
| --- | --- | --- |
| 1 | 27.47 | 3.24 GiB |
| 2 | 45.95 | 6.47 GiB |
| 4 | 67.03 | 13.46 GiB |

Four workers were fastest among those tested, about 46% faster than two.
Use `--jobs 4` for this measured preview workload. Results, measured-code
snapshots and 288 verified images are in
`builds/tef_canada_a1_worker_benchmark_r1/`. Original delivery hashes still
match; the maximum mean RGB difference from the original native frames is
0.000064 on a 0-255 scale.

This is **not a production-quality benchmark**. Production uses 720x1280,
16 samples and every frame, versus animation on twos for preview; measure a
production-baked scene independently. The current CLIs support 1/2/3/4/8
workers; 16/32 are not supported or tested.

The genuine **production** benchmark used the 86.583333-second TEF short
episode: 720x1280, 16 samples, per-frame animation, the same 24 native frames
per trial, two reversed-order rounds and four CPU threads per worker.

| Workers | Median warm frames/min | Peak combined worker resident RAM |
| --- | --- | --- |
| 2 | 7.36 | 7.51 GiB |
| 4 | 9.47 | 15.56 GiB |
| 8 | Unverified: both attempts hit the 4 GiB free-RAM reserve | Not a completed trial |

Four workers were about 29% faster than two on this production workload.
Median end-to-end throughput, including startup, was 7.22/9.10 frames/minute
for 2/4 workers. Eight workers were stopped safely, not measured as slower or
recommended. The command returned partial failure because both requested
8-worker trials were unverified; the recommendation uses only complete,
verified configurations. Defaults are unchanged.

Results, 96 decoded production PNGs, hashes and measured-code snapshots are
in `builds/tef_canada_a1_short_production_worker_benchmark_r1/`. Their maximum
mean RGB difference between trials is 0.000066 on a 0-255 scale (maximum
single-channel error 1). The original 19 delivery hashes, 19 frozen source
hashes and all 288 preview-benchmark PNG hashes remain unchanged.
The measured code predates the GPU-counter labeling correction above:
the saved `gpu_busiest_engine_percent` sums are **not valid physical GPU
utilization**. This caveat is recorded in `verification.json`; throughput
and RAM measurements are unaffected. Archived measured code is preserved.

For the under-90-second TEF promotional excerpt, select
`episodes/tef_canada_a1_short.json` (10 turns), not the full 24-turn
`tef_canada_a1.json`. An authored `source.duration_limit_seconds` is enforced
strictly against the measured encoded frame clock during timeline validation,
before scene baking. The short episode declares 90 seconds, including its
entrance, reading pause and CTA. It is not acceptable to infer this duration
from the filename or an older machine's timing.

### Qwen TTS CPU thread benchmark

The Windows comparison used Qwen3-TTS 1.7B Base on CPU with the existing
float32/SDPA settings, one speech worker and **four fixed inter-op threads**.
Only intra-op threads varied. Three identical French TEF excerpts (6/19/25
words, candidate and examiner voices) generated 17.760 seconds of raw audio
per trial. Six fresh processes ran in order 2/4/8, then 8/4/2, each with an
empty speech cache and one warmup. Timed synthesis excludes imports, model
loading, voice-prompt setup, warmup and file I/O; those costs are recorded
separately.

| Intra-op threads | Median synthesis seconds | Median audio-seconds per wall second |
| --- | --- | --- |
| 2 | 152.23 | 0.1167 |
| 4 | 143.55 | 0.1237 |
| 8 | 136.63 | 0.1300 |

Eight threads had about 5.1% higher synthesis throughput than four on this
workload, not a twofold improvement. This controlled comparison fixes inter-op
threads at four; the ordinary two-thread CLI configuration uses two inter-op
threads and was not measured here.

**Qwen now defaults to eight intra-op threads and four inter-op threads** in
both `pipeline.py build` and standalone `prepare_audio.py`. Standalone
`--threads N` overrides Qwen's count. Lip-sync analysis remains independently
at four threads (`--rhubarb-threads N`), and Blender worker/thread settings
are unchanged.

All 24 raw WAVs (18 measured clips plus six warmups) decode and validate.
Measured clips have identical sample counts and differ from the four-thread
reference by at most one PCM16 quantization step; this is waveform comparison,
not a new listening/pronunciation certification. Original delivery, frozen
source and production-benchmark image hashes still match.

The default update changes hashed pipeline sources. Use a **fresh build
directory** for the next generation; the earlier prepared four-thread TEF
build cannot resume with the updated code. Do not edit its state/source
hashes to bypass this check. Existing audio/scenes are not rewritten.
Thread counts also participate in raw-speech cache keys, so four-thread
recordings are not silently relabelled as eight-thread synthesis.

Reports, raw WAVs, source snapshots and the reproducible benchmark helper are
in `builds/tef_canada_a1_qwen_cpu_threads_benchmark_r1/`. One-thread synthesis
and multiple speech workers were not tested. Existing production speech
was not regenerated or replaced.

## Development workflow

The project-local `pilot-3d-dev` skill in
`.github/skills/pilot-3d-dev/SKILL.md` (relative to the repository root) covers
development, testing and build-preservation rules. Record project tasks in
[`plan/TODO.md`](../plan/TODO.md), not only a session-internal todo list.

For a new video, start from an episode using the same template and change the
JSON, not the runner. If the existing configuration cannot express a format
requirement, extend a shared template or pipeline stage, add a focused test,
and keep the individual video's content in its episode JSON. Keep historical
entry points and source paths intact for existing deliveries and resume checks.

Run targeted tests from `pilot_3d/`, for example
`python -m unittest tests.test_audio tests.test_render`. The portable test
selection is in [portability.yml](../.github/workflows/portability.yml).
Run standalone Blender diagnostics explicitly from `checks/` using Blender's
`--python checks/<script>.py` option, as shown below.

## Project and build layout

Keep Python scripts, episode JSON, assets and tools separate from generated runs:

```text
pilot_3d/
  episodes/                         Authored episode scripts
  tests/                            Python unit and integration tests
  checks/                           Standalone Blender diagnostics
  assets/                           Covers, logo and character sources
  .tools/                           Downloaded Blender and Rhubarb
  builds/                           Generated files; ignored by Git
    pilot_v1/                       Original pilot
    v2/                             Reusable base scene and original V2 delivery
    v6_hold12_cta6_production/       Approved full Ausflug production
    v7_acting_test/                 Internal acting diagnostic
    lerntreffen_v7_preview/         First audio-only take
    lerntreffen_v7_preview_r1/      Complete Lerntreffen preview
    teil1_vorstellung_v7_preview/   First Teil 1 audio take
    teil1_vorstellung_v7_preview_r1/ Original full Teil 1 native render
    teil1_vorstellung_v7_preview_r2/ Delivered full-rate caption correction
    teil2_einkaufen_v7_preview/    First Teil 2 audio take
    teil2_einkaufen_v7_preview_r1/ Second Teil 2 audio take
    teil2_einkaufen_v7_preview_r2/ Full Teil 2 picture-led practice build
```

Each run keeps its audio, alignment, frames, scene, exports, logs and frozen
manifests together. Existing runs were moved, not regenerated or deleted.
There are no compatibility symlinks cluttering the project directory.
Use `cleanup_builds.py` to inventory disk usage or explicitly remove only the
rendered frames of a selected, completed delivery. From `pilot_3d/`:

```powershell
.\.venv\Scripts\python.exe -X utf8 cleanup_builds.py
.\.venv\Scripts\python.exe -X utf8 cleanup_builds.py --run RUN_NAME
.\.venv\Scripts\python.exe -X utf8 cleanup_builds.py --run RUN_NAME --apply --confirm RUN_NAME
.\.venv\Scripts\python.exe -X utf8 cleanup_builds.py --all
.\.venv\Scripts\python.exe -X utf8 cleanup_builds.py --all --apply --confirm TOKEN
```

The inventory, `--run` without `--apply`, and `--all` without `--apply` are
read-only. Replace `RUN_NAME` with one exact directory name. For bulk cleanup,
review the eligible and skipped builds printed by `--all`, then replace
`TOKEN` with the confirmation token it prints. A changed plan requires a new
dry run and token. `--apply` permanently deletes only eligible rendered frame
files after checking delivery-video hashes; incomplete or unsafe runs are
reported and skipped. Stop all builds before cleanup and do not start a build
concurrently; process checks are not a lock. **Removing frames prevents
frame-level verification and may require rerendering or a fresh build for
resume/re-export.** Back up a run first if that matters. Videos, audio, scenes,
receipts and other artifacts are not removed; a size reported by the inventory
is not an eligibility guarantee.

Long-speaking builds store scene images in `native/`, not `frames/`. Their
images contribute to **Total GiB** but not the **Frame GiB / Frames** columns,
and are not handled by this frame-only cleanup tool. A zero frame count does
not mean those builds contain no rendered images. Preserve the completed
shared production's native images for re-export without another render.

Use explicit `builds/RUN` paths in commands. A project-level output name such as
`--build new_preview` also goes to `builds/new_preview`; the old output spelling
`--build build_new_preview` maps to the same location. Explicit nested or
external output paths retain their existing meaning. Never use `builds/` itself
as an individual run.

Frozen episode/timeline/receipt files retain their original bytes and hashes,
including embedded absolute paths. Current tools resolve missing old
`pilot_3d/build_NAME/...` references to `pilot_3d/builds/NAME/...`, and old
`pilot_3d/build/...` references to `pilot_3d/builds/pilot_v1/...`, only when the
relocated file exists. This supports saved scenes, review and verified speech
reuse without rewriting delivery records. External tools such as Blender still
need the new physical path on their command line. Frozen `.blend` files also
retain their old saved render-output path: override it with Blender's `-o`
option when rendering directly. The pipeline already sets the correct output
path for every render worker.

The normal source-code hash guard still applies: this tooling change does not
make pre-change pipeline checkpoints resumable under changed code. Keep those
deliveries frozen; create a new run for new work, reusing verified audio where
appropriate. No production render is started by organizing the directories.

## Episode-driven production

Use **`pipeline.py`** for new videos. It accepts a JSON episode at any path,
including outside this project, without editing Python or replacing
`episode_v4.json`. The current scene template is the existing exam room with
two candidate slots, one speaking examiner and one observing examiner.
Content is configurable; a different cast, location or arbitrary cinematic
plot still needs another animation template. Speech and alignment support
German and French. The default layout retains both DTZ candidates; the
optional interview layout uses one candidate and one examiner.

```bash
cd /home/ronggong/lang/german/tiktok_anime_videos/pilot_3d

# Validate content, reference files, tools, static text and cover geometry.
python3 pipeline.py validate --episode episodes/lerntreff.json

# Produce the full practice video.
python3 pipeline.py build \
  --episode episodes/lerntreff.json \
  --build builds/lerntreff \
  --profile preview --jobs 4
```

The entry point selects `QWEN_PYTHON`, then the local `.venv`, then the original
Linux Qwen environment if present, otherwise the current Python interpreter.
Override it with `--qwen-python` or `QWEN_PYTHON`.
It does not use Ollama. All model inference, alignment and rendering stay local.
The selected episode is saved as an immutable, asset-resolved
`BUILD/episode.json`; commands use that snapshot throughout the build.
Output is `BUILD/pilot.mp4` and `BUILD/pilot_clean.mp4`, plus the
`BUILD_promo/` pair when `--promo` is requested. Post the supplied
`publishing_caption.txt` with the video; required rig attribution remains there.

| Profile/option | Behavior |
| --- | --- |
| `--profile preview` | 360×640, two Cycles samples, animation on twos; 720×1280 captioned export |
| `--profile production` | 720×1280, 16 Cycles samples, one rendered pose per frame |
| `--until audio` | Stop after voices, lip cues, word alignment and timed-caption preflight |
| `--until scene` | Also bake the scene and check native rigs, poses, feet and cameras; do not render the movie yet |
| `--jobs 1`, `2`, `3`, `4` or `8` | Set independent four-thread Blender rendering workers |
| `--render-device CPU`, `HIP`, `CUDA`, `OPTIX`, `ONEAPI` | Explicit Cycles backend; default CPU |
| `--speech-device cpu` | Preserve the original speech device; independent of Blender |

Use a **new build directory** for changed content, asset bytes, code or quality
profile. Repeating an unchanged command resumes completed stages using hashes.
An existing, unowned directory or a mismatched job is rejected rather than
overwritten. Rerunning an invalidated stage also invalidates its downstream
checkpoints. Rendering retains the existing saved-scene hash guard.
Per-stage logs are `pipeline_*.log`; `pipeline_state.json` records stage
durations and output hashes. Interrupted owned promo jobs can also resume.

For the full entrance/examiner/task-card version:

```bash
python3 pipeline.py build \
  --episode episode_v4.json \
  --build builds/ausflug_new \
  --profile preview --jobs 4
```

For higher-resolution/full-rate output, select `--profile production` and a
different output directory after approving the preview. This improves render
quality, not the underlying procedural acting.

### Language, exam identity and scene layout

These are separate choices, not a growing list of DTZ-specific code paths:

```json
{
  "language": "fr",
  "exam": {"family": "tef_canada", "skill": "speaking", "section": "A"},
  "scene": {
    "template": "exam_room",
    "layout": "interview",
    "observer": false,
    "entrance": true,
    "base_scene": "../builds/v2/studio.blend"
  }
}
```

`episode_profiles.py` selects the Qwen language, WhisperX alignment model,
speaker/picture prompts, publishing disclosures and gesture function-word list.
French uses `French` and `VOXPOPULI_ASR_BASE_10K_FR`; German retains its original
settings/model. Language is part of the speech-cache fingerprint, prepared
timeline and alignment provenance. Exact audio reuse rejects a language change.
`fr` selects the language, not a guaranteed regional accent: cast an existing
French/Quebec reference voice and review the actual result.

Omitting the new fields preserves `language: "de"`, `layout: "pair"` and the
silent observer. Existing DTZ scripts need no migration. `exam_part` still
accepts legacy numeric DTZ parts; new `exam.family`, `exam.skill` and
`exam.section` identify other exams without pretending that section A is
DTZ Teil 1. Semantic headers remain configured through `sections` and turns.

The interview layout uses internal slots `candidate_a` and `examiner`, with
freely chosen display names. It hides the second candidate, unused seating,
personal props and, by default, the observer. Native visibility drivers on
inactive objects are muted so they cannot undo hiding; active native drivers
are preserved. `scene.observer: true` optionally retains the observer and chair.
The candidate can enter alone. Learning cards and the CTA use the wide camera,
not the two-candidate shot; turn shots still retain the speaking actor.

For a first-person examiner view, use `scene.perspective: "examiner_pov"`
and `camera: "examiner_pov"` on every turn. The examiner speaks off camera and
the examiner's geometry is hidden. A seated single-candidate view uses
`scene.layout: "interview"` and `scene.entrance: false`. A two-candidate view
uses `scene.layout: "pair"` and `scene.entrance: true`: the fixed-seat camera
turns toward the doorway, follows the entrance and pans between the candidates
as they are addressed. Optionally set `scene.entrance_delay_seconds` to keep
the candidates outside until a spoken opening title finishes; allow enough
welcome time for both to be seated. `scene.entrance_duration_seconds` optionally
extends the default eight-second blocking to slow the entrance, provided the
welcome pause also leaves enough time. The pair POV uses shorter steps, Rain's
parent foot controls and examiner-directed gaze for the second candidate.
For an extended silent entrance, a turn's
optional `caption_hold_seconds` caps its subtitle's hold after its speech;
readability and word coverage are still validated. Picture presentation is not supported.
`episodes/dtz_b1_examiner_pov.json` and
`episodes/dtz_b1_examiner_pov_pair.json` are short German examples. These
settings do not alter default camera or entrance behavior for other episodes.
Its preview is `builds/dtz_b1_examiner_pov_preview_r3/pilot.mp4` (31.25 s),
with platform drafts in `../posts/dtz_b1_examiner_pov/`. The spoken title is
word-highlighted; encoded word boundaries and scene framing were checked.
“Prüfer” has low alignment confidence, and independent ASR produced
“gerne” and “zusammenspazieren” where the script uses “gern” and “zusammen
spazieren”. Human listening, mobile review and preview approval remain pending.
The separate two-candidate preview is
`builds/dtz_b1_examiner_pov_pair_preview_r3/pilot.mp4` (58.916667 s), with
drafts in `../posts/dtz_b1_examiner_pov_pair/`. Its encoded view shows the
entrance and camera pan; all 11 turns match independent ASR. Five alignment
words, including “Prüfer”, remain low-confidence. Human listening, mobile review
and preview approval are pending. The revised entrance/gaze preview is
`builds/dtz_b1_examiner_pov_pair_preview_r5/pilot.mp4` (57.5 s): both candidates
are visible by the measured invitation, with shorter steps, corrected Rain foot
controls and Samir facing the examiner. Native checks and encoded samples were
reviewed; human listening, motion review and preview approval remain pending.
The housing and family exercise preview is
`builds/dtz_b1_pov_wohnen_familie_preview_r1/pilot.mp4` (62.416667 s), with
drafts in `../posts/dtz_b1_pov_wohnen_familie/`. Both candidates appear by the
measured invitation; native checks and encoded entrance, gaze and five title
highlight boundaries were reviewed. Independent ASR matched 10 of 11 turns,
transcribing “drei” as “3”; five other words have alignment confidence below
0.4. Human listening, motion/mobile review and preview approval are pending;
production and publication require separate approvals.

Voice references accept **exactly one** of a transcript-file path or inline
reference text:

```json
"examiner": {
  "audio": "/path/to/existing/reference.wav",
  "reference_text": "The exact words spoken in that reference recording."
}
```

Inline text is hashed into the cache and frozen episode; it is not a replacement
for checking the actual recording. Existing `audio`/`transcript` pairs retain
their original cache payload. Both forms require nonempty, matching text.

The speaking pipeline supports German/French pair/interview scenes. The separate
listening template supports DTZ Teile 1–4 and French TEF Canada single-question,
four-text-choice exercises, using an existing animated listener, a tabletop
playback device, the exercise recording, visible choices, reading and
response countdowns, a spoken opening question and answer, and the listening-book
cover. Each video is independent practice, not a full examination. Teil 2
uses one announcement and question; Teil 3 uses a complete conversation and
both questions; Teil 4 uses one opinion and all six matching choices. The TEF
text-choice layout also fits announcements, voicemail and other suitable
single-question recordings; picture choices and multiple TEF questions are not
implemented. Longer recordings must fit the measured duration without cutting
answer-critical content or accelerating the audio. Other listening formats
still need their own reviewed templates; changing the exam label does not
implement them.

For TEF, author an episode with `language: "fr"` and
`exam: {"family": "tef_canada", "skill": "listening", "section": "text_choice"}`.
Provide exactly four choices, a correct letter, a French question and answer,
an evidence detail, an appropriately licensed recording and voice reference,
and sufficient reading/response/reveal time. The opening and answer narration
use one Québec French (`fr_ca_qc`) voice and a generated announcement uses a
different Québec French voice. The announcement itself is played once without showing its
transcript before the reveal. A generated recording can include
`source.audio_provenance` pointing to its Qwen cache JSON and
`source.audio_transcript` containing the exact generated text; validation
checks the recording, transcript, cache hash and French language, and freezes
the sidecar with the other inputs. When `source_voice` is specified, both
distinct Québec French references are checked against the voice registry and
the recording's cache is checked against the announcement reference. These checks do not certify pronunciation,
audio rights, the exercise answer, or preview/publication approval.
For a public announcement, `audio_effect: "pa_chime_echo"` creates an original
two-tone cue followed by a short silence and subtle echo on the source
recording only. The clean recording is preserved, and the derived WAV is
recomputed and checked; the opening and answer narration remain untreated.
For voicemail, `audio_effect: "voicemail_notification"` adds an original
short notification tone and silence before the unchanged source speech.
Choose effects appropriate to each exercise and review audibility manually.

The first TEF example is `episodes/tef_canada_listening_bus_stop.json`, based on
Chapter 2, public-announcement Question 17. Its spoken announcement is newly
synthesized from the book transcript, not a pre-existing book recording. The
episode casts `fr_ca_qc_narrator_f01` for the opening and answer and
`fr_ca_qc_service_m01` for the announcement. Its cover is the listening-book
image provided by the user.
The source recording is stored in the ignored `builds/` directory. On a new
checkout, generate it using the configured Qwen environment and an already
cached model, then validate the episode:

```powershell
.\.venv\Scripts\python.exe -X utf8 prepare_listening_source.py `
  --episode episodes\tef_canada_listening_bus_stop.json
.\.venv\Scripts\python.exe -X utf8 pipeline.py validate `
  --episode episodes\tef_canada_listening_bus_stop.json
```

The source generator checks that the exact single-speaker transcript occurs in
the book and that the announcement reference agrees with the registry. It refuses to
overwrite the recording or its provenance; use a new episode and dedicated
build directory when changing the content. The local model and required voice
assets must already be available. The registry's availability flag does not
establish commercial rights or replace human audio review.

The parcel voicemail episode uses Chapter 2, Question 37. From `pilot_3d/`,
generate its source recording, validate the inputs and build a fresh preview:

```powershell
if (-not (Test-Path builds\tef_listening_voicemail_parcel_source_r1\voicemail.wav)) {
  .\.venv\Scripts\python.exe -X utf8 prepare_listening_source.py `
    --episode episodes\tef_canada_listening_voicemail_parcel.json
  if ($LASTEXITCODE -ne 0) { throw "Source generation failed." }
}
.\.venv\Scripts\python.exe -X utf8 pipeline.py validate `
  --episode episodes\tef_canada_listening_voicemail_parcel.json
if ($LASTEXITCODE -ne 0) { throw "Episode validation failed." }
.\.venv\Scripts\python.exe -X utf8 pipeline.py build `
  --episode episodes\tef_canada_listening_voicemail_parcel.json `
  --build builds\tef_canada_listening_voicemail_parcel_preview_r2 --profile preview --jobs 8
```

The source generator must not be rerun against an existing recording. A
successful build enforces the measured duration limit; review the speech,
notification, opening highlights, visuals and rights before approval.

The revised preview is
`builds/tef_canada_listening_bus_stop_preview_r4/pilot.mp4` (59.708333 seconds,
1,433 frames). It uses the corrected Rain pose with both hands resting on the
table, a front-facing camera, Canadian wall flag, visible radio and the
user-supplied cover. The original clean Québec French speech is retained; the
announcement has a procedural public-address chime and subtle echo. Its
`review/` folder contains encoded samples, 25 boundary checks and integrity
checks; `audio/effect_checks.json` contains the independent small ASR result.
The recognizer transcribes the street name differently, so human listening,
accent and effect review remain required. Voice/output rights remain
unverified. This preview is not production or publication approval; earlier
r1-r3 previews are preserved. Exercise-specific post drafts are in
`../posts/tef_canada_listening_bus_stop/`.

The Übungsset 1 configurations are
`episodes/dtz_b1_listening_teil2_fahrradkurs.json`,
`episodes/dtz_b1_listening_teil3_termin.json` and
`episodes/dtz_b1_listening_teil4_online_termine.json`. In each, `audio_excerpt`
specifies an inclusive start and exclusive end in PCM sample frames of the
original 24 kHz final SFX-mastered WAV. The full source is snapshotted and
hashed; the exact excerpt is created separately, checked against the source
samples, and hashed in `delivery_checks.json`. No book audio is resynthesized,
sped up or normalized. SFX reuse was confirmed by the user; any applicable
third-party attribution still needs to be recorded before publication.

The current DTZ and TEF listening episode configurations set a five-second
reading countdown; the earlier previews retain their original longer
countdowns. Generate fresh previews for the shorter timing, optionally using
`--speech-cache-from` to reuse matching raw narration. Exact `--reuse-audio`
requires a preview with the same episode and timing, so the older previews
cannot be used directly for production with this change. Five seconds can be
short for reading questions and choices; viewers can pause the video to read.

New listening builds synthesize the full episode title as the opening, align
every word to the actual recording and highlight it on the corresponding video
frames. A new preview stores `hook_alignment.json` and encoded-word review
frames; production requires the matching completed preview and its verified
alignment. Older question-only previews cannot be reused for this title.
The title narration may lengthen the hook and is included in the strict
under-90-second limit. Review the new speech and highlights before production.

Revised Übungsset 1 previews with spoken openings:

- Teil 1, Arztpraxis: `builds/dtz_b1_listening_appointment_preview_r8/pilot.mp4` — 49.041667 s.
- Teil 2, Fahrradkurs: `builds/dtz_b1_listening_teil2_fahrradkurs_preview_r2/pilot.mp4` — 56.791667 s.
- Teil 3, Frau Aydins Termin: `builds/dtz_b1_listening_teil3_termin_preview_r2/pilot.mp4` — 88.375 s.
- Teil 4, Online-Termine, Person 1: `builds/dtz_b1_listening_teil4_online_termine_preview_r2/pilot.mp4` — 57 s.

The encoded hook, book and answer recordings were compared to their source
waveforms; every phase boundary was checked. The original book recordings and
previous videos remain unchanged. Independent ASR recognized the openings but
transcribed “Aydins” as “Eidens”; spoken question numbers were recognized as
words. Human listening and pronunciation review remain necessary.

Earlier Übungsset 1 previews:

- Teil 2, Fahrradkurs: `builds/dtz_b1_listening_teil2_fahrradkurs_preview_r1/pilot.mp4` — 56.791667 s.
- Teil 3, Frau Aydins Termin: `builds/dtz_b1_listening_teil3_termin_preview_r1/pilot.mp4` — 88.375 s.
- Teil 4, Online-Termine, Person 1: `builds/dtz_b1_listening_teil4_online_termine_preview_r1/pilot.mp4` — 56.875 s.

These earlier previews predate the spoken opening and retain the original
Teil 3 reveal. They are 720x1280, 24 fps and strictly under 90 seconds. Each build has
`timeline.json`, source snapshots, an exact excerpt, `delivery_checks.json`,
encoded review frames and a draft caption. The encoded source and answer audio
were checked against their inputs, and the start and end frames of each phase
were checked. Human listening, mobile/platform review, preview approval and
publication approval remain separate.

For the first listening exercise, from `pilot_3d/` with the configured Qwen
Python and a fresh build directory:

```bash
python pipeline.py validate --episode episodes/dtz_b1_listening_appointment.json
python pipeline.py build --episode episodes/dtz_b1_listening_appointment.json \
  --build builds/dtz_b1_listening_appointment_preview_new --profile preview --jobs 8
```

This special path supports **CPU preview and production**; GPU rendering, GPU
speech and `--promo` are not supported. It snapshots the original book audio,
cover, narration references, source book, source scene and implementation. The
listener is rendered at 24 fps using an alert reference pose from the frozen
speaking scene. The original source animation is frozen; a subtle, smooth
head-and-eye movement with brief blinks is animated separately. Frames play
forward and backward to avoid a hard loop reset. The old scene's speech is not
reused. The tabletop radio is Innerscene's CC0 boombox; its source, license and
hash are recorded in `assets/props/innerscene-boombox.provenance.json`.
The full opening title is spoken and displayed with measured word highlights.
The hook grows to fit its measured speech if necessary, without speeding it up;
this time counts toward the 90-second limit. The book recording is played
without speech captions during the challenge. Teil 3 displays each numbered solution once, alongside the key
detail, while narrating both answers. Audio timing is measured and the entire video must
be strictly shorter than 90 seconds. Pronunciation, platform/mobile placement,
production approval and publication remain separate human reviews.

After human audio review and explicit preview approval, run production from
`pilot_3d/` using a fresh build directory:

```bash
python pipeline.py build --episode episodes/dtz_b1_listening_appointment.json \
  --build builds/dtz_b1_listening_appointment_production_r2 \
  --profile production --jobs 8 \
  --reuse-audio builds/dtz_b1_listening_appointment_preview_new
```

Production requires `--reuse-audio` from a completed, matching listening
preview; it verifies the source video, episode, input snapshots, both opening
and answer narration caches, title word alignment and measured timeline, then
copies the exact recordings rather than resynthesizing them. Older silent-hook
and question-only previews cannot be reused for the new format; generate and
approve a fresh preview instead.
The source remains read-only. `--speech-cache-from` cannot
be combined with exact reuse. Preview renders at 360x640 with two Cycles
samples; production renders at 792x1408 with 16 samples and crops to native
720x1280 pixels, retaining the preview composition without upscaling. Both use
the same 24-fps listener motion. The saved production video, `delivery_checks.json`
and draft `publishing_caption.txt` are written under the new build directory.
Production rendering does not itself approve publication or platform placement.

The checked first preview is
`builds/dtz_b1_listening_appointment_preview_r4/pilot.mp4` (49.041667 seconds,
1177 frames, 720x1280 square pixels). The `review/` folder contains encoded
phase samples, an exact-boundary contact sheet and the two local ASR reviews.
The recognizers disagree on a few words in the original book recording;
neither replaces human listening. `publishing_caption.txt` is a draft, not
publication approval.

The r5 preview is `builds/dtz_b1_listening_appointment_preview_r5/pilot.mp4`,
with the same audio and duration, a phone, the `listening_v3` cover and a
seven-second reading countdown. The newer
`builds/dtz_b1_listening_appointment_preview_r6/pilot.mp4` replaces the phone
with a tabletop radio and the source head-lowering animation with an attentive
pose. Both have encoded countdown-boundary and loop-seam checks under
`review/`; human audio and preview approval remain pending.

The earlier `builds/dtz_b1_listening_appointment_preview_r7/pilot.mp4` puts
the question below the listener's head, enlarges both countdowns beside the
radio and uses `DTZ B1 HÖREN` as the main title. The audio and timeline are
unchanged. Encoded countdown-boundary samples are in `review/`.

### TEF Canada Section B: vegetarian cooking workshop

`episodes/tef_canada_b1_short.json` adapts **Practice set B1: Vegetarian cooking
workshop** from the speaking book. B1 is the exercise number, not a CEFR level.
The nine-turn excerpt presents the original advertisement (Saturday 10:00-12:00,
32 dollars, ingredients included), then addresses price versus a free tutorial
and an existing lunch commitment. The candidate acknowledges each reservation,
suggests checking another date without promising availability, and leaves the
decision to the friend. The examiner plays that friend, labelled **Ami**, using
informal French after the formal instruction. This is an original shortened
adaptation, not the complete book dialogue or a full exam simulation.

The book advertisement appears as a reading close-up and compact opening-turn
reference. Section B shows **Préparez vos arguments.**,
while Section A and German prompts remain unchanged. The existing French voice
IDs and exact reference transcripts are reused. The cover and voice paths assume
the `french-exam-prep-book` checkout is a sibling of this repository on Windows
or Linux/WSL2; the image itself is included with source/hash provenance in
`assets/pictures/README.md`. TikTok and Instagram drafts are in
`../posts/tef_canada_b1_short/`, with the full-model book CTA and attribution.

Validate assets with `python pipeline.py validate --episode
episodes/tef_canada_b1_short.json` and run the portable content/layout checks with
`python -X utf8 -m unittest tests.test_tef_section_b tests.test_profiles` from this directory,
using the configured environment interpreter. Asset validation and synthetic-clock
checks alone do **not** certify actual speech duration or pronunciation.

The native Windows HIP preview generated October 26, 2026 is
`builds/tef_canada_b1_short_windows_preview_r1/pilot.mp4`, with
`pilot_clean.mp4` alongside it. Both 720x1280 exports fully decode:
**72.833333 seconds, 1,748 frames at 24 fps**, including entrance, the six-second
ad-reading window and six-second book CTA. All 874 native preview poses rendered
with four HIP workers, without a recovery retry. Native scene checks and eight
decoded ad-boundary frame checks pass; the contact sheet and full-size reading,
compact-ad and CTA frames have been inspected. All 19 frozen delivery-file and
21 source hashes verify; five earlier movie masters and 50 Python sources remain
unchanged.

The 15 subtitle pages meet the reading policy: minimum 2.375 encoded seconds and
maximum 19.5693 characters/second. Independent small-model ASR matches six of
nine turns strictly. The two number-formatting differences and closing imperative
are reviewed against an independent medium model in `speech_review.json`; raw
ASR mismatch flags are unchanged. Two low-confidence alignment words (`tu`,
`Essaie`) remain disclosed. No auditory listening or pronunciation/accent
certification is claimed. Final verification is in `qa/preview_verification.json`.

Further revisions require a fresh build and measured `total_frames / fps < 90`
before baking; final exports must also stay strictly below 90 seconds. Preview
approval is required before production, with publication approved separately.
The official Section B lasts 10 minutes, not the length or reading pause of this
promotional excerpt (framework checked October 26, 2026).

### First TEF Canada configuration: Section A, practice A1

`episodes/tef_canada_a1.json` adapts only **Practice set A1: Neighbourhood digital
workshop** from `french_exam_books/tef_canada/speaking/book.md`. Its 24-turn
French script covers the schedule, free registration, shared computers,
practical activities, accessible room/transport, clarification of “quelques
places”, the full Thursday group, waiting-list alternative and natural close.
The examiner plays the service contact; the fictional telephone situation is
performed face-to-face, not presented as two people in separate locations.

The configuration uses the existing `fr_fr_conversation_f01.wav` and
`fr_fr_service_m01.wav` with their exact `voices.json` reference texts, plus
the speaking book's own cover. The revised configuration includes the book's
original A1 advertisement and the French Compass wall logo, with explicit
commercial reuse permission confirmed October 24, 2026. Source copies and
hashes are recorded under `assets/`; no official stimulus is copied.
Full-episode posting **drafts** are in
`../posts/tef_canada_a1/`; the full preview is delivered below for approval.
The learning pause and adapted length are not claims about official test timing.
Framework and language-model references, checked October 22, 2026:

- TEF Canada: https://www.lefrancaisdesaffaires.fr/candidat/test-evaluation-francais/tef-canada/passation/
- Qwen3-TTS French voice cloning: https://github.com/QwenLM/Qwen3-TTS
- WhisperX French alignment: https://github.com/m-bain/whisperX/blob/main/whisperx/alignment.py

TEF previews and historical review artifacts remain in the separate
`../tiktok_anime_videos_tef` worktree, even when the shared code is merged into
main. Its `builds/` root is independent; only existing tools, rig sources and
the reusable base scene are linked for read-only use. Do not install/update
tools through those links, or change shared source while a build is running.
Keep heavy CPU jobs sequential rather than competing with DTZ production.

The delivered full preview is
`builds/tef_canada_a1_preview_r2/pilot.mp4`, with an uncaptioned
`pilot_clean.mp4` alongside it: **189.7917 seconds, 4,555 output frames at 24 fps,
720x1280**, from 2,278 native preview poses. Both masters decode successfully.
The candidate enters alone through the real doorway; the examiner then plays
the service contact. The observer/second candidate and 142 unused objects stay
hidden. Native rigs, walking/foot contact, door clearance, gaze, gestures and
speaker-camera coverage pass.

Real French Qwen3-TTS 1.7B Base speech and French forced alignment are used.
There are 50 subtitle pages: minimum encoded display **1.8333 seconds** and
maximum **19.84 characters/second**. Actual decoded frames verify both header
changes, the 29-frame examiner hold, 192-frame learning card and 144-frame CTA.
`episode_content_checks.json`, `delivery_checks.json`, `scene_checks.json`,
`contact_sheet.jpg` and `qa/encoded_boundary_contact_sheet.jpg` retain evidence;
the frozen export/source hashes and exact audio-reuse eligibility also verify.
All 50 video masters that existed before this work remain unchanged.

The first audio take, `tef_canada_a1_preview_r1`, stopped at caption preflight
because turn 17 was too dense. The new clarification keeps the Thursday
availability question; r2 reuses the other 23 raw recordings byte-for-byte.
No fonts, timing limits, dialogue gaps or synthesis settings were relaxed.

Independent unprompted ASR checks all 24 turns. Seventeen match the strict
case/punctuation comparison; `speech_review.json` explicitly reviews seven
numerical/homophonic spelling differences, with no unresolved textual omissions.
The strict `speech_asr_check.json` remains unchanged, including its nonmatching
result. Twelve low-confidence alignment tokens remain disclosed: nine standalone
question marks and the words `à`, `et`, `des`. **No auditory listening or
pronunciation/accent certification is claimed.** Review the actual audio and
preview before approving production. No production render or publication was
started for TEF.

The completed image/logo revision is
**`builds/tef_canada_a1_preview_r3/pilot.mp4`**, with `pilot_clean.mp4` alongside
it: **189.7917 seconds, 4,555 frames, 720x1280 at 24 fps**. Its fresh run
imports all 24 raw/prepared recordings from r2 byte-for-byte; combined dialogue,
word alignment, lip cues and timing are unchanged. The advertisement replaces
the text card with the same 29-frame hold and 192-frame reading pause, appears
beside the candidate's opening question, and is packed onto the physical task
sheet. Later questions use normal close-ups with the French Compass wall
plaque, verified against the original packed logo bytes and actual decoded
frames.

All 182 Python tests pass. Native image/head/logo checks, both complete movie
decodes, eight decoded image-boundary frames, 18 decoded header samples and
nine reading-prompt/CTA samples pass. The 50 subtitle pages retain the same
1.8333-second minimum and 19.84 characters/second maximum. All **52** prior
masters and **33** original German pipeline sources remain unchanged.
`qa/check_delivery.py`, `qa/evidence_manifest.json`,
`qa/encoded_boundary_contact_sheet.jpg` and `qa/wall_logo_closeup.png` retain
the additional checks and visible evidence. Fresh independent ASR reproduces
the seven reviewed spelling/numeral ambiguities; the 12 alignment warnings
and lack of auditory pronunciation/accent review still apply. This is a
preview for approval, not production or a published video.

The commands used for r3 are below. Its completed run is frozen; use a new
unused build directory for any further revision.

```bash
python3 pipeline.py validate --episode episodes/tef_canada_a1.json
python3 pipeline.py build \
  --episode episodes/tef_canada_a1.json \
  --build builds/tef_canada_a1_preview_r3 \
  --speech-cache-from builds/tef_canada_a1_preview_r2 \
  --profile preview --jobs 4 --until audio

# Run with the configured Qwen runtime, after audio/alignment have succeeded.
"${QWEN_PYTHON:-/home/ronggong/lang/german/.venvs/qwen-tts-test/bin/python}" \
  check_speech.py --build builds/tef_canada_a1_preview_r3

# Only after speech, alignment warnings and caption preflight are reviewed:
python3 pipeline.py build \
  --episode episodes/tef_canada_a1.json \
  --build builds/tef_canada_a1_preview_r3 \
  --speech-cache-from builds/tef_canada_a1_preview_r2 \
  --profile preview --jobs 4
```

`check_speech.py` independently transcribes every prepared turn using cached
faster-whisper-small, the episode's language, CPU int8, no initial prompt and
no prior-text conditioning. It writes `speech_asr_check.json`, records source
hashes and exits nonzero on any normalized difference. Names/numeral differences
need review, not edited pass flags; matching ASR is not a pronunciation/accent
guarantee. It does not download missing models automatically. A supplied report
is included in the frozen manifest; this command is separate from forced
alignment and is not automatically run by `pipeline.py`.

### Short TEF A1 excerpt: under 90 seconds

`episodes/tef_canada_a1_short.json` is the user-requested short adaptation,
not a complete model answer. It keeps ten turns: entrance and task prompt,
formal opening, two linked question/answer exchanges on schedule and price,
and a brief polite close. Equipment, activities, accessibility, transport,
availability and alternative-group questions remain in the source book and
the separate full episode. The source book and earlier full previews are
unchanged.

The opening title is **Atelier informatique**. One fixed
**Section A · Se renseigner** header remains throughout; there is no switch
to “Jeu de rôle”. The six-second ending explicitly reads **Réponse modèle
complète / dans notre livre TEF Canada / Lien Amazon dans le profil**.
The advertisement, printed sheet, French Compass wall plaque, original
reference voices, eight-second reading pause, dialogue gaps and caption
readability limits are retained. Runtime is reduced by removing exchanges,
not speeding up voices or cutting readability/pause time.

The new preview uses `builds/tef_canada_a1_short_preview_r1/`, importing nine
unchanged recordings from r3 and synthesizing only the concise candidate
closing. `source.duration_limit_seconds: 90` records the user's strict limit:
the owned build's `qa/check_delivery.py --audio` must verify
`total_frames < 90 * fps` before Blender. Final checks also require **both
actual encoded movie durations** below 90 seconds, including intro, entrance,
all pauses and the CTA. A production run must reuse the approved short
preview's exact audio/timeline, not the 24-turn full episode.
Short-excerpt posting drafts are in `../posts/tef_canada_a1_short/`.
The delivered preview is
**`builds/tef_canada_a1_short_preview_r1/pilot.mp4`**, with
`pilot_clean.mp4` alongside it. Both actual exports measure
**86.5833 seconds / 2,078 frames, 720x1280 at 24 fps**, with 19
subtitle pages (minimum 1.9167 encoded seconds, maximum 19.5254 characters per
second). This is **54.4% fewer production frames** than the 4,555-frame full
version, with no speed-up of speech. Both movies decode completely. Native
entrance, rigs, speaker cameras, packed desk advertisement, face framing and
wall-logo checks pass. Actual decoded pixels verify the advertisement at both
window boundaries, one fixed header at 25 sampled frames, and the opening
title/reading instructions/CTA at ten samples. The full-size title, book
ending and logo plus both contact sheets were visually inspected.

All 54 earlier masters and 33 original German pipeline sources remain
unchanged. The nine reused recordings retain identical prepared audio,
alignment and lip cues. Fresh independent ASR checks all ten turns; the new
closing matches exactly, while the inherited schedule homophone and numeral
formatting differences remain separately reviewed. Four low-confidence
question-mark tokens remain disclosed; no auditory pronunciation/accent
review is claimed. Frozen export/source hashes, future exact-audio reuse and
the supplementary `qa/evidence_manifest.json` verify. This is a preview for
approval, not production or publication. The full episode and old previews
remain available.

The requested enlarged-image **frame-only** review is in
`builds/tef_canada_a1_image_size_frames_r1/`. `comparison.jpg` shows the old
layouts beside three 720x1280 sample PNGs: `01_full_ad_larger.png` keeps the
whole original at 608px wide instead of 392px; `02_notice_closeup.png` adds
an explicitly labelled detail of all printed notice text; and
`03_dialogue_larger_reference.png` shows that detail beside a same-frame
candidate portrait, with the original subtitle pixels unchanged. The detail
omits only decorative photo/background; the whole-ad sample is uncropped.
These are composited from frozen rendered backgrounds, not newly rendered
cameras or a revised video. The wider graphic/portrait positions are layout
proposals, not approved platform-safe placements. `render_samples.py` and
`review_manifest.json` record crop coordinates, sizes and preservation of
all 56 video masters. No TTS, Blender or full-video job was run, and shared
pipeline/episode behavior stays unchanged pending visual review.

The follow-up frame review is in
`builds/tef_canada_a1_image_size_frames_r2/`. `01_notice_closeup.png` retains
the user-selected reading detail byte-for-byte.
`02_dialogue_notice_below_subtitles.png` places the 608px-wide notice below
the subtitle panel with a 24px gap, removes the old thumbnail and portrait
inset, and retains the original candidate face/framing. Face, subtitle and
header pixels are checked against the original frame. `comparison.jpg`
shows the retained reading detail, previous dialogue proposal and revised
dialogue. Both 720x1280 samples were inspected; all 56 masters, earlier
review files, frozen inputs and live Python sources remain unchanged.
This is still a frame-only proposal, not a revised video or a platform-safe
placement certification; no shared compositor/episode changes were made.

The smaller lower-reference review is in
`builds/tef_canada_a1_image_size_frames_r3/`.
`02_dialogue_compact_notice.png` reduces the notice from 608px to 320px wide,
below the unchanged subtitles and aligned left. Its panel leaves 266px below
and 288px to the right; the selected reading close-up is unchanged.
`comparison.jpg` and `clearance_review.png` show the size change and design
margins. The latter is explicitly not an official platform safe-zone template.
TikTok's current guidance says safe zones depend on captions and format;
Meta's help page required login, so no current Meta geometry was verified.
The reference/check date and limitation are recorded in `review_manifest.json`.
Actual Instagram/TikTok placement review is still needed, particularly for
expanded captions or ad CTA/anchor overlays. Frame/source/master checks pass;
this remains sample-only with no video, speech or shared pipeline changes.
The user selected the 320px lower reference on October 24, 2026. Both authored
TEF episodes now opt into the implemented `notice_detail` layout: the reading
detail is 608x412 at `(56,370)`, and the dialogue detail is 320x216 at
`(104,790)`, below the unchanged subtitles with the original face unobscured.
The source crop is `[236,44,966,538]`; it retains every printed notice line
and removes only decoration. The physical task sheet still uses the whole
original. Default whole-image behavior and German caption output are unchanged.

All 192 Python regressions pass, including actual FFmpeg encoding/decoded
odd-frame transitions, cropped-source comparisons, face visibility and scoped
caption-bound checks. Both TEF configurations validate, and the native
interview fixture passes without synthesizing speech or rendering a movie.
`builds/tef_canada_a1_live_layout_check_20261024/` contains two inspected
720x1280 frames produced by the current ASS/picture compositor on unchanged
rendered backgrounds and the real 86.5833-second speech clock. These are
frame probes, not a new full preview. Earlier movies remain frozen with their
old sizing; any revised full video requires a fresh build. The approved
graphic placement is not a platform safe-zone certification.

The commands below document this now-frozen run. Choose an unused directory
for any further revision.

```bash
python3 pipeline.py validate --episode episodes/tef_canada_a1_short.json
python3 pipeline.py build \
  --episode episodes/tef_canada_a1_short.json \
  --build builds/tef_canada_a1_short_preview_r1 \
  --speech-cache-from builds/tef_canada_a1_preview_r3 \
  --profile preview --jobs 4 --until audio
```

This is an original book-based promotional excerpt, not an official TEF task
or a claim that a full examination lasts under 90 seconds. The Section A
information-seeking framework was checked against the official reference on
October 24, 2026; its wording and official tasks are not reproduced.

`tests/test_profiles.py` checks French TTS/alignment/ASR API wiring using explicit
mocks, cache separation, inline references, localization and inactive-cast
rules. `tests/test_tef_episode.py` checks actual book/voice/cover references, content,
turn-taking and pacing. `checks/test_interview_scene.py` is a tiny **synthetic native
fixture**, not a preview: it bakes nine frames, checks native controls and
hidden objects, and never synthesizes speech or renders images:

```bash
.tools/blender/blender -b --disable-autoexec builds/v2/studio.blend \
  -t 1 --python-exit-code 1 --python checks/test_interview_scene.py \
  -- builds/tef_native_fixture_new
```

Use a new empty fixture directory. The delivered r2 preview also passes the
full entrance and encoded-pixel checks, beyond this synthetic fixture.
Listening/preview approval, production rendering, merging into the DTZ checkout
and publication remain separate later steps.

### Full book-based episode: Lerntreffen

`episodes/lerntreffen_dtz.json` adapts **Teil 3, Übung 2: Lerntreffen für die
DTZ-Prüfung planen** from `b1/speaking_dtz_gpt_v1/book_no_toc.md`. This is a new
complete-topic practice dialogue, not the separate three-turn technical demo
in `episodes/lerntreff.json`; neither is an official task or a full DTZ exam.
The original book and the approved Ausflug video remain unchanged.

| Planning point | Model-dialogue decision |
| --- | --- |
| Day and time | Saturday, 10:00 outside the library; Samir is only available until 11:30 |
| Place and duration | One hour in the quiet library, then a short visit to an inexpensive café |
| Study topics | Picture descriptions, then planning together; help each other with vocabulary |
| Materials and preparation | Lea: notebook, topic cards and dialogue questions; Samir: pens, water and picture-description tasks |
| Food and budget | Something to eat afterwards; Samir wants to spend at most five euros |
| Plan B | If no library seat is available, use the quiet tables at the neighbouring café |

The `source.coverage` map links each visible task point to dialogue turn IDs.
`tests/test_lerntreffen_episode.py` checks those links, concrete decisions, source
identity, shared voices, speaker cameras and preserved pacing. The six task
points include the five source-book points plus its food/budget role constraint.
The episode uses V7 acting with the approved entrance, examiner hold, full
eight-second task card, candidate pauses and six-second CTA; there is no tips
card and no requested promotional cut. Speech settings are unchanged.

```bash
# New preview in a fresh directory, reusing matching raw speech from r1.
python3 pipeline.py build \
  --episode episodes/lerntreffen_dtz.json \
  --build builds/lerntreffen_v7_preview_r2 \
  --speech-cache-from builds/lerntreffen_v7_preview_r1 \
  --profile preview --jobs 4

# Only after approving the delivered r1 preview: production with identical speech/timing.
python3 pipeline.py build \
  --episode builds/lerntreffen_v7_preview_r1/episode.json \
  --build builds/lerntreffen_v7_production \
  --reuse-audio builds/lerntreffen_v7_preview_r1 \
  --profile production --jobs 4
```

The full preview is `builds/lerntreffen_v7_preview_r1/pilot.mp4`: **103 seconds,
2,472 output frames at 24 fps**, with 1,236 native preview poses. The clean review
version is alongside it. Copy-ready posting text is in
`../posts/dtz_b1_lerntreffen/tiktok.txt` and `instagram.txt`, including the
disclosure and complete character attribution. The generated
`publishing_caption.txt` remains part of each frozen build. The unsuffixed
`builds/lerntreffen_v7_preview/` contains the first audio-only take; `_r1`
makes the café location proposal explicit and reuses the other recordings.

### Book-based Teil 1: introductions and follow-up questions

`episodes/teil1_vorstellung.json` adapts the book's **Teil 1, Übungen 1–3** into
an original, shortened practice episode. Both candidates participate: Lea
introduces herself and answers a question about working in retail; Samir
introduces himself and explains how he practises German alongside childcare.
Their fictional biographies cover name, birthplace, residence, work, family
and languages. The examiner closes **the first part**, not the entire exam.
The original book and all previous deliveries remain unchanged.

The episode retains the real entrance, shared 1.7B voices, existing synthesis
settings, 1.2-second examiner hold, eight-second learning card, 1.2-second
dialogue gaps and six-second book CTA. The learning pause is pedagogical, not
an official exam time allowance. There is no tips card or promotional cut.

```bash
# Validate the script, tools, assets and all section-header labels.
python3 pipeline.py validate --episode episodes/teil1_vorstellung.json

# Fresh full preview; reuse only raw recordings with matching text/voice/settings.
python3 pipeline.py build \
  --episode episodes/teil1_vorstellung.json \
  --build builds/teil1_vorstellung_v7_preview_r3 \
  --speech-cache-from builds/teil1_vorstellung_v7_preview_r2 \
  --profile preview --jobs 4

# After approval only: preserve the preview's exact speech and timing.
python3 pipeline.py build \
  --episode builds/teil1_vorstellung_v7_preview_r2/episode.json \
  --build builds/teil1_vorstellung_v7_production \
  --reuse-audio builds/teil1_vorstellung_v7_preview_r2 \
  --profile production --jobs 4
```

Copy-ready, full-episode caption drafts are in
`../posts/dtz_b1_teil1_vorstellung/tiktok.txt` and `instagram.txt`.
Approval, production rendering and manual publication are separate steps;
creating the preview does not publish anything.

The delivered preview is `builds/teil1_vorstellung_v7_preview_r2/pilot.mp4`:
**115.375 seconds, 2,769 output frames at 24 fps**, using 1,385 native preview
poses. The clean video, contact sheet and review reports are alongside it.
All ten turns matched independent, unprompted ASR after case/punctuation
normalization; this is a plausibility check, not a pronunciation guarantee.
The 28 subtitle pages have at least 2.375 encoded seconds each and stay below
20 characters per second.

`_r2` reuses the verified `_r1` scene, controls, cameras, frames and audio
byte-for-byte; only FFmpeg compositing/export was rerun to correct output-frame
caption updates. The complete native-file hashes, original source hashes and
reuse policy are recorded in the frozen `audio_reuse.json`. Neither the first
full render nor earlier episode masters were overwritten.
`encoded_section_checks.json` checks actual decoded frames immediately before
and at each header transition and both ends of the full 144-frame CTA.

Optional `exam_part` identifies part 1, 2 or 3. Optional `sections` maps IDs to
short, measured header labels, and each turn can select a `section`:

```json
"sections": {
  "1A": "Teil 1A · Vorstellung",
  "1B": "Teil 1B · Nachfragen"
}
```

These labels describe the exam task, **not animation phases**. The entrance,
instruction and dialogue phases still run once in that order, while section
labels can repeat for the second candidate. A turn without `section` restores
the base topic; the CTA also restores it. Episodes without section metadata
keep their existing static header. All labels, including unused declarations,
are checked for fit before synthesis, then audited as rendered libass pixels.

ASS timestamps have centisecond precision. New social exports preserve frame
boundaries when serializing subtitle windows, headers and cards, rather than
rounding a boundary upward and losing its first encoded frame. In particular,
an odd-frame episode still receives all **144 frames** of its six-second CTA at
24 fps. Arbitrary aligned-word timings retain their existing centisecond
rounding. Previously frozen videos/captions are not rewritten; regenerating
an older episode can now correct boundary timestamps without changing its
caption text, layout or acting.
The compositor expands held native poses to the output frame rate **before**
rendering ASS, so headers, word highlights and cards update at 24 fps even
when preview animation is rendered on twos. Applying `fps` only after ASS
would duplicate old caption states over odd-frame transitions. An encoded
synthetic regression checks that case, not just the filter command.

The `introduce`, `ask` and `answer` actions support examiner-led interaction.
Introductions select up to three restrained, speech-aligned gestures spread
across the monologue. Questions use at most one smaller gesture; answers use
up to two. Candidates address the examiner, who selectively acknowledges the
end of their contribution before speaking again. Existing Teil 3 gesture and
attention plans are unchanged.

`tests/test_teil1_episode.py` covers both candidate sequences, source coverage,
repeatable section labels, exact header windows, metadata rejection, CTA reset,
preserved pacing, gesture distribution, attention and publishing credits.

### Book-based Teil 2: pictures and personal experiences

`episodes/teil2_einkaufen.json` adapts **Teil 2, Übung 1: Auf dem Wochenmarkt
einkaufen** and **Übung 7: Angebote im Supermarkt vergleichen**. Lea describes
the market picture, explains her shopping habits and compares her experiences
in Poland with life in Cologne. Samir describes a customer at a supermarket
refrigerator, explains how his family plans purchases and gives a concrete
example of buying more fruit than they could eat. Each candidate receives two
linked follow-ups, not only a picture-description monologue.

The 14-turn script uses the existing cast and 1.7B voices, one corridor
entrance, restrained `describe` gestures, 1.2-second dialogue gaps and the
six-second book CTA. Before **each** description the examiner holds for
1.2 seconds, followed by an eight-second picture-reading card. These learning
pauses are part of the video, not an official examination time allowance.
There is no tips card or requested promotional cut.

```bash
python3 pipeline.py validate --episode episodes/teil2_einkaufen.json

# New preview; stop after alignment first if reviewing voices separately.
python3 pipeline.py build \
  --episode episodes/teil2_einkaufen.json \
  --build builds/teil2_einkaufen_v7_preview_r2 \
  --speech-cache-from builds/teil2_einkaufen_v7_preview_r1 \
  --profile preview --jobs 4 --until audio

# Resume the same unchanged job through rendering and delivery checks.
python3 pipeline.py build \
  --episode episodes/teil2_einkaufen.json \
  --build builds/teil2_einkaufen_v7_preview_r2 \
  --speech-cache-from builds/teil2_einkaufen_v7_preview_r1 \
  --profile preview --jobs 4
```

Posting drafts are in `../posts/dtz_b1_teil2_einkaufen/`. They include the
book-image attribution, advertising and AI disclosures, independent-practice
disclaimer, and full character credits. Production rendering and publication
remain separate approval steps.

The delivered full preview is
`builds/teil2_einkaufen_v7_preview_r2/pilot.mp4`: **153.167 seconds, 3,676
output frames at 24 fps**, using 1,838 native preview poses. The clean review
movie, contact sheet, frozen source snapshots and reports are alongside it.
Independent, unprompted ASR matched all 14 turns after case/punctuation
normalization; this is a plausibility check, not a pronunciation guarantee.
All 36 subtitle pages have at least 1.917 encoded seconds and stay below
19.295 characters per second. The export audits 443 distinct caption states;
actual decoded pixels verify both pictures' reading/description windows,
section changes and the complete 144-frame CTA. Eight low-confidence
word-alignment warnings remain explicitly recorded in `delivery_checks.json`.

The unsuffixed run and `_r1` preserve the earlier audio takes. Two lines were
shortened to satisfy measured subtitle readability; voice settings, speech
rate and approved pause lengths were not changed. Matching recordings were
reused rather than resynthesized. All 45 pre-existing videos remain
byte-identical, and the previous Ausflug, Lerntreffen and Teil 1 caption/acting
plans are unchanged. The final audio is verified for exact reuse in a future
production build, but no production version, promo cut or upload was made.

#### Reusable picture stimuli

Optional `pictures` maps safe IDs to `path`, `candidate`, `label`, `credit`
and `permission`. Paths resolve relative to the authored episode, including
episodes outside this project. This room template supports one assigned
picture per candidate:

```json
"pictures": {
  "wochenmarkt": {
    "candidate": "candidate_a",
    "path": "../assets/pictures/wochenmarkt.jpg",
    "label": "Wochenmarkt",
    "credit": "Your picture attribution",
    "permission": "Your documented reuse permission or license basis"
  }
}
```

An examiner prompt selects `picture` and `picture_card_delay_seconds`; its
`pause_after` must leave positive reading time after that delay. The following
turn must use the same `picture`, action `describe`, the assigned candidate,
and camera `picture_a` or `picture_b`. The repeated reading cards are
independent of animation phases: the second card does not restart the entrance
or require a second instruction phase. Do not combine the initial picture card
with the ordinary text `task_card`.

The default `purpose: "description"` preserves that DTZ behavior. For a
role-play advertisement, set `purpose: "task"`: one examiner reading-card
prompt must immediately precede the assigned candidate's genuine response,
such as `action: "ask"`, using the same picture and picture camera. Do not
label a role-play question as `describe`. Additional candidate references are
optional, must follow the reveal, and use the picture camera. Unmarked turns
retain their normal speaker shot. By default, the task card uses the larger whole-image
box `(104,334)–(496,628)` and localized question-preparation instructions,
not picture-description or personal-experience prompts.

The reading card shows the **whole** image within `(104,344)–(496,558)` on the
720×1280 canvas. During the description, a labelled reference image fits within
`(104,310)–(324,430)`. Separate picture cameras frame the candidate's head to
its right, inside `(336,284)–(504,570)`, clear of both the image and unchanged
31px subtitles. The close speaker cameras return for personal answers.
Default pictures are aspect-fitted, not cropped; dimensions and positions are rounded
to even pixels to match the 4:2:0 overlay grid. Portrait stimuli are letterboxed
within the same rectangles. Full reading cards intentionally cover the room;
description layouts do not cover the candidate's head.

Task advertisements can explicitly opt into `"layout": "notice_detail"` with
`"crop": [left, top, right, bottom]`. The TEF advertisement uses
`[236,44,966,538]`, a labelled 608x412 reading detail and a 320x216 lower
reference. Crop coordinates must be even integers within the source, and the
selected region must be at least 392px in both dimensions. This is not available
for DTZ description pictures; omitting `layout` keeps the whole-image defaults.
Only the named notice graphic/label styles get their own measured audit
rectangles. Ordinary headings, speaker labels, subtitles and CTA retain the
original conservative text-safe bounds and fonts. Source images are not edited.

The exact same source bytes are packed onto the physical table sheets.
Preflight checks image decodability, resolution, metadata references and
measured labels. Build specs hash every picture and the shared
`picture_presentation.py`; frozen deliveries also preserve image copies under
`picture_assets/`. `picture_timing_report.json` records image hashes, bounds
and end-exclusive output-frame windows. The compositor expands native poses
to 24 fps before ASS and timed image overlays.

`review_social.py` compares actual decoded picture pixels with the intended
source at each window's first, middle and final frames, plus both outside
boundary frames. Wrong images, late changes and pictures that fail to clear
are errors, not a successful manifest-only check. Native checks verify packed
image bytes and projected head visibility. `tests/test_teil2_episode.py` also covers
both candidate sequences, preserved pacing, caption holds, image ownership
references, corrupt/missing assets, immutable asset hashes, frozen copies,
portrait fitting and real odd-frame image transitions.

The supplied photographs are unchanged copies of the book's `01.jpg` and
`07.jpg`. On October 22, 2026, the user confirmed rights for promotional
reuse; `assets/pictures/README.md` records the sources and hashes. This does
**not** grant public reuse or put the photographs under the rigs' CC BY 4.0
license. No official exam pictures or official task texts are reproduced.

### V5 acting and room direction

New scene builds use speech-aligned content-word beats rather than the same
first-word gesture on every line. Proposals use open-palmed offers; reservations
are smaller and inward; agreements include restrained nods. Gestures alternate
hands and have anticipation, a brief hold and a soft release. Partner attention
continues through turn gaps, listeners acknowledge phrase endings, and occasional
thinking/note glances are tied to actual pauses/turns. Breathing remains subtle;
hands and feet retain their contact constraints. Close-ups use partner-side
coverage while retaining the speaker through the complete turn.
Resting hand placement checks the native finger tips against the actual tabletop
height, including between gesture beats. This remains stylized procedural acting,
not motion capture or automatic cinematic choreography.

The reusable room now has a sage feature wall, light-oak furniture, acoustic
felt/slats, tidy closed storage and balanced daylight. Optional `scene.wall_logo`
places the supplied image in a physical frame beside the entrance, packed into
the Blender file. The shipped episodes use the existing, unmodified
`german_exam_books/logo.png`, copied to `assets/deutschkompass-logo.png`.
It is set-dressing, not a floating video watermark; it is visible in the room and
Lea's coverage, not forced into every camera angle. Omit this field for an
unbranded room or provide your own image. Source/asset hashes track these changes.

### V7 conversational acting

New scene builds coordinate the eye target and head turn instead of snapping the
eyes to a partner before the head has moved. Eyes lead gently, with at most
0.16 radians of planned head-relative yaw; both tracks are continuous functions
of speech time, independent of bake sampling. This prevents preview and
production profiles from accumulating different gaze poses. The limit is a
project animation choice, not an exam requirement or a substitute for checking
rendered iris visibility.

Blink spacing varies by actor, with a blink near a major attention change.
Peaks land on the actual pose grid so both profiles retain full eyelid closure.
Listener acknowledgements are selective and finish before that listener starts
speaking. Proposals/explanations have at most two emphasis gestures; the
original welcome/consider/agreement actions have at most one. The interview
actions use the limits described above. Reach and anticipation/hold/release timing vary across
turns, while fingertip/table contact constraints remain enforced. Speaker
cameras, mouth cues, subtitle timing and learner pauses are unchanged.

`builds/v7_acting_test/pilot.mp4` is a **12.417-second internal acting test**, not
a short promotional cut or a replacement publication video. It uses complete
turns 03–04 and their original pauses, with an exact PCM crop from
`builds/v6_hold12_cta6_production/`. Its newly baked animation runs on every frame
at 24 fps; native 360×640, four-sample diagnostic renders are upscaled for
review. `DIAGNOSTIC.json` records the source crop; `scene_checks.json` records
native rig, contact, blink and gaze-continuity checks. Review the moving
transition and listener poses, not only a settled still. `comparison.mp4`
shows the same dialogue side by side (original V6 / refined V7);
`encoded_eye_transition.jpg` shows 24 consecutive encoded transition frames.

The approved 103.917-second full production remains unchanged at
`builds/v6_hold12_cta6_production/pilot.mp4`. Future full episodes use V7 acting
when built into a **fresh directory**. Do not resume a pre-V7 scene build with
changed source files; use the existing verified speech-reuse options instead.
No promotional cut is needed for this workflow.

### Shared German voices and V6 entrance

The shipped episode files now use the existing references in
`../../shared-voices/qwen3-tts-german/`, with the matching `reference_text.txt`:

| Speaking slot | Reference profile |
| --- | --- |
| Examiner | `male_middle_aged.wav` |
| Lea (`candidate_a`) | `female_young_adult.wav` |
| Samir (`candidate_b`) | `male_young_adult.wav` |

References remain in the shared folder; they are not duplicated or regenerated.
The default clone model is **`Qwen/Qwen3-TTS-12Hz-1.7B-Base`**, using the existing
local model cache. `VoiceDesign` made the reference voices; `Base` clones them
for the actual dialogue. No 0.6B fallback is used. Changing reference audio or its
transcript invalidates the speech cache and requires fresh lip cues, word
alignment and animation timing. Do **not** use `--reuse-audio` with an older
delivery made with different references.
Speech uses seeded sampling (`do_sample=true`, seed 0), matching the model's
recommended decoding mode. These settings are part of every voice-cache key.
Token-limit failures remain explicit errors, never cached as finished speech.

New room builds have a real opening through the wall, an open U-shaped frame,
interrupted skirting and a lit corridor. Candidates start outside, enter
single-file and take separate aisles. The inward-opening door waits until they
clear its sweep before closing. Path speeds are checked before scene baking;
short welcomes fail explicitly rather than speeding characters through walls.
Without an explicit entrance duration, a longer welcome does not slow the
entrance beyond its eight-second blocking.
Native scene checks verify actual mesh starts/portal clearance, body/door
separation, stance contacts and title visibility.

The full and promo openings explicitly identify DTZ B1. Their measured hook
panels are compact and bottom-anchored near the subtitle position, not across
the doorway or arriving heads. Existing subtitle highlights, reading limits,
stable speaker cameras, Amazon CTA and publishing-caption credits are retained.

The current `episode_v4.json` adds a learner-paced `pause_after: 1.2` seconds
after each candidate turn. The examiner's 3-second seating pause is unchanged.
After the instruction, the camera and final subtitle hold on the examiner for
1.2 seconds, then the task card appears for a full 8 seconds before Lea begins.
The instruction turn uses `task_card_delay_seconds: 1.2` within a total
`pause_after: 9.2`; the delay is part of that total, not an additional hidden gap.
The tips card is disabled (`takeaway: []`, `takeaway_seconds: 0`), leaving only
a 6-second book CTA (`outro_seconds: 6`).
This adds silence between turns, not slower speech;
it is a study-video editing choice, not an official exam timing rule. At 24fps,
1.2 seconds is rounded up to 29 frames (about 1.208 seconds). Preserved deliveries
keep their original timing.

Generate a new pacing preview using the verified 1.7B speech:

```bash
python3 pipeline.py build \
  --episode episode_v4.json --build builds/v6_hold12_cta6_preview \
  --speech-cache-from builds/v6_qwen17b_release \
  --profile preview --jobs 4
```

Use a fresh build directory when changing pauses. Do not use `--reuse-audio`
for this revision: its exact mixed-audio timing no longer matches. Add
`--until audio` to listen to the new `dialogue.wav` before baking/rendering,
then repeat without that option to finish the preview. The new timeline,
captions and animation must be rebuilt; existing videos remain untouched.

When changing pauses, copy or visual code, `--speech-cache-from PREVIOUS_BUILD`
avoids regenerating unchanged utterances. It copies only raw WAV/cache pairs
whose text, reference bytes, model, decoding settings and actual WAV hashes
match the new request. The source is read-only; other-model/voice matches are
not accepted. Gaps, lip cues, alignment, captions and visuals are rebuilt.
This is an optional performance hint, not exact mixed-audio reuse, and can be
omitted when resuming an already prepared build.

To revise visuals without changing an approved voice performance, use an
episode whose voice references and spoken timing still match the source:

```bash
python3 pipeline.py build \
  --episode builds/v5_final/episode.json --build builds/visual_revision \
  --reuse-audio builds/v5_final --profile preview
```

`--reuse-audio` requires a previously verified delivery with its original
raw-voice cache metadata available. It checks screenplay, timing, reference-voice
hashes, exact PCM duration and measured words, then copies the full mixed audio
and alignment byte-for-byte. Changed dialogue, voice references or audio timing
are rejected; omit this option when new speech is required. Visuals are baked
and rendered again, never passed off as old reusable frames. `audio_reuse.json`
records the source hashes. Source masters are not modified.

### Episode fields

`episodes/lerntreff.json` is a short, original, dialogue-only example with
arbitrary IDs (`propose-time`, `offer-place`, `confirm-plan`), no entrance or
task card, different headings and its own promo settings.
`episode_v4.json` demonstrates the complete entrance/instruction/dialogue
structure. Copy either JSON file and edit:

| Fields | Purpose |
| --- | --- |
| `schema_version: 1`, `id`, `title`, `label`, `branding`, `disclaimer` | Episode identity and descriptive metadata |
| `scene.template: "exam_room"`, `scene.base_scene`, `scene.entrance` | Reusable room asset and optional entrance/seating sequence |
| Optional `scene.wall_logo` | Real logo image mounted beside the entrance; omitted for no logo |
| `header.brand`, `header.topic`, `hook` | Actual visible header and opening hook; no fixed topic text |
| Optional `exam_part`, `sections`, turn `section` | Part 1/2/3 metadata and timed section headers, independent of animation phases; omit a turn's section to restore the base topic |
| `voices` | Reference WAV/transcript pairs for the speaking actor slots |
| `turns` | Arbitrary unique IDs, speaker slot, display name, spoken text, camera, acting action, gaze target and pause |
| `phase` on a turn | `welcome`, `instruction` or `dialogue`; without it, `welcome`/`explain` actions imply the first two phases |
| Optional `task_card_delay_seconds` on the instruction turn | Quiet examiner-camera/subtitle hold before the task card; defaults to zero and is included within that turn's total `pause_after`. Both timings round up to whole frames; the remaining card window must be positive |
| `task_title`, `task_summary`, `task_card`, `task_hint` | Optional instruction card, displayed in the pause after the instruction phase |
| `takeaway_title`, `takeaway`, `takeaway_seconds` | Optional teaching card within `outro_seconds`; set `takeaway: []` to disable it and let the CTA fill the outro |
| `cta`, `book_cover` | Up to three configured CTA lines and the actual portrait book cover |
| `publication.intro`, `publication.disclosure`, `publication.hashtags` | Publishing copy; mandatory character/license credits are appended |
| `promo.hook`, `intro_seconds`, `outro_seconds`, `min_seconds`, `max_seconds` | Promo-specific bookends, copy and duration limits |
| Optional `promo.turn_ids` | An exact consecutive sequence of dialogue turns; no interior audio cuts |

Asset paths in schema-version-1 episodes are relative to **the episode file**,
not the working directory or build. This applies to voice WAVs/transcripts,
the cover, base scene and wall logo. Moving a JSON into another directory requires
adjusting its relative paths, or using absolute paths.

Actor slots remain `candidate_a`, `candidate_b` and `examiner`; their display
names are freely editable. Supported cameras are `wide`, `candidates`,
`candidate_a`, `candidate_b` and `examiner`; a selected shot must include its
speaker. Acting actions are `welcome`, `explain`, `propose`, `consider`,
`agree`, `introduce`, `ask` and `answer`. Turn IDs and the number of dialogue turns are not fixed.
Episode/turn IDs use filename-safe ASCII letters, digits, underscores and
hyphens, begin with a letter or digit, and are at most 64 characters long.
Entrance-enabled episodes need enough welcome/intro time for seating.
A task card needs an instruction turn with a positive pause before dialogue.

The conservative layout supports up to six task points, three takeaways and
three CTA lines, subject to actual measured wrapping. Overlong content fails
instead of silently shrinking, truncating or overlapping. After synthesis,
timed caption pages must meet the reading limits **before** Blender baking
and rendering. Review `preflight/` alongside `dialogue.wav` when stopping at
the audio stage. A requested promo must also fit its whole-turn duration and
caption limits before rendering begins.

The finished export includes automatic media decoding, safe-area and camera
checks, review sheets, required publishing copy, a `source_export/` snapshot
and `export_manifest.json` hashes. Existing delivered masters remain untouched.

Focused regression suite:

```bash
/home/ronggong/lang/german/.venvs/qwen-tts-test/bin/python \
  -m unittest tests.test_build_paths tests.test_episode_config tests.test_teil1_episode tests.test_teil2_episode tests.test_lerntreffen_episode tests.test_entrance tests.test_direction tests.test_social tests.test_audio tests.test_render tests.test_exchange tests.test_profiles tests.test_tef_episode
```

## Preserved productions

**Latest production: V6 entrance and 1.7B shared-voice preview.** All dialogue
uses Qwen3-TTS 1.7B Base with the shared German reference profiles. Candidates
enter through a real open doorway from a lit corridor, clear the frame before
turning, and sit down in sequence. The lower opening panel explicitly identifies
DTZ B1 without covering the doorway or arriving heads. Speech-timed gestures,
partner attention, native finger/table contact, the Deutsch Kompass wall sign,
stable speaker cameras and the Amazon-book CTA remain in place. Lip cues and
word highlighting were regenerated for the new speech.

| Video | Path | Duration |
| --- | --- | --- |
| Full book-based Ausflug practice | `builds/v6_qwen17b_release/pilot.mp4` | 97.625 s |
| Promotional cut | `builds/v6_qwen17b_release_promo/pilot.mp4` | 42.917 s |

These are preview-profile renders, not native-resolution/full-rate production
renders: native 360×640, two Cycles samples and animation on twos, exported at
720×1280/24fps. The promo uses an exact-PCM excerpt of complete dialogue turns.
The shortest encoded subtitle pages are 1.917s in the full video and 2.125s in
the promo. Required posting credits remain in each directory's
`publishing_caption.txt`, not a permanent footer.

Known preview issue: the promo's opening freezes Lea during an eye-gaze
transition. Choose a calmer opening hold before treating the promo as
publication-ready; the complete dialogue and exact-PCM edit are unaffected.

V5 remains preserved in `builds/v5_final/` (98.625s) and
`builds/v5_final_promo/` (44.792s), with its original V4-readable audio unchanged.
V4 readable and all earlier masters are also preserved. The approved V3 study
has a separate safe-area/word-highlight re-export; the original pilot description follows.

A **stylized animated practice excerpt**, not a photorealistic film or a
complete examination. Version 2 replaces the primitive characters with Blender
Studio's licensed Snow and Rain rigs, including modeled faces, hands, clothing,
native skeletal deformation, purposeful gestures and facial-bone lip-sync.
Two candidates enter a room with two examiners. After an
examiner prompt, they start planning a day trip. The video ends by inviting the
viewer to finish the plan and showing the real book cover.

Both versions run **39.25 seconds** and use the same approved Qwen dialogue,
so visual comparisons do not depend on a different script or voice performance.
Version 1's outputs remain untouched in `builds/pilot_v1/`; version 2 uses `builds/v2/`.
The old generator scripts are saved in `builds/pilot_v1/source_v1/`.

The original shortened dialogue is inspired by **Teil 3, Übung 4** in
`german_exam_books/b1/speaking_dtz_gpt_v1/book_no_toc.md`. It demonstrates proposing,
responding to a budget constraint and agreeing on a departure time. It deliberately
does **not** cover every task point or present a complete assessed B1 performance.
The video labels this clearly as an independent practice excerpt.

## V4: complete-topic social animatic

New work is isolated from all previous masters:

| Directory | Length | Purpose |
| --- | --- | --- |
| `builds/v3_social/` | 10.000s | Approved V3 acting study, re-exported with safe-area word highlights and no rig-credit footer |
| `builds/v4_readable/` | 98.625s | Preserved readable V4 practice: stable speaker cameras, readable subtitles, clearer takeaway and Amazon CTA |
| `builds/v4_readable_promo/` | 44.792s | Preserved readable V4 promo, using a whole-turn exact-PCM excerpt |
| `builds/v4/` | 98.625s | Preserved initial V4: entrance/seating, examiner prompt, six-point task card, eight-second learner pause, compact dialogue, useful phrases and book CTA |
| `builds/v4_promo/` | 44.792s | Preserved initial promotional edit |

Watch `pilot.mp4` in either preserved V4-readable directory. The readable revision does not cut
to a listener before a speaker finishes or briefly cut back afterward: the
speaker's camera stays selected until the next turn begins. The original audio,
word alignment and total durations are unchanged. The takeaway now says
**“Tipps für euren Dialog”**. The CTA has no “Dein nächster Schritt” heading
and reads **“Amazon-Buchlink im Profil”**, with no sample-link claim.

Readable captions use up to **three measured lines**, combine short sentences
rather than flashing a separate page for each, and hold the last page until
the next turn. Instruction captions stop before the learner task card.
Every page must last at least **1.8 seconds**, including 24fps frame
quantization, and stay below **20 characters/second**. These are project
reading-policy limits, not official exam or platform requirements. Actual
shortest pages are 1.917s in the full video and 1.958s in the promo.
Text remains visible during short pauses, but amber highlighting stops at each
word's measured end. Candidate subtitles are 31px; the lower-framed examiner
uses 29px with a lower panel so its mouth stays visible.
`subtitles.srt` follows the same stable pages.
`subtitle_timing_report.json` and `delivery_checks.json` record the timing,
reading rate and actual encoded speaking-frame camera checks.

Only camera markers and the render-output path were edited in the copied
Blender scene. Animation-curve coordinates and handles were hashed before and
after. `camera_revision_report.json` records the old/new camera selections:
1,064 camera-identical source poses were reused with individual PNG hashes;
120 changed-camera poses were rerendered. Existing saved-scene hash guards
remain active. Original V4 and earlier masters/scenes are untouched.

V4 is a **low-resolution timing/acting animatic**, not the expensive final-quality
film. Animation is rendered at 360×640 with two Cycles samples, denoised, at
12 distinct poses/sec. Exports are 720×1280 at 24 fps, with sharp captions added
after upscaling. The script completes the chosen planning points, **not an entire
DTZ speaking examination or its official duration**. Its learner pause belongs
to the teaching video, not to the examination procedure.

`episode_v4.json` covers destination/programme, meeting/departure, return,
food/budget, bad weather and responsibilities. It retains the approved cast,
local voice references and fluent proposal/agreement exchange. The new
performance reuses V3's native lip closures, rounded vowels, real eyelid
controls, downward ponytails and restrained gestures. All four actors retain
native rig drivers. Walking uses world-space foot-stance holds, a separate turn,
and a pelvis settle with the final feet planted; this is procedural blocking,
not motion capture. Fine weight transfer and turn transitions remain
final-acting polish work, not a claim of photorealistic performance.

`check_v4_scene.py` verifies all four actors' native drivers and actual eyelid
deformation, tabletop fingertip heights, downward hair, planted-foot drift
below 2mm, stable feet while sitting, and sampled speaker/listener mouths.
The build's `source_v4/` preserves its baked generator and isolated
door-parenting repair; original actor actions and earlier source scenes remain
untouched. Export-source snapshots and hashes accompany the final masters.

### Text safe area and word highlighting

`social_captions.py` uses a deliberately conservative **project safe rectangle**
of **x=88…512, y=200…752 on a 720×1280 canvas**. All headings, speaker labels,
subtitle phrases, every highlighted-word state, task points, useful phrases,
CTA and the whole book cover must fit. Wrapping uses DejaVu Sans font metrics,
not character counts. The exporter also rasterizes **every unique text,
highlight and panel state through the actual FFmpeg/libass renderer** and
checks its non-black pixel bounds. Results are in `safe_zone_report.json`;
simultaneously visible text is also checked for overlap, and the book cover's
full image rectangle is checked separately. `contact_sheet.jpg` reviews the
whole edit, while `safe_zone_review.png` shades the excluded areas; neither
review overlay is baked into the delivered masters.

The opt-in `notice_detail` task layout has explicitly scoped exceptions for
its reading graphic and lower reference label/panel. Its audit report records
those rectangles separately, without widening the ordinary text-safe area.
Those user-approved graphics are not certified platform-safe placements.

Sources checked on October 20, 2026:

- TikTok official specifications and downloadable standard left-to-right
  safe-zone template:
  <https://ads.tiktok.com/help/article/tiktok-auction-in-feed-ads?lang=en>
- Official TikTok template archive:
  <https://lf-tt4b.tiktokcdn.com/obj/i18nblog/tt4b_cms/en-US/5jqet0ab9qci-10e7f5Vig4uhAscNP8XPB0.zip>
- Meta's official Reels creative page:
  <https://www.facebook.com/business/ads/facebook-instagram-reels-ads>
- Meta's detailed checker redirected to login during this audit:
  <https://www.facebook.com/business/help/980593475366490>

The downloaded 2880×5120 TikTok template scales exactly to 720×1280. Pixel
inspection confirms **internal** 80px side gutters, a 160px top exclusion and
440px bottom exclusion. An additional 120px lower-right obstruction starts at
x=520, y=560. The shared rectangle is inset from all of these regions: it
reserves the lower 41.25% and approximately 29% on the right.
**This is not certification of every Instagram/TikTok placement.** Device UI,
expanded post captions, anchors, advertisements and feed/profile cropping vary.
Check the actual in-app placement preview before posting; do not automatically
crop these vertical exports to square.

`align_words.py` reuses the local WhisperX approach found in
`../bildbeschreibung/bildbeschreibung_video/tts.py`, running in the already
installed Qwen environment. No Windows-mounted code was required. The exact
prepared per-turn WAV and its original transcript are aligned locally using
German `VOXPOPULI_ASR_BASE_10K_DE`. The model checkpoint hash, package versions,
audio hash, transcript, measured confidence scores and word intervals are saved.
Interpolation is disabled; incomplete, reordered or overlapping words fail
instead of falling back to guessed timings. The current word is amber;
between measured word intervals, no word is highlighted. Display timing is
quantized by ASS centiseconds and the 24fps export, not sample-accurate text
animation. Low confidence is retained explicitly for review, not replaced by
invented boundaries.

### No permanent rig-credit footer

Only the new **explicitly opted-in social exports** omit baked-in rig credits.
V1/V2/V3 originals and legacy rendering defaults are unchanged. Both new masters
must be published with the supplied **`publishing_caption.txt`**, which includes
the requested Snow/Rain credits, source links, CC BY 4.0 link, changes and
non-endorsement notice. `CREDITS.txt` accompanies each delivery as well.
Do not share these masters without the accompanying attribution. See the
license's medium/context provisions in section 3(a)(2):
<https://creativecommons.org/licenses/by/4.0/legalcode.en>.
The publishing caption also identifies the AI voices/animation and the
independent, shortened exercise; use the platform's applicable disclosure
controls when publishing.

### Reproduce the new outputs

Run from this directory; `QPY` below names the existing local runtime.

To derive the readable revision from the preserved initial V4, start with an
empty revision directory. The camera-preparation stage is intentionally
one-time; interrupted rendering resumes with the `frames` command.

```bash
QPY=/home/ronggong/lang/german/.venvs/qwen-tts-test/bin/python
.tools/blender/blender -b --disable-autoexec -t 4 --python-exit-code 1 \
  --python produce_v4.py -- revise-cameras --source builds/v4 --build builds/v4_readable
python3 render.py frames --episode builds/v4_readable/episode.json --build builds/v4_readable --jobs 4
$QPY render.py mux --episode builds/v4_readable/episode.json --build builds/v4_readable
$QPY produce_v4.py promo --source builds/v4_readable --build builds/v4_readable_promo
$QPY review_social.py --build builds/v4_readable
$QPY review_social.py --build builds/v4_readable_promo
$QPY -m unittest tests.test_social tests.test_audio tests.test_render tests.test_exchange
```

The earlier baseline-generation commands below are retained for reference.
Current generators produce the corrected camera/caption behavior; exact earlier
sources are preserved with their deliveries. Do not run these commands over
masters you want to retain unchanged.

```bash
QPY=/home/ronggong/lang/german/.venvs/qwen-tts-test/bin/python
$QPY produce_v4.py v3 --build builds/v3_social
$QPY prepare_audio.py --episode episode_v4.json --output-dir builds/v4 --threads 4
$QPY align_words.py --build builds/v4
.tools/blender/blender -b --disable-autoexec builds/v2/studio.blend -t 4 \
  --python-exit-code 1 --python produce_v4.py -- scene --episode episode_v4.json --build builds/v4
.tools/blender/blender -b --disable-autoexec builds/v4/studio.blend -t 2 \
  --python-exit-code 1 --python check_v4_scene.py -- builds/v4
python3 render.py frames --episode episode_v4.json --build builds/v4 --jobs 4
$QPY render.py mux --episode episode_v4.json --build builds/v4
$QPY produce_v4.py promo --source builds/v4 --build builds/v4_promo
$QPY review_social.py --build builds/v4
$QPY review_social.py --build builds/v4_promo
$QPY -m unittest tests.test_social tests.test_audio tests.test_render tests.test_exchange
```

The promo preserves whole turns and all interior speech samples; only silent
bookends and held first/last poses are added. Its `studio.blend` is explicitly
the **full source scene**: the promo edit and pose sampling are described by
`scene_manifest.json`, not represented as a separately retimed Blender scene.

## Earlier outputs

Current generated production files live in `builds/v2/`:

| File | Purpose |
| --- | --- |
| `pilot.mp4` | Vertical H.264/AAC video with German captions, branding and book end card |
| `pilot_clean.mp4` | Same animation/audio without teaching/brand overlays; character credits retained |
| `studio.blend` | Editable room, licensed studio characters, five cameras, animation and packed audio/textures |
| `dialogue.wav` | Full timed dialogue, including entrance, turn gaps and outro |
| `subtitles.srt` | Separate German dialogue subtitles |
| `captions.ass` | Styled editorial/caption layout used in the branded video |
| `timeline.json` | Measured turn timings and Rhubarb mouth cues |
| `scene_manifest.json` | Episode/timeline snapshot and render configuration |
| `frames_manifest.json` | Saved-scene hash tying the rendered frames to their source |
| `media_report.json` | Encoded video/audio stream information |
| `media_report_clean.json` | Separate media check for the clean master |
| `audio/` | Per-turn audio cache, created when running the audio stage in this build directory |
| `render_checkpoint.json` | Scene-hash checkpoint allowing interrupted renders to resume safely |
| `still_*.png` | Camera-review images produced by the `stills` stage |
| `contact_sheet.jpg` | Eight-shot visual review sheet of this version |
| `before_after.jpg` | V1/V2 visual comparison using the same dialogue moment |

The default is **720 × 1280 at 24 fps**, with animation rendered **on twos**
(12 poses per second). This is an explicit CPU-friendly animation choice, not
24 distinct rendered poses per second. Use `--motion-step 1` when building the
scene for full-rate animation. No frame interpolation is used.

## Setup on this machine

For another computer, see [the migration guide](MIGRATION.md): hardware targets,
Windows/WSL2 versus native-Windows compatibility, external assets, Python
environment recreation and the separate GPU-enablement/validation step.

System prerequisites: Python 3.12, FFmpeg with libass and libx264, DejaVu Sans,
curl, tar, unzip, and the libraries required by the official Linux Blender build.

```bash
cd /home/ronggong/lang/german/tiktok_anime_videos/pilot_3d
bash setup_tools.sh
bash setup_characters.sh
```

This downloads **Blender 4.5.9 LTS** and **Rhubarb 1.14.0** into `.tools/`,
without changing the system installation. Downloads are pinned and SHA-256
checked. The Blender hash comes from the official release checksum file; the
Rhubarb archive hash was recorded from the pinned GitHub release download.
The second script downloads pinned **Snow v4.2** and **Rain v3.2** character files
from the official Blender Studio v4/v3 release archives, with their textures.
It verifies the recorded archive SHA-256 checksums on every invocation.
The original character assets remain unmodified. Their CC BY 4.0 attribution
and source links are in `assets/studio/CREDITS.txt`. Legacy V1–V3 video exports
retain visible credits; the explicitly opted-in social exports above instead
require the accompanying publishing-caption credits.

Qwen uses the already installed environment:

```text
/home/ronggong/lang/german/.venvs/qwen-tts-test/bin/python
```

Override it with `QWEN_PYTHON` or `--qwen-python`. Voice WAV/transcript paths
in `episode.json` point to the existing local `simple-tts/voices` directory.
Those files must remain available for regenerating speech. Existing production
audio can be rendered without loading Qwen. Models and synthesis stay local;
no book text or voice recordings are uploaded to an external service.
The first v2 build reuses `builds/pilot_v1/dialogue.wav` and its measured timeline; the
packed `studio.blend` is self-contained for texture/audio playback. Running
`audio` or `all` creates a new audio cache inside the selected build directory.

## Production commands

Run stages separately to review the audio and cameras before a long render:

```bash
python3 render.py audio
python3 render.py scene
python3 render.py stills
python3 render.py frames
python3 render.py mux
```

Frame rendering defaults to two independent Blender workers, each using four
CPU threads. Use `python3 render.py frames --jobs 1` on a busy host, or
`--jobs 4` when CPU capacity is available. Each worker writes a separate
`builds/v2/render_*.log`; failure in any worker stops the pipeline.
The command reports a completed-frame count approximately every minute.
Rendering enables Cycles persistent-data caching so textures are not reloaded
from scratch for every animation frame.
Rerunning `frames` after an
interruption reuses valid PNGs only when the saved-scene hash and configuration
match the checkpoint. A different scene causes all required frames to rerender.

Or run the complete pipeline:

```bash
python3 render.py all
```

Lower-resolution development scene:

```bash
python3 render.py scene --width 360 --height 640
python3 render.py frames
python3 render.py mux
```

The v2 default is **Cycles CPU rendering with 16 samples and denoising**;
the first full v2 film uses 12 samples. Use `--samples 24` on `scene` to trade
longer rendering for less noise. `--engine workbench` is available for fast
pose/framing checks, not as an automatic fallback when Cycles fails.
The scene uses soft daylight/fill/rim lights, AgX color management, and subtle
wood-grain materials. Character asset UI scripts are disabled in all project
Blender commands; animation uses native pose controls without running those scripts.

Full-rate 1080p scene (substantially slower on this CPU-only host):

```bash
python3 render.py scene --width 1080 --height 1920 --motion-step 1
python3 render.py frames
python3 render.py mux
```

Frame rendering uses the saved scene configuration. After changing the
episode/audio, rebuild the scene and rerender frames before muxing. The
pipeline refuses known stale episode/timeline snapshots and incomplete frame
sequences; it does not substitute silence, alternative TTS, or guessed timings.
Keep the source scene with the audio alongside it when moving deliverables.

## How animation and timing work

1. `episode.json` is the director's script: German lines, speaker, camera,
   acting cue, gaze target, pauses, task points, branding and cover.
2. `prepare_audio.py` generates per-turn German Qwen voice-clone audio and uses
   measured WAV duration, not reading-speed estimates, for the film clock.
   Excessive edge quiet is conservatively shortened at -45 dBFS only when longer
   than 0.5 s at the start or 0.8 s at the end, retaining 180 ms padding.
   Raw WAVs and exact trimmed sample bounds are retained; interior pauses are
   never removed or time-stretched.
3. Rhubarb's **phonetic** recognizer analyzes each WAV. Its A–H/X mouth cues
   drive native jaw and mouth controls on the characters. This is coarse audio-derived
   mouth animation, **not** German phoneme forced alignment or word highlighting.
4. `build_scene.py` builds the room, furniture, soft lighting and five cameras.
   `studio_characters.py` appends the licensed character collections and animates
   their native IK, head, gaze, facial and jaw controls. All performance is baked
   into the saved scene: no runtime frame handlers or external rig UI add-ons are
   needed. Candidate and examiner clothes/hair colors distinguish the four actors.
5. `render.py` assembles frames on the measured timeline, adds captions and the
   book cover, and applies -16 LUFS audio normalization with a -1.5 dB true-peak
   target. These are encoding targets, not a guarantee of every playback device's
   perceived loudness.

The five action labels (`welcome`, `explain`, `propose`, `consider`, `agree`)
drive a small gesture vocabulary: timed hand accents, a thinking tilt, and an
agreement nod, with restrained listener reactions and eyes aimed toward the
conversation. It is still procedural animation, not motion capture. The entrance,
finger articulation and Rhubarb lip-sync remain simplified; no claim is made
that this is final character acting or phoneme-accurate German articulation.

## Changing the episode

Edit `episode.json`, then run audio → scene → stills → frames → mux.
Use the supported speaker IDs `examiner`, `candidate_a`, `candidate_b`;
`observer` is the second examiner and remains silent. Supported cameras:
`wide`, `examiner`, `candidates`, `candidate_a`, `candidate_b`.

Keep one short speaking turn per entry. Do not change a speaker's voice reference
mid-episode. Leave budget/compromise questions for both candidates to answer;
do not replace interaction with two independent monologues.

The entrance and sitting sequence currently expects the first turn to be a
short examiner welcome, followed by the task introduction. This is a pilot
template, not an arbitrary screenplay engine. For longer scenarios, extend the
template deliberately rather than changing turn order blindly.

## Checks and review

```bash
python3 -m unittest tests.test_audio tests.test_render -v
.tools/blender/blender -b --disable-autoexec builds/v2/studio.blend --python-exit-code 1 \
  --python checks/test_scene.py -- builds/v2
```

### V3: short character-acting study

`builds/v3_exchange/` is a separate **10-second** proposal/agreement exchange,
using turns 05–06 from the completed V2 scene. It is an acting review, not a new
complete promotional film: no entrance, task presentation or book end card.
V1 and V2 outputs are not overwritten. The original Qwen audio is cropped at
exact PCM sample boundaries; speech, internal pauses and playback speed are
unchanged. Source SHA-256 fingerprints are recorded in `source_excerpt.json`.

The study adds a downward-curved ponytail pose, softer eyelids, asymmetric
question/acknowledgment expressions, listener nods and a brief task-sheet glance.
The loader now preserves the native rig drivers when clearing source animation;
V3 also restores the drivers absent from the saved V2 rigs, so the expression and
blink controls reach the actual deformation actions. The pinned Rain asset has
one dangling spine-easing driver pointing to nonexistent `STR-Spine4`; the
adapter explicitly omits only that obsolete driver, retains the authored fixed
easing value, logs the repair, and records it in `scene_checks.json`.
Mouth animation uses native upper/lower lips and forward rounding as well as
the jaw, with short transitions between Rhubarb cues. These remain phonetic
recognizer cues, not verified German phoneme/word alignment or hair simulation.
The portrait cameras are closer, listener cutaways are explicitly scheduled,
and the caption layout omits the large title and promotional end card.
Speaker labels say "Es spricht" so listener cutaways are not mistaken for the
on-screen character's speech.
All **24 frames per second are rendered distinctly**, rather than on twos.

```bash
python3 polish_exchange.py prepare
.tools/blender/blender -b --disable-autoexec -t 4 --python-exit-code 1 \
  builds/v2/studio.blend --python polish_exchange.py -- scene
.tools/blender/blender -b --disable-autoexec -t 4 --python-exit-code 1 \
  builds/v3_exchange/studio.blend --python polish_exchange.py -- check
python3 render.py frames --build builds/v3_exchange \
  --episode builds/v3_exchange/episode.json --jobs 4
python3 render.py mux --build builds/v3_exchange \
  --episode builds/v3_exchange/episode.json
python3 -m unittest tests.test_audio tests.test_render tests.test_exchange -v
.tools/blender/blender -b --disable-autoexec -t 2 --python-exit-code 1 \
  --python checks/test_native_loader.py
```

The exports are `builds/v3_exchange/pilot.mp4` (compact German captions) and
`pilot_clean.mp4` (without teaching overlays). Both retain the character credits.
`before_after.jpg` compares the same audio moment in V2 and V3;
`contact_sheet.jpg` shows the final shot sequence.
Keep `episode.json`, `timeline.json`, `source_excerpt.json`, `scene_manifest.json`,
`scene_checks.json`, the audio and editable `.blend` with the review deliverables.
`source_v3/` archives the exact producer-script versions recorded in the saved
scene manifest, independently of subsequent source fixes.
`export_manifest.json` records the final caption/credit and MP4 hashes, with
the corresponding mux script archived as `source_v3/render_export.py`.
When using a custom episode, pass its path explicitly with `render.py --episode`;
the original full-pilot episode remains the renderer's default.

Before publishing, listen to all generated German, check pronunciation and
turn-taking, inspect every camera cut and the entrance/sitting transition, and
review captions on a phone. Confirm the linked book/sample is actually in the
profile before using the CTA. Follow the destination platform's synthetic-media
labeling requirements. Do not imply official DTZ endorsement or a guaranteed
score.

## Sources and assets

- Exam structure reference: [g.a.s.t. DTZ FAQ](https://www.gast.de/de/forschung-entwicklung/entwicklung/auftraege/deutsch-test-fuer-zuwanderer-dtz/faq).
  No official exam questions, task cards or dialogue were copied.
- [Blender 4.5 releases and checksums](https://download.blender.org/release/Blender4.5/).
- [Rhubarb Lip Sync](https://github.com/DanielSWolf/rhubarb-lip-sync), including its
  distributed licenses in `.tools/rhubarb/`.
- Existing local TTS/timing reference:
  `bildbeschreibung/bildbeschreibung_video/tts.py`. This pilot uses Rhubarb,
  not that project's WhisperX word-highlighting pipeline.
- Room and furniture: generated by `build_scene.py`.
- Snow and Rain rigs: Blender Foundation / Blender Studio, **CC BY 4.0**.
  Clothing/hair recolored, scaled, duplicated, posed and animated for this film.
  See `assets/studio/CREDITS.txt` for exact source URLs, archive hashes and
  attribution. This replaces v1's original primitive characters. No stock
  footage, music or third-party motion libraries are used.
- `assets/book-cover.jpg`: copied from the user's
  `speaking_dtz_gpt_v1/speaking_chatgpt_v1.jpg`, retaining the actual cover.
- Voice references: existing user-provided/generated local voice assets.
  Verify rights to any replacement voices or commercial assets before use.
