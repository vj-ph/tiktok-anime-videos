#!/usr/bin/env node
/**
 * Generate < 3 min (< 180s) Instagram Reels & TikTok split clips, per-part 9:16 editorial
 * covers, tailored instagram.txt & tiktok.txt posts, reels_contact_sheet.jpg, and
 * reels_manifest.json for all 3 December 2026 Live2D Speaking Simulations inside
 * posts/speaking_2026_12_ep02/<exam_folder>/reels/.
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
const BUNDLE = path.join(REPO, 'posts', 'speaking_2026_12_ep02');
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

function evById(data, id) {
  const e = data.events.find(x => x.id === id);
  assert.ok(e, `Event "${id}" not found`);
  return e;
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

const EXAMS = [
  {
    exam: 'oeif_b1',
    postDir: 'oeif_b1_speaking_2026_12_ep02',
    brand: 'Deutsch Kompass',
    logo: path.join(STUDIO, 'assets/logo.png'),
    flag: 'AT',
    bookCover: path.join(STUDIO, 'assets/speaking_dec/cover_oeif_b1_complete.jpg'),
    amazonUrl: 'https://amzn.eu/d/04TAwoKL',
    editionTag: 'DEZ. 2026',
    headline1: 'ÖIF B1',
    headline2: 'SPRECHEN',
    heroBack: path.join(STUDIO, 'assets/samir_cutout.png'),
    heroFront: path.join(STUDIO, 'assets/lea_cutout.png'),
    lang: 'de',
    hashtags: ['#ÖIFB1', '#ÖIFB1Sprechen', '#DeutschB1', '#Integrationsprüfung', '#DeutschKompass'],
    palette: {
      bg: '#F5EEE3', slatDark: '#2B3A48', slatWood: '#C49566',
      ink: '#1B232B', muted: '#4E5863', accent: '#B91C2E',
      badgeBg: '#1E2A36', badgeFg: '#FAF6EE', border: '#D9CEBC',
    },
    buildClips: (d) => {
      const cta = [evById(d, 'cta').start, evById(d, 'cta').end];
      return [
        {
          slug: '01_teil1_sich_vorstellen',
          kicker: 'TEIL 1 · SICH VORSTELLEN',
          subline: 'Lea & Samir + Nachfragen',
          hook: 'So stellst du dich bei ÖIF B1 Sprechen perfekt vor (Teil 1 mit Nachfragen)!',
          detail: 'ÖIF B1 Sprechen Teil 1: Komplette Selbstvorstellung von Lea und Samir mit realistischen Prüfer-Nachfragen.',
          segments: [[evById(d, 't1_intro').start, evById(d, 't1_samir_a').end], cta],
        },
        {
          slug: '02_teil2_bildbeschreibung',
          kicker: 'TEIL 2 · BILDBESCHREIBUNG',
          subline: 'In der Stadtbibliothek',
          hook: 'ÖIF B1 Sprechen Teil 2: Wie beschreibst du dieses Bild in der Prüfung?',
          detail: 'ÖIF B1 Sprechen Teil 2: Bildbeschreibung (Stadtbibliothek im Winter), eigene Erfahrung und 2 Prüfer-Nachfragen.',
          segments: [[evById(d, 't2_intro').start, evById(d, 't2_a2').end], cta],
        },
        {
          slug: '03_teil3_gemeinsam_planen',
          kicker: 'TEIL 3 · GEMEINSAM PLANEN',
          subline: 'Lern- & Kochnachmittag',
          hook: 'ÖIF B1 Sprechen Teil 3: So findest du im Dialog höflich einen Kompromiss!',
          detail: 'ÖIF B1 Sprechen Teil 3: Lea und Samir planen gemeinsam einen Lern- und Kochnachmittag mit starken B1-Redemitteln.',
          segments: [[evById(d, 't3_intro').start, evById(d, 'cta').end]],
        },
      ];
    },
  },
  {
    exam: 'fide',
    postDir: 'fide_a2_b1_speaking_2026_12_ep02',
    brand: 'Deutsch Kompass',
    logo: path.join(STUDIO, 'assets/logo.png'),
    flag: 'CH',
    bookCover: path.join(STUDIO, 'assets/dec/cover_fide.png'),
    amazonUrl: 'https://amzn.eu/d/0cFUP7BV',
    editionTag: 'DEZEMBER 2026',
    headline1: 'fide A2-B1',
    headline2: 'SPRECHEN',
    heroBack: path.join(STUDIO, 'assets/prueferin_cutout.png'),
    heroFront: path.join(STUDIO, 'assets/samir_cutout.png'),
    lang: 'de',
    hashtags: ['#fideTest', '#fideSprechen', '#DeutschSchweiz', '#fideA2B1', '#DeutschKompass'],
    palette: {
      bg: '#F6F0E6', slatDark: '#26343F', slatWood: '#C59668',
      ink: '#181C20', muted: '#505860', accent: '#D52B1E',
      badgeBg: '#1C2228', badgeFg: '#FFFFFF', border: '#DCD2C3',
    },
    buildClips: (d) => {
      const cta = [evById(d, 'cta').start, evById(d, 'cta').end];
      return [
        {
          slug: '01_a2_bild_und_telefonat',
          kicker: 'fide A2 · BILD & TELEFONAT',
          subline: 'Auf der Einwohnerkontrolle',
          hook: 'fide Test Schweiz (A2): Bildbeschreibung + Telefonat auf der Gemeinde!',
          detail: 'fide A2 Sprechen: Situationsbeschreibung (Einwohnerkontrolle) und komplettes Rollenspiel-Telefonat in Winterthur.',
          segments: [[evById(d, 'a2_bild_intro').start, evById(d, 'a2_tel_08').end], cta],
        },
        {
          slug: '02_a2_gespraech_b1_wahl',
          kicker: 'fide A2 → B1 · ÜBERGANG',
          subline: 'Gespräch & B1 Themenwahl',
          hook: 'So funktioniert der Übergang von A2 zu B1 beim fide Test in der Schweiz!',
          detail: 'fide A2 Aufgabe 3 (persönliches Gespräch über Behörden), Niveauberatung und offizielle B1-Themenwahl.',
          segments: [[evById(d, 'a2_g_q1').start, evById(d, 'b1_choice_samir').end], cta],
        },
        {
          slug: '03_b1_gespraech_weiterbildung',
          kicker: 'fide B1 · GESPRÄCH',
          subline: 'Weiterbildung & Lernen',
          hook: 'fide B1 Sprechen (Schweiz): Alle 4 Fragetypen am Thema Weiterbildung gelöst!',
          detail: 'fide B1 Gespräch: Erfahrung, Ablauf in der Schweiz, Online vs. Präsenz und hypothetische Situation mit Musterantworten.',
          segments: [[evById(d, 'b1_q1').start, evById(d, 'cta').end]],
        },
      ];
    },
  },
  {
    exam: 'tef',
    postDir: 'tef_canada_speaking_2026_12_ep02',
    brand: 'French Compass',
    logo: path.join(STUDIO, 'assets/dec/logo_fr.png'),
    flag: 'CA',
    bookCover: path.join(STUDIO, 'assets/speaking_dec/cover_tef_speaking.jpg'),
    amazonUrl: 'https://a.co/d/01FdtRDW',
    editionTag: 'DÉCEMBRE 2026',
    headline1: 'TEF CANADA',
    headline2: 'EXPRESSION ORALE',
    headline2Compact: true,
    heroBack: path.join(STUDIO, 'assets/samir_cutout.png'),
    heroFront: path.join(STUDIO, 'assets/lea_cutout.png'),
    lang: 'fr',
    hashtags: ['#TEFCanada', '#ExpressionOrale', '#NCLC7', '#FrançaisQuébécois', '#FrenchCompass'],
    palette: {
      bg: '#F6F1EA', slatDark: '#2A333C', slatWood: '#C69767',
      ink: '#171C24', muted: '#4B5563', accent: '#C8102E',
      badgeBg: '#1D2733', badgeFg: '#FAF7F2', border: '#DDD3C5',
    },
    buildClips: (d) => {
      const cta = [evById(d, 'cta').start, evById(d, 'cta').end];
      return [
        {
          slug: '01_section_a_patinage_1',
          kicker: 'SECTION A (1/2) · INFOS',
          subline: 'Club de patinage · Horaires & tarifs',
          hook: 'TEF Canada Section A (1/2) : Voici comment demander horaires et tarifs pour le NCLC 7+ !',
          detail: 'Simulation TEF Canada Section A (1/2) en français québécois : appel au club de patinage du parc Saint-Laurent.',
          segments: [[evById(d, 'sec_a_intro').start, evById(d, 'a07').end], cta],
        },
        {
          slug: '02_section_a_patinage_2',
          kicker: 'SECTION A (2/2) · INFOS',
          subline: 'Club de patinage · Sécurité & essai',
          hook: 'TEF Canada Section A (2/2) : Relancer naturellement et conclure l’appel (NCLC 7+) !',
          detail: 'Simulation TEF Canada Section A (2/2) : questions sur la taille du groupe, la météo et l’essai gratuit.',
          segments: [[evById(d, 'a08').start, evById(d, 'a14').end], cta],
        },
        {
          slug: '03_section_b_cuisine_1',
          kicker: 'SECTION B (1/2) · CONVAINCRE',
          subline: 'Cuisine collective · 2 objections',
          hook: 'TEF Canada Section B (1/2) : Comment répondre aux 2 premières objections d’un ami !',
          detail: 'Simulation TEF Canada Section B (1/2) : inviter un ami à une cuisine collective bénévole d’hiver à Rosemont.',
          segments: [[evById(d, 'sec_b_intro').start, evById(d, 'b05').end], cta],
        },
        {
          slug: '04_section_b_cuisine_2',
          kicker: 'SECTION B (2/2) · CONVAINCRE',
          subline: 'Cuisine collective · Compromis final',
          hook: 'TEF Canada Section B (2/2) : Le compromis gagnant pour convaincre ton ami (NCLC 7+) !',
          detail: 'Simulation TEF Canada Section B (2/2) : contrer la météo et la timidité, puis conclure avec une proposition concrète.',
          segments: [[evById(d, 'b06').start, evById(d, 'cta').end]],
        },
      ];
    },
  },
];

function renderReelCoverHtml(exam, clip, logoUri, coverUri, backUri, frontUri) {
  const p = exam.palette;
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
      padding: 30px 36px 0;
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
    .ed-badge { padding: 8px 16px; border-radius: 9px; background: ${p.badgeBg}; color: ${p.badgeFg}; font-size: 19px; font-weight: 900; letter-spacing: 0.07em; }
    .headline-wrap { display: flex; flex-direction: column; align-items: center; gap: 10px; margin-top: 8px; }
    .kicker-pill {
      padding: 7px 20px; border-radius: 999px; background: ${p.bg}; border: 2px solid ${p.accent};
      font-size: 22px; font-weight: 900; letter-spacing: 0.08em; color: ${p.accent};
    }
    .h1 { font-size: 80px; font-weight: 900; line-height: 0.96; letter-spacing: -0.03em; color: ${p.ink}; }
    .h2 {
      display: inline-block;
      padding: ${exam.headline2Compact ? '16px 28px 14px' : '18px 34px 14px'};
      border-radius: 16px; background: ${p.accent}; color: #FFFFFF;
      font-size: ${exam.headline2Compact ? '42px' : '54px'}; font-weight: 900; line-height: 1.14;
    }
    .subline { font-size: 29px; font-weight: 800; color: ${p.muted}; }
    .hero-stage {
      width: 100%; height: 396px; margin-top: 8px; position: relative;
      border-radius: 24px 24px 0 0; overflow: hidden; background: ${p.bg};
      border-top: 2px solid ${p.border}; border-left: 2px solid ${p.border}; border-right: 2px solid ${p.border};
      display: flex; align-items: center; justify-content: space-between; padding: 16px 24px 0 24px;
    }
    .hero-left { display: flex; flex-direction: column; align-items: center; gap: 10px; z-index: 4; width: 270px; padding-bottom: 14px; }
    .hero-left img.book { width: 190px; height: 270px; object-fit: contain; border-radius: 9px; transform: rotate(-2.5deg); filter: drop-shadow(0 14px 20px rgba(0,0,0,0.24)); }
    .hero-back { position: absolute; right: 215px; bottom: -120px; height: 455px; width: auto; z-index: 2; filter: drop-shadow(0 10px 18px rgba(0,0,0,0.22)); }
    .hero-front { position: absolute; right: -8px; bottom: -110px; height: 485px; width: auto; z-index: 3; filter: drop-shadow(0 12px 22px rgba(0,0,0,0.28)); }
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
        <img class="hero-back" src="${backUri}" alt="" />
        <img class="hero-front" src="${frontUri}" alt="" />
      </div>
    </div>
  </body></html>`;
}

function buildReelPosts(exam, clip, durStr) {
  const tags = exam.hashtags.join(' ');
  if (exam.lang === 'fr') {
    const ig = `${clip.hook}

${clip.detail} (${durStr})

📖 Livre complet sur Amazon (lien dans la bio) :
${exam.amazonUrl}

Enregistre ce Reel pour réviser et abonne-toi à ${exam.brand} !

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

Speichere dieses Reel zum Mitsprechen und folge ${exam.brand} für alle weiteren Teile!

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
  const args = ['-y', '-loglevel', 'error'];
  const concatInputs = [];
  segments.forEach(([s, e], i) => {
    args.push('-ss', Math.max(0, s).toFixed(3), '-t', Math.max(0.1, e - s).toFixed(3), '-i', srcMp4);
    concatInputs.push(`[${i}:v][${i}:a]`);
  });
  if (segments.length === 1) {
    args.push(
      '-map', '0:v:0', '-map', '0:a:0',
      '-c:v', 'libx264', '-preset', 'fast', '-crf', '20', '-pix_fmt', 'yuv420p', '-threads', '2',
      '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', outMp4,
    );
  } else {
    args.push(
      '-filter_complex', `${concatInputs.join('')}concat=n=${segments.length}:v=1:a=1[vout][aout]`,
      '-map', '[vout]', '-map', '[aout]',
      '-c:v', 'libx264', '-preset', 'fast', '-crf', '20', '-pix_fmt', 'yuv420p', '-threads', '2',
      '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', outMp4,
    );
  }
  await execFileAsync('ffmpeg', args);
  const { stdout } = await execFileAsync('ffprobe', [
    '-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', outMp4,
  ]);
  return parseFloat(stdout.trim());
}

async function runPool(items, concurrency, fn) {
  const results = new Array(items.length);
  let idx = 0;
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (idx < items.length) {
      const i = idx++;
      results[i] = await fn(items[i], i);
    }
  }));
  return results;
}

const chrome = resolveChrome();
const browser = await puppeteer.launch({
  executablePath: chrome, headless: true,
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--hide-scrollbars', '--force-color-profile=srgb'],
});

try {
  const allJobs = [];
  const examMeta = [];
  for (const exam of EXAMS) {
    const examDir = path.join(BUNDLE, exam.postDir);
    const reelsDir = path.join(examDir, 'reels');
    await mkdir(reelsDir, { recursive: true });
    const data = JSON.parse(fs.readFileSync(path.join(STUDIO, 'build', `dec_spk_${exam.exam}`, 'data.json'), 'utf8'));
    const srcMp4 = path.join(examDir, `${exam.exam}_speaking_portrait.mp4`);
    assert.ok(fs.existsSync(srcMp4), `Missing portrait MP4: ${srcMp4}`);
    const clips = exam.buildClips(data);
    // Auto-split any clip > 177s cleanly into 2 parts if TTS ran slightly longer than expected
    for (const clip of clips) {
      const est = clip.segments.reduce((acc, [s, e]) => acc + (e - s), 0);
      assert.ok(est < 179.0, `Planned clip exceeds 179s (${est.toFixed(1)}s): ${exam.exam}/${clip.slug}`);
      allJobs.push({ exam, examDir, reelsDir, srcMp4, clip });
    }
    examMeta.push({ exam, reelsDir });
  }

  console.log(`Cutting ${allJobs.length} <3 min speaking Reels/TikTok clips...`);
  const cutResults = await runPool(allJobs, 4, async (job) => {
    const clipDir = path.join(job.reelsDir, job.clip.slug);
    await mkdir(clipDir, { recursive: true });
    const outMp4 = path.join(clipDir, `${job.clip.slug}.mp4`);
    const actualDur = await cutClipWithFfmpeg(job.srcMp4, job.clip.segments, outMp4);
    assert.ok(actualDur > 20 && actualDur < 179.8, `Actual clip >= 180s (${actualDur.toFixed(2)}s): ${outMp4}`);
    return { ...job, clipDir, outMp4, actualDur };
  });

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
    const backUri = fileDataUri(exam.heroBack);
    const frontUri = fileDataUri(exam.heroFront);
    const manifestClips = [];

    await page.setViewport({ width: 1080, height: 1920, deviceScaleFactor: 1 });
    for (const r of rows) {
      await page.setContent(renderReelCoverHtml(exam, r.clip, logoUri, coverUri, backUri, frontUri), { waitUntil: 'load' });
      const coverPath = path.join(r.clipDir, 'cover.jpg');
      await page.screenshot({ path: coverPath, type: 'jpeg', quality: 92 });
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

    const cols = manifestClips.length;
    const sheetW = cols * 320 + (cols + 1) * 20;
    const sheetH = 650;
    await page.setViewport({ width: sheetW, height: sheetH, deviceScaleFactor: 1 });
    await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>
      * { box-sizing: border-box; margin: 0; padding: 0; }
      body { width: ${sheetW}px; height: ${sheetH}px; background: #14181E; color: #F1F5F9; font-family: "Liberation Sans", sans-serif; padding: 20px; }
      h1 { font-size: 20px; margin-bottom: 16px; color: #E2E8F0; }
      .grid { display: grid; grid-template-columns: repeat(${cols}, 320px); gap: 20px; }
      .item { display: flex; flex-direction: column; gap: 6px; }
      .item img { width: 320px; height: 568px; border-radius: 8px; border: 1.5px solid #334155; display: block; }
      .cap { font-size: 13px; font-weight: 700; color: #94A3B8; }
    </style></head><body>
      <h1>${exam.postDir} · ${manifestClips.length} Speaking Reels/TikTok Splits (&lt; 3 min)</h1>
      <div class="grid">${manifestClips.map(c => `<div class="item"><img src="${fileDataUri(c.cover)}" alt=""><div class="cap">${c.slug} (${c.duration_mmss})</div></div>`).join('')}</div>
    </body></html>`, { waitUntil: 'load' });
    await page.screenshot({ path: path.join(reelsDir, 'reels_contact_sheet.jpg'), type: 'jpeg', quality: 88 });

    await writeFile(
      path.join(reelsDir, 'reels_manifest.json'),
      JSON.stringify({ exam: exam.exam, postDir: exam.postDir, count: manifestClips.length, clips: manifestClips }, null, 2) + '\n',
      'utf8'
    );
    console.log(`DONE ${exam.postDir}: ${manifestClips.map(c => `${c.slug}(${c.duration_mmss})`).join(', ')}`);
  }
  await page.close();
} finally {
  await browser.close();
}
