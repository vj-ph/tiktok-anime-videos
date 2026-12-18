#!/usr/bin/env node
/**
 * Generate < 3 min (<= 177s) Instagram Reels & TikTok split clips, per-part 9:16 editorial
 * covers (1080x1920, 1:1/4:5/rail safe), tailored instagram.txt & tiktok.txt posts,
 * reels_contact_sheet.jpg, and reels_manifest.json for all 5 December 2026 listening videos.
 *
 * Output structure:
 *   posts/listening_2026_12_ep02/<exam_folder>/reels/
 *     ├── reels_manifest.json
 *     ├── reels_contact_sheet.jpg
 *     └── <01_slug>/
 *         ├── <01_slug>.mp4           (720x1280, strictly < 180s including book CTA)
 *         ├── cover.jpg               (1080x1920 IG Reels & TikTok cover)
 *         ├── instagram.txt
 *         └── tiktok.txt
 */

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { mkdir, writeFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const execFileAsync = promisify(execFile);
const STUDIO = path.resolve(path.dirname(new URL(import.meta.url).pathname));
const REPO = path.resolve(STUDIO, '..');
const BUNDLE = path.join(REPO, 'posts', 'listening_2026_12_ep02');
const require = createRequire(path.join(REPO, 'stories_3d', 'package.json'));
const puppeteer = require('puppeteer-core');

function resolveChrome() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  const cache = path.join(os.homedir(), '.cache', 'hyperframes', 'chrome', 'chrome-headless-shell');
  if (fs.existsSync(cache)) {
    for (const ver of fs.readdirSync(cache).sort().reverse()) {
      const cand = path.join(cache, ver, 'chrome-headless-shell-linux64', 'chrome-headless-shell');
      if (fs.existsSync(cand)) return cand;
    }
  }
  for (const cand of ['/usr/bin/google-chrome-stable', '/usr/bin/chromium']) {
    if (fs.existsSync(cand)) return cand;
  }
  throw new Error('Headless Chrome not found');
}

function fileDataUri(filePath) {
  const buf = fs.readFileSync(filePath);
  const ext = path.extname(filePath).toLowerCase().replace('.', '');
  const mime = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : 'image/png';
  return `data:${mime};base64,${buf.toString('base64')}`;
}

