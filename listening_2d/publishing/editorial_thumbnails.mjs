#!/usr/bin/env node
/**
 * Generate editorial, zero-AI-feel YouTube (1920x1080) and Instagram/TikTok (1080x1920)
 * thumbnails, proof sheets (with 168x94 squint test, B&W luminance test, and IG/TikTok crop guides),
 * and platform post descriptions (youtube.txt, instagram.txt, tiktok.txt) for the 5 December 2026
 * full listening videos.
 */

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const puppeteer = require('../node_modules/puppeteer-core');

const REPO = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const BOOKS_DE = path.resolve(REPO, '..', 'german_exam_books');

function resolveChrome() {
  if (process.env.HYPERFRAMES_BROWSER_PATH && fs.existsSync(process.env.HYPERFRAMES_BROWSER_PATH)) {
    return process.env.HYPERFRAMES_BROWSER_PATH;
  }
  const cache = path.join(os.homedir(), '.cache', 'hyperframes', 'chrome', 'chrome-headless-shell');
  if (fs.existsSync(cache)) {
    for (const ver of fs.readdirSync(cache).sort().reverse()) {
      const cand = path.join(cache, ver, 'chrome-headless-shell-linux64', 'chrome-headless-shell');
      if (fs.existsSync(cand)) return cand;
    }
  }
  for (const cand of ['/usr/bin/google-chrome-stable', '/usr/bin/google-chrome', '/usr/bin/chromium']) {
    if (fs.existsSync(cand)) return cand;
  }
  throw new Error('Could not find headless Chrome binary.');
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

const FLAG_SVG = {
  AT: `<svg viewBox="0 0 36 24" width="40" height="27" style="border-radius:4px;border:1.5px solid rgba(0,0,0,0.18);display:block;"><rect width="36" height="8" y="0" fill="#C8102E"/><rect width="36" height="8" y="8" fill="#FFFFFF"/><rect width="36" height="8" y="16" fill="#C8102E"/></svg>`,
  CH: `<svg viewBox="0 0 28 28" width="32" height="32" style="border-radius:4px;display:block;"><rect width="28" height="28" rx="3" fill="#D52B1E"/><rect x="11.2" y="5.5" width="5.6" height="17" fill="#FFFFFF"/><rect x="5.5" y="11.2" width="17" height="5.6" fill="#FFFFFF"/></svg>`,
  CA: `<svg viewBox="0 0 36 24" width="40" height="27" style="border-radius:4px;border:1.5px solid rgba(0,0,0,0.18);display:block;"><rect width="9" height="24" x="0" fill="#C8102E"/><rect width="18" height="24" x="9" fill="#FFFFFF"/><rect width="9" height="24" x="27" fill="#C8102E"/><path d="M18 4.6l1.3 3.4 2.2-.8-.7 2.8 2.6-.5-.7 1.9 1.6.9-1.2 1.3.5 1.7-4.5-.5.3 3.8h-2.8l.3-3.8-4.5.5.5-1.7-1.2-1.3 1.6-.9-.7-1.9 2.6.5-.7-2.8 2.2.8z" fill="#C8102E"/></svg>`,
};

const HEADPHONES_SVG = `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/></svg>`;

const WAVEFORM_SVG = (color) => `<svg viewBox="0 0 180 28" width="180" height="28" fill="${color}" opacity="0.85">
  ${[8,14,22,12,26,18,10,24,28,16,12,22,26,14,10,18,24,14,10,16,20,12,8].map((h, i) =>
    `<rect x="${i * 7.8}" y="${(28 - h) / 2}" width="4.4" height="${h}" rx="2.2"/>`
  ).join('')}
</svg>`;

const SPECS = [
  {
    id: 'oeif_a2_listening_2026_12_ep02',
    build: path.join(REPO, 'listening_2d/builds/oeif_a2_listening_02_r2'),
    videoLandscape: 'production_landscape.mp4',
    videoPortrait: 'production_portrait.mp4',
    brand: 'Deutsch Kompass',
    logo: path.join(REPO, 'pilot_3d/assets/deutschkompass-logo.png'),
    flag: 'AT',
    bookCover: path.join(BOOKS_DE, 'a2/listening_oeif/oeif_a2_hoeren.jpg'),
    amazonUrl: 'https://amzn.eu/d/0afqgrGT',
    bookTitle: 'ÖIF A2 Hören – Übungsbuch mit Audio',
    editionTag: 'DEZ. 2026 · EP. 2',
    kicker: '15 AUFGABEN · 4 TEILE',
    headline1: 'ÖIF A2',
    headline2: 'HÖREN',
    subline: 'Komplette Hörübung · Pausen & Lösungen',
    chips: ['Wohnen & Behörde', '0,8× Tempo'],
    palette: {
      bg: '#F4F1EA',
      panel: '#FFFFFF',
      ink: '#132620',
      muted: '#485B54',
      accent: '#1F6F54',
      accentSoft: '#E2F1EA',
      badgeBg: '#132620',
      badgeFg: '#F6F3EC',
      accent2: '#C8102E',
      border: '#D6D0C4',
    },
    chapters: (tl) => [
      ['title', 'Start & Einführung'],
      ['instruction_1', 'Teil 1 · Mobilbox-Nachricht (Aufgaben 1–7)'],
      ['instruction_2', 'Teil 2 · Mobilbox-Nachrichten (Aufgaben 8–9)'],
      ['instruction_3', 'Teil 3 · Meldungen & Ansagen (Aufgaben 10–12)'],
      ['instruction_4', 'Teil 4 · Alltagsgespräche (Aufgaben 13–15)'],
      ['summary_read', 'Alle Lösungen im Überblick'],
      ['cta', 'Mehr Übungen im Buch'],
    ].map(([id, label]) => {
      const ev = tl.events.find(e => e.id === id);
      return ev ? `${fmtMMSS(ev.start)} ${label}` : null;
    }).filter(Boolean),
    lang: 'de',
    ytTitle: 'ÖIF A2 Hören · Komplette Hörübung (Dezember 2026, Episode 2) · 15 Aufgaben mit Lösungen',
    summaryDe: 'Komplette geführte ÖIF A2 Hörübung (Episode 2 · Dezember 2026) mit 15 neuen Aufgaben rund um Wohnen, Hausverwaltung, Behörde und Nachbarschaft — inklusive 30s Lesezeit, 5s Wiederholungspause, 10s Antwortzeit und 3s Lösungsanzeige.',
    hashtagsDe: '#ÖIFA2 #DeutschLernen #Hörverstehen #A2Deutsch #Österreich #IntegrationÖsterreich #DeutschKompass',
    sfxCredits: 'Soundeffekte: Mixkit Free License (start / back / remove).',
  },
  {
    id: 'oeif_b1_listening_2026_12_ep02',
    build: path.join(REPO, 'listening_2d/builds/oeif_b1_listening_02_r2'),
    videoLandscape: 'production_landscape.mp4',
    videoPortrait: 'production_portrait.mp4',
    brand: 'Deutsch Kompass',
    logo: path.join(REPO, 'pilot_3d/assets/deutschkompass-logo.png'),
    flag: 'AT',
    bookCover: path.join(BOOKS_DE, 'b1/listening_oeif/oeif_b1_hoeren.jpg'),
    amazonUrl: 'https://amzn.eu/d/09gWva0w',
    bookTitle: 'ÖIF B1 Hören – Übungsbuch mit Audio',
    editionTag: 'DEZ. 2026 · EP. 2',
    kicker: '20 AUFGABEN · 4 TEILE',
    headline1: 'ÖIF B1',
    headline2: 'HÖREN',
    subline: 'Mit Beispielen · Pausen & Lösungen',
    chips: ['Kompletttest', '0,8× Tempo'],
    palette: {
      bg: '#F7F3EE',
      panel: '#FFFFFF',
      ink: '#1A1C22',
      muted: '#525663',
      accent: '#B91C2E',
      accentSoft: '#FCE8EA',
      badgeBg: '#1A1C22',
      badgeFg: '#FAF7F2',
      accent2: '#D97706',
      border: '#DCD4C9',
    },
    chapters: (tl) => [
      ['title', 'Start & Ablauf'],
      ['instruction_1', 'Teil 1 · Kurze Ansagen (Aufgaben 1–4)'],
      ['instruction_2', 'Teil 2 · Radiomeldungen (Aufgaben 5–9)'],
      ['instruction_3', 'Teil 3 · Alltagsgespräche (Aufgaben 10–17)'],
      ['instruction_4', 'Teil 4 · Meinungen zuordnen (Aufgaben 18–20)'],
      ['summary_read', 'Alle 20 Lösungen im Überblick'],
      ['cta', 'Mehr Übungen im Buch'],
    ].map(([id, label]) => {
      const ev = tl.events.find(e => e.id === id);
      return ev ? `${fmtMMSS(ev.start)} ${label}` : null;
    }).filter(Boolean),
    lang: 'de',
    ytTitle: 'ÖIF B1 Hören · Komplette Hörübung (Dezember 2026, Episode 2) · 20 Aufgaben mit Lösungen',
    summaryDe: 'Komplette geführte ÖIF B1 Hörübung (Episode 2 · Dezember 2026) mit 4 Teilen, 3 Beispielen und 20 neuen Aufgaben aus dem österreichischen Alltag — inklusive vollständiger Lese- und Antwortpausen sowie 3-Sekunden-Lösungsanzeige nach jeder Aufgabe.',
    hashtagsDe: '#ÖIFB1 #DeutschB1 #Hörverstehen #DeutschLernen #Österreich #Integrationsprüfung #DeutschKompass',
    sfxCredits: 'Soundeffekte: Mixkit Free License (start / back / remove).',
  },
  {
    id: 'oeif_b2_listening_2026_12_ep02',
    build: path.join(REPO, 'listening_2d/builds/oeif_b2_listening_02_r2'),
    videoLandscape: 'production_landscape.mp4',
    videoPortrait: 'production_portrait.mp4',
    brand: 'Deutsch Kompass',
    logo: path.join(REPO, 'pilot_3d/assets/deutschkompass-logo.png'),
    flag: 'AT',
    bookCover: path.join(BOOKS_DE, 'b2/listening_oeif/oeif_b2_hoeren.jpg'),
    amazonUrl: 'https://amzn.eu/d/07GfdR1Q',
    bookTitle: 'ÖIF B2 Hören – Übungsbuch',
    editionTag: 'DEZ. 2026 · EP. 2',
    kicker: '20 AUFGABEN · 3 TEILE',
    headline1: 'ÖIF B2',
    headline2: 'HÖREN',
    subline: 'Nachrichten · Interview · Kurztexte',
    chips: ['Richtig / Falsch', '0,8× Tempo'],
    palette: {
      bg: '#EFF2F6',
      panel: '#FFFFFF',
      ink: '#111D30',
      muted: '#4B5A70',
      accent: '#1D4ED8',
      accentSoft: '#E2ECFE',
      badgeBg: '#111D30',
      badgeFg: '#F8FAFC',
      accent2: '#C8102E',
      border: '#CBD5E1',
    },
    chapters: (tl) => [
      ['title', 'Start'],
      ['instruction_1', 'Teil 1 · Nachrichtensendung (Aufgaben 41–45)'],
      ['instruction_2', 'Teil 2 · Rundfunkinterview (Aufgaben 46–55)'],
      ['instruction_3', 'Teil 3 · Fünf kurze Texte (Aufgaben 56–60)'],
      ['summary_read', 'Alle 20 Lösungen (41–60)'],
      ['cta', 'Mehr Übungen im Buch'],
    ].map(([id, label]) => {
      const ev = tl.events.find(e => e.id === id);
      return ev ? `${fmtMMSS(ev.start)} ${label}` : null;
    }).filter(Boolean),
    lang: 'de',
    ytTitle: 'ÖIF B2 Hören · Komplette Hörübung (Dezember 2026, Episode 2) · 20 Aufgaben mit Lösungen',
    summaryDe: 'Komplette geführte ÖIF B2 Hörübung (Episode 2 · Dezember 2026) mit 3 Teilen und 20 Richtig/Falsch-Aussagen (41–60): 6 Kurznachrichten, ein ausführliches Radiointerview über regionale Arbeitsräume und 5 kurze Alltagstexte — mit direkten Richtig/Falsch-Lösungen.',
    hashtagsDe: '#ÖIFB2 #DeutschB2 #Hörverstehen #DeutschLernen #Österreich #B2Prüfung #DeutschKompass',
    sfxCredits: 'Soundeffekte: Mixkit Free License (start / back / remove).',
  },
  {
    id: 'fide_a2_b1_listening_2026_12_ep02',
    build: path.join(REPO, 'listening_2d/builds/fide_a2_b1_listening_02_r3'),
    videoLandscape: 'production_landscape.mp4',
    videoPortrait: 'production_portrait.mp4',
    brand: 'Deutsch Kompass',
    logo: path.join(REPO, 'pilot_3d/assets/deutschkompass-logo.png'),
    flag: 'CH',
    bookCover: path.join(REPO, 'pilot_3d/assets/fide_a2_b1_complete.png'),
    amazonUrl: 'https://amzn.eu/d/0cFUP7BV',
    bookTitle: 'fide A2-B1 Komplettband · Sprechen + Schreiben + Hören',
    editionTag: 'DEZ. 2026 · EP. 2',
    kicker: 'fide SCHWEIZ · 12 AUFGABEN',
    headline1: 'fide A2–B1',
    headline2: 'HÖREN',
    subline: 'Verstehen · Neue Bilder · Lösungen',
    chips: ['Schweizer Alltag', 'Mit Signalton'],
    palette: {
      bg: '#F8F6F2',
      panel: '#FFFFFF',
      ink: '#17191C',
      muted: '#525860',
      accent: '#D52B1E',
      accentSoft: '#FDE8E6',
      badgeBg: '#17191C',
      badgeFg: '#FFFFFF',
      accent2: '#1F6F54',
      border: '#DDD7CE',
    },
    chapters: (tl) => [
      ['title', 'Start & Erklärung'],
      ['a2_instruction', 'A2 · Anleitung (Drei Bilder)'],
      ['context_a2_besichtigung', 'A2 Situation 1 · Wohnungsbesichtigung (7–9)'],
      ['context_a2_hauswart', 'A2 Situation 2 · Hauswart & Reparatur (10–12)'],
      ['transition', 'Übergang zu B1'],
      ['context_b1_arbeit', 'B1 Situation 1 · Arbeit & Familie (13–15)'],
      ['context_b1_schule', 'B1 Situation 2 · Elterngespräch Schule (16–18)'],
      ['cta', 'fide Komplettband'],
    ].map(([id, label]) => {
      const ev = tl.events.find(e => e.id === id);
      return ev ? `${fmtMMSS(ev.start)} ${label}` : null;
    }).filter(Boolean),
    lang: 'de',
    ytTitle: 'fide A2-B1 Verstehen · Komplette Hörübung (Dezember 2026, Episode 2) · 12 Aufgaben mit Lösungen',
    summaryDe: 'Neue fide A2–B1 Hörübung (Episode 2 · Dezember 2026) auf Schweizer Standarddeutsch: 6 A2-Bildaufgaben (Wohnungsbesichtigung & Hauswart) mit neu illustrierten Bildleisten und 6 B1-Aufgaben zum mündlichen Antworten — inklusive Signalton und direkter Lösung nach jeder Aufgabe.',
    hashtagsDe: '#fideTest #DeutschSchweiz #fideA2B1 #Hörverstehen #Schweiz #DeutschLernen #DeutschKompass',
    sfxCredits: 'Soundeffekte: Mixkit Free License (remove).',
  },
  {
    id: 'tef_canada_listening_2026_12_ep02',
    build: path.join(REPO, 'listening_2d/builds/tef_canada_listening_02_r3'),
    videoLandscape: 'preview_landscape.mp4',
    videoPortrait: 'preview_portrait.mp4',
    brand: 'French Compass',
    logo: path.join(REPO, 'pilot_3d/assets/frenchcompass-logo.png'),
    flag: 'CA',
    bookCover: path.join(REPO, 'listening_2d/builds/tef_canada_listening_02_r3/source_artwork/book_cover.png'),
    amazonUrl: 'https://a.co/d/013rkncS',
    bookTitle: 'TEF Canada : Compréhension orale',
    editionTag: 'DÉC. 2026 · ÉP. 2',
    kicker: 'TEF CANADA · 16 QUESTIONS',
    headline1: 'TEF CANADA',
    headline2: 'COMPRÉHENSION ORALE',
    headline2Compact: true,
    subline: '8 types d’exercices · Correction directe',
    chips: ['Français québécois', 'Pauses officielles'],
    palette: {
      bg: '#101D33',
      panel: '#182947',
      ink: '#F8FAFC',
      muted: '#CBD5E1',
      accent: '#E11D48',
      accentSoft: 'rgba(225,29,72,0.18)',
      badgeBg: '#F8FAFC',
      badgeFg: '#101D33',
      accent2: '#F59E0B',
      border: 'rgba(255,255,255,0.16)',
      dark: true,
    },
    chapters: (tl) => [
      ['title', 'Introduction & consignes'],
      ['instruction_picture_dialogue', 'Dialogues avec illustrations (Q1–Q2)'],
      ['instruction_public_announcement', 'Annonces publiques (Q3–Q4)'],
      ['instruction_voicemail', 'Messages sur répondeur (Q5–Q6)'],
      ['instruction_street_interview', 'Micro-trottoirs (Q7–Q9)'],
      ['instruction_radio_chronicle', 'Chronique radio (Q10)'],
      ['instruction_interview', 'Interview radio (Q11–Q12)'],
      ['instruction_reportage', 'Reportage radio (Q13–Q14)'],
      ['instruction_varied_document', 'Documents audio variés (Q15–Q16)'],
      ['cta', 'Livre TEF Canada'],
    ].map(([id, label]) => {
      const ev = tl.events.find(e => e.id === id);
      return ev ? `${fmtMMSS(ev.start)} ${label}` : null;
    }).filter(Boolean),
    lang: 'fr',
    ytTitle: 'TEF Canada Compréhension Orale · Entraînement Complet (Décembre 2026, Épisode 2) · 16 Questions',
    summaryFr: 'Deuxième entraînement complet guidé pour le TEF Canada – Compréhension orale (Décembre 2026, Épisode 2) couvrant les 8 types d’exercices en 16 questions / 14 enregistrements inédits (Examen blanc 2), avec nouvelles illustrations, pauses respectant les exemples officiels et correction sonore immédiate après chaque exercice.',
    hashtagsFr: '#TEFCanada #CompréhensionOrale #ImmigrationCanada #FrançaisQuébécois #NCLC7 #ApprendreLeFrançais #FrenchCompass',
    sfxCredits: 'Effet sonore : Mixkit Free License (mixkit-software-interface-remove-2576.wav).',
  },
];

function renderYouTubeHtml(spec, logoUri, coverUri) {
  const p = spec.palette;
  const isDark = Boolean(p.dark);
  const grainOpacity = isDark ? '0.045' : '0.035';
  const gridStroke = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(20,30,25,0.055)';
  const chipBg = isDark ? 'rgba(255,255,255,0.10)' : '#FFFFFF';
  const chipBorder = isDark ? 'rgba(255,255,255,0.22)' : p.border;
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
      background-size: 80px 80px;
    }
    .accent-rail {
      position: absolute; top: 0; left: 0; bottom: 0; width: 22px; background: ${p.accent};
    }
    .grain {
      position: absolute; inset: 0; opacity: ${grainOpacity}; pointer-events: none;
      background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
    }
    .canvas {
      position: relative; z-index: 2; width: 100%; height: 100%;
      padding: 68px 88px 88px 104px;
      display: grid; grid-template-columns: 1.18fr 0.82fr; gap: 48px; align-items: center;
    }
    .left { display: flex; flex-direction: column; gap: 26px; align-items: flex-start; }
    .top-bar { display: flex; align-items: center; gap: 18px; }
    .brand-pill {
      display: inline-flex; align-items: center; gap: 12px;
      padding: 10px 20px 10px 12px; border-radius: 999px;
      background: ${isDark ? 'rgba(255,255,255,0.10)' : '#FFFFFF'};
      border: 2px solid ${p.border};
      box-shadow: 0 4px 14px rgba(0,0,0,0.06);
    }
    .brand-pill img { width: 42px; height: 42px; border-radius: 50%; object-fit: cover; }
    .brand-pill span { font-size: 26px; font-weight: 800; letter-spacing: -0.01em; color: ${p.ink}; }
    .edition-pill {
      padding: 11px 22px; border-radius: 10px;
      background: ${p.badgeBg}; color: ${p.badgeFg};
      font-size: 24px; font-weight: 900; letter-spacing: 0.08em;
    }
    .kicker {
      display: inline-flex; align-items: center; gap: 14px;
      font-size: 32px; font-weight: 800; letter-spacing: 0.09em;
      color: ${isDark ? '#FDE047' : p.accent};
      margin-top: 8px;
    }
    .headline {
      font-size: 136px; font-weight: 900; line-height: 0.96; letter-spacing: -0.03em;
      color: ${p.ink};
    }
    .headline .line2 {
      display: inline-block; margin-top: 12px;
      padding: 8px 24px 12px; border-radius: 18px;
      background: ${p.accent}; color: #FFFFFF;
      font-size: ${spec.headline2Compact ? '76px' : '136px'};
      line-height: ${spec.headline2Compact ? '1.08' : '0.96'};
    }
    .subline {
      font-size: 40px; font-weight: 700; color: ${subFg}; line-height: 1.25; margin-top: 6px;
    }
    .bottom-row {
      display: flex; align-items: center; gap: 16px; margin-top: 8px; flex-wrap: wrap;
    }
    .chip {
      display: inline-flex; align-items: center; gap: 10px;
      padding: 13px 24px; border-radius: 12px;
      background: ${chipBg}; border: 2px solid ${chipBorder};
      font-size: 27px; font-weight: 800; color: ${chipFg};
    }
    .right {
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      position: relative; padding-bottom: 42px;
    }
    .book-stage {
      position: relative; padding: 34px 44px;
      border-radius: 32px;
      background: ${isDark ? 'rgba(255,255,255,0.06)' : '#FFFFFF'};
      border: 2.5px solid ${p.border};
      box-shadow: 0 24px 60px rgba(0,0,0,${isDark ? '0.35' : '0.10'});
      display: flex; flex-direction: column; align-items: center; gap: 20px;
    }
    .book-cover {
      width: 440px; height: 640px; object-fit: contain; border-radius: 12px;
      transform: rotate(-2.2deg);
      filter: drop-shadow(0 26px 28px rgba(0,0,0,${isDark ? '0.50' : '0.24'}));
    }
    .audio-bar {
      display: flex; align-items: center; gap: 14px;
      color: ${isDark ? '#FDE047' : p.accent};
      font-size: 24px; font-weight: 800; letter-spacing: 0.04em;
    }
  </style></head><body>
    <div class="grid-bg"></div>
    <div class="accent-rail"></div>
    <div class="grain"></div>
    <div class="canvas">
      <div class="left">
        <div class="top-bar">
          <div class="brand-pill">
            <img src="${logoUri}" alt="${spec.brand}">
            <span>${spec.brand}</span>
          </div>
          ${FLAG_SVG[spec.flag]}
          <div class="edition-pill">${spec.editionTag}</div>
        </div>
        <div class="kicker">${HEADPHONES_SVG}<span>${spec.kicker}</span></div>
        <div class="headline">
          <div>${spec.headline1}</div>
          <div class="line2">${spec.headline2}</div>
        </div>
        <div class="subline">${spec.subline}</div>
        <div class="bottom-row">
          ${spec.chips.map(c => `<div class="chip">${c}</div>`).join('')}
        </div>
      </div>
      <div class="right">
        <div class="book-stage">
          <img class="book-cover" src="${coverUri}" alt="${spec.bookTitle}">
          <div class="audio-bar">
            ${WAVEFORM_SVG(isDark ? '#FDE047' : p.accent)}
          </div>
        </div>
      </div>
    </div>
  </body></html>`;
}

function renderPortraitHtml(spec, logoUri, coverUri) {
  const p = spec.palette;
  const isDark = Boolean(p.dark);
  const grainOpacity = isDark ? '0.045' : '0.035';
  const gridStroke = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(20,30,25,0.055)';
  const subFg = isDark ? '#DCE6F5' : p.muted;

  // All essential content strictly centered inside x=[110..970], y=[495..1405]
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
    .top-bar-accent { position: absolute; top: 0; left: 0; right: 0; height: 20px; background: ${p.accent}; }
    .bot-bar-accent { position: absolute; bottom: 0; left: 0; right: 0; height: 20px; background: ${p.accent}; }
    .grain {
      position: absolute; inset: 0; opacity: ${grainOpacity}; pointer-events: none;
      background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
    }
    .safe-core {
      position: absolute; left: 110px; top: 500px; width: 860px; height: 900px;
      border-radius: 34px;
      background: ${isDark ? 'rgba(24,41,71,0.94)' : '#FFFFFF'};
      border: 3px solid ${p.border};
      box-shadow: 0 24px 60px rgba(0,0,0,${isDark ? '0.40' : '0.10'});
      padding: 36px 40px;
      display: flex; flex-direction: column; align-items: center; justify-content: space-between;
      text-align: center;
      z-index: 5;
    }
    .meta-row {
      display: flex; align-items: center; justify-content: center; gap: 14px;
    }
    .brand-mini {
      display: inline-flex; align-items: center; gap: 10px;
      padding: 8px 16px 8px 10px; border-radius: 999px;
      background: ${isDark ? 'rgba(255,255,255,0.10)' : p.bg};
      border: 1.5px solid ${p.border};
    }
    .brand-mini img { width: 34px; height: 34px; border-radius: 50%; object-fit: cover; }
    .brand-mini span { font-size: 22px; font-weight: 800; color: ${p.ink}; }
    .ed-badge {
      padding: 9px 16px; border-radius: 9px;
      background: ${p.badgeBg}; color: ${p.badgeFg};
      font-size: 20px; font-weight: 900; letter-spacing: 0.07em;
    }
    .headline-wrap { display: flex; flex-direction: column; align-items: center; gap: 10px; }
    .kicker {
      font-size: 23px; font-weight: 800; letter-spacing: 0.10em;
      color: ${isDark ? '#FDE047' : p.accent};
    }
    .h1 {
      font-size: 92px; font-weight: 900; line-height: 0.96; letter-spacing: -0.03em; color: ${p.ink};
    }
    .h2 {
      display: inline-block; padding: 8px 24px 10px; border-radius: 14px;
      background: ${p.accent}; color: #FFFFFF;
      font-size: ${spec.headline2Compact ? '48px' : '62px'}; font-weight: 900; line-height: 1.06; letter-spacing: -0.02em;
    }
    .subline { font-size: 28px; font-weight: 700; color: ${subFg}; }
    .book-row {
      display: flex; align-items: center; justify-content: center; gap: 28px;
      width: 100%; padding: 18px 24px; border-radius: 22px;
      background: ${isDark ? 'rgba(255,255,255,0.06)' : p.bg};
      border: 2px solid ${p.border};
    }
    .book-row img {
      width: 185px; height: 268px; object-fit: contain; border-radius: 8px;
      transform: rotate(-2deg);
      filter: drop-shadow(0 12px 18px rgba(0,0,0,0.22));
    }
    .book-info { display: flex; flex-direction: column; align-items: flex-start; text-align: left; gap: 12px; }
    .chip {
      padding: 9px 18px; border-radius: 10px;
      background: ${isDark ? 'rgba(255,255,255,0.12)' : '#FFFFFF'};
      border: 1.5px solid ${p.border};
      font-size: 24px; font-weight: 800; color: ${p.ink};
    }
  </style></head><body>
    <div class="grid-bg"></div>
    <div class="top-bar-accent"></div>
    <div class="bot-bar-accent"></div>
    <div class="grain"></div>
    <div id="safe-core" class="safe-core">
      <div class="meta-row">
        <div class="brand-mini"><img src="${logoUri}" alt="${spec.brand}"><span>${spec.brand}</span></div>
        ${FLAG_SVG[spec.flag]}
        <div class="ed-badge">${spec.editionTag}</div>
      </div>
      <div class="headline-wrap">
        <div class="kicker">${spec.kicker}</div>
        <div class="h1">${spec.headline1}</div>
        <div class="h2">${spec.headline2}</div>
        <div class="subline">${spec.subline}</div>
      </div>
      <div class="book-row">
        <img src="${coverUri}" alt="${spec.bookTitle}">
        <div class="book-info">
          ${spec.chips.map(c => `<div class="chip">${c}</div>`).join('')}
          <div>${WAVEFORM_SVG(isDark ? '#FDE047' : p.accent)}</div>
        </div>
      </div>
    </div>
  </body></html>`;
}

