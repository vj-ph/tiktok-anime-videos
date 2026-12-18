#!/usr/bin/env node
/**
 * Generate editorial Live2D thumbnails (1920x1080 YouTube, 1080x1920 IG/TikTok),
 * proof sheets with YouTube Feed Test, SEO-packaged posts (youtube.txt with >=10s auto-chapters,
 * instagram.txt, tiktok.txt, seo_pack.md), and publication_manifest.json for all 3
 * December 2026 Live2D Speaking Simulations inside posts/speaking_2026_12_ep02/.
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
const BUNDLE = path.join(REPO, 'posts', 'speaking_2026_12_ep02');
const PROD_DIR = path.join(STUDIO, 'build', 'december_speaking_production');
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

const MIC_SVG = `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>`;

const WAVEFORM_SVG = (color) => `<svg viewBox="0 0 164 26" width="164" height="26" fill="${color}" opacity="0.9">
  ${[8,14,22,12,24,18,10,22,26,16,12,20,24,14,10,18,22,14,10,16,12].map((h, i) =>
    `<rect x="${i * 7.8}" y="${(26 - h) / 2}" width="4.4" height="${h}" rx="2.2"/>`
  ).join('')}
</svg>`;

const SPECS = [
  {
    exam: 'oeif_b1',
    postDir: 'oeif_b1_speaking_2026_12_ep02',
    brand: 'Deutsch Kompass',
    logo: path.join(STUDIO, 'assets/logo.png'),
    flag: 'AT',
    bookCover: path.join(STUDIO, 'assets/speaking_dec/cover_oeif_b1_complete.jpg'),
    amazonUrl: 'https://amzn.eu/d/04TAwoKL',
    bookTitle: 'ÖIF B1 Komplettband · Sprechen + Schreiben + Hören',
    editionTag: 'DEZ. 2026',
    kicker: 'TEIL 1 · 2 · 3',
    headline1: 'ÖIF B1',
    headline2: 'SPRECHEN',
    subline: 'Prüfungssimulation',
    heroBack: path.join(STUDIO, 'assets/samir_cutout.png'),
    heroFront: path.join(STUDIO, 'assets/lea_cutout.png'),
    palette: {
      bg: '#F5EEE3', slatDark: '#2B3A48', slatWood: '#C49566',
      ink: '#1B232B', muted: '#4E5863', accent: '#B91C2E',
      badgeBg: '#1E2A36', badgeFg: '#FAF6EE', border: '#D9CEBC',
    },
    chapters: (d) => buildYouTubeChapters(d, [
      ['opening', 'Teil 1 · Sich vorstellen (Lea & Samir)'],
      ['t2_intro', 'Teil 2 · Bildbeschreibung (Stadtbibliothek)'],
      ['t2_q1', 'Teil 2 · Prüfer-Nachfragen'],
      ['t3_intro', 'Teil 3 · Gemeinsam planen (Lern- & Kochnachmittag)'],
      ['cta', 'ÖIF B1 Übungsbuch'],
    ]),
    lang: 'de',
    primaryKeyword: 'ÖIF B1 Sprechen',
    ytTitle: 'ÖIF B1 Sprechen: Teil 1, 2 & 3 Prüfungssimulation',
    abTitles: [
      { variant: 'A (Primary · Search-First)', title: 'ÖIF B1 Sprechen: Teil 1, 2 & 3 Prüfungssimulation', goal: 'Search + Browse lead' },
      { variant: 'B (Outcome / Readiness)', title: 'Bestehst du ÖIF B1 Sprechen? Komplette Prüfung (Dez. 2026)', goal: 'Browse CTR (Test & Compare)' },
      { variant: 'C (Format / Österreich)', title: 'ÖIF B1 Mündliche Prüfung Österreich: Lea & Samir (Teil 1–3)', goal: 'Regional intent + Cast recognition' },
    ],
    snippet150: 'Übe ÖIF B1 Sprechen wie in der echten Integrationsprüfung in Österreich: Teil 1 Sich vorstellen, Teil 2 Bildbeschreibung & Teil 3 Gemeinsam planen.',
    bodyText: 'In dieser kompletten ÖIF B1 Sprechen Prüfungssimulation (Dezember 2026) begleiten dich Prüferin, Lea und Samir durch alle drei Teile der mündlichen Integrationsprüfung B1:\n\n• Teil 1: Sich vorstellen mit natürlichen Prüfer-Nachfragen\n• Teil 2: Bildbeschreibung (Stadtbibliothek im Winter), eigene Erfahrung & Fragen\n• Teil 3: Gemeinsam einen Lern- und Kochnachmittag vor der Prüfung planen\n\nAlle Dialoge sind neu entwickelt, auf österreichischem Deutsch gesprochen und mit wortgenauer Markierung zum Mitsprechen versehen.',
    ytHashtags: ['#ÖIFB1', '#ÖIFB1Sprechen', '#DeutschB1', '#Integrationsprüfung', '#DeutschKompass'],
    ytTags: 'ÖIF B1 Sprechen, ÖIF B1 Sprechen Prüfungssimulation, ÖIF B1 mündliche Prüfung, ÖIF B1 Bildbeschreibung, ÖIF B1 gemeinsam etwas planen, Integrationsprüfung B1 Österreich, Deutsch B1 Sprechen, Deutsch Kompass',
    shortHook: 'Bestehst du ÖIF B1 Sprechen? Übe alle 3 Teile mit Lea & Samir auf Österreichisch!',
  },
  {
    exam: 'fide',
    postDir: 'fide_a2_b1_speaking_2026_12_ep02',
    brand: 'Deutsch Kompass',
    logo: path.join(STUDIO, 'assets/logo.png'),
    flag: 'CH',
    bookCover: path.join(STUDIO, 'assets/dec/cover_fide.png'),
    amazonUrl: 'https://amzn.eu/d/0cFUP7BV',
    bookTitle: 'fide A2-B1 Komplettband · Sprechen + Schreiben + Hören',
    editionTag: 'DEZEMBER 2026',
    kicker: 'fide SCHWEIZ',
    headline1: 'fide A2-B1',
    headline2: 'SPRECHEN',
    subline: 'Prüfungssimulation',
    heroBack: path.join(STUDIO, 'assets/prueferin_cutout.png'),
    heroFront: path.join(STUDIO, 'assets/samir_cutout.png'),
    palette: {
      bg: '#F6F0E6', slatDark: '#26343F', slatWood: '#C59668',
      ink: '#181C20', muted: '#505860', accent: '#D52B1E',
      badgeBg: '#1C2228', badgeFg: '#FFFFFF', border: '#DCD2C3',
    },
    chapters: (d) => buildYouTubeChapters(d, [
      ['opening', 'A2 · Aufgabe 1 · Situationsbeschreibung (Gemeinde)'],
      ['a2_tel_intro', 'A2 · Aufgabe 2 · Telefonat (Einwohnerkontrolle)'],
      ['a2_g_q1', 'A2 · Aufgabe 3 · Persönliches Gespräch'],
      ['b1_route_q', 'Niveauberatung & B1 Themenwahl'],
      ['b1_q1', 'B1 · Gespräch: Weiterbildung und Lernen'],
      ['cta', 'fide A2-B1 Komplettband'],
    ]),
    lang: 'de',
    primaryKeyword: 'fide A2-B1 Sprechen',
    ytTitle: 'fide A2-B1 Sprechen (Schweiz): Komplette Simulation',
    abTitles: [
      { variant: 'A (Primary · Search-First)', title: 'fide A2-B1 Sprechen (Schweiz): Komplette Simulation', goal: 'Search + Browse lead' },
      { variant: 'B (Outcome / Readiness)', title: 'Bestehst du fide A2-B1 Sprechen? Bild, Telefonat & B1-Teil', goal: 'Browse CTR (Test & Compare)' },
      { variant: 'C (Edition / Swiss)', title: 'fide Test Sprechen A2-B1 Dezember 2026 · Schweizer Stimmen', goal: 'Freshness + Regional authenticity' },
    ],
    snippet150: 'Trainiere fide A2-B1 Sprechen nach dem offiziellen Ablauf in der Schweiz: A2 Bildbeschreibung, Telefonat, Gespräch, B1-Wahl und B1-Diskussion.',
    bodyText: 'Diese vollständige fide Test Sprechen Prüfungssimulation (Dezember 2026) auf Schweizer Standarddeutsch zeigt den realistischen A2-zu-B1-Verlauf:\n\n• A2 Aufgabe 1: Situationsbeschreibung (Einwohnerkontrolle / Gemeinde)\n• A2 Aufgabe 2: Rollenspiel Telefonat (Anmeldetermin in Winterthur vereinbaren)\n• A2 Aufgabe 3: Persönliches Gespräch zu Behörden im Alltag\n• Übergang: Niveauberatung & freie Themenwahl auf Niveau B1\n• B1 Gespräch: Weiterbildung und Lernen (Erfahrung, Ablauf, Vor-/Nachteile, hypothetische Situation).',
    ytHashtags: ['#fideTest', '#fideSprechen', '#DeutschSchweiz', '#fideA2B1', '#DeutschKompass'],
    ytTags: 'fide A2-B1 Sprechen, fide Test Sprechen Schweiz, fide Prüfungssimulation A2 B1, fide A2 Telefonat Bildbeschreibung, fide B1 Gespräch Weiterbildung, Deutsch Schweiz fide, Deutsch Kompass',
    shortHook: 'Machst du den fide Test in der Schweiz? Übe den kompletten A2-B1 Sprechen-Ablauf!',
  },
  {
    exam: 'tef',
    postDir: 'tef_canada_speaking_2026_12_ep02',
    brand: 'French Compass',
    logo: path.join(STUDIO, 'assets/dec/logo_fr.png'),
    flag: 'CA',
    bookCover: path.join(STUDIO, 'assets/speaking_dec/cover_tef_speaking.jpg'),
    amazonUrl: 'https://a.co/d/01FdtRDW',
    bookTitle: 'TEF Canada : Expression orale et écrite',
    editionTag: 'DÉCEMBRE 2026',
    kicker: 'SECTIONS A & B',
    headline1: 'TEF CANADA',
    headline2: 'EXPRESSION ORALE',
    headline2Compact: true,
    subline: 'Simulation d’examen',
    heroBack: path.join(STUDIO, 'assets/samir_cutout.png'),
    heroFront: path.join(STUDIO, 'assets/lea_cutout.png'),
    palette: {
      bg: '#F6F1EA', slatDark: '#2A333C', slatWood: '#C69767',
      ink: '#171C24', muted: '#4B5563', accent: '#C8102E',
      badgeBg: '#1D2733', badgeFg: '#FAF7F2', border: '#DDD3C5',
    },
    chapters: (d) => buildYouTubeChapters(d, [
      ['opening', 'Section A · Annonce (Club de patinage · Montréal)'],
      ['a01', 'Section A · Dialogue complet (Obtenir des informations)'],
      ['sec_b_intro', 'Section B · Annonce (Cuisine collective · Rosemont)'],
      ['b01', 'Section B · Dialogue complet (Convaincre un ami)'],
      ['cta', 'Livre TEF Canada'],
    ]),
    lang: 'fr',
    primaryKeyword: 'TEF Canada Expression orale',
    ytTitle: 'TEF Canada Expression orale : Sections A et B (NCLC 7+)',
    abTitles: [
      { variant: 'A (Primary · Search-First)', title: 'TEF Canada Expression orale : Sections A et B (NCLC 7+)', goal: 'Search + Browse lead' },
      { variant: 'B (Outcome / Readiness)', title: 'Objectif NCLC 7+ : Simulation TEF Canada Expression orale', goal: 'Browse CTR (Test & Compare)' },
      { variant: 'C (Edition / Quebec)', title: 'TEF Canada Expression orale Déc. 2026 · Français québécois', goal: 'Freshness + Quebec accent' },
    ],
    snippet150: 'Réussis le TEF Canada Expression orale (NCLC 7+) : simulation complète Section A (questions) et Section B (convaincre un ami) en français québécois.',
    bodyText: 'Entraîne-toi avec cette simulation complète du TEF Canada Expression orale (Décembre 2026) réalisée en français québécois par Léa et Samir :\n\n• Section A (Obtenir des informations) : appel téléphonique au club de patinage du parc Saint-Laurent à Montréal (horaires, tarifs, sécurité, essai gratuit)\n• Section B (Convaincre un ami) : inviter un ami réticent à une cuisine collective bénévole d’hiver à Rosemont en répondant à 4 objections concrètes.\n\nSous-titres synchronisés mot à mot pour mémoriser les tournures naturelles NCLC 7 et NCLC 8.',
    ytHashtags: ['#TEFCanada', '#ExpressionOrale', '#NCLC7', '#FrançaisQuébécois', '#FrenchCompass'],
    ytTags: 'TEF Canada Expression orale, simulation TEF Canada expression orale, TEF Canada Section A Section B, TEF Canada NCLC 7, français québécois TEF, convaincre un ami TEF, immigration Canada français, French Compass',
    shortHook: 'Tu vises le NCLC 7+ au TEF Canada ? Regarde cette simulation complète Sections A & B !',
  },
];

function renderYouTubeHtml(spec, logoUri, coverUri, backUri, frontUri) {
  const p = spec.palette;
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
        linear-gradient(to right, rgba(30,25,18,0.045) 1px, transparent 1px),
        linear-gradient(to bottom, rgba(30,25,18,0.045) 1px, transparent 1px);
      background-size: 76px 76px;
    }
    .studio-slats {
      position: absolute; top: 0; right: 0; bottom: 0; width: 760px;
      background: repeating-linear-gradient(
        to right,
        ${p.slatWood} 0px, ${p.slatWood} 28px,
        ${p.slatDark} 28px, ${p.slatDark} 46px
      );
      opacity: 0.88;
      border-left: 6px solid ${p.accent};
    }
    .studio-slats::after {
      content: ''; position: absolute; inset: 0;
      background: linear-gradient(180deg, rgba(255,248,235,0.10) 0%, rgba(18,24,30,0.22) 100%);
    }
    .accent-rail { position: absolute; top: 0; left: 0; bottom: 0; width: 22px; background: ${p.accent}; z-index: 3; }
    .grain {
      position: absolute; inset: 0; opacity: 0.032; pointer-events: none; z-index: 20;
      background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
    }
    .left {
      position: absolute; left: 84px; top: 96px; width: 1020px; z-index: 6;
      display: flex; flex-direction: column; gap: 28px; align-items: flex-start;
    }
    .top-bar { display: flex; align-items: center; gap: 16px; }
    .brand-pill {
      display: inline-flex; align-items: center; gap: 12px;
      padding: 10px 20px 10px 12px; border-radius: 999px;
      background: #FFFFFF; border: 2px solid ${p.border}; box-shadow: 0 5px 16px rgba(0,0,0,0.08);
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
      font-size: 34px; font-weight: 800; letter-spacing: 0.09em; color: ${p.accent}; margin-top: 8px;
    }
    .headline {
      font-size: 144px; font-weight: 900; line-height: 0.96; letter-spacing: -0.03em; color: ${p.ink};
    }
    .headline .line2 {
      display: inline-block; margin-top: 20px;
      padding: ${spec.headline2Compact ? '24px 36px 20px' : '28px 42px 24px'};
      border-radius: 22px; background: ${p.accent}; color: #FFFFFF;
      font-size: ${spec.headline2Compact ? '74px' : '122px'};
      line-height: 1.12;
    }
    .subline { font-size: 46px; font-weight: 800; color: ${p.muted}; line-height: 1.22; margin-top: 6px; }

    /* Dual Live2D speaking cast hero on the right studio slats */
    .char-back {
      position: absolute; right: 325px; bottom: -55px; height: 920px; width: auto; z-index: 7;
      filter: drop-shadow(0 16px 30px rgba(15, 22, 28, 0.30));
    }
    .char-front {
      position: absolute; right: -22px; bottom: -45px; height: 960px; width: auto; z-index: 9;
      filter: drop-shadow(0 18px 34px rgba(15, 22, 28, 0.38));
    }
    .book-card {
      position: absolute; left: 865px; bottom: 72px; z-index: 12;
      background: #FFFFFF; border: 3px solid ${p.border}; border-radius: 22px;
      padding: 14px 16px 12px; box-shadow: 0 22px 46px rgba(0,0,0,0.22);
      display: flex; flex-direction: column; align-items: center; gap: 8px;
      transform: rotate(-3deg);
    }
    .book-card img {
      width: 220px; height: 318px; object-fit: contain; border-radius: 8px;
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
      <div class="kicker">${MIC_SVG}<span>${spec.kicker}</span></div>
      <div class="headline">
        <div>${spec.headline1}</div>
        <div class="line2">${spec.headline2}</div>
      </div>
      <div class="subline">${spec.subline}</div>
    </div>
    <img class="char-back" src="${backUri}" alt="" />
    <img class="char-front" src="${frontUri}" alt="" />
    <div class="book-card">
      <img src="${coverUri}" alt="${spec.bookTitle}" />
      ${WAVEFORM_SVG(p.accent)}
    </div>
  </body></html>`;
}

function renderPortraitHtml(spec, logoUri, coverUri, backUri, frontUri) {
  const p = spec.palette;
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
        linear-gradient(to right, rgba(30,25,18,0.045) 1px, transparent 1px),
        linear-gradient(to bottom, rgba(30,25,18,0.045) 1px, transparent 1px);
      background-size: 64px 64px;
    }
    .slats-right {
      position: absolute; top: 0; right: 0; bottom: 0; width: 220px;
      background: repeating-linear-gradient(to right, ${p.slatWood} 0px, ${p.slatWood} 22px, ${p.slatDark} 22px, ${p.slatDark} 36px);
      opacity: 0.80;
    }
    .top-bar-accent { position: absolute; top: 0; left: 0; right: 0; height: 20px; background: ${p.accent}; z-index: 4; }
    .bot-bar-accent { position: absolute; bottom: 0; left: 0; right: 0; height: 20px; background: ${p.accent}; z-index: 4; }
    .grain {
      position: absolute; inset: 0; opacity: 0.032; pointer-events: none; z-index: 20;
      background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
    }
    .safe-core {
      position: absolute; left: 100px; top: 495px; width: 880px; height: 910px;
      border-radius: 34px; overflow: hidden; background: #FFFFFF;
      border: 3px solid ${p.border}; box-shadow: 0 24px 60px rgba(0,0,0,0.12);
      padding: 32px 36px 0;
      display: flex; flex-direction: column; align-items: center; justify-content: space-between;
      text-align: center; z-index: 6;
    }
    .meta-row { display: flex; align-items: center; justify-content: center; gap: 14px; }
    .brand-mini {
      display: inline-flex; align-items: center; gap: 10px;
      padding: 7px 16px 7px 10px; border-radius: 999px; background: ${p.bg}; border: 1.5px solid ${p.border};
    }
    .brand-mini img { width: 32px; height: 32px; border-radius: 50%; object-fit: cover; }
    .brand-mini span { font-size: 21px; font-weight: 800; color: ${p.ink}; }
    .ed-badge {
      padding: 8px 16px; border-radius: 9px; background: ${p.badgeBg}; color: ${p.badgeFg};
      font-size: 19px; font-weight: 900; letter-spacing: 0.07em;
    }
    .headline-wrap { display: flex; flex-direction: column; align-items: center; gap: 10px; margin-top: 8px; }
    .kicker { font-size: 22px; font-weight: 800; letter-spacing: 0.10em; color: ${p.accent}; }
    .h1 { font-size: 86px; font-weight: 900; line-height: 0.96; letter-spacing: -0.03em; color: ${p.ink}; }
    .h2 {
      display: inline-block;
      padding: ${spec.headline2Compact ? '16px 28px 14px' : '18px 34px 14px'};
      border-radius: 16px; background: ${p.accent}; color: #FFFFFF;
      font-size: ${spec.headline2Compact ? '44px' : '56px'}; font-weight: 900; line-height: 1.14;
    }
    .subline { font-size: 28px; font-weight: 800; color: ${p.muted}; }
    .hero-stage {
      width: 100%; height: 410px; margin-top: 10px; position: relative;
      border-radius: 24px 24px 0 0; overflow: hidden; background: ${p.bg};
      border-top: 2px solid ${p.border}; border-left: 2px solid ${p.border}; border-right: 2px solid ${p.border};
      display: flex; align-items: center; justify-content: space-between; padding: 16px 24px 0 24px;
    }
    .hero-left { display: flex; flex-direction: column; align-items: center; gap: 10px; z-index: 4; width: 270px; padding-bottom: 14px; }
    .hero-left img.book {
      width: 195px; height: 278px; object-fit: contain; border-radius: 9px;
      transform: rotate(-2.5deg); filter: drop-shadow(0 14px 20px rgba(0,0,0,0.24));
    }
    .hero-back { position: absolute; right: 215px; bottom: -115px; height: 465px; width: auto; z-index: 2; filter: drop-shadow(0 10px 18px rgba(0,0,0,0.22)); }
    .hero-front { position: absolute; right: -8px; bottom: -105px; height: 490px; width: auto; z-index: 3; filter: drop-shadow(0 12px 22px rgba(0,0,0,0.28)); }
  </style></head><body>
    <div class="grid-bg"></div>
    <div class="slats-right"></div>
    <div class="top-bar-accent"></div>
    <div class="bot-bar-accent"></div>
    <div class="grain"></div>
    <div class="safe-core">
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
          ${WAVEFORM_SVG(p.accent)}
        </div>
        <img class="hero-back" src="${backUri}" alt="" />
        <img class="hero-front" src="${frontUri}" alt="" />
      </div>
    </div>
  </body></html>`;
}