function fmtMMSS(sec) {
  const s = Math.max(0, Math.round(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

const FLAG_SVG = {
  AT: `<svg viewBox="0 0 36 24" width="38" height="25" style="border-radius:4px;border:1.5px solid rgba(0,0,0,0.18);display:block;"><rect width="36" height="8" y="0" fill="#C8102E"/><rect width="36" height="8" y="8" fill="#FFFFFF"/><rect width="36" height="8" y="16" fill="#C8102E"/></svg>`,
  CH: `<svg viewBox="0 0 28 28" width="30" height="30" style="border-radius:4px;display:block;"><rect width="28" height="28" rx="3" fill="#D52B1E"/><rect x="11.2" y="5.5" width="5.6" height="17" fill="#FFFFFF"/><rect x="5.5" y="11.2" width="17" height="5.6" fill="#FFFFFF"/></svg>`,
  CA: `<svg viewBox="0 0 36 24" width="38" height="25" style="border-radius:4px;border:1.5px solid rgba(0,0,0,0.18);display:block;"><rect width="9" height="24" x="0" fill="#C8102E"/><rect width="18" height="24" x="9" fill="#FFFFFF"/><rect width="9" height="24" x="27" fill="#C8102E"/><path d="M18 4.6l1.3 3.4 2.2-.8-.7 2.8 2.6-.5-.7 1.9 1.6.9-1.2 1.3.5 1.7-4.5-.5.3 3.8h-2.8l.3-3.8-4.5.5.5-1.7-1.2-1.3 1.6-.9-.7-1.9 2.6.5-.7-2.8 2.2.8z" fill="#C8102E"/></svg>`,
};

const WAVEFORM_SVG = (color) => `<svg viewBox="0 0 164 26" width="164" height="26" fill="${color}" opacity="0.9">
  ${[8,14,22,12,24,18,10,22,26,16,12,20,24,14,10,18,22,14,10,16,12].map((h, i) =>
    `<rect x="${i * 7.8}" y="${(26 - h) / 2}" width="4.4" height="${h}" rx="2.2"/>`
  ).join('')}
</svg>`;

function evById(data, id) {
  const e = data.events.find(x => x.id === id);
  assert.ok(e, `Event "${id}" not found`);
  return e;
}

const EXAMS = [
  {
    exam: 'oeif_a2',
    postDir: 'oeif_a2_listening_2026_12_ep02',
    brand: 'Deutsch Kompass',
    logo: path.join(STUDIO, 'assets/logo.png'),
    flag: 'AT',
    bookCover: path.join(STUDIO, 'assets/dec/cover_oeif_a2.jpg'),
    amazonUrl: 'https://amzn.eu/d/0afqgrGT',
    editionTag: 'DEZ. 2026',
    headline1: 'ÖIF A2',
    headline2: 'HÖREN',
    lang: 'de',
    hashtags: ['#ÖIFA2', '#Hörverstehen', '#DeutschA2', '#Österreich', '#DeutschKompass'],
    palette: {
      bg: '#F4EDE1', slatDark: '#263842', slatWood: '#C69767',
      ink: '#162825', muted: '#485D57', accent: '#1F6F54',
      badgeBg: '#1C2F2B', badgeFg: '#FAF6EE', border: '#D7CBB8',
    },
    buildClips: (d) => {
      const cta = [evById(d, 'cta').start, evById(d, 'cta').end];
      return [
        {
          slug: '01_teil1_mobilbox_1_7',
          kicker: 'TEIL 1 · AUFGABEN 1–7',
          subline: 'Mobilbox-Nachricht',
          hook: 'Verstehst du diese ÖIF A2 Mobilbox-Nachricht? Löse Aufgaben 1–7 mit direkter Lösung!',
          detail: 'ÖIF A2 Hören Teil 1 (Aufgaben 1–7): Mobilbox-Nachricht zweimal hören mit offiziellen Pausen und direkter Auflösung.',
          segments: [[evById(d, 'instruction_1').start, evById(d, 'p1_voicemail_reveal').end], cta],
        },
        {
          slug: '02_teil2_mobilbox_8',
          kicker: 'TEIL 2 · AUFGABE 8',
          subline: 'Mobilbox · Teil 2 (1/2)',
          hook: 'ÖIF A2 Hören Teil 2: Schaffst du Aufgabe 8 beim ersten Hören?',
          detail: 'ÖIF A2 Hören Teil 2 (Aufgabe 8): Mobilbox-Nachricht mit 30s Einlesezeit, zweimaligem Abspielen und sofortiger Lösung.',
          segments: [[evById(d, 'instruction_2').start, evById(d, 'p2_t8_reveal').end], cta],
        },
        {
          slug: '03_teil2_mobilbox_9',
          kicker: 'TEIL 2 · AUFGABE 9',
          subline: 'Mobilbox · Teil 2 (2/2)',
          hook: 'ÖIF A2 Hören Teil 2: Teste dich jetzt an Aufgabe 9 mit Lösung!',
          detail: 'ÖIF A2 Hören Teil 2 (Aufgabe 9): Zweite Mobilbox-Nachricht mit klaren Pausen und direkter Auflösung.',
          segments: [[evById(d, 'p2_t9_cue').start, evById(d, 'p2_t9_reveal').end], cta],
        },
        {
          slug: '04_teil3_meldungen_10_12',
          kicker: 'TEIL 3 · AUFGABEN 10–12',
          subline: 'Meldungen & Ansagen',
          hook: 'ÖIF A2 Hören Teil 3: Drei Durchsagen, nur einmal hören — wie viele schaffst du?',
          detail: 'ÖIF A2 Hören Teil 3 (Aufgaben 10–12): Drei kurze Meldungen und Ansagen aus Österreich mit direkter Lösungsanzeige.',
          segments: [[evById(d, 'instruction_3').start, evById(d, 'p3_t12_reveal').end], cta],
        },
        {
          slug: '05_teil4_gespraeche_13_15',
          kicker: 'TEIL 4 · AUFGABEN 13–15',
          subline: 'Alltagsgespräche',
          hook: 'ÖIF A2 Hören Teil 4: Verstehst du diese 3 Alltagsgespräche aus Österreich?',
          detail: 'ÖIF A2 Hören Teil 4 (Aufgaben 13–15): Drei kurze Dialoge mit offizieller Antwortpause und sofortiger Lösung.',
          segments: [[evById(d, 'instruction_4').start, evById(d, 'p4_t15_reveal').end], cta],
        },
      ];
    },
  },
  {
    exam: 'oeif_b1',
    postDir: 'oeif_b1_listening_2026_12_ep02',
    brand: 'Deutsch Kompass',
    logo: path.join(STUDIO, 'assets/logo.png'),
    flag: 'AT',
    bookCover: path.join(STUDIO, 'assets/speaking_dec/cover_oeif_b1_complete.jpg'),
    amazonUrl: 'https://amzn.eu/d/04TAwoKL',
    editionTag: 'DEZ. 2026',
    headline1: 'ÖIF B1',
    headline2: 'HÖREN',
    lang: 'de',
    hashtags: ['#ÖIFB1', '#Hörverstehen', '#DeutschB1', '#Integrationsprüfung', '#DeutschKompass'],
    palette: {
      bg: '#F5EEE3', slatDark: '#2B3A48', slatWood: '#C49566',
      ink: '#1B232B', muted: '#4E5863', accent: '#B91C2E',
      badgeBg: '#1E2A36', badgeFg: '#FAF6EE', border: '#D9CEBC',
    },
    buildClips: (d) => {
      const cta = [evById(d, 'cta').start, evById(d, 'cta').end];
      return [
        {
          slug: '01_teil1_beispiel_aufgabe_1',
          kicker: 'TEIL 1 · BEISPIEL & AUFGABE 1',
          subline: 'Kurze Ansagen (1/2)',
          hook: 'ÖIF B1 Hören Teil 1: Starte jetzt mit dem Beispiel und Aufgabe 1!',
          detail: 'ÖIF B1 Hören Teil 1 (1/2): Anleitung, Beispiel und Aufgabe 1 (kurze Ansagen) mit Live-Countdown und direkter Lösung.',
          segments: [[evById(d, 'instruction_1').start, evById(d, 'p1_task_1_reveal').end], cta],
        },
        {
          slug: '02_teil1_aufgaben_2_4',
          kicker: 'TEIL 1 · AUFGABEN 2–4',
          subline: 'Kurze Ansagen (2/2)',
          hook: 'ÖIF B1 Hören Teil 1: Schaffst du alle 3 kurzen Ansagen (Aufgaben 2–4)?',
          detail: 'ÖIF B1 Hören Teil 1 (2/2): Aufgaben 2, 3 und 4 mit realistischen Pausen und sofortiger Auflösung nach jeder Aufgabe.',
          segments: [[evById(d, 'back_before_p1_task_2').start, evById(d, 'p1_task_4_reveal').end], cta],
        },
        {
          slug: '03_teil2_radio_5_6',
          kicker: 'TEIL 2 · AUFGABEN 5–6',
          subline: 'Radiomeldungen (1/2)',
          hook: 'ÖIF B1 Hören Teil 2: Zwei Radiomeldungen aus Österreich — teste dich an 5 & 6!',
          detail: 'ÖIF B1 Hören Teil 2 (1/2): Anleitung und Radiomeldungen (Aufgaben 5–6) mit klaren Einlese- und Antwortpausen.',
          segments: [[evById(d, 'instruction_2').start, evById(d, 'p2_task_6_reveal').end], cta],
        },
        {
          slug: '04_teil2_radio_7_9',
          kicker: 'TEIL 2 · AUFGABEN 7–9',
          subline: 'Radiomeldungen (2/2)',
          hook: 'ÖIF B1 Hören Teil 2: Wie viele Punkte holst du bei Aufgaben 7–9?',
          detail: 'ÖIF B1 Hören Teil 2 (2/2): Drei Radiomeldungen (Aufgaben 7, 8 und 9) mit Live-Countdown und sofortiger Lösung.',
          segments: [[evById(d, 'back_before_p2_task_7').start, evById(d, 'p2_task_9_reveal').end], cta],
        },
        {
          slug: '05_teil3_beispiel_10_11',
          kicker: 'TEIL 3 · BEISPIEL & 10–11',
          subline: 'Alltagsgespräche (1/3)',
          hook: 'ÖIF B1 Hören Teil 3: Verstehst du dieses Alltagsgespräch? (Beispiel + 10–11)',
          detail: 'ÖIF B1 Hören Teil 3 (1/3): Anleitung, Beispiel und Aufgaben 10–11 mit direkter Lösung nach dem Gespräch.',
          segments: [[evById(d, 'instruction_3').start, evById(d, 'p3_task_10_11_reveal').end], cta],
        },
        {
          slug: '06_teil3_aufgaben_12_15',
          kicker: 'TEIL 3 · AUFGABEN 12–15',
          subline: 'Alltagsgespräche (2/3)',
          hook: 'ÖIF B1 Hören Teil 3: Zwei echte Alltagsdialoge — löse Aufgaben 12–15!',
          detail: 'ÖIF B1 Hören Teil 3 (2/3): Aufgaben 12–13 und 14–15 mit natürlichen Pausen und direkter Lösungsanzeige.',
          segments: [[evById(d, 'back_before_p3_task_12_13').start, evById(d, 'p3_task_14_15_reveal').end], cta],
        },
        {
          slug: '07_teil3_aufgaben_16_17',
          kicker: 'TEIL 3 · AUFGABEN 16–17',
          subline: 'Alltagsgespräche (3/3)',
          hook: '1-Minuten ÖIF B1 Hör-Check: Schaffst du Aufgaben 16 & 17?',
          detail: 'ÖIF B1 Hören Teil 3 (3/3): Schneller Praxis-Check für Aufgaben 16–17 mit Countdown und sofortiger Lösung.',
          segments: [[evById(d, 'back_before_p3_task_16_17').start, evById(d, 'p3_task_16_17_reveal').end], cta],
        },
        {
          slug: '08_teil4_anleitung_beispiel',
          kicker: 'TEIL 4 · ANLEITUNG & BEISPIEL',
          subline: 'Meinungen zuordnen (1/2)',
          hook: 'ÖIF B1 Hören Teil 4: Lies die 6 Aussagen und löse das Beispiel!',
          detail: 'ÖIF B1 Hören Teil 4 (1/2): Anleitung, 60s Einlesezeit für alle Aussagen und das gelöste Beispiel als Einstieg.',
          segments: [[evById(d, 'instruction_4').start, evById(d, 'p4_example_reveal').end], cta],
        },
        {
          slug: '09_teil4_aufgaben_18_20',
          kicker: 'TEIL 4 · AUFGABEN 18–20',
          subline: 'Meinungen zuordnen (2/2)',
          hook: 'ÖIF B1 Hören Teil 4: Welche Meinung passt zu wem? Löse Aufgaben 18–20!',
          detail: 'ÖIF B1 Hören Teil 4 (2/2): Drei Sprecher (Aufgaben 18, 19 und 20) mit Antwortpause und direkter Auflösung.',
          segments: [[evById(d, 'back_before_p4_task_18').start, evById(d, 'p4_task_20_reveal').end], cta],
        },
      ];
    },
  },
  {
    exam: 'oeif_b2',
    postDir: 'oeif_b2_listening_2026_12_ep02',
    brand: 'Deutsch Kompass',
    logo: path.join(STUDIO, 'assets/logo.png'),
    flag: 'AT',
    bookCover: path.join(STUDIO, 'assets/dec/cover_oeif_b2.jpg'),
    amazonUrl: 'https://amzn.eu/d/07GfdR1Q',
    editionTag: 'DEZ. 2026',
    headline1: 'ÖIF B2',
    headline2: 'HÖREN',
    lang: 'de',
    hashtags: ['#ÖIFB2', '#Hörverstehen', '#DeutschB2', '#B2Prüfung', '#DeutschKompass'],
    palette: {
      bg: '#F2EFEA', slatDark: '#1E2F46', slatWood: '#C29466',
      ink: '#132033', muted: '#4A596E', accent: '#1D4ED8',
      badgeBg: '#132033', badgeFg: '#F8FAFC', border: '#D0D6DE',
    },
    buildClips: (d) => {
      const cta = [evById(d, 'cta').start, evById(d, 'cta').end];
      return [
        {
          slug: '01_teil1_nachrichten_41_45',
          kicker: 'TEIL 1 · AUFGABEN 41–45',
          subline: 'Nachrichtensendung',
          hook: 'ÖIF B2 Hören Teil 1: Verstehst du alle 6 Kurznachrichten? (Aufgaben 41–45)',
          detail: 'ÖIF B2 Hören Teil 1 (Aufgaben 41–45): Komplette Nachrichtensendung mit 15s Einlesezeit, Antwortpause und Richtig/Falsch-Lösungen.',
          // Trim 30s silent reading pause down to 15s so the full Teil 1 + CTA stays strictly under 3 min (175s)
          segments: [
            [evById(d, 'instruction_1').start, evById(d, 'instruction_1').end],
            [evById(d, 'part_1_read').start + 15.0, evById(d, 'p1_news_reveal').end],
            cta,
          ],
        },
        {
          slug: '02_teil2_interview_46_50',
          kicker: 'TEIL 2 · AUFGABEN 46–50',
          subline: 'Rundfunkinterview (1/2)',
          hook: 'ÖIF B2 Hören Teil 2 (1/2): Teste dein Hörverstehen im Radiointerview (46–50)!',
          detail: 'ÖIF B2 Hören Teil 2 (Aufgaben 46–50): Erster Teil des Rundfunkinterviews über regionale Arbeitsräume mit direkten Lösungen.',
          segments: [
            [evById(d, 'instruction_2').start, evById(d, 'part_2_read_p1').start + 7.0],
            [evById(d, 'part_2_start').start, evById(d, 'interview_a50').end],
            [evById(d, 'p2_interview_reveal_p1').start, evById(d, 'p2_interview_reveal_p2').end],
            cta,
          ],
        },
        {
          slug: '03_teil2_interview_51_55',
          kicker: 'TEIL 2 · AUFGABEN 51–55',
          subline: 'Rundfunkinterview (2/2)',
          hook: 'ÖIF B2 Hören Teil 2 (2/2): Zweite Hälfte des Radiointerviews (Aufgaben 51–55)!',
          detail: 'ÖIF B2 Hören Teil 2 (Aufgaben 51–55): Einlesezeit für Seite 2, zweite Interviewhälfte, Antwortpause und sofortige Lösung.',
          segments: [
            [evById(d, 'part_2_read_p2').start, evById(d, 'part_2_read_p2').end],
            [evById(d, 'interview_q51').start, evById(d, 'interview_outro').end],
            [evById(d, 'p2_interview_answer').end - 10.0, evById(d, 'p2_interview_answer').end],
            [evById(d, 'p2_interview_reveal_page2_p1').start, evById(d, 'p2_interview_reveal_page2_p2').end],
            cta,
          ],
        },
        {
          slug: '04_teil3_kurztexte_56_57',
          kicker: 'TEIL 3 · AUFGABEN 56–57',
          subline: 'Kurze Texte (1/2)',
          hook: 'ÖIF B2 Hören Teil 3: Richtig oder falsch? Teste Aufgaben 56 & 57!',
          detail: 'ÖIF B2 Hören Teil 3 (1/2): Anleitung und zwei kurze Alltagstexte (Aufgaben 56–57) mit 15s Antwortpause und Lösung.',
          segments: [[evById(d, 'instruction_3').start, evById(d, 'p3_t57_reveal').end], cta],
        },
        {
          slug: '05_teil3_kurztexte_58_60',
          kicker: 'TEIL 3 · AUFGABEN 58–60',
          subline: 'Kurze Texte (2/2)',
          hook: 'ÖIF B2 Hören Teil 3: Die letzten 3 Kurztexte — schaffst du 3/3? (58–60)',
          detail: 'ÖIF B2 Hören Teil 3 (2/2): Aufgaben 58, 59 und 60 mit realistischer Antwortpause und direkter Auflösung.',
          segments: [[evById(d, 'p3_t58_cue').start, evById(d, 'p3_t60_reveal').end], cta],
        },
      ];
    },
  },
  {
    exam: 'fide',
    postDir: 'fide_a2_b1_listening_2026_12_ep02',
    brand: 'Deutsch Kompass',
    logo: path.join(STUDIO, 'assets/logo.png'),
    flag: 'CH',
    bookCover: path.join(STUDIO, 'assets/dec/cover_fide.png'),
    amazonUrl: 'https://amzn.eu/d/0cFUP7BV',
    editionTag: 'DEZEMBER 2026',
    headline1: 'fide A2-B1',
    headline2: 'HÖREN',
    lang: 'de',
    hashtags: ['#fideTest', '#DeutschSchweiz', '#fideA2B1', '#Hörverstehen', '#DeutschKompass'],
    palette: {
      bg: '#F6F0E6', slatDark: '#26343F', slatWood: '#C59668',
      ink: '#181C20', muted: '#505860', accent: '#D52B1E',
      badgeBg: '#1C2228', badgeFg: '#FFFFFF', border: '#DCD2C3',
    },
    buildClips: (d) => {
      const cta = [evById(d, 'cta').start, evById(d, 'cta').end];
      return [
        {
          slug: '01_a2_wohnungsbesichtigung_7_9',
          kicker: 'fide A2 · AUFGABEN 7–9',
          subline: 'Wohnungsbesichtigung',
          hook: 'fide Test Schweiz (A2): Drei Bildaufgaben zur Wohnungsbesichtigung — schaffst du 3/3?',
          detail: 'fide A2 Hören (Aufgaben 7–9): Situation Wohnungsbesichtigung auf Schweizer Standarddeutsch mit klaren Pausen und Lösungen.',
          segments: [[evById(d, 'context_a2_besichtigung').start, evById(d, 'solution_padding_9').end], cta],
        },
        {
          slug: '02_a2_hauswart_10_12',
          kicker: 'fide A2 · AUFGABEN 10–12',
          subline: 'Hauswart & Reparatur',
          hook: 'fide Test Schweiz (A2): Verstehst du den Hauswart? Löse Aufgaben 10–12!',
          detail: 'fide A2 Hören (Aufgaben 10–12): Situation Hauswart & Reparatur mit Schweizer Stimme, Bildauswahl und direkter Lösung.',
          segments: [[evById(d, 'context_a2_hauswart').start, evById(d, 'solution_padding_12').end], cta],
        },
        {
          slug: '03_b1_arbeit_13_14',
          kicker: 'fide B1 · AUFGABEN 13–14',
          subline: 'Arbeit & Familie (1/2)',
          hook: 'fide Test Schweiz (B1): Höre genau zu und antworte auf Aufgaben 13 & 14!',
          detail: 'fide B1 Hören (Aufgaben 13–14): Situation Arbeit & Familie mit 20s Antwortzeit und mündlicher Musterlösung.',
          segments: [[evById(d, 'context_b1_arbeit').start, evById(d, 'solution_padding_14').end], cta],
        },
        {
          slug: '04_b1_arbeit_15',
          kicker: 'fide B1 · AUFGABE 15',
          subline: 'Arbeit & Familie (2/2)',
          hook: '1-Minuten fide B1 Check: Wie antwortest du auf Aufgabe 15?',
          detail: 'fide B1 Hören (Aufgabe 15): Situation Arbeit & Familie mit realistischer 20s Antwortpause und direkter Lösung.',
          segments: [
            [evById(d, 'context_b1_arbeit').start, evById(d, 'context_b1_arbeit').end],
            [evById(d, 'question_15').start, evById(d, 'solution_padding_15').end],
            cta,
          ],
        },
        {
          slug: '05_b1_schule_16_17',
          kicker: 'fide B1 · AUFGABEN 16–17',
          subline: 'Elterngespräch Schule (1/2)',
          hook: 'fide Test Schweiz (B1): Elterngespräch in der Schule — löse Aufgaben 16 & 17!',
          detail: 'fide B1 Hören (Aufgaben 16–17): Situation Elterngespräch Schule mit Schweizer Stimmen und direkter Musterlösung.',
          segments: [[evById(d, 'context_b1_schule').start, evById(d, 'solution_padding_17').end], cta],
        },
        {
          slug: '06_b1_schule_18',
          kicker: 'fide B1 · AUFGABE 18',
          subline: 'Elterngespräch Schule (2/2)',
          hook: 'fide B1 Schnell-Check: Schaffst du die letzte Frage im Elterngespräch (Aufgabe 18)?',
          detail: 'fide B1 Hören (Aufgabe 18): Elterngespräch Schule mit 20s Antwortzeit, Signalton und sofortiger Auflösung.',
          segments: [
            [evById(d, 'context_b1_schule').start, evById(d, 'context_b1_schule').end],
            [evById(d, 'question_18').start, evById(d, 'solution_padding_18').end],
            cta,
          ],
        },
      ];
    },
  },
  {
    exam: 'tef',
    postDir: 'tef_canada_listening_2026_12_ep02',
    brand: 'French Compass',
    logo: path.join(STUDIO, 'assets/dec/logo_fr.png'),
    flag: 'CA',
    bookCover: path.join(STUDIO, 'assets/dec/cover_tef.png'),
    amazonUrl: 'https://a.co/d/013rkncS',
    editionTag: 'DÉCEMBRE 2026',
    headline1: 'TEF CANADA',
    headline2: 'COMPRÉHENSION ORALE',
    headline2Compact: true,
    lang: 'fr',
    hashtags: ['#TEFCanada', '#CompréhensionOrale', '#NCLC7', '#FrançaisQuébécois', '#FrenchCompass'],
    palette: {
      bg: '#F6F1EA', slatDark: '#2A333C', slatWood: '#C69767',
      ink: '#171C24', muted: '#4B5563', accent: '#C8102E',
      badgeBg: '#1D2733', badgeFg: '#FAF7F2', border: '#DDD3C5',
    },
    buildClips: (d) => {
      const cta = [evById(d, 'cta').start, evById(d, 'cta').end];
      return [
        {
          slug: '01_dialogues_illustrations_q1_q2',
          kicker: 'FORMAT 1 · QUESTIONS 1–2',
          subline: 'Dialogues illustrés',
          hook: 'TEF Canada Compréhension orale : 2 dialogues illustrés en 1 min 30 — tu fais 2/2 ?',
          detail: 'Format 1 du TEF Canada (Q1–Q2) : dialogues avec illustrations en français québécois, pauses d’examen et correction immédiate.',
          segments: [[evById(d, 'instruction_picture_dialogue').start, evById(d, 'rev_chime_m02_q04_picture_casier').end], cta],
        },
        {
          slug: '02_annonces_publiques_q3_q4',
          kicker: 'FORMAT 2 · QUESTIONS 3–4',
          subline: 'Annonces publiques',
          hook: 'TEF Canada : Comprends-tu ces 2 annonces publiques en français québécois ? (Q3–Q4)',
          detail: 'Format 2 du TEF Canada (Q3–Q4) : deux annonces publiques inédites avec temps de lecture, pause de réponse et correction.',
          segments: [[evById(d, 'instruction_public_announcement').start, evById(d, 'rev_chime_m02_q08_annonce_concert').end], cta],
        },
        {
          slug: '03_repondeurs_q5_q6',
          kicker: 'FORMAT 3 · QUESTIONS 5–6',
          subline: 'Messages sur répondeur',
          hook: 'TEF Canada NCLC 7 : Teste-toi sur 2 messages sur répondeur corrigés ! (Q5–Q6)',
          detail: 'Format 3 du TEF Canada (Q5–Q6) : deux messages vocaux en français québécois avec pauses officielles et correction sonore.',
          segments: [[evById(d, 'instruction_voicemail').start, evById(d, 'rev_chime_m02_q13_message_yoga').end], cta],
        },
        {
          slug: '04_micro_trottoirs_q7_q9',
          kicker: 'FORMAT 4 · QUESTIONS 7–9',
          subline: 'Micro-trottoirs',
          hook: 'TEF Canada : 3 micro-trottoirs en français québécois — vises-tu 3/3 ? (Q7–Q9)',
          detail: 'Format 4 du TEF Canada (Q7–Q9) : trois avis rapides de passants avec 15s de réflexion et correction immédiate.',
          segments: [[evById(d, 'instruction_street_interview').start, evById(d, 'rev_chime_m02_q18_voix_vitesse').end], cta],
        },
        {
          slug: '05_chronique_radio_q10',
          kicker: 'FORMAT 5 · QUESTION 10',
          subline: 'Chronique radio',
          hook: 'Défi 1 minute TEF Canada : Réussis cette chronique radio (Q10) !',
          detail: 'Format 5 du TEF Canada (Q10) : chronique radio en français québécois avec 15s de réponse et correction immédiate.',
          segments: [[evById(d, 'instruction_radio_chronicle').start, evById(d, 'rev_chime_m02_q22_chronique_amendes').end], cta],
        },
        {
          slug: '06_interview_radio_q11_q12',
          kicker: 'FORMAT 6 · QUESTIONS 11–12',
          subline: 'Interview radio',
          hook: 'TEF Canada B2/NCLC 7 : Maîtrises-tu l’interview radio ? (Q11–Q12)',
          detail: 'Format 6 du TEF Canada (Q11–Q12) : interview radio complète avec 20s de lecture, 30s de réponse et correction immédiate.',
          segments: [[evById(d, 'instruction_interview').start, evById(d, 'rev_chime_m02_q23_24_interview_marche').end], cta],
        },
        {
          slug: '07_reportage_radio_q13_q14',
          kicker: 'FORMAT 7 · QUESTIONS 13–14',
          subline: 'Reportage radio',
          hook: 'TEF Canada : Teste ta compréhension sur ce reportage radio québécois (Q13–Q14) !',
          detail: 'Format 7 du TEF Canada (Q13–Q14) : reportage radio inédit avec temps officiel et correction expliquée.',
          segments: [[evById(d, 'instruction_reportage').start, evById(d, 'rev_chime_m02_q29_30_reportage_dentaire').end], cta],
        },
        {
          slug: '08_documents_varies_q15_q16',
          kicker: 'FORMAT 8 · QUESTIONS 15–16',
          subline: 'Documents audio variés',
          hook: 'TEF Canada : 2 documents audio variés pour décrocher le NCLC 7+ (Q15–Q16) !',
          detail: 'Format 8 du TEF Canada (Q15–Q16) : deux documents audio variés en français québécois avec correction immédiate.',
          segments: [[evById(d, 'instruction_varied_document').start, evById(d, 'cta').end]],
        },
      ];
    },
  },
];

function renderReelCoverHtml(exam, clip, logoUri, coverUri, charUri) {
  const p = exam.palette;
  const gridStroke = 'rgba(30,25,18,0.045)';
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      width: 1080px; height: 1920px; overflow: hidden; position: relative;
      background: ${p.bg}; color: ${p.ink};
      font-family: "Ubuntu Sans", "Ubuntu", "Liberation Sans", "DejaVu Sans", sans-serif;
    }
    .grid-bg {
      position: absolute; inset: 0;
      background-image:
        linear-gradient(to right, ${gridStroke} 1px, transparent 1px),
        linear-gradient(to bottom, ${gridStroke} 1px, transparent 1px);
      background-size: 64px 64px;
    }
    .slats-right {
      position: absolute; top: 0; right: 0; bottom: 0; width: 220px;
      background: repeating-linear-gradient(
        to right,
        ${p.slatWood} 0px, ${p.slatWood} 22px,
        ${p.slatDark} 22px, ${p.slatDark} 36px
      );
      opacity: 0.80;
    }
    .top-bar-accent { position: absolute; top: 0; left: 0; right: 0; height: 20px; background: ${p.accent}; z-index: 4; }
    .bot-bar-accent { position: absolute; bottom: 0; left: 0; right: 0; height: 20px; background: ${p.accent}; z-index: 4; }
    .grain {
      position: absolute; inset: 0; opacity: 0.032; pointer-events: none; z-index: 20;
      background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
    }
    /* Strict 1:1 / zoomed_square / 4:5 / right-rail safe core [100..980, 495..1405] */
    .safe-core {
      position: absolute; left: 100px; top: 495px; width: 880px; height: 910px;
      border-radius: 34px; overflow: hidden; background: #FFFFFF;
      border: 3px solid ${p.border}; box-shadow: 0 24px 60px rgba(0,0,0,0.12);
      padding: 30px 36px 0;
      display: flex; flex-direction: column; align-items: center; justify-content: space-between;
      text-align: center; z-index: 6;
    }
    .meta-row { display: flex; align-items: center; justify-content: center; gap: 14px; }
    .brand-mini {
      display: inline-flex; align-items: center; gap: 10px;
      padding: 7px 16px 7px 10px; border-radius: 999px;
      background: ${p.bg}; border: 1.5px solid ${p.border};
    }
    .brand-mini img { width: 32px; height: 32px; border-radius: 50%; object-fit: cover; }
    .brand-mini span { font-size: 21px; font-weight: 800; color: ${p.ink}; }
    .ed-badge {
      padding: 8px 16px; border-radius: 9px;
      background: ${p.badgeBg}; color: ${p.badgeFg};
      font-size: 19px; font-weight: 900; letter-spacing: 0.07em;
    }
    .headline-wrap { display: flex; flex-direction: column; align-items: center; gap: 10px; margin-top: 8px; }
    .kicker-pill {
      padding: 7px 20px; border-radius: 999px;
      background: ${p.bg}; border: 2px solid ${p.accent};
      font-size: 22px; font-weight: 900; letter-spacing: 0.08em; color: ${p.accent};
    }
    .h1 { font-size: 82px; font-weight: 900; line-height: 0.96; letter-spacing: -0.03em; color: ${p.ink}; }
    .h2 {
      display: inline-block;
      padding: ${exam.headline2Compact ? '16px 28px 14px' : '18px 36px 14px'};
      border-radius: 16px; background: ${p.accent}; color: #FFFFFF;
      font-size: ${exam.headline2Compact ? '40px' : '56px'}; font-weight: 900; line-height: 1.16;
    }
    .subline { font-size: 30px; font-weight: 800; color: ${p.muted}; }
    .hero-stage {
      width: 100%; height: 396px; margin-top: 8px; position: relative;
      border-radius: 24px 24px 0 0; overflow: hidden;
      background: ${p.bg};
      border-top: 2px solid ${p.border}; border-left: 2px solid ${p.border}; border-right: 2px solid ${p.border};
      display: flex; align-items: center; justify-content: space-between;
      padding: 16px 24px 0 28px;
    }
    .hero-left {
      display: flex; flex-direction: column; align-items: center; gap: 10px; z-index: 4; width: 320px; padding-bottom: 14px;
    }
    .hero-left img.book {
      width: 202px; height: 286px; object-fit: contain; border-radius: 9px;
      transform: rotate(-2.5deg);
      filter: drop-shadow(0 14px 20px rgba(0,0,0,0.24));
    }
    .hero-char {
      position: absolute; right: 12px; bottom: -110px; height: 510px; width: auto; z-index: 3;
      filter: drop-shadow(0 12px 22px rgba(0,0,0,0.24));
    }
  </style></head><body>
    <div class="grid-bg"></div>
    <div class="slats-right"></div>
    <div class="top-bar-accent"></div>
    <div class="bot-bar-accent"></div>
    <div class="grain"></div>
    <div class="safe-core">
      <div class="meta-row">
        <div class="brand-mini"><img src="${logoUri}" alt=""><span>${exam.brand}</span></div>
        ${FLAG_SVG[exam.flag]}
        <div class="ed-badge">${exam.editionTag}</div>
      </div>
      <div class="headline-wrap">
        <div class="kicker-pill">${clip.kicker}</div>
        <div class="h1">${exam.headline1}</div>
        <div class="h2">${exam.headline2}</div>
        <div class="subline">${clip.subline}</div>
      </div>
      <div class="hero-stage">
        <div class="hero-left">
          <img class="book" src="${coverUri}" alt="" />
          ${WAVEFORM_SVG(p.accent)}
        </div>
        <img class="hero-char" src="${charUri}" alt="Prüferin" />
      </div>
    </div>
  </body></html>`;
}

function buildReelPosts(exam, clip, durStr) {
  const tags = exam.hashtags.join(' ');
  if (exam.lang === 'fr') {
    const ig = `${clip.hook}

${clip.detail} (${durStr})

📖 Livre complet TEF Canada sur Amazon (lien dans la bio) :
${exam.amazonUrl}

Enregistre ce Reel pour réviser avant l’examen et abonne-toi à ${exam.brand} pour les autres formats !

${tags}
`;
    const tt = `${clip.hook}

${clip.kicker} · ${clip.subline} (${durStr})
📖 Livre complet (lien en bio) : ${exam.amazonUrl}

Enregistre pour t’entraîner et abonne-toi à ${exam.brand} !

${tags}
`;
    return { ig, tt };
  }
  const ig = `${clip.hook}

${clip.detail} (${durStr})

📖 Übungsbuch auf Amazon (Link in der Bio):
${exam.amazonUrl}

Speichere dieses Reel zum Üben und folge ${exam.brand} für alle weiteren Teile!

${tags}
`;
  const tt = `${clip.hook}

${clip.kicker} · ${clip.subline} (${durStr})
📖 Übungsbuch auf Amazon (Link in der Bio): ${exam.amazonUrl}

Speichere zum Üben und folge ${exam.brand}!

${tags}
`;
  return { ig, tt };
}

async function cutClipWithFfmpeg(srcMp4, segments, outMp4) {
  // Fast input-side seeking per segment: zero full-file decoding or RAM buffering, frame-accurate concat
  const args = ['-y', '-loglevel', 'error'];
  const concatInputs = [];
  segments.forEach(([s, e], i) => {
    const start = Math.max(0, s).toFixed(3);
    const dur = Math.max(0.1, e - s).toFixed(3);
    args.push('-ss', start, '-t', dur, '-i', srcMp4);
    concatInputs.push(`[${i}:v][${i}:a]`);
  });

  if (segments.length === 1) {
    args.push(
      '-map', '0:v:0', '-map', '0:a:0',
      '-c:v', 'libx264', '-preset', 'fast', '-crf', '20', '-pix_fmt', 'yuv420p', '-threads', '2',
      '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart',
      outMp4,
    );
  } else {
    args.push(
      '-filter_complex', `${concatInputs.join('')}concat=n=${segments.length}:v=1:a=1[vout][aout]`,
      '-map', '[vout]', '-map', '[aout]',
      '-c:v', 'libx264', '-preset', 'fast', '-crf', '20', '-pix_fmt', 'yuv420p', '-threads', '2',
      '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart',
      outMp4,
    );
  }
  await execFileAsync('ffmpeg', args);
  const { stdout } = await execFileAsync('ffprobe', [
    '-v', 'error', '-show_entries', 'format=duration',
    '-of', 'default=noprint_wrappers=1:nokey=1', outMp4,
  ]);
  return parseFloat(stdout.trim());
}

async function runPool(items, concurrency, fn) {
  const results = new Array(items.length);
  let idx = 0;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (idx < items.length) {
      const i = idx++;
      results[i] = await fn(items[i], i);
    }
  });
  await Promise.all(workers);
  return results;
}

const chrome = resolveChrome();
const browser = await puppeteer.launch({
  executablePath: chrome,
  headless: true,
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--hide-scrollbars', '--force-color-profile=srgb'],
});

const charUri = fileDataUri(path.join(STUDIO, 'assets/prueferin_cutout.png'));

try {
  // 1. Validate planned durations up front and collect all ffmpeg jobs
  const allJobs = [];
  const examMeta = [];

  for (const exam of EXAMS) {
    const examDir = path.join(BUNDLE, exam.postDir);
    const reelsDir = path.join(examDir, 'reels');
    await mkdir(reelsDir, { recursive: true });
    const data = JSON.parse(fs.readFileSync(path.join(STUDIO, 'build', `dec_full_${exam.exam}`, 'data.json'), 'utf8'));
    const srcMp4 = path.join(examDir, `${exam.exam}_portrait.mp4`);
    assert.ok(fs.existsSync(srcMp4), `Missing portrait MP4: ${srcMp4}`);
    const clips = exam.buildClips(data);
    for (const clip of clips) {
      const estDur = clip.segments.reduce((acc, [s, e]) => acc + (e - s), 0);
      assert.ok(estDur < 178.5, `Planned clip exceeds <3m cap (${estDur.toFixed(1)}s): ${exam.exam}/${clip.slug}`);
      allJobs.push({ exam, examDir, reelsDir, srcMp4, clip });
    }
    examMeta.push({ exam, reelsDir, clips });
  }

  console.log(`Validated ${allJobs.length} <3 min Reels/TikTok clips across 5 exams. Cutting MP4s in parallel (6 workers)...`);

  // 2. Cut all 33 MP4s in parallel with FFmpeg
  const cutResults = await runPool(allJobs, 4, async (job) => {
    const clipDir = path.join(job.reelsDir, job.clip.slug);
    await mkdir(clipDir, { recursive: true });
    const outMp4 = path.join(clipDir, `${job.clip.slug}.mp4`);
    const actualDur = await cutClipWithFfmpeg(job.srcMp4, job.clip.segments, outMp4);
    assert.ok(actualDur > 30 && actualDur < 179.5, `Actual duration out of bounds (${actualDur.toFixed(2)}s): ${outMp4}`);
    return { ...job, clipDir, outMp4, actualDur };
  });

  console.log(`Encoded all ${cutResults.length} MP4s cleanly (< 180s verified via ffprobe). Rendering covers & posts...`);

  // 3. Render 9:16 covers, instagram.txt, tiktok.txt, and per-exam contact sheet + manifest
  const page = await browser.newPage();
  const byExam = new Map();
  for (const r of cutResults) {
    if (!byExam.has(r.exam.exam)) byExam.set(r.exam.exam, []);
    byExam.get(r.exam.exam).push(r);
  }

  for (const { exam, reelsDir } of examMeta) {
    const rows = byExam.get(exam.exam);
    const logoUri = fileDataUri(exam.logo);
    const coverUri = fileDataUri(exam.bookCover);
    const manifestClips = [];

    await page.setViewport({ width: 1080, height: 1920, deviceScaleFactor: 1 });
    for (const r of rows) {
      const html = renderReelCoverHtml(exam, r.clip, logoUri, coverUri, charUri);
      await page.setContent(html, { waitUntil: 'load' });
      const coverPath = path.join(r.clipDir, 'cover.jpg');
      await page.screenshot({ path: coverPath, type: 'jpeg', quality: 92 });
      assert.ok(fs.statSync(coverPath).size < 2 * 1024 * 1024, `Cover >2MB: ${coverPath}`);

      const durStr = fmtMMSS(r.actualDur);
      const { ig, tt } = buildReelPosts(exam, r.clip, durStr);
      await writeFile(path.join(r.clipDir, 'instagram.txt'), ig, 'utf8');
      await writeFile(path.join(r.clipDir, 'tiktok.txt'), tt, 'utf8');

      manifestClips.push({
        slug: r.clip.slug,
        kicker: r.clip.kicker,
        subline: r.clip.subline,
        duration_seconds: Number(r.actualDur.toFixed(2)),
        duration_mmss: durStr,
        video: r.outMp4,
        video_bytes: fs.statSync(r.outMp4).size,
        cover: coverPath,
        instagram_post: path.join(r.clipDir, 'instagram.txt'),
        tiktok_post: path.join(r.clipDir, 'tiktok.txt'),
      });
    }

    // Contact sheet showing all per-part 9:16 covers for this exam
    const cols = Math.min(5, manifestClips.length);
    const sheetRows = Math.ceil(manifestClips.length / cols);
    const sheetW = cols * 300 + (cols + 1) * 20;
    const sheetH = sheetRows * 560 + (sheetRows + 1) * 24 + 54;
    await page.setViewport({ width: sheetW, height: sheetH, deviceScaleFactor: 1 });
    const sheetHtml = `<!doctype html><html><head><meta charset="utf-8"><style>
      * { box-sizing: border-box; margin: 0; padding: 0; }
      body { width: ${sheetW}px; height: ${sheetH}px; background: #14181E; color: #F1F5F9; font-family: "Liberation Sans", sans-serif; padding: 20px; }
      h1 { font-size: 20px; margin-bottom: 16px; color: #E2E8F0; }
      .grid { display: grid; grid-template-columns: repeat(${cols}, 300px); gap: 20px; }
      .item { display: flex; flex-direction: column; gap: 6px; }
      .item img { width: 300px; height: 533px; border-radius: 8px; border: 1.5px solid #334155; display: block; }
      .cap { font-size: 12px; font-weight: 700; color: #94A3B8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    </style></head><body>
      <h1>${exam.postDir} · ${manifestClips.length} Reels/TikTok Splits (&lt; 3 min)</h1>
      <div class="grid">
        ${manifestClips.map(c => `<div class="item"><img src="${fileDataUri(c.cover)}" alt=""><div class="cap">${c.slug} (${c.duration_mmss})</div></div>`).join('')}
      </div>
    </body></html>`;
    await page.setContent(sheetHtml, { waitUntil: 'load' });
    await page.screenshot({ path: path.join(reelsDir, 'reels_contact_sheet.jpg'), type: 'jpeg', quality: 88 });

    await writeFile(
      path.join(reelsDir, 'reels_manifest.json'),
      JSON.stringify({ exam: exam.exam, postDir: exam.postDir, count: manifestClips.length, clips: manifestClips }, null, 2) + '\n',
      'utf8'
    );
    console.log(`DONE ${exam.postDir}: ${manifestClips.length} clips -> ${manifestClips.map(c => `${c.slug}(${c.duration_mmss})`).join(', ')}`);
  }
  await page.close();
} finally {
  await browser.close();
}