function buildPostTexts(spec, tl) {
  const chapters = spec.chapters(tl);
  if (spec.lang === 'fr') {
    const yt = `${spec.ytTitle}

${spec.summaryFr}

⏱️ Chapitres :
${chapters.join('\n')}

📖 Livre complet sur Amazon (${spec.bookTitle}) :
${spec.amazonUrl}

ℹ️ Entraînement guidé indépendant de ${spec.brand} (voix de narration générées par IA ; enregistrements d'exercices issus de notre livre).
${spec.sfxCredits}

${spec.hashtagsFr}
`;
    const ig = `🎧 ${spec.headline1} · ${spec.headline2} (${spec.editionTag})

${spec.summaryFr}

📖 Livre complet sur Amazon : lien dans la bio !
${spec.amazonUrl}

Enregistre ce post pour réviser et abonne-toi à ${spec.brand} ! 🔔

Entraînement guidé indépendant de ${spec.brand} (narration générée par IA). ${spec.sfxCredits}

${spec.hashtagsFr}
`;
    const tt = `🎧 ${spec.headline1} · ${spec.headline2} (${spec.editionTag})
Tu vises le NCLC 7+ au TEF Canada ? Teste ta compréhension orale avec 16 nouvelles questions sur les 8 types d'exercices et correction immédiate !

📖 Livre complet sur Amazon (lien en bio) : ${spec.amazonUrl}
Abonne-toi à ${spec.brand} pour les prochains entraînements !

Entraînement guidé indépendant de ${spec.brand} (narration générée par IA). ${spec.sfxCredits}

${spec.hashtagsFr}
`;
    return {yt, ig, tt};
  }

  const yt = `${spec.ytTitle}

${spec.summaryDe}

⏱️ Kapitel:
${chapters.join('\n')}

📖 Übungsbuch auf Amazon (${spec.bookTitle}):
${spec.amazonUrl}

ℹ️ Unabhängige geführte Hörübung von ${spec.brand} (KI-generierte Stimmen; kein offizieller Prüfungstest).
${spec.sfxCredits}

${spec.hashtagsDe}
`;
  const ig = `🎧 ${spec.headline1} · ${spec.headline2} (${spec.editionTag})

${spec.summaryDe}

📖 Das komplette Übungsbuch auf Amazon – Link in der Bio!
${spec.amazonUrl}

Speichere dir den Beitrag zum Wiederholen & folge ${spec.brand}! 🔔

Unabhängige geführte Hörübung von ${spec.brand} (KI-generierte Stimmen). ${spec.sfxCredits}

${spec.hashtagsDe}
`;
  const tt = `🎧 ${spec.headline1} · ${spec.headline2} (${spec.editionTag})
Bereit für die Hörprüfung? Teste dein Hörverstehen mit komplett neuen Aufgaben, echten Pausen und direkten Lösungen!

📖 Übungsbuch auf Amazon (Link in der Bio): ${spec.amazonUrl}
Folge ${spec.brand} für mehr Deutsch- und Prüfungstraining!

Unabhängige geführte Hörübung von ${spec.brand} (KI-generierte Stimmen). ${spec.sfxCredits}

${spec.hashtagsDe}
`;
  return {yt, ig, tt};
}