function renderProofSheetHtml(spec, ytUri, portUri, logoUri, durationStr) {
  const neighborA = spec.lang === 'fr'
    ? { bg: 'linear-gradient(135deg,#1e293b,#0f172a)', badge: 'B2 · ORAL', headline: 'TEF ORAL COMPLET', title: 'TEF Canada Expression orale examen complet 2026', ch: 'Français Examen', dur: '14:18' }
    : { bg: 'linear-gradient(135deg,#1e293b,#0f172a)', badge: 'SPRECHEN', headline: 'DEUTSCH PRÜFUNG', title: 'Mündliche Prüfung B1 komplett mit Lösungen und Tipps', ch: 'Deutsch Prüfung TV', dur: '13:40' };
  const neighborB = spec.lang === 'fr'
    ? { bg: 'linear-gradient(135deg,#3b0764,#1e1b4b)', badge: 'SECTION B', headline: 'CONVAINCRE UN AMI', title: 'Comment réussir la section B du TEF Canada facilement', ch: 'Canada Express', dur: '08:52' }
    : { bg: 'linear-gradient(135deg,#3f1d2b,#1c1917)', badge: 'TIPPS', headline: '5 FEHLER SPRECHEN', title: 'So bestehst du die mündliche Prüfung beim ersten Versuch', ch: 'Sprachschule Online', dur: '09:15' };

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
    .feed-panel { flex: 1; background: #0F0F0F; border: 1.5px solid #334155; border-radius: 10px; padding: 12px 14px; }
    .feed-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
    .yt-card { display: flex; flex-direction: column; gap: 7px; }
    .yt-card.ours .thumb-wrap { outline: 2px solid #22C55E; outline-offset: 2px; }
    .thumb-wrap { position: relative; width: 100%; aspect-ratio: 16/9; border-radius: 8px; overflow: hidden; background: #1e293b; }
    .thumb-wrap img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .mock-thumb { width: 100%; height: 100%; padding: 12px; display: flex; flex-direction: column; justify-content: center; gap: 6px; }
    .mock-badge { display: inline-block; align-self: flex-start; padding: 2px 6px; border-radius: 4px; background: #FACC15; color: #111; font-size: 9px; font-weight: 900; }
    .mock-hl { font-size: 15px; font-weight: 900; color: #fff; line-height: 1.1; }
    .dur-pill { position: absolute; right: 5px; bottom: 5px; padding: 2px 5px; border-radius: 4px; background: rgba(0,0,0,0.82); color: #fff; font-size: 10px; font-weight: 700; }
    .card-meta { display: flex; gap: 7px; align-items: flex-start; }
    .ch-dot { width: 22px; height: 22px; border-radius: 50%; flex-shrink: 0; background: #475569; overflow: hidden; }
    .ch-dot img { width: 100%; height: 100%; object-fit: cover; }
    .card-title { font-size: 11px; font-weight: 700; color: #F1F5F9; line-height: 1.28; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
    .card-sub { font-size: 10px; color: #94A3B8; margin-top: 2px; }
    .seo-strip { background: #1B222C; border: 1px solid #334155; border-radius: 8px; padding: 10px 14px; font-size: 13px; color: #CBD5E1; line-height: 1.45; }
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
        <div class="label">${spec.postDir} · YouTube 16:9 (1920×1080) + Guards</div>
        <div class="yt-box"><img src="${ytUri}" alt=""><div class="guard-br">Timestamp Guard</div><div class="guard-bl">Chapter Guard</div></div>
      </div>
      <div class="checks-row">
        <div class="squint"><div class="label">Squint (168×94)</div><img src="${ytUri}" alt=""></div>
        <div class="bw"><div class="label">B&amp;W Contrast</div><img src="${ytUri}" alt=""></div>
        <div class="feed-panel">
          <div class="label" style="margin-bottom:8px;">YouTube Feed Test (Ours = Green)</div>
          <div class="feed-grid">
            <div class="yt-card">
              <div class="thumb-wrap"><div class="mock-thumb" style="background:${neighborA.bg}"><span class="mock-badge">${neighborA.badge}</span><div class="mock-hl">${neighborA.headline}</div></div><span class="dur-pill">${neighborA.dur}</span></div>
              <div class="card-meta"><div class="ch-dot"></div><div><div class="card-title">${neighborA.title}</div><div class="card-sub">${neighborA.ch} · 16K</div></div></div>
            </div>
            <div class="yt-card ours">
              <div class="thumb-wrap"><img src="${ytUri}" alt=""><span class="dur-pill">${durationStr}</span></div>
              <div class="card-meta"><div class="ch-dot"><img src="${logoUri}" alt=""></div><div><div class="card-title">${spec.ytTitle}</div><div class="card-sub">${spec.brand} · New</div></div></div>
            </div>
            <div class="yt-card">
              <div class="thumb-wrap"><div class="mock-thumb" style="background:${neighborB.bg}"><span class="mock-badge">${neighborB.badge}</span><div class="mock-hl">${neighborB.headline}</div></div><span class="dur-pill">${neighborB.dur}</span></div>
              <div class="card-meta"><div class="ch-dot"></div><div><div class="card-title">${neighborB.title}</div><div class="card-sub">${neighborB.ch} · 9.4K</div></div></div>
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
        <div class="label">9:16 Portrait · 1:1 / Zoom / 4:5 / Rail</div>
        <div class="port-box"><img src="${portUri}" alt=""><div class="g-4x5"></div><div class="g-1x1"></div><div class="g-zoom"></div><div class="g-rail"></div></div>
      </div>
    </div>
  </body></html>`;
}

function buildPostTexts(spec, data) {
  const chapters = spec.chapters(data);
  const hashtagLine = spec.ytHashtags.join(' ');
  assert.ok(spec.ytTitle.length <= 60, `Title >60 chars (${spec.ytTitle.length}): ${spec.ytTitle}`);
  assert.ok(spec.snippet150.length <= 150, `Snippet >150 chars (${spec.snippet150.length})`);
  assert.ok(spec.snippet150.includes(spec.primaryKeyword), `Snippet missing keyword ${spec.primaryKeyword}`);
  assert.ok(spec.ytHashtags.length >= 3 && spec.ytHashtags.length <= 5, 'Need 3-5 hashtags');
  assert.ok(spec.ytTags.length <= 500, `YT tags >500 chars (${spec.ytTags.length})`);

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

🔔 Abonne-toi à ${spec.brand} pour de nouvelles simulations TEF Canada chaque mois.

ℹ️ Simulation fictive originale créée par ${spec.brand} (voix générées par IA ; non affiliée à la CCI Paris Île-de-France).

${hashtagLine}
`;
    const ig = `${spec.shortHook}

${spec.snippet150}

📖 Livre complet sur Amazon (lien dans la bio) :
${spec.amazonUrl}

Enregistre ce post pour réviser avant l’examen et abonne-toi à ${spec.brand} !

${hashtagLine}
`;
    const tt = `${spec.shortHook}

Sections A & B complètes · Français québécois · Sous-titres synchronisés.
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

🔔 Abonniere ${spec.brand} für neue mündliche Prüfungssimulationen für Österreich, Deutschland und die Schweiz.

ℹ️ Original entwickelte Übungssimulation von ${spec.brand} (KI-generierte Stimmen; kein offizieller Prüfungstest).

${hashtagLine}
`;
  const ig = `${spec.shortHook}

${spec.snippet150}

📖 Übungsbuch auf Amazon (Link in der Bio):
${spec.amazonUrl}

Speichere diesen Beitrag zum Mitsprechen und folge ${spec.brand} für die nächste Prüfungssimulation!

${hashtagLine}
`;
  const tt = `${spec.shortHook}

Alle Teile komplett · Wortgenaue Untertitel · Authentische Stimmen.
📖 Übungsbuch auf Amazon (Link in der Bio): ${spec.amazonUrl}

Speichere das Video zum Üben und folge ${spec.brand}!

${hashtagLine}
`;
  return { yt, ig, tt, seoPack };
}

const chrome = resolveChrome();
const browser = await puppeteer.launch({
  executablePath: chrome, headless: true,
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--hide-scrollbars', '--force-color-profile=srgb'],
});

try {
  await mkdir(BUNDLE, { recursive: true });
  for (const spec of SPECS) {
    const outDir = path.join(BUNDLE, spec.postDir);
    await mkdir(outDir, { recursive: true });
    const data = JSON.parse(fs.readFileSync(path.join(STUDIO, 'build', `dec_spk_${spec.exam}`, 'data.json'), 'utf8'));
    const logoUri = fileDataUri(spec.logo);
    const coverUri = fileDataUri(spec.bookCover);
    const backUri = fileDataUri(spec.heroBack);
    const frontUri = fileDataUri(spec.heroFront);

    // Move MP4s into consolidated folder if present in PROD_DIR
    for (const layout of ['landscape', 'portrait']) {
      const src = path.join(PROD_DIR, `${spec.exam}_speaking_${layout}.mp4`);
      const dst = path.join(outDir, `${spec.exam}_speaking_${layout}.mp4`);
      if (fs.existsSync(src)) fs.renameSync(src, dst);
    }

    const ytPage = await browser.newPage();
    await ytPage.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
    await ytPage.setContent(renderYouTubeHtml(spec, logoUri, coverUri, backUri, frontUri), { waitUntil: 'load' });
    const ytPath = path.join(outDir, 'youtube-thumbnail.jpg');
    await ytPage.screenshot({ path: ytPath, type: 'jpeg', quality: 92 });
    await ytPage.close();

    const ptPage = await browser.newPage();
    await ptPage.setViewport({ width: 1080, height: 1920, deviceScaleFactor: 1 });
    await ptPage.setContent(renderPortraitHtml(spec, logoUri, coverUri, backUri, frontUri), { waitUntil: 'load' });
    const igPath = path.join(outDir, 'instagram-cover.jpg');
    const ttPath = path.join(outDir, 'tiktok-cover.jpg');
    await ptPage.screenshot({ path: igPath, type: 'jpeg', quality: 92 });
    fs.copyFileSync(igPath, ttPath);
    await ptPage.close();

    const pfPage = await browser.newPage();
    await pfPage.setViewport({ width: 1920, height: 1180, deviceScaleFactor: 1 });
    await pfPage.setContent(
      renderProofSheetHtml(spec, fileDataUri(ytPath), fileDataUri(igPath), logoUri, fmtMMSS(data.duration)),
      { waitUntil: 'load' }
    );
    const pfPath = path.join(outDir, 'proof-sheet.jpg');
    await pfPage.screenshot({ path: pfPath, type: 'jpeg', quality: 90 });
    await pfPage.close();

    for (const p of [ytPath, igPath, ttPath]) {
      assert.ok(fs.statSync(p).size < 2 * 1024 * 1024, `Thumbnail >2MB: ${p}`);
    }

    const { yt, ig, tt, seoPack } = buildPostTexts(spec, data);
    await writeFile(path.join(outDir, 'youtube.txt'), yt, 'utf8');
    await writeFile(path.join(outDir, 'instagram.txt'), ig, 'utf8');
    await writeFile(path.join(outDir, 'tiktok.txt'), tt, 'utf8');
    await writeFile(path.join(outDir, 'seo_pack.md'), seoPack, 'utf8');

    const manifest = {
      id: spec.postDir,
      edition: spec.editionTag,
      source_build: path.join(STUDIO, 'build', `dec_spk_${spec.exam}`),
      videos: {
        landscape: path.join(outDir, `${spec.exam}_speaking_landscape.mp4`),
        portrait: path.join(outDir, `${spec.exam}_speaking_portrait.mp4`),
      },
      duration_seconds: data.duration,
      amazon_url: spec.amazonUrl,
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
  if (fs.existsSync(PROD_DIR) && fs.readdirSync(PROD_DIR).length === 0) {
    fs.rmdirSync(PROD_DIR);
  }
} finally {
  await browser.close();
}
