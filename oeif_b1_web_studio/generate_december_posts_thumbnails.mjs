#!/usr/bin/env node
/**
 * Generate refreshed editorial YouTube (1920x1080), Instagram Reels & TikTok (1080x1920)
 * thumbnails featuring our Live2D Prüferin/Animatrice + real book covers, proof sheets
 * (with 168x94 squint test, B&W luminance test, and IG/TikTok safe-zone crop guides),
 * and updated platform post descriptions with exact measured chapters from build/dec_full_<exam>/data.json.
 */

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const STUDIO = path.resolve(path.dirname(new URL(import.meta.url).pathname));
const REPO = path.resolve(STUDIO, '..');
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

function sha256(filePath) {
  return createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function fmtMMSS(sec) {
  const s = Math.max(0, Math.round(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * Build YouTube-valid chapter lines (first at 00:00, >=3 chapters, every chapter >=10s).
 * Drops trailing CTA chapters shorter than 11s (1s rounding margin) so YouTube always
 * auto-creates timeline sections.
 */
function buildYouTubeChapters(data, defs) {
  const raw = defs.map(([id, label]) => {
    const ev = data.events.find(e => e.id === id);
    return ev ? { sec: Math.round(ev.start), label } : null;
  }).filter(Boolean);
  if (raw.length) raw[0].sec = 0;

  const totalSec = Math.floor(data.duration);
  const kept = [];
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    if (kept.length > 0 && item.sec - kept[kept.length - 1].sec < 10) continue;
    if (i === raw.length - 1 && totalSec - item.sec < 11) continue;
    kept.push(item);
  }
  assert.ok(kept.length >= 3 && kept[0].sec === 0, 'YouTube requires >=3 chapters starting at 00:00');
  for (let i = 0; i < kept.length; i++) {
    const nextSec = i + 1 < kept.length ? kept[i + 1].sec : totalSec;
    assert.ok(nextSec - kept[i].sec >= 10, `YouTube chapter <10s: ${kept[i].label} (${nextSec - kept[i].sec}s)`);
  }
  return kept.map(c => `${fmtMMSS(c.sec)} ${c.label}`);
}

const FLAG_SVG = {
  AT: `<svg viewBox="0 0 36 24" width="40" height="27" style="border-radius:4px;border:1.5px solid rgba(0,0,0,0.18);display:block;"><rect width="36" height="8" y="0" fill="#C8102E"/><rect width="36" height="8" y="8" fill="#FFFFFF"/><rect width="36" height="8" y="16" fill="#C8102E"/></svg>`,
  CH: `<svg viewBox="0 0 28 28" width="32" height="32" style="border-radius:4px;display:block;"><rect width="28" height="28" rx="3" fill="#D52B1E"/><rect x="11.2" y="5.5" width="5.6" height="17" fill="#FFFFFF"/><rect x="5.5" y="11.2" width="17" height="5.6" fill="#FFFFFF"/></svg>`,
  CA: `<svg viewBox="0 0 36 24" width="40" height="27" style="border-radius:4px;border:1.5px solid rgba(0,0,0,0.18);display:block;"><rect width="9" height="24" x="0" fill="#C8102E"/><rect width="18" height="24" x="9" fill="#FFFFFF"/><rect width="9" height="24" x="27" fill="#C8102E"/><path d="M18 4.6l1.3 3.4 2.2-.8-.7 2.8 2.6-.5-.7 1.9 1.6.9-1.2 1.3.5 1.7-4.5-.5.3 3.8h-2.8l.3-3.8-4.5.5.5-1.7-1.2-1.3 1.6-.9-.7-1.9 2.6.5-.7-2.8 2.2.8z" fill="#C8102E"/></svg>`,
};

const HEADPHONES_SVG = `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/></svg>`;

const WAVEFORM_SVG = (color) => `<svg viewBox="0 0 164 26" width="164" height="26" fill="${color}" opacity="0.9">
  ${[8,14,22,12,24,18,10,22,26,16,12,20,24,14,10,18,22,14,10,16,12].map((h, i) =>
    `<rect x="${i * 7.8}" y="${(26 - h) / 2}" width="4.4" height="${h}" rx="2.2"/>`
  ).join('')}
</svg>`;

const SPECS = [
  {
    exam: 'oeif_a2',
    postDir: 'oeif_a2_listening_2026_12_ep02',
    brand: 'Deutsch Kompass',
    logo: path.join(STUDIO, 'assets/logo.png'),
    flag: 'AT',
    bookCover: path.join(STUDIO, 'assets/dec/cover_oeif_a2.jpg'),
    amazonUrl: 'https://amzn.eu/d/0afqgrGT',
    bookTitle: 'ÖIF A2 Hören – Übungsbuch mit Audio',
    editionTag: 'DEZ. 2026',
    kicker: '15 AUFGABEN · 4 TEILE',
    headline1: 'ÖIF A2',
    headline2: 'HÖREN',
    subline: 'Prüfungssimulation',
    chips: [],
    palette: {
      bg: '#F4EDE1', slatDark: '#263842', slatWood: '#C69767',
      ink: '#162825', muted: '#485D57', accent: '#1F6F54',
      badgeBg: '#1C2F2B', badgeFg: '#FAF6EE', border: '#D7CBB8',
    },
    chapters: (d) => buildYouTubeChapters(d, [
      ['title', 'Teil 1 · Mobilbox-Nachricht (Aufgaben 1–7)'],
      ['instruction_2', 'Teil 2 · Mobilbox-Nachrichten (Aufgaben 8–9)'],
      ['instruction_3', 'Teil 3 · Meldungen & Ansagen (Aufgaben 10–12)'],
      ['instruction_4', 'Teil 4 · Alltagsgespräche (Aufgaben 13–15)'],
      ['cta', 'Mehr Übungen im Buch'],
    ]),
    lang: 'de',
    primaryKeyword: 'ÖIF A2 Hören',
    ytTitle: 'ÖIF A2 Hören Prüfungssimulation: 15 Aufgaben mit Lösungen',
    abTitles: [
      { variant: 'A (Primary · Search-First)', title: 'ÖIF A2 Hören Prüfungssimulation: 15 Aufgaben mit Lösungen', goal: 'Search + Browse lead' },
      { variant: 'B (Outcome / Readiness)', title: 'Bestehst du ÖIF A2 Hören? 15 neue Aufgaben mit Lösungen', goal: 'Browse CTR (Test & Compare)' },
      { variant: 'C (Edition / Structure)', title: 'ÖIF A2 Hören Dezember 2026: Kompletter Übungstest (4 Teile)', goal: 'Freshness + Returning viewers' },
    ],
    snippet150: 'Übe ÖIF A2 Hören wie in der echten Integrationsprüfung in Österreich: 15 neue Aufgaben in 4 Teilen mit offiziellen Pausen und direkter Lösung.',
    bodyText: 'In dieser kompletten ÖIF A2 Hörverstehen Prüfungssimulation (Dezember 2026) trainierst du alle vier Prüfungsformate: Mobilbox-Nachrichten, Durchsagen, Meldungen und Alltagsgespräche rund um Wohnen, Hausverwaltung, Behörde und Nachbarschaft.\n\nJede Aufgabe enthält klare Einlesepausen, einen Live-Countdown und die sofortige Lösungsauflösung — ideal für die gezielte Vorbereitung auf die Integrationsprüfung A2.',
    ytHashtags: ['#ÖIFA2', '#Hörverstehen', '#DeutschA2', '#Österreich', '#DeutschKompass'],
    ytTags: 'ÖIF A2 Hören, ÖIF A2 Hören Prüfungssimulation, ÖIF A2 Hörverstehen, Integrationsprüfung A2 Österreich, ÖIF A2 Übungstest mit Lösungen, Deutsch A2 Hören, ÖIF A2 Modelltest 2026, Deutsch lernen A2 Österreich, Deutsch Kompass',
    shortHook: 'Bestehst du ÖIF A2 Hören? Teste dich jetzt mit 15 neuen Prüfungsaufgaben!',
    sfxCredits: 'Soundeffekte: Mixkit Free License (start / back / remove).',
  },
  {
    exam: 'oeif_b1',
    postDir: 'oeif_b1_listening_2026_12_ep02',
    brand: 'Deutsch Kompass',
    logo: path.join(STUDIO, 'assets/logo.png'),
    flag: 'AT',
    bookCover: path.join(STUDIO, 'assets/speaking_dec/cover_oeif_b1_complete.jpg'),
    amazonUrl: 'https://amzn.eu/d/04TAwoKL',
    bookTitle: 'ÖIF B1 Komplettband · Sprechen + Schreiben + Hören',
    editionTag: 'DEZ. 2026',
    kicker: '20 AUFGABEN · 4 TEILE',
    headline1: 'ÖIF B1',
    headline2: 'HÖREN',
    subline: 'Komplette Prüfungssimulation',
    chips: [],
    palette: {
      bg: '#F5EEE3', slatDark: '#2B3A48', slatWood: '#C49566',
      ink: '#1B232B', muted: '#4E5863', accent: '#B91C2E',
      badgeBg: '#1E2A36', badgeFg: '#FAF6EE', border: '#D9CEBC',
    },
    chapters: (d) => buildYouTubeChapters(d, [
      ['title', 'Teil 1 · Kurze Ansagen (Aufgaben 1–4)'],
      ['instruction_2', 'Teil 2 · Radiomeldungen (Aufgaben 5–9)'],
      ['instruction_3', 'Teil 3 · Alltagsgespräche (Aufgaben 10–17)'],
      ['instruction_4', 'Teil 4 · Meinungen zuordnen (Aufgaben 18–20)'],
      ['cta', 'Mehr Übungen im Buch'],
    ]),
    lang: 'de',
    primaryKeyword: 'ÖIF B1 Hören',
    ytTitle: 'ÖIF B1 Hören Prüfungssimulation: 20 Aufgaben mit Lösungen',
    abTitles: [
      { variant: 'A (Primary · Search-First)', title: 'ÖIF B1 Hören Prüfungssimulation: 20 Aufgaben mit Lösungen', goal: 'Search + Browse lead' },
      { variant: 'B (Outcome / Readiness)', title: 'Bestehst du ÖIF B1 Hören? 20 neue Aufgaben mit Lösungen', goal: 'Browse CTR (Test & Compare)' },
      { variant: 'C (Edition / Structure)', title: 'ÖIF B1 Hören Dezember 2026: Kompletter Modelltest (4 Teile)', goal: 'Freshness + Returning viewers' },
    ],
    snippet150: 'Teste dein ÖIF B1 Hören unter realistischen Prüfungsbedingungen: 4 Teile, 3 Beispiele und 20 neue Aufgaben aus Österreich mit direkten Lösungen.',
    bodyText: 'Diese vollständige ÖIF B1 Hörverstehen Prüfungssimulation (Dezember 2026) deckt alle vier Teile der Integrationsprüfung B1 ab: kurze Ansagen, Radiomeldungen, Alltagsgespräche und Meinungen zuordnen.\n\nMit natürlichen Pausen, Live-Countdown und sofortiger Lösung nach jeder Aufgabe prüfst du in 18 Minuten, wie sicher du für den ÖIF B1 Modelltest bist.',
    ytHashtags: ['#ÖIFB1', '#Hörverstehen', '#DeutschB1', '#Integrationsprüfung', '#DeutschKompass'],
    ytTags: 'ÖIF B1 Hören, ÖIF B1 Hören Prüfungssimulation, ÖIF B1 Hörverstehen, Integrationsprüfung B1 Österreich, ÖIF B1 Modelltest mit Lösungen, Deutsch B1 Hören, ÖIF B1 Prüfung 2026, Deutsch lernen B1 Österreich, Deutsch Kompass',
    shortHook: 'Bestehst du ÖIF B1 Hören? 20 neue Aufgaben aus Österreich mit direkter Lösung!',
    sfxCredits: 'Soundeffekte: Mixkit Free License (start / back / remove).',
  },
  {
    exam: 'oeif_b2',
    postDir: 'oeif_b2_listening_2026_12_ep02',
    brand: 'Deutsch Kompass',
    logo: path.join(STUDIO, 'assets/logo.png'),
    flag: 'AT',
    bookCover: path.join(STUDIO, 'assets/dec/cover_oeif_b2.jpg'),
    amazonUrl: 'https://amzn.eu/d/07GfdR1Q',
    bookTitle: 'ÖIF B2 Hören – Übungsbuch',
    editionTag: 'DEZ. 2026',
    kicker: '20 AUFGABEN · 3 TEILE',
    headline1: 'ÖIF B2',
    headline2: 'HÖREN',
    subline: 'Prüfungssimulation',
    chips: [],
    palette: {
      bg: '#F2EFEA', slatDark: '#1E2F46', slatWood: '#C29466',
      ink: '#132033', muted: '#4A596E', accent: '#1D4ED8',
      badgeBg: '#132033', badgeFg: '#F8FAFC', border: '#D0D6DE',
    },
    chapters: (d) => buildYouTubeChapters(d, [
      ['title', 'Teil 1 · Nachrichtensendung (Aufgaben 41–45)'],
      ['instruction_2', 'Teil 2 · Rundfunkinterview (Aufgaben 46–55)'],
      ['instruction_3', 'Teil 3 · Fünf kurze Texte (Aufgaben 56–60)'],
      ['cta', 'Mehr Übungen im Buch'],
    ]),
    lang: 'de',
    primaryKeyword: 'ÖIF B2 Hören',
    ytTitle: 'ÖIF B2 Hören Prüfungssimulation: 20 Aufgaben mit Lösungen',
    abTitles: [
      { variant: 'A (Primary · Search-First)', title: 'ÖIF B2 Hören Prüfungssimulation: 20 Aufgaben mit Lösungen', goal: 'Search + Browse lead' },
      { variant: 'B (Outcome / Readiness)', title: 'Bestehst du ÖIF B2 Hören? 20 Richtig/Falsch-Aufgaben', goal: 'Browse CTR (Test & Compare)' },
      { variant: 'C (Edition / Structure)', title: 'ÖIF B2 Hören Dezember 2026: Kompletter Übungstest (3 Teile)', goal: 'Freshness + Returning viewers' },
    ],
    snippet150: 'Trainiere ÖIF B2 Hören wie am Prüfungstag: 3 Teile und 20 Richtig/Falsch-Aufgaben (41–60) mit Kurznachrichten, Radiointerview und Lösungen.',
    bodyText: 'In dieser kompletten ÖIF B2 Hörverstehen Prüfungssimulation (Dezember 2026) löst du alle drei Prüfungsformate am Stück: eine Nachrichtensendung, ein ausführliches Rundfunkinterview über regionale Arbeitsräume und fünf kurze Alltagstexte.\n\nAlle 20 Aussagen werden mit realistischen Pausen präsentiert und direkt im Anschluss aufgelöst — perfekt für deine B2-Vorbereitung in Österreich.',
    ytHashtags: ['#ÖIFB2', '#Hörverstehen', '#DeutschB2', '#B2Prüfung', '#DeutschKompass'],
    ytTags: 'ÖIF B2 Hören, ÖIF B2 Hören Prüfungssimulation, ÖIF B2 Hörverstehen, ÖIF B2 Richtig Falsch, Deutsch B2 Hören Österreich, ÖIF B2 Übungstest mit Lösungen, B2 Prüfung Österreich 2026, Deutsch Kompass',
    shortHook: 'Bereit für ÖIF B2 Hören? Teste 20 Richtig/Falsch-Aufgaben mit sofortiger Lösung!',
    sfxCredits: 'Soundeffekte: Mixkit Free License (start / back / remove).',
  },
  {
    exam: 'fide',
    postDir: 'fide_a2_b1_listening_2026_12_ep02',
    brand: 'Deutsch Kompass',
    logo: path.join(STUDIO, 'assets/logo.png'),
    flag: 'CH',
    bookCover: path.join(STUDIO, 'assets/dec/cover_fide.png'),
    amazonUrl: 'https://amzn.eu/d/0cFUP7BV',
    bookTitle: 'fide A2-B1 Komplettband · Sprechen + Schreiben + Hören',
    editionTag: 'DEZEMBER 2026',
    kicker: 'fide SCHWEIZ',
    headline1: 'fide A2-B1',
    headline2: 'HÖREN',
    subline: 'Prüfungssimulation',
    chips: [],
    palette: {
      bg: '#F6F0E6', slatDark: '#26343F', slatWood: '#C59668',
      ink: '#181C20', muted: '#505860', accent: '#D52B1E',
      badgeBg: '#1C2228', badgeFg: '#FFFFFF', border: '#DCD2C3',
    },
    chapters: (d) => buildYouTubeChapters(d, [
      ['title', 'A2 · Anleitung (Drei Bilder)'],
      ['context_a2_besichtigung', 'A2 Situation 1 · Wohnungsbesichtigung (7–9)'],
      ['context_a2_hauswart', 'A2 Situation 2 · Hauswart & Reparatur (10–12)'],
      ['transition', 'Übergang zu Niveau B1'],
      ['context_b1_arbeit', 'B1 Situation 1 · Arbeit & Familie (13–15)'],
      ['context_b1_schule', 'B1 Situation 2 · Elterngespräch Schule (16–18)'],
      ['cta', 'fide A2-B1 Komplettband'],
    ]),
    lang: 'de',
    primaryKeyword: 'fide A2-B1 Hören',
    ytTitle: 'fide A2-B1 Hören (Schweiz): 12 Aufgaben mit Lösungen',
    abTitles: [
      { variant: 'A (Primary · Search-First)', title: 'fide A2-B1 Hören (Schweiz): 12 Aufgaben mit Lösungen', goal: 'Search + Browse lead' },
      { variant: 'B (Outcome / Readiness)', title: 'Bestehst du fide A2-B1 Hören? 12 Aufgaben mit Lösungen', goal: 'Browse CTR (Test & Compare)' },
      { variant: 'C (Edition / Voices)', title: 'fide A2-B1 Hören Dezember 2026: 4 Schweizer Stimmen + Lösung', goal: 'Regional authenticity + Freshness' },
    ],
    snippet150: 'Übe fide A2-B1 Hören auf Schweizer Standarddeutsch: 6 A2-Bildaufgaben und 6 B1-Situationen mit vier Schweizer Stimmen, Pausen und Lösungen.',
    bodyText: 'Diese realistische fide Test Hören Prüfungssimulation (Dezember 2026) trainiert das fide Deutsch A2-B1 Hörverstehen für die Schweiz: Wohnungsbesichtigung und Hauswart auf Niveau A2 sowie Arbeit, Familie und Elterngespräch auf Niveau B1.\n\nJede Situation wird von eigenen Schweizer Stimmen gesprochen — mit klaren Antwortpausen, Signalton und direkter Lösung nach jeder Aufgabe.',
    ytHashtags: ['#fideTest', '#DeutschSchweiz', '#fideA2B1', '#Hörverstehen', '#DeutschKompass'],
    ytTags: 'fide A2-B1 Hören, fide A2-B1 Hören Prüfungssimulation, fide Test Hören Schweiz, fide Deutsch A2 B1, Schweizer Standarddeutsch Hören, fide Übungstest mit Lösungen, fide Prüfung 2026 Schweiz, Deutsch Kompass',
    shortHook: 'Machst du den fide Test in der Schweiz? Übe 12 A2-B1 Höraufgaben mit Lösungen!',
    sfxCredits: 'Soundeffekte: Mixkit Free License (remove).',
  },
  {
    exam: 'tef',
    postDir: 'tef_canada_listening_2026_12_ep02',
    brand: 'French Compass',
    logo: path.join(STUDIO, 'assets/dec/logo_fr.png'),
    flag: 'CA',
    bookCover: path.join(STUDIO, 'assets/dec/cover_tef.png'),
    amazonUrl: 'https://a.co/d/013rkncS',
    bookTitle: 'TEF Canada : Compréhension orale',
    editionTag: 'DÉCEMBRE 2026',
    kicker: '16 QUESTIONS',
    headline1: 'TEF CANADA',
    headline2: 'COMPRÉHENSION ORALE',
    headline2Compact: true,
    subline: 'Simulation d’examen',
    chips: [],
    palette: {
      bg: '#F6F1EA', slatDark: '#2A333C', slatWood: '#C69767',
      ink: '#171C24', muted: '#4B5563', accent: '#C8102E',
      badgeBg: '#1D2733', badgeFg: '#FAF7F2', border: '#DDD3C5',
      dark: false,
    },
    chapters: (d) => buildYouTubeChapters(d, [
      ['title', 'Dialogues avec illustrations (Q1–Q2)'],
      ['instruction_public_announcement', 'Annonces publiques (Q3–Q4)'],
      ['instruction_voicemail', 'Messages sur répondeur (Q5–Q6)'],
      ['instruction_street_interview', 'Micro-trottoirs (Q7–Q9)'],
      ['instruction_radio_chronicle', 'Chronique radio (Q10)'],
      ['instruction_interview', 'Interview radio (Q11–Q12)'],
      ['instruction_reportage', 'Reportage radio (Q13–Q14)'],
      ['instruction_varied_document', 'Documents audio variés (Q15–Q16)'],
      ['cta', 'Livre TEF Canada'],
    ]),
    lang: 'fr',
    primaryKeyword: 'TEF Canada Compréhension orale',
    ytTitle: 'TEF Canada Compréhension orale: 16 questions corrigées',
    abTitles: [
      { variant: 'A (Primary · Search-First)', title: 'TEF Canada Compréhension orale: 16 questions corrigées', goal: 'Search + Browse lead' },
      { variant: 'B (Outcome / NCLC 7)', title: 'Objectif NCLC 7 : Simulation TEF Canada Compréhension orale', goal: 'Browse CTR (Test & Compare)' },
      { variant: 'C (Edition / Freshness)', title: 'TEF Canada Compréhension orale Déc. 2026 : 16 questions', goal: 'Freshness + Returning viewers' },
    ],
    snippet150: 'Réussis le TEF Canada Compréhension orale : 16 questions inédites en français québécois couvrant les 8 formats avec pauses et correction.',
    bodyText: 'Cette simulation complète du TEF Canada (Décembre 2026) entraîne ta compréhension orale pour viser le NCLC 7 et plus : dialogues illustrés, annonces publiques, répondeurs, micro-trottoirs, chronique, interview, reportage radio et documents variés.\n\nLes 14 enregistrements inédits en français québécois respectent les pauses d’examen et affichent la correction immédiate après chaque exercice.',
    ytHashtags: ['#TEFCanada', '#CompréhensionOrale', '#NCLC7', '#FrançaisQuébécois', '#FrenchCompass'],
    ytTags: 'TEF Canada Compréhension orale, simulation TEF Canada, TEF Canada NCLC 7, français québécois TEF, entraînement compréhension orale corrigé, TEF Canada 2026, immigration Canada français, French Compass',
    shortHook: 'Tu vises le NCLC 7+ au TEF Canada ? Teste ces 16 questions audio corrigées !',
    sfxCredits: 'Effet sonore : Mixkit Free License (mixkit-software-interface-remove-2576.wav).',
  },
];

function renderYouTubeHtml(spec, logoUri, coverUri, charUri) {
  const p = spec.palette;
  const isDark = Boolean(p.dark);
  const gridStroke = isDark ? 'rgba(255,255,255,0.045)' : 'rgba(30,25,18,0.045)';
  const chipBg = isDark ? 'rgba(255,255,255,0.10)' : '#FFFFFF';
  const chipFg = isDark ? '#F8FAFC' : p.ink;
  const subFg = isDark ? '#DCE6F5' : p.muted;

  return `<!doctype html><html><head><meta charset="utf-8"><style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      width: 1920px; height: 1080px; overflow: hidden; position: relative;
      background: ${p.bg}; color: ${p.ink};
      font-family: "Ubuntu Sans", "Ubuntu", "Liberation Sans", "DejaVu Sans", sans-serif;
    }
    .grid-bg {
      position: absolute; inset: 0;
      background-image:
        linear-gradient(to right, ${gridStroke} 1px, transparent 1px),
        linear-gradient(to bottom, ${gridStroke} 1px, transparent 1px);
      background-size: 76px 76px;
    }
    /* Signature oak acoustic slat studio backdrop on the right (matches our 3D exam_studio!) */
    .studio-slats {
      position: absolute; top: 0; right: 0; bottom: 0; width: 690px;
      background: repeating-linear-gradient(
        to right,
        ${p.slatWood} 0px, ${p.slatWood} 28px,
        ${p.slatDark} 28px, ${p.slatDark} 46px
      );
      opacity: ${isDark ? '0.45' : '0.88'};
      border-left: 6px solid ${p.accent};
    }
    .studio-slats::after {
      content: ''; position: absolute; inset: 0;
      background: linear-gradient(180deg, rgba(255,248,235,0.10) 0%, rgba(18,24,30,0.22) 100%);
    }
    .accent-rail {
      position: absolute; top: 0; left: 0; bottom: 0; width: 22px; background: ${p.accent}; z-index: 3;
    }
    .grain {
      position: absolute; inset: 0; opacity: ${isDark ? '0.04' : '0.032'}; pointer-events: none; z-index: 20;
      background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
    }

    /* Left editorial typographic block (strictly clears bottom-left x=0..260, y=960..1080) */
    .left {
      position: absolute; left: 86px; top: 96px; width: 1070px; z-index: 6;
      display: flex; flex-direction: column; gap: 28px; align-items: flex-start;
    }
    .top-bar { display: flex; align-items: center; gap: 16px; }
    .brand-pill {
      display: inline-flex; align-items: center; gap: 12px;
      padding: 10px 20px 10px 12px; border-radius: 999px;
      background: ${isDark ? 'rgba(255,255,255,0.12)' : '#FFFFFF'};
      border: 2px solid ${p.border}; box-shadow: 0 5px 16px rgba(0,0,0,0.08);
    }
    .brand-pill img { width: 42px; height: 42px; border-radius: 50%; object-fit: cover; }
    .brand-pill span { font-size: 26px; font-weight: 800; color: ${p.ink}; }
    .edition-pill {
      padding: 11px 22px; border-radius: 10px;
      background: ${p.badgeBg}; color: ${p.badgeFg};
      font-size: 24px; font-weight: 900; letter-spacing: 0.08em;
    }
    .kicker {
      display: inline-flex; align-items: center; gap: 14px;
      font-size: 34px; font-weight: 800; letter-spacing: 0.09em;
      color: ${isDark ? '#FDE047' : p.accent}; margin-top: 8px;
    }
    .headline {
      font-size: 146px; font-weight: 900; line-height: 0.96; letter-spacing: -0.03em; color: ${p.ink};
    }
    .headline .line2 {
      display: inline-block; margin-top: 20px;
      padding: ${spec.headline2Compact ? '24px 36px 20px' : '30px 44px 24px'};
      border-radius: 22px;
      background: ${p.accent}; color: #FFFFFF;
      font-size: ${spec.headline2Compact ? '66px' : '134px'};
      line-height: ${spec.headline2Compact ? '1.16' : '1.10'};
    }
    .subline { font-size: 46px; font-weight: 800; color: ${subFg}; line-height: 1.22; margin-top: 6px; }
    .bottom-row { display: flex; align-items: center; gap: 16px; margin-top: 4px; }
    .chip {
      padding: 13px 22px; border-radius: 12px;
      background: ${chipBg}; border: 2px solid ${p.border};
      font-size: 26px; font-weight: 800; color: ${chipFg};
    }

    /* Live2D Prüferin/Animatrice hero cutout framed cleanly on the right studio slats */
    .char-hero {
      position: absolute; right: 20px; bottom: -40px; height: 1030px; width: auto;
      z-index: 8;
      filter: drop-shadow(0 18px 34px rgba(15, 22, 28, 0.34));
    }

    /* Real physical Book Cover tucked cleanly to the left of Prüferin (clears bottom-right timestamp!) */
    .book-card {
      position: absolute; left: 970px; bottom: 72px; z-index: 12;
      background: ${isDark ? 'rgba(19, 34, 56, 0.94)' : '#FFFFFF'};
      border: 3px solid ${p.border}; border-radius: 22px;
      padding: 16px 18px 14px;
      box-shadow: 0 22px 46px rgba(0,0,0,${isDark ? '0.45' : '0.22'});
      display: flex; flex-direction: column; align-items: center; gap: 10px;
      transform: rotate(-3deg);
    }
    .book-card img {
      width: 245px; height: 355px; object-fit: contain; border-radius: 8px;
      filter: drop-shadow(0 10px 16px rgba(0,0,0,0.20));
    }
  </style></head><body>
    <div class="grid-bg"></div>
    <div class="studio-slats"></div>
    <div class="accent-rail"></div>
    <div class="grain"></div>

    <div class="left">
      <div class="top-bar">
        <div class="brand-pill"><img src="${logoUri}" alt=""><span>${spec.brand}</span></div>
        ${FLAG_SVG[spec.flag]}
        <div class="edition-pill">${spec.editionTag}</div>
      </div>
      <div class="kicker">${HEADPHONES_SVG}<span>${spec.kicker}</span></div>
      <div class="headline">
        <div>${spec.headline1}</div>
        <div class="line2">${spec.headline2}</div>
      </div>
      <div class="subline">${spec.subline}</div>
      ${spec.chips.length ? `<div class="bottom-row">${spec.chips.map(c => `<div class="chip">${c}</div>`).join('')}</div>` : ''}
    </div>

    <img class="char-hero" src="${charUri}" alt="Prüferin" />
    <div class="book-card">
      <img src="${coverUri}" alt="${spec.bookTitle}" />
      ${WAVEFORM_SVG(isDark ? '#FDE047' : p.accent)}
    </div>
  </body></html>`;
}

function renderPortraitHtml(spec, logoUri, coverUri, charUri) {
  const p = spec.palette;
  const isDark = Boolean(p.dark);
  const gridStroke = isDark ? 'rgba(255,255,255,0.045)' : 'rgba(30,25,18,0.045)';
  const subFg = isDark ? '#DCE6F5' : p.muted;

  // All essential elements strictly inside x=[110..970], y=[495..1405]
  // -> 100% safe inside 1:1 [0,420,1080,1500], zoomed_square [54,474,1026,1446], 4:5, and 3:4!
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
      opacity: ${isDark ? '0.42' : '0.80'};
    }
    .top-bar-accent { position: absolute; top: 0; left: 0; right: 0; height: 20px; background: ${p.accent}; z-index: 4; }
    .bot-bar-accent { position: absolute; bottom: 0; left: 0; right: 0; height: 20px; background: ${p.accent}; z-index: 4; }
    .grain {
      position: absolute; inset: 0; opacity: ${isDark ? '0.04' : '0.032'}; pointer-events: none; z-index: 20;
      background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
    }

    .safe-core {
      position: absolute; left: 100px; top: 495px; width: 880px; height: 910px;
      border-radius: 34px; overflow: hidden;
      background: ${isDark ? 'rgba(22, 37, 64, 0.96)' : '#FFFFFF'};
      border: 3px solid ${p.border};
      box-shadow: 0 24px 60px rgba(0,0,0,${isDark ? '0.42' : '0.12'});
      padding: 32px 36px 0;
      display: flex; flex-direction: column; align-items: center; justify-content: space-between;
      text-align: center; z-index: 6;
    }
    .meta-row { display: flex; align-items: center; justify-content: center; gap: 14px; }
    .brand-mini {
      display: inline-flex; align-items: center; gap: 10px;
      padding: 7px 16px 7px 10px; border-radius: 999px;
      background: ${isDark ? 'rgba(255,255,255,0.10)' : p.bg}; border: 1.5px solid ${p.border};
    }
    .brand-mini img { width: 32px; height: 32px; border-radius: 50%; object-fit: cover; }
    .brand-mini span { font-size: 21px; font-weight: 800; color: ${p.ink}; }
    .ed-badge {
      padding: 8px 16px; border-radius: 9px;
      background: ${p.badgeBg}; color: ${p.badgeFg};
      font-size: 19px; font-weight: 900; letter-spacing: 0.07em;
    }
    .headline-wrap { display: flex; flex-direction: column; align-items: center; gap: 10px; margin-top: 8px; }
    .kicker {
      font-size: 22px; font-weight: 800; letter-spacing: 0.10em;
      color: ${isDark ? '#FDE047' : p.accent};
    }
    .h1 { font-size: 88px; font-weight: 900; line-height: 0.96; letter-spacing: -0.03em; color: ${p.ink}; }
    .h2 {
      display: inline-block;
      padding: ${spec.headline2Compact ? '16px 28px 14px' : '18px 36px 14px'};
      border-radius: 16px;
      background: ${p.accent}; color: #FFFFFF;
      font-size: ${spec.headline2Compact ? '42px' : '58px'}; font-weight: 900; line-height: 1.16;
    }
    .subline { font-size: 28px; font-weight: 800; color: ${subFg}; margin-top: 2px; }

    /* Hero bottom stage inside safe-core: Book cover on left, Live2D Prüferin cutout on right! */
    .hero-stage {
      width: 100%; height: 410px; margin-top: 10px; position: relative;
      border-radius: 24px 24px 0 0; overflow: hidden;
      background: ${isDark ? 'rgba(255,255,255,0.06)' : p.bg};
      border-top: 2px solid ${p.border}; border-left: 2px solid ${p.border}; border-right: 2px solid ${p.border};
      display: flex; align-items: center; justify-content: space-between;
      padding: 18px 24px 0 28px;
    }
    .hero-left {
      display: flex; flex-direction: column; align-items: center; gap: 12px; z-index: 4; width: 320px; padding-bottom: 18px;
    }
    .hero-left img.book {
      width: 210px; height: 298px; object-fit: contain; border-radius: 9px;
      transform: rotate(-2.5deg);
      filter: drop-shadow(0 14px 20px rgba(0,0,0,0.24));
    }
    .hero-char {
      position: absolute; right: 12px; bottom: -105px; height: 520px; width: auto; z-index: 3;
      filter: drop-shadow(0 12px 22px rgba(0,0,0,0.24));
    }
  </style></head><body>
    <div class="grid-bg"></div>
    <div class="slats-right"></div>
    <div class="top-bar-accent"></div>
    <div class="bot-bar-accent"></div>
    <div class="grain"></div>

    <div id="safe-core" class="safe-core">
      <div class="meta-row">
        <div class="brand-mini"><img src="${logoUri}" alt=""><span>${spec.brand}</span></div>
        ${FLAG_SVG[spec.flag]}
        <div class="ed-badge">${spec.editionTag}</div>
      </div>
      <div class="headline-wrap">
        <div class="kicker">${spec.kicker}</div>
        <div class="h1">${spec.headline1}</div>
        <div class="h2">${spec.headline2}</div>
        <div class="subline">${spec.subline}</div>
      </div>
      <div class="hero-stage">
        <div class="hero-left">
          <img class="book" src="${coverUri}" alt="${spec.bookTitle}" />
          ${WAVEFORM_SVG(isDark ? '#FDE047' : p.accent)}
        </div>
        <img class="hero-char" src="${charUri}" alt="Prüferin" />
      </div>
    </div>
  </body></html>`;
}

function renderProofSheetHtml(spec, ytUri, portUri, logoUri, durationStr) {
  const neighborA = spec.lang === 'fr'
    ? { bg: 'linear-gradient(135deg,#1e293b,#0f172a)', badge: 'B2 · ORAL', headline: 'TEF TEST COMPLET', title: 'TEF Canada Compréhension orale entraînement 2026 complet', ch: 'Français Examen', dur: '19:42' }
    : { bg: 'linear-gradient(135deg,#1e293b,#0f172a)', badge: 'HÖRTEST', headline: 'DEUTSCH PRÜFUNG', title: 'Deutsch Hörverstehen Modelltest komplett mit Lösungen', ch: 'Deutsch Prüfung TV', dur: '18:14' };
  const neighborB = spec.lang === 'fr'
    ? { bg: 'linear-gradient(135deg,#3b0764,#1e1b4b)', badge: 'ASTUCES', headline: '5 ERREURS TEF', title: 'Comment avoir NCLC 7 au TEF Canada sans stress', ch: 'Canada Express', dur: '10:08' }
    : { bg: 'linear-gradient(135deg,#3f1d2b,#1c1917)', badge: 'TIPPS', headline: '5 FEHLER IM TEST', title: 'So bestehst du die Hörprüfung beim ersten Versuch', ch: 'Sprachschule Online', dur: '09:35' };

  return `<!doctype html><html><head><meta charset="utf-8"><style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      width: 1920px; height: 1180px; background: #14181E; color: #F1F5F9;
      font-family: "Liberation Sans", "DejaVu Sans", sans-serif; padding: 26px 34px;
      display: grid; grid-template-columns: 1.32fr 0.68fr; gap: 28px;
    }
    .col { display: flex; flex-direction: column; gap: 16px; }
    .label { font-size: 15px; font-weight: 700; letter-spacing: 0.06em; color: #94A3B8; text-transform: uppercase; margin-bottom: 6px; }
    .yt-box { position: relative; width: 1180px; height: 664px; border: 2px solid #334155; border-radius: 10px; overflow: hidden; }
    .yt-box img { width: 100%; height: 100%; display: block; }
    .guard-br {
      position: absolute; right: 0; bottom: 0; width: 196px; height: 98px;
      border: 2px dashed #F43F5E; background: rgba(244,63,94,0.18);
      display: flex; align-items: center; justify-content: center; font-size: 13px; font-weight: 700; color: #FDA4AF;
    }
    .guard-bl {
      position: absolute; left: 0; bottom: 0; width: 160px; height: 74px;
      border: 2px dashed #38BDF8; background: rgba(56,189,248,0.14);
      display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 700; color: #BAE6FD;
    }
    .checks-row { display: flex; gap: 22px; align-items: flex-start; }
    .squint img { width: 168px; height: 94px; border: 2px solid #475569; border-radius: 4px; display: block; }
    .bw img { width: 280px; height: 158px; filter: grayscale(100%); border: 2px solid #475569; border-radius: 6px; display: block; }

    /* Simulated YouTube Feed Test (adapted from beyondartist) */
    .feed-panel {
      flex: 1; background: #0F0F0F; border: 1.5px solid #334155; border-radius: 10px; padding: 12px 14px;
    }
    .feed-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
    .yt-card { display: flex; flex-direction: column; gap: 7px; }
    .yt-card.ours .thumb-wrap { outline: 2px solid #22C55E; outline-offset: 2px; }
    .thumb-wrap { position: relative; width: 100%; aspect-ratio: 16/9; border-radius: 8px; overflow: hidden; background: #1e293b; }
    .thumb-wrap img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .mock-thumb {
      width: 100%; height: 100%; padding: 12px; display: flex; flex-direction: column; justify-content: center; gap: 6px;
    }
    .mock-badge { display: inline-block; align-self: flex-start; padding: 2px 6px; border-radius: 4px; background: #FACC15; color: #111; font-size: 9px; font-weight: 900; }
    .mock-hl { font-size: 15px; font-weight: 900; color: #fff; line-height: 1.1; }
    .dur-pill {
      position: absolute; right: 5px; bottom: 5px; padding: 2px 5px; border-radius: 4px;
      background: rgba(0,0,0,0.82); color: #fff; font-size: 10px; font-weight: 700;
    }
    .card-meta { display: flex; gap: 7px; align-items: flex-start; }
    .ch-dot { width: 22px; height: 22px; border-radius: 50%; flex-shrink: 0; background: #475569; overflow: hidden; }
    .ch-dot img { width: 100%; height: 100%; object-fit: cover; }
    .card-title {
      font-size: 11px; font-weight: 700; color: #F1F5F9; line-height: 1.28;
      display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
    }
    .card-sub { font-size: 10px; color: #94A3B8; margin-top: 2px; }
    .seo-strip {
      background: #1B222C; border: 1px solid #334155; border-radius: 8px; padding: 10px 14px;
      font-size: 13px; color: #CBD5E1; line-height: 1.45;
    }
    .seo-strip b { color: #F8FAFC; }

    .port-box { position: relative; width: 560px; height: 996px; border: 2px solid #334155; border-radius: 10px; overflow: hidden; }
    .port-box img { width: 100%; height: 100%; display: block; }
    .g-1x1 { position: absolute; left: 0; right: 0; top: 218px; height: 560px; border: 2px dashed #22C55E; }
    .g-zoom { position: absolute; left: 28px; right: 28px; top: 246px; height: 504px; border: 2px dashed #FACC15; }
    .g-4x5 { position: absolute; left: 0; right: 0; top: 148px; height: 700px; border: 2px dotted #38BDF8; }
    .g-rail { position: absolute; right: 0; top: 380px; bottom: 165px; width: 82px; background: rgba(244,63,94,0.18); border-left: 2px dashed #F43F5E; }
  </style></head><body>
    <div class="col">
      <div>
        <div class="label">${spec.postDir} · YouTube 16:9 (1920×1080) + Timestamp/Chapter Guards</div>
        <div class="yt-box">
          <img src="${ytUri}" alt="">
          <div class="guard-br">Timestamp Guard</div>
          <div class="guard-bl">Chapter Guard</div>
        </div>
      </div>
      <div class="checks-row">
        <div class="squint">
          <div class="label">Squint (168×94)</div>
          <img src="${ytUri}" alt="">
        </div>
        <div class="bw">
          <div class="label">B&amp;W Contrast</div>
          <img src="${ytUri}" alt="">
        </div>
        <div class="feed-panel">
          <div class="label" style="margin-bottom:8px;">YouTube Feed Test (Ours = Green Outline)</div>
          <div class="feed-grid">
            <div class="yt-card">
              <div class="thumb-wrap"><div class="mock-thumb" style="background:${neighborA.bg}"><span class="mock-badge">${neighborA.badge}</span><div class="mock-hl">${neighborA.headline}</div></div><span class="dur-pill">${neighborA.dur}</span></div>
              <div class="card-meta"><div class="ch-dot"></div><div><div class="card-title">${neighborA.title}</div><div class="card-sub">${neighborA.ch} · 14K</div></div></div>
            </div>
            <div class="yt-card ours">
              <div class="thumb-wrap"><img src="${ytUri}" alt=""><span class="dur-pill">${durationStr}</span></div>
              <div class="card-meta"><div class="ch-dot"><img src="${logoUri}" alt=""></div><div><div class="card-title">${spec.ytTitle}</div><div class="card-sub">${spec.brand} · New</div></div></div>
            </div>
            <div class="yt-card">
              <div class="thumb-wrap"><div class="mock-thumb" style="background:${neighborB.bg}"><span class="mock-badge">${neighborB.badge}</span><div class="mock-hl">${neighborB.headline}</div></div><span class="dur-pill">${neighborB.dur}</span></div>
              <div class="card-meta"><div class="ch-dot"></div><div><div class="card-title">${neighborB.title}</div><div class="card-sub">${neighborB.ch} · 8.2K</div></div></div>
            </div>
          </div>
        </div>
      </div>
      <div class="seo-strip">
        <b>Primary Title (${spec.ytTitle.length} chars):</b> ${spec.ytTitle}<br>
        <b>Search Snippet (${spec.snippet150.length}/150 chars):</b> ${spec.snippet150}
      </div>
    </div>
    <div class="col">
      <div>
        <div class="label">9:16 Portrait · 1:1 (Green) / Zoom (Yellow) / 4:5 (Blue) / Rail (Red)</div>
        <div class="port-box">
          <img src="${portUri}" alt="">
          <div class="g-4x5"></div>
          <div class="g-1x1"></div>
          <div class="g-zoom"></div>
          <div class="g-rail"></div>
        </div>
      </div>
    </div>
  </body></html>`;
}

function buildPostTexts(spec, data) {
  const chapters = spec.chapters(data);
  const hashtagLine = spec.ytHashtags.join(' ');

  // Automated SEO checks from youtube-seo-packaging skill
  assert.ok(spec.ytTitle.length <= 60, `Title exceeds 60-char mobile cutoff (${spec.ytTitle.length}): ${spec.ytTitle}`);
  assert.ok(spec.snippet150.length <= 150, `First-150-char snippet too long (${spec.snippet150.length}): ${spec.snippet150}`);
  assert.ok(spec.snippet150.includes(spec.primaryKeyword), `Snippet missing primary keyword "${spec.primaryKeyword}"`);
  assert.ok(spec.ytHashtags.length >= 3 && spec.ytHashtags.length <= 5, `Expected 3-5 hashtags, got ${spec.ytHashtags.length}`);
  assert.ok(spec.ytTags.length <= 500, `YouTube Studio tags exceed 500 chars (${spec.ytTags.length})`);
  assert.ok(chapters.length >= 3 && chapters[0].startsWith('00:00'), `Invalid chapters for ${spec.exam}`);

  const seoPack = `# SEO & A/B Packaging Pack — ${spec.postDir}

## 1. YouTube Title Variants (Test & Compare)
| Variant | Title | Chars | Goal |
|---|---|---:|---|
${spec.abTitles.map(v => `| ${v.variant} | ${v.title} | ${v.title.length} | ${v.goal} |`).join('\n')}

## 2. First-150-Char Search & Suggested Snippet (${spec.snippet150.length} / 150 chars)
> ${spec.snippet150}

- **Primary search keyword:** \`${spec.primaryKeyword}\`
- **Top 3 hashtags (shown above title):** \`${spec.ytHashtags.slice(0, 3).join(' ')}\`

## 3. YouTube Studio Tags (${spec.ytTags.length} / 500 chars)
\`\`\`text
${spec.ytTags}
\`\`\`
`;

  if (spec.lang === 'fr') {
    const yt = `${spec.ytTitle}

${spec.snippet150}

${spec.bodyText}

📖 Livre complet sur Amazon (${spec.bookTitle}) :
${spec.amazonUrl}

⏱️ Chapitres :
${chapters.join('\n')}

🔔 Abonne-toi à ${spec.brand} pour de nouvelles simulations TEF Canada corrigées chaque mois.

ℹ️ Entraînement guidé par ${spec.brand} (voix générées par IA ; exercices issus de notre livre, non affilié à la CCI Paris Île-de-France).
${spec.sfxCredits}

${hashtagLine}
`;
    const ig = `${spec.shortHook}

${spec.snippet150}

📖 Livre complet sur Amazon (lien dans la bio) :
${spec.amazonUrl}

Enregistre ce post pour réviser avant ton examen et abonne-toi à ${spec.brand} !

${hashtagLine}
`;
    const tt = `${spec.shortHook}

16 questions · 8 formats officiels · Français québécois · Correction immédiate après chaque exercice.
📖 Livre complet (lien en bio) : ${spec.amazonUrl}

Enregistre pour t’entraîner et abonne-toi à ${spec.brand} !

${hashtagLine}
`;
    return { yt, ig, tt, seoPack };
  }

  const yt = `${spec.ytTitle}

${spec.snippet150}

${spec.bodyText}

📖 Übungsbuch auf Amazon (${spec.bookTitle}):
${spec.amazonUrl}

⏱️ Kapitel:
${chapters.join('\n')}

🔔 Abonniere ${spec.brand} für neue Prüfungssimulationen für Österreich, Deutschland und die Schweiz.

ℹ️ Geführte Prüfungssimulation von ${spec.brand} (KI-generierte Stimmen; kein offizieller Prüfungstest).
${spec.sfxCredits}

${hashtagLine}
`;
  const ig = `${spec.shortHook}

${spec.snippet150}

📖 Übungsbuch auf Amazon (Link in der Bio):
${spec.amazonUrl}

Speichere diesen Beitrag zum Üben und folge ${spec.brand} für die nächste Prüfungssimulation!

${hashtagLine}
`;
  const tt = `${spec.shortHook}

Echte Pausen · Live-Countdown · Direkte Lösung nach jeder Aufgabe.
📖 Übungsbuch auf Amazon (Link in der Bio): ${spec.amazonUrl}

Speichere das Video zum Üben und folge ${spec.brand}!

${hashtagLine}
`;
  return { yt, ig, tt, seoPack };
}

const chrome = resolveChrome();
const browser = await puppeteer.launch({
  executablePath: chrome,
  headless: true,
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--hide-scrollbars', '--force-color-profile=srgb'],
});

const charUri = fileDataUri(path.join(STUDIO, 'assets/prueferin_cutout.png'));
const prodDir = path.join(STUDIO, 'build/december_production');

const POSTS_BUNDLE_DIR = path.join(REPO, 'posts', 'listening_2026_12_ep02');

try {
  for (const spec of SPECS) {
    const outDir = path.join(POSTS_BUNDLE_DIR, spec.postDir);
    await mkdir(outDir, { recursive: true });
    const data = JSON.parse(fs.readFileSync(path.join(STUDIO, 'build', `dec_full_${spec.exam}`, 'data.json'), 'utf8'));
    const logoUri = fileDataUri(spec.logo);
    const coverUri = fileDataUri(spec.bookCover);

    // 1. Render YouTube 1920x1080
    const ytPage = await browser.newPage();
    await ytPage.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
    await ytPage.setContent(renderYouTubeHtml(spec, logoUri, coverUri, charUri), { waitUntil: 'load' });
    const ytPath = path.join(outDir, 'youtube-thumbnail.jpg');
    await ytPage.screenshot({ path: ytPath, type: 'jpeg', quality: 92 });
    await ytPage.close();

    // 2. Render Portrait 1080x1920 (Instagram Reels & TikTok)
    const ptPage = await browser.newPage();
    await ptPage.setViewport({ width: 1080, height: 1920, deviceScaleFactor: 1 });
    await ptPage.setContent(renderPortraitHtml(spec, logoUri, coverUri, charUri), { waitUntil: 'load' });
    const igPath = path.join(outDir, 'instagram-cover.jpg');
    const ttPath = path.join(outDir, 'tiktok-cover.jpg');
    await ptPage.screenshot({ path: igPath, type: 'jpeg', quality: 92 });
    fs.copyFileSync(igPath, ttPath);
    await ptPage.close();

    // 3. Render Proof Sheet (1920x1180) with YouTube Feed Test & SEO Strip
    const pfPage = await browser.newPage();
    await pfPage.setViewport({ width: 1920, height: 1180, deviceScaleFactor: 1 });
    await pfPage.setContent(
      renderProofSheetHtml(spec, fileDataUri(ytPath), fileDataUri(igPath), logoUri, fmtMMSS(data.duration)),
      { waitUntil: 'load' }
    );
    const pfPath = path.join(outDir, 'proof-sheet.jpg');
    await pfPage.screenshot({ path: pfPath, type: 'jpeg', quality: 90 });
    await pfPage.close();

    // Assert < 2 MB YouTube/IG/TikTok limit
    for (const p of [ytPath, igPath, ttPath]) {
      const sz = fs.statSync(p).size;
      assert.ok(sz < 2 * 1024 * 1024, `Thumbnail too large: ${p} (${sz} bytes)`);
    }

    // 4. Write SEO-optimized platform post descriptions, seo_pack.md & updated publication_manifest.json
    const { yt, ig, tt, seoPack } = buildPostTexts(spec, data);
    await writeFile(path.join(outDir, 'youtube.txt'), yt, 'utf8');
    await writeFile(path.join(outDir, 'instagram.txt'), ig, 'utf8');
    await writeFile(path.join(outDir, 'tiktok.txt'), tt, 'utf8');
    await writeFile(path.join(outDir, 'seo_pack.md'), seoPack, 'utf8');

    const landscapePath = path.join(outDir, `${spec.exam}_landscape.mp4`);
    const portraitPath = path.join(outDir, `${spec.exam}_portrait.mp4`);
    const resolvedLandscape = fs.existsSync(landscapePath)
      ? landscapePath
      : path.join(prodDir, `${spec.exam}_landscape.mp4`);
    const resolvedPortrait = fs.existsSync(portraitPath)
      ? portraitPath
      : path.join(prodDir, `${spec.exam}_portrait.mp4`);

    const manifest = {
      id: spec.postDir,
      edition: spec.editionTag,
      source_build: path.join(STUDIO, 'build', `dec_full_${spec.exam}`),
      videos: {
        landscape: resolvedLandscape,
        portrait: resolvedPortrait,
      },
      duration_seconds: data.duration,
      amazon_url: spec.amazonUrl,
      portrait_core_box: [100, 495, 980, 1405],
      assets: {
        'youtube-thumbnail.jpg': { sha256: sha256(ytPath), bytes: fs.statSync(ytPath).size },
        'instagram-cover.jpg': { sha256: sha256(igPath), bytes: fs.statSync(igPath).size },
        'tiktok-cover.jpg': { sha256: sha256(ttPath), bytes: fs.statSync(ttPath).size },
        'proof-sheet.jpg': { sha256: sha256(pfPath), bytes: fs.statSync(pfPath).size },
      },
      uploaded: false,
    };
    await writeFile(path.join(outDir, 'publication_manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
    console.log(`UPDATED ${spec.postDir} | dur=${fmtMMSS(data.duration)} | yt=${Math.round(fs.statSync(ytPath).size/1024)}KB | ig=${Math.round(fs.statSync(igPath).size/1024)}KB`);
  }
} finally {
  await browser.close();
}