function buildProofSheet(ytJpg, igJpg, proofJpg) {
  const py = '/home/ronggong/lang/german/.venvs/qwen-tts-test/bin/python';
  const script = `
from PIL import Image, ImageDraw
yt = Image.open(${JSON.stringify(ytJpg)}).convert("RGB")
ig = Image.open(${JSON.stringify(igJpg)}).convert("RGB")

canvas = Image.new("RGB", (1620, 960), "#181B20")
draw = ImageDraw.Draw(canvas)

# 1. Main 16:9 YouTube preview (960x540) + timestamp/chapter safe boxes
yt_main = yt.resize((960, 540), Image.Resampling.LANCZOS)
canvas.paste(yt_main, (24, 36))
draw.text((24, 14), "YouTube 1920x1080 (timestamp/chapter guards in red)", fill="#E2E8F0")
draw.rectangle([24 + 800, 36 + 460, 24 + 960, 36 + 540], outline="#EF4444", width=2)
draw.rectangle([24, 36 + 480, 24 + 130, 36 + 540], outline="#EF4444", width=2)

# 2. Mobile 168x94 squint test + Grayscale B&W contrast test
yt_sq = yt.resize((168, 94), Image.Resampling.LANCZOS)
canvas.paste(yt_sq, (24, 616))
draw.text((24, 594), "168x94 mobile squint test", fill="#E2E8F0")

yt_bw = yt.convert("L").convert("RGB").resize((480, 270), Image.Resampling.LANCZOS)
canvas.paste(yt_bw, (240, 616))
draw.text((240, 594), "Grayscale B&W contrast check", fill="#E2E8F0")

# 3. 9:16 Portrait cover (486x864) with 1:1 square & zoomed-square crop overlays
ig_main = ig.resize((486, 864), Image.Resampling.LANCZOS)
ox, oy = 1040, 48
canvas.paste(ig_main, (ox, oy))
draw.text((ox, 20), "9:16 Cover (green=1:1, yellow=zoomed 1:1, cyan=4:5)", fill="#E2E8F0")
s = 486 / 1080
draw.rectangle([ox + 0, oy + round(420*s), ox + 486, oy + round(1500*s)], outline="#22C55E", width=3)
draw.rectangle([ox + round(54*s), oy + round(474*s), ox + round(1026*s), oy + round(1446*s)], outline="#FACC15", width=2)
draw.rectangle([ox + 0, oy + round(285*s), ox + 486, oy + round(1635*s)], outline="#38BDF8", width=2)

canvas.save(${JSON.stringify(proofJpg)}, quality=92, subsampling=0)
`;
  const r = spawnSync(py, ['-c', script], {encoding: 'utf8'});
  if (r.status !== 0) throw new Error(r.stderr || 'proof sheet failed');
}

