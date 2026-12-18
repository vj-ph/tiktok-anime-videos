---
name: youtube-seo-packaging
description: Optimize YouTube, Instagram Reels, and TikTok titles, A/B Test & Compare variants, 3-layer SEO descriptions (first-150-char search snippet, natural keyword body, measured chapters, 3–5 hashtags), tags, and first-30s/first-3s retention hooks for German (ÖIF, DTZ, fide) and French (TEF Canada, TCF IRN) exam-prep videos.
---

# YouTube & Short-Form Exam-Prep SEO Packaging Skill

Write honest, search-and-browse-ready packaging for **Deutsch Kompass** (ÖIF A2/B1/B2, DTZ B1, fide A2-B1) and **French Compass** (TEF Canada, TCF IRN) videos.

Adapted from MIT-licensed `sergebulaev/youtube-skills` (`yt-title-optimizer`, `yt-description-writer`, `yt-hook-scripter`, `algorithm-heuristics.md`), tailored specifically for bilingual German/French exam-preparation search intent.

## 1. Core Ranking Model

YouTube ranks **satisfied watch-time per impression**:
- **CTR (`P(click)`)** = Title + Thumbnail acting as a complementary pair.
- **Retention (`P(satisfied watch | click)`)** = First 30 seconds (long-form) or first 3 seconds (Shorts/Reels/TikTok) honoring the promise immediately without filler intros.

Never sacrifice honest exam scope for clickbait — fast click-aways heavily penalize reach.

## 2. Title Optimization Rules (`youtube.txt` Line 1 + `seo_pack.md` A/B Variants)

1. **Length & mobile cutoff:**
   - Hard cap `< 100` chars; **target 48–60 chars** so mobile feeds and YouTube sidebars never cut off the payoff.
   - Front-load the exact search query and click-deciding words **before** any colon (`:`).
2. **Search-first vs. Browse-first:**
   - Full listening/speaking exam simulations are primarily **Search-first** (`ÖIF B1 Hören Prüfungssimulation`, `fide A2-B1 Hören`, `TEF Canada Compréhension orale`). Lead with the exact learner query + concrete payoff (`20 Aufgaben mit Lösungen`, `16 questions corrigées`).
   - Always generate **3 A/B Test & Compare variants** in `seo_pack.md` spanning distinct angles:
     - **Variant A (Primary — Search-First):** Exact exam query + concrete item count & solutions (`≤ 60 chars`).
     - **Variant B (Outcome / Readiness — Browse + Search):** Direct learner test question (`Bestehst du ...?` / `Prêt pour le NCLC 7 ?`) + exam name.
     - **Variant C (Edition / Freshness — Search + Returning Viewers):** Highlights the new edition (`Dezember 2026` / `Décembre 2026`) + authentic accent/format (`Österreich`, `Schweizer Stimmen`, `Français québécois`).
3. **Title–Thumbnail Complementarity:**
   - The thumbnail shows `Exam + HÖREN/COMPRÉHENSION ORALE + Prüfungssimulation/Simulation d’examen` + book + Live2D host.
   - The title carries what the thumbnail leaves out: exact item count, `"mit Lösungen" / "corrigées"`, dialect/country, and learner payoff.
4. **Voice & Anti-AI Hygiene:**
   - Use a clean colon `:` instead of stacked middots (`·`) or em dashes (`—`).
   - No ALL CAPS shouting, 0–1 emoji max (0 is cleaner for exam-prep search), zero AI hype words (`Game-Changer`, `Ultimativ`, `Revolutionär`, `ultime`, `incontournable`).

## 3. Three-Layer YouTube Description (`youtube.txt`)

Keep `youtube.txt` **100% copy-paste ready** for YouTube Studio (Line 1 = Primary Title, blank line, then Description). Keep `seo_pack.md` alongside it for A/B titles, keyword map, and YouTube Studio tags.

| Layer | Budget | Requirements |
|---|---|---|
| **Layer 1 · Search Snippet** | **First 120–150 chars** | The *only* text visible before `"Show more"` and inside Google/YouTube search snippets. Must work as a complete standalone sentence containing the **primary keyword + concrete scope + immediate payoff**. Never open with `"Willkommen zurück"`. |
| **Layer 2 · Value & Book CTA** | **~150–850 chars** | 1–2 crisp paragraphs placing 2–3 secondary search keywords naturally (exam parts, regional accent/voices, pauses & direct correction). Place the **labeled Amazon book link right here** — never bury it below chapters. |
| **Layer 3 · Chapters & Furniture** | **Remainder (< 5,000 chars)** | Measured timestamps starting at `00:00` (≥ 3 chapters, query-friendly short labels), concise one-line subscribe CTA tied to a concrete reason, short AI-voice / non-official disclaimer + Mixkit SFX credit, and **3–5 targeted hashtags at the very end** (the first 3 render above the title; >5 dilutes signal). |

## 4. Instagram Reels & TikTok Packaging (`instagram.txt`, `tiktok.txt`)

- **Line 1 (Hook before truncation, ≤ 100 chars):** Immediate exam readiness question or concrete task promise — not a dry label.
- **Body (2–4 tight lines):** Exam scope, key practice benefit (pauses, real voices, instant solution), and `"Link in der Bio"` / `"Lien dans la bio"` + pinned Amazon URL.
- **Engagement CTA:** One clear action (`"Speichern zum Üben"` / `"Enregistre pour réviser"` + follow for next exam simulation).
- **Hashtags:** **4–5 focused niche tags** (never a 10+ tag spam cloud).

## 5. Retention Hooks (For Script & Video Generation)

- **Long-form (first 30s):** Cold-start promise + instant task orientation (`"15 Aufgaben, echte Pausen, direkte Lösung — Stift bereit?"`); never waste 20 seconds on channel housekeeping.
- **Shorts / Reels / TikTok (first 3s):** Put the audio question or visual challenge on screen at `t = 0.0s`.

## 6. Verification Checklist (Automated + Manual)

Before signing off any post package:
- [ ] Primary title `≤ 60` chars (hard cap `< 100`) and passes mobile truncation in `proof-sheet.jpg`'s YouTube Feed Test.
- [ ] First 150 chars of description contain primary keyword and read cleanly without mid-word awkwardness.
- [ ] Primary Amazon book link appears in Layer 2 (above chapters).
- [ ] Chapters start at `00:00`, have ≥ 3 entries, **every chapter is ≥ 10 seconds long** (YouTube disables auto-chapters if any chapter is `< 10s`, including short 3–5s intros or 8s outros), and match measured `data.json` event timestamps.
- [ ] Exactly 3–5 hashtags at the bottom of `youtube.txt` (top 3 = highest-intent queries).
- [ ] `seo_pack.md` generated with 3 A/B Test & Compare variants, keyword map, and YouTube Studio tags (`≤ 500` chars).

See `references/heuristics-and-templates.md` for language-specific keyword maps and copy skeletons.