async function main() {
  const browser = await puppeteer.launch({
    executablePath: resolveChrome(),
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu', '--force-color-profile=srgb'],
  });
  try {
    const page = await browser.newPage();
    for (const spec of SPECS) {
      const outDir = path.join(REPO, 'posts', spec.id);
      await mkdir(outDir, {recursive: true});
      const tl = JSON.parse(await readFile(path.join(spec.build, 'timeline.json'), 'utf8'));
      const logoUri = fileDataUri(spec.logo);
      const coverUri = fileDataUri(spec.bookCover);

      // 1. Render 1920x1080 YouTube thumbnail
      await page.setViewport({width: 1920, height: 1080, deviceScaleFactor: 1});
      await page.setContent(renderYouTubeHtml(spec, logoUri, coverUri), {waitUntil: 'load'});
      await page.evaluate(() => document.fonts.ready);
      const ytJpg = path.join(outDir, 'youtube-thumbnail.jpg');
      await page.screenshot({path: ytJpg, type: 'jpeg', quality: 92});

      // 2. Render 1080x1920 Instagram/TikTok cover + assert 1:1 & zoomed_square containment
      await page.setViewport({width: 1080, height: 1920, deviceScaleFactor: 1});
      await page.setContent(renderPortraitHtml(spec, logoUri, coverUri), {waitUntil: 'load'});
      await page.evaluate(() => document.fonts.ready);
      const box = await page.evaluate(() => {
        const r = document.querySelector('#safe-core').getBoundingClientRect();
        return [Math.round(r.x), Math.round(r.y), Math.round(r.x + r.width), Math.round(r.y + r.height)];
      });
      const cx = (box[0] + box[2]) / 2;
      assert.ok(Math.abs(cx - 540) <= 2, `${spec.id}: portrait core not centered (cx=${cx})`);
      assert.ok(box[0] >= 54 && box[1] >= 474 && box[2] <= 1026 && box[3] <= 1446,
        `${spec.id}: portrait core ${JSON.stringify(box)} exceeds zoomed_square`);

      const igJpg = path.join(outDir, 'instagram-cover.jpg');
      const ttJpg = path.join(outDir, 'tiktok-cover.jpg');
      await page.screenshot({path: igJpg, type: 'jpeg', quality: 92});
      fs.copyFileSync(igJpg, ttJpg);

      // 3. Proof sheet (16:9 + 168x94 squint + B&W + 9:16 crop overlays)
      const proofJpg = path.join(outDir, 'proof-sheet.jpg');
      buildProofSheet(ytJpg, igJpg, proofJpg);

      // 4. Platform post descriptions
      const {yt, ig, tt} = buildPostTexts(spec, tl);
      await writeFile(path.join(outDir, 'youtube.txt'), yt, 'utf8');
      await writeFile(path.join(outDir, 'instagram.txt'), ig, 'utf8');
      await writeFile(path.join(outDir, 'tiktok.txt'), tt, 'utf8');

      // 5. Publication manifest
      const manifest = {
        id: spec.id,
        edition: spec.editionTag,
        source_build: spec.build,
        videos: {
          landscape: path.join(spec.build, spec.videoLandscape),
          portrait: path.join(spec.build, spec.videoPortrait),
        },
        amazon_url: spec.amazonUrl,
        portrait_core_box: box,
        assets: {
          'youtube-thumbnail.jpg': {sha256: sha256(ytJpg), bytes: fs.statSync(ytJpg).size},
          'instagram-cover.jpg': {sha256: sha256(igJpg), bytes: fs.statSync(igJpg).size},
          'tiktok-cover.jpg': {sha256: sha256(ttJpg), bytes: fs.statSync(ttJpg).size},
          'proof-sheet.jpg': {sha256: sha256(proofJpg), bytes: fs.statSync(proofJpg).size},
        },
        uploaded: false,
      };
      await writeFile(path.join(outDir, 'publication_manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
      console.log(`Generated ${spec.id}: YT ${(manifest.assets['youtube-thumbnail.jpg'].bytes / 1024).toFixed(0)}KB, IG/TT ${(manifest.assets['instagram-cover.jpg'].bytes / 1024).toFixed(0)}KB, box=${JSON.stringify(box)}`);
    }
  } finally {
    await browser.close();
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
